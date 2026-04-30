import {
	ENEMY_AGGRO_RANGE_TILES,
	ENEMY_ATTACK_COOLDOWN_MS,
	ENEMY_ATTACK_DAMAGE,
	ENEMY_ATTACK_RANGE_TILES,
	ENEMY_STEP_INTERVAL_MS,
	isWalkable,
	type ServerEvent,
	type TileMapData,
} from '@ai-playdate/shared';
import type { DungeonState } from '../rooms/schema/DungeonState.js';
import type { Enemy } from '../rooms/schema/Enemy.js';
import type { Player } from '../rooms/schema/Player.js';

export interface EnemyAITickResult {
	events: ServerEvent[];
	/** True iff at least one player took damage this tick. */
	anyPlayerHit: boolean;
	/** True iff every player is at 0 HP after this tick. */
	allPlayersDead: boolean;
}

/**
 * Server-authoritative enemy AI step.
 *
 * Per-tick rules (demo):
 *  - Skip dead enemies and rooms in `gameOver`.
 *  - Pick the closest live (HP>0) player; if none, idle.
 *  - If within ENEMY_ATTACK_RANGE_TILES (Chebyshev), attack on cooldown.
 *  - Else if within ENEMY_AGGRO_RANGE_TILES, take a single step toward the
 *    target on a movement cooldown. Movement is greedy: prefer the axis with
 *    the larger remaining delta, fall back to the other axis if blocked.
 *  - Movement respects walls and avoids stacking on other enemies/players.
 */
export function tickEnemyAI(state: DungeonState, map: TileMapData, now: number): EnemyAITickResult {
	const events: ServerEvent[] = [];
	let anyPlayerHit = false;

	if (state.gameOver) {
		return { events, anyPlayerHit, allPlayersDead: false };
	}

	for (const enemy of state.enemies.values()) {
		if (!enemy.alive) continue;

		const target = findClosestLivePlayer(state, enemy);
		if (!target) continue;

		const dx = target.tileX - enemy.tileX;
		const dy = target.tileY - enemy.tileY;
		const cheb = Math.max(Math.abs(dx), Math.abs(dy));

		if (enemy.behavior === 'timid') {
			const tickResult = tickTimid(state, map, enemy, target, dx, dy, cheb, now);
			if (tickResult.event) events.push(tickResult.event);
			if (tickResult.damageEvent) {
				events.push(tickResult.damageEvent);
				anyPlayerHit = true;
			}
			continue;
		}

		if (cheb > ENEMY_AGGRO_RANGE_TILES) continue;

		if (cheb <= ENEMY_ATTACK_RANGE_TILES) {
			if (now >= enemy.attackReadyAt) {
				enemy.attackReadyAt = now + ENEMY_ATTACK_COOLDOWN_MS;
				const dmg = ENEMY_ATTACK_DAMAGE;
				const before = target.hp;
				target.hp = Math.max(0, target.hp - dmg);
				const dealt = before - target.hp;

				events.push({
					type: 'attackPerformed',
					sessionId: enemy.id,
					attackerSpriteKey: enemy.sprite,
					fromTileX: enemy.tileX,
					fromTileY: enemy.tileY,
					toTileX: target.tileX,
					toTileY: target.tileY,
				});
				if (dealt > 0) {
					anyPlayerHit = true;
					events.push({
						type: 'damage',
						targetId: target.sessionId,
						amount: dealt,
						tileX: target.tileX,
						tileY: target.tileY,
					});
				}
			}
			continue;
		}

		if (now < enemy.nextMoveAt) continue;
		const stepped = stepTowards(state, map, enemy, dx, dy);
		if (stepped) {
			enemy.nextMoveAt = now + ENEMY_STEP_INTERVAL_MS;
		} else {
			// Slight back-off so we don't pathfind every tick when boxed in.
			enemy.nextMoveAt = now + Math.floor(ENEMY_STEP_INTERVAL_MS / 2);
		}
	}

	const allPlayersDead = computeAllPlayersDead(state);
	return { events, anyPlayerHit, allPlayersDead };
}

/**
 * Timid enemy step: try to move away from the closest player when within
 * aggro range. If cornered (no walkable + unoccupied tile that increases
 * Chebyshev distance to the player) AND already adjacent to that player,
 * lash out with the standard enemy attack on cooldown.
 */
function tickTimid(
	state: DungeonState,
	map: TileMapData,
	enemy: Enemy,
	target: Player,
	dx: number,
	dy: number,
	cheb: number,
	now: number,
): { event: ServerEvent | null; damageEvent: ServerEvent | null } {
	if (cheb > ENEMY_AGGRO_RANGE_TILES) {
		return { event: null, damageEvent: null };
	}

	if (now < enemy.nextMoveAt) {
		return { event: null, damageEvent: null };
	}

	const fled = stepAwayFrom(state, map, enemy, dx, dy);
	if (fled) {
		enemy.nextMoveAt = now + ENEMY_STEP_INTERVAL_MS;
		return { event: null, damageEvent: null };
	}

	// Couldn't flee. Slow down decision cadence so we don't churn every tick.
	enemy.nextMoveAt = now + Math.floor(ENEMY_STEP_INTERVAL_MS / 2);

	// Cornered: if the player is within attack range, fight back.
	if (cheb <= ENEMY_ATTACK_RANGE_TILES && now >= enemy.attackReadyAt) {
		enemy.attackReadyAt = now + ENEMY_ATTACK_COOLDOWN_MS;
		const dmg = ENEMY_ATTACK_DAMAGE;
		const before = target.hp;
		target.hp = Math.max(0, target.hp - dmg);
		const dealt = before - target.hp;
		const attackEvent: ServerEvent = {
			type: 'attackPerformed',
			sessionId: enemy.id,
			attackerSpriteKey: enemy.sprite,
			fromTileX: enemy.tileX,
			fromTileY: enemy.tileY,
			toTileX: target.tileX,
			toTileY: target.tileY,
		};
		const damageEvent: ServerEvent | null =
			dealt > 0
				? {
						type: 'damage',
						targetId: target.sessionId,
						amount: dealt,
						tileX: target.tileX,
						tileY: target.tileY,
					}
				: null;
		return { event: attackEvent, damageEvent };
	}

	return { event: null, damageEvent: null };
}

/**
 * Step the enemy onto the walkable, unoccupied neighbor that maximizes the
 * Chebyshev distance to the player. Returns false if no neighbor strictly
 * improves the distance (i.e. the enemy is cornered).
 */
function stepAwayFrom(state: DungeonState, map: TileMapData, enemy: Enemy, dx: number, dy: number): boolean {
	const currentDist = Math.max(Math.abs(dx), Math.abs(dy));
	const neighbors: Array<[number, number]> = [
		[1, 0],
		[-1, 0],
		[0, 1],
		[0, -1],
	];
	let bestMove: [number, number] | null = null;
	let bestDist = currentDist;
	for (const [mx, my] of neighbors) {
		const nx = enemy.tileX + mx;
		const ny = enemy.tileY + my;
		if (!isWalkable(map, nx, ny)) continue;
		if (tileOccupied(state, nx, ny, enemy.id)) continue;
		const ndx = dx - mx;
		const ndy = dy - my;
		const nd = Math.max(Math.abs(ndx), Math.abs(ndy));
		if (nd > bestDist) {
			bestDist = nd;
			bestMove = [mx, my];
		}
	}
	if (!bestMove) return false;
	enemy.tileX += bestMove[0];
	enemy.tileY += bestMove[1];
	return true;
}

function findClosestLivePlayer(state: DungeonState, enemy: Enemy): Player | null {
	let best: Player | null = null;
	let bestDist = Infinity;
	for (const p of state.players.values()) {
		if (p.hp <= 0) continue;
		const d = Math.max(Math.abs(p.tileX - enemy.tileX), Math.abs(p.tileY - enemy.tileY));
		if (d < bestDist) {
			best = p;
			bestDist = d;
		}
	}
	return best;
}

function stepTowards(state: DungeonState, map: TileMapData, enemy: Enemy, dx: number, dy: number): boolean {
	const sx = Math.sign(dx);
	const sy = Math.sign(dy);
	const candidates: Array<[number, number]> = [];
	if (Math.abs(dx) >= Math.abs(dy)) {
		if (sx !== 0) candidates.push([sx, 0]);
		if (sy !== 0) candidates.push([0, sy]);
	} else {
		if (sy !== 0) candidates.push([0, sy]);
		if (sx !== 0) candidates.push([sx, 0]);
	}
	for (const [mx, my] of candidates) {
		const nx = enemy.tileX + mx;
		const ny = enemy.tileY + my;
		if (!isWalkable(map, nx, ny)) continue;
		if (tileOccupied(state, nx, ny, enemy.id)) continue;
		enemy.tileX = nx;
		enemy.tileY = ny;
		return true;
	}
	return false;
}

function tileOccupied(state: DungeonState, x: number, y: number, exceptEnemyId: string): boolean {
	for (const p of state.players.values()) {
		if (p.tileX === x && p.tileY === y) return true;
	}
	for (const e of state.enemies.values()) {
		if (e.id === exceptEnemyId) continue;
		if (e.alive && e.tileX === x && e.tileY === y) return true;
	}
	return false;
}

function computeAllPlayersDead(state: DungeonState): boolean {
	if (state.players.size === 0) return false;
	for (const p of state.players.values()) {
		if (p.hp > 0) return false;
	}
	return true;
}

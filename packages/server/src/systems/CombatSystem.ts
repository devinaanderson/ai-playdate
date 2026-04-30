import { ATTACK_COOLDOWN_MS, ATTACK_DAMAGE, ATTACK_RANGE_TILES, type ServerEvent } from '@ai-playdate/shared';
import type { Player } from '../rooms/schema/Player.js';
import type { Enemy } from '../rooms/schema/Enemy.js';
import type { DungeonState } from '../rooms/schema/DungeonState.js';

export interface AttackResult {
	/** Events to broadcast to clients (damage, attackPerformed, gameOver). */
	events: ServerEvent[];
	/** Whether the attack actually fired (false = on cooldown / no target). */
	performed: boolean;
}

/**
 * Server-authoritative basic-attack resolution.
 *
 * Demo rules:
 *  - Cooldown: ATTACK_COOLDOWN_MS, gated by `player.attackReadyAt`.
 *  - Range: Chebyshev distance <= ATTACK_RANGE_TILES (i.e. adjacent including diagonals).
 *  - Damage: fixed ATTACK_DAMAGE per hit.
 *  - Targeting: hits the closest live enemy in range; ties broken by insertion order.
 *  - On enemy death: marks `enemy.alive = false`. Caller is responsible for
 *    detecting all-enemies-dead and setting `state.gameOver`.
 */
export function resolveAttack(state: DungeonState, attacker: Player, now: number): AttackResult {
	const events: ServerEvent[] = [];

	if (state.gameOver) return { events, performed: false };
	if (now < attacker.attackReadyAt) return { events, performed: false };

	const target = findClosestEnemyInRange(state, attacker);
	if (!target) return { events, performed: false };

	attacker.attackReadyAt = now + ATTACK_COOLDOWN_MS;
	events.push({
		type: 'attackPerformed',
		sessionId: attacker.sessionId,
		attackerSpriteKey: attacker.sprite,
		fromTileX: attacker.tileX,
		fromTileY: attacker.tileY,
		toTileX: target.tileX,
		toTileY: target.tileY,
	});

	const dmg = ATTACK_DAMAGE + (attacker.bonusDamage ?? 0);
	target.hp = Math.max(0, target.hp - dmg);
	events.push({
		type: 'damage',
		targetId: target.id,
		amount: dmg,
		tileX: target.tileX,
		tileY: target.tileY,
	});

	if (target.hp === 0) {
		target.alive = false;
	}

	return { events, performed: true };
}

function findClosestEnemyInRange(state: DungeonState, attacker: Player): Enemy | null {
	let best: Enemy | null = null;
	let bestDist = Infinity;
	for (const enemy of state.enemies.values()) {
		if (!enemy.alive) continue;
		const dx = Math.abs(enemy.tileX - attacker.tileX);
		const dy = Math.abs(enemy.tileY - attacker.tileY);
		const cheb = Math.max(dx, dy);
		if (cheb > ATTACK_RANGE_TILES) continue;
		if (cheb < bestDist) {
			best = enemy;
			bestDist = cheb;
		}
	}
	return best;
}

/** True iff every enemy in the room is dead. */
export function allEnemiesDefeated(state: DungeonState): boolean {
	for (const enemy of state.enemies.values()) {
		if (enemy.alive) return false;
	}
	return state.enemies.size > 0;
}

import { Room, Client } from '@colyseus/core';
import seedrandom from 'seedrandom';
import {
	isWalkable,
	TILE_SIZE,
	TICK_MS,
	PLAYER_SPRITE_KEYS,
	DUNGEON_THEME_KEYS,
	DUNGEON_THEMES,
	DEFAULT_DUNGEON_THEME,
	ENEMY_DISPLAY_NAMES,
	FLOOR_CLEAR_DELAY_MS,
	ENEMY_HP_SCALE_PER_FLOOR,
	RARE_CANDY_BONUS_DAMAGE,
	RARE_CANDY_BONUS_MAX_HP,
	RARE_CANDY_SPAWN_CHANCE,
	SITRUS_BERRY_PER_FLOOR,
	BOSS_DAMAGE_MULTIPLIER,
	BOSS_HP_MULTIPLIER,
	BOSS_MINION_COUNT,
	BOSS_SPRITE_SCALE,
	BOSS_STEP_INTERVAL_MS,
	enemyCountForFloor,
	enemyDamageForFloor,
	enemyHpForFloor,
	enemyStepIntervalForFloor,
	isBossFloor,
	type DungeonThemeKey,
	type ClientMessage,
	type Direction,
	type PowerupKind,
	type TileMapData,
} from '@ai-playdate/shared';
import { DungeonState } from './schema/DungeonState.js';
import { Player } from './schema/Player.js';
import { Enemy } from './schema/Enemy.js';
import { Powerup } from './schema/Powerup.js';
import { generateDungeon } from '../systems/DungeonGenerator.js';
import { resolveAttack, allEnemiesDefeated } from '../systems/CombatSystem.js';
import { tickEnemyAI } from '../systems/EnemyAI.js';
import logger from '../logger.js';

interface PlayerInput {
	direction: Direction | null;
	/** Tile-space cooldown until next step is allowed (ms). */
	moveCooldownMs: number;
}

const STEP_INTERVAL_MS = 180;

export class DungeonRoom extends Room {
	maxClients = Infinity;
	state = new DungeonState();

	private map!: TileMapData;
	private inputs = new Map<string, PlayerInput>();
	private rng!: seedrandom.PRNG;
	private floorClearing = false;
	/** Monotonic counter used to mint unique powerup ids across floors. */
	private powerupSeq = 0;

	onCreate(_options: unknown): void {
		const seed = Date.now().toString(36);
		this.state.seed = seed;
		this.rng = seedrandom(seed);

		// Pick the biome theme once for the run; it persists across all floors.
		this.state.theme = DUNGEON_THEME_KEYS[Math.floor(this.rng() * DUNGEON_THEME_KEYS.length)];

		const roomCode = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
		this.state.roomCode = roomCode;
		(this.listing as any).roomCode = roomCode;
		void this.setMetadata({ roomCode });

		this.map = generateDungeon({ seed });
		this.state.width = this.map.width;
		this.state.height = this.map.height;
		for (let y = 0; y < this.map.height; y++) {
			for (let x = 0; x < this.map.width; x++) {
				this.state.tiles.push(this.map.tiles[y][x]);
			}
		}

		this.spawnFloorEnemies();
		this.spawnFloorPowerups();

		this.onMessage('*', (client, type, message) => {
			this.handleMessage(client, { type, ...(message ?? {}) } as ClientMessage);
		});

		this.setSimulationInterval((dt) => this.update(dt), TICK_MS);
		logger.info({ roomId: this.roomId, seed, theme: this.state.theme }, 'dungeon room created');
	}

	onJoin(client: Client, options: { name?: string; sprite?: string } = {}): void {
		const spawn = this.findSpawnTile();
		const player = new Player();
		player.sessionId = client.sessionId;
		player.name = options.name?.slice(0, 16) || `Player-${client.sessionId.slice(0, 4)}`;
		player.tileX = spawn.x;
		player.tileY = spawn.y;
		player.x = spawn.x * TILE_SIZE;
		player.y = spawn.y * TILE_SIZE;
		const chosenSprite =
			options.sprite && PLAYER_SPRITE_KEYS.includes(options.sprite as any)
				? options.sprite
				: PLAYER_SPRITE_KEYS[Math.floor(this.rng() * PLAYER_SPRITE_KEYS.length)];
		player.sprite = chosenSprite;
		this.state.players.set(client.sessionId, player);
		this.inputs.set(client.sessionId, { direction: null, moveCooldownMs: 0 });
		logger.info(
			{ roomId: this.roomId, sessionId: client.sessionId, name: player.name, sprite: player.sprite },
			'player joined',
		);
	}

	onLeave(client: Client): void {
		this.state.players.delete(client.sessionId);
		this.inputs.delete(client.sessionId);
		logger.info({ roomId: this.roomId, sessionId: client.sessionId }, 'player left');
	}

	onDispose(): void {
		logger.info({ roomId: this.roomId }, 'dungeon room disposed');
	}

	private handleMessage(client: Client, msg: ClientMessage): void {
		const input = this.inputs.get(client.sessionId);
		if (!input) return;
		switch (msg.type) {
			case 'move':
				input.direction = msg.direction;
				break;
			case 'stop':
				input.direction = null;
				break;
			case 'attack':
				this.handleAttack(client);
				break;
			case 'ping':
				client.send('pong', { t: msg.t });
				break;
		}
	}

	private handleAttack(client: Client): void {
		const attacker = this.state.players.get(client.sessionId);
		if (!attacker) return;
		if (attacker.hp <= 0) return;
		const result = resolveAttack(this.state, attacker, Date.now());
		for (const event of result.events) {
			this.broadcast(event.type, event);
		}
		if (result.performed && allEnemiesDefeated(this.state) && !this.floorClearing) {
			this.floorClearing = true;
			const currentFloor = this.state.floor;
			this.broadcast('floorCleared', { type: 'floorCleared', floor: currentFloor });
			logger.info({ roomId: this.roomId, floor: currentFloor }, 'floor cleared');
			this.clock.setTimeout(() => {
				this.advanceFloor();
			}, FLOOR_CLEAR_DELAY_MS);
		}
	}

	private advanceFloor(): void {
		this.state.floor++;
		const seed = Date.now().toString(36);
		this.state.seed = seed;
		this.rng = seedrandom(seed);

		this.map = generateDungeon({ seed });
		this.state.width = this.map.width;
		this.state.height = this.map.height;

		this.state.tiles.clear();
		for (let y = 0; y < this.map.height; y++) {
			for (let x = 0; x < this.map.width; x++) {
				this.state.tiles.push(this.map.tiles[y][x]);
			}
		}

		this.state.enemies.clear();
		this.spawnFloorEnemies();
		this.state.powerups.clear();
		this.spawnFloorPowerups();

		for (const [sessionId, player] of this.state.players) {
			const spawn = this.findSpawnTile();
			player.tileX = spawn.x;
			player.tileY = spawn.y;
			player.x = spawn.x * TILE_SIZE;
			player.y = spawn.y * TILE_SIZE;
			player.attackReadyAt = 0;
			player.hp = player.maxHp;
			const input = this.inputs.get(sessionId);
			if (input) {
				input.direction = null;
				input.moveCooldownMs = 0;
			}
		}

		this.floorClearing = false;
		logger.info({ roomId: this.roomId, floor: this.state.floor, seed }, 'advanced to new floor');
	}

	private spawnFloorEnemies(): void {
		const themeKey = (this.state.theme as DungeonThemeKey) || DEFAULT_DUNGEON_THEME;
		const theme = DUNGEON_THEMES[themeKey] ?? DUNGEON_THEMES[DEFAULT_DUNGEON_THEME];
		const spriteKey = theme.enemySprite;
		const floor = this.state.floor;
		const baseHp = enemyHpForFloor(floor);
		const baseDamage = enemyDamageForFloor(floor);
		const baseStep = enemyStepIntervalForFloor(floor);

		if (isBossFloor(floor)) {
			this.spawnBossFloor(spriteKey, floor, baseHp, baseDamage, baseStep);
			return;
		}

		const count = enemyCountForFloor(floor);
		const spots = this.findSpawnSpots(count);

		// First spot is the timid (flee-and-only-attack-when-cornered) enemy near the
		// map center, mirroring the original demo behavior.
		const cx = Math.floor(this.map.width / 2);
		const cy = Math.floor(this.map.height / 2);
		const timidSpot = this.findFloorTileNear({ x: cx, y: cy }) ?? spots[0];
		const timidHp = Math.max(10, Math.floor(baseHp * 0.6));
		this.spawnEnemy({
			id: 'timid',
			spriteKey,
			spot: timidSpot,
			hp: timidHp,
			damage: baseDamage,
			stepIntervalMs: baseStep,
			behavior: 'timid',
		});

		// Remaining spawns are aggressive chasers placed around the map.
		let placed = 0;
		for (const spot of spots) {
			if (spot.x === timidSpot.x && spot.y === timidSpot.y) continue;
			this.spawnEnemy({
				id: `enemy-${placed}`,
				spriteKey,
				spot,
				hp: baseHp,
				damage: baseDamage,
				stepIntervalMs: baseStep,
				behavior: 'aggressive',
			});
			placed++;
			if (placed >= count - 1) break;
		}

		logger.info(
			{
				roomId: this.roomId,
				floor,
				theme: themeKey,
				sprite: spriteKey,
				count: this.state.enemies.size,
				baseHp,
				baseDamage,
				baseStep,
			},
			'enemies spawned',
		);
	}

	private spawnBossFloor(
		spriteKey: string,
		floor: number,
		baseHp: number,
		baseDamage: number,
		baseStep: number,
	): void {
		const bossSpot = this.findFloorTileFar({ x: 1, y: 1 }) ?? this.findFloorTile() ?? { x: 1, y: 1 };
		const baseName = ENEMY_DISPLAY_NAMES[spriteKey as keyof typeof ENEMY_DISPLAY_NAMES] ?? spriteKey;
		const bossHp = baseHp * BOSS_HP_MULTIPLIER;
		const bossDamage = baseDamage * BOSS_DAMAGE_MULTIPLIER;

		const boss = new Enemy();
		boss.id = 'boss';
		boss.name = `Dread ${baseName}`;
		boss.tileX = bossSpot.x;
		boss.tileY = bossSpot.y;
		boss.hp = bossHp;
		boss.maxHp = bossHp;
		boss.alive = true;
		boss.sprite = spriteKey;
		boss.behavior = 'aggressive';
		boss.damage = bossDamage;
		boss.stepIntervalMs = BOSS_STEP_INTERVAL_MS;
		boss.isBoss = true;
		boss.scale = BOSS_SPRITE_SCALE;
		this.state.enemies.set(boss.id, boss);

		// A handful of minions to make the room feel deadly.
		const minionSpots = this.findSpawnSpots(BOSS_MINION_COUNT + 1);
		let minionsPlaced = 0;
		for (const spot of minionSpots) {
			if (spot.x === bossSpot.x && spot.y === bossSpot.y) continue;
			this.spawnEnemy({
				id: `minion-${minionsPlaced}`,
				spriteKey,
				spot,
				hp: Math.max(10, Math.floor(baseHp * 0.75)),
				damage: baseDamage,
				stepIntervalMs: baseStep,
				behavior: 'aggressive',
			});
			minionsPlaced++;
			if (minionsPlaced >= BOSS_MINION_COUNT) break;
		}

		logger.info(
			{
				roomId: this.roomId,
				floor,
				sprite: spriteKey,
				bossHp,
				bossDamage,
				minions: minionsPlaced,
			},
			'BOSS floor spawned',
		);
	}

	private spawnEnemy(opts: {
		id: string;
		spriteKey: string;
		spot: { x: number; y: number };
		hp: number;
		damage: number;
		stepIntervalMs: number;
		behavior: 'aggressive' | 'timid';
	}): void {
		const enemy = new Enemy();
		enemy.id = opts.id;
		enemy.name = ENEMY_DISPLAY_NAMES[opts.spriteKey as keyof typeof ENEMY_DISPLAY_NAMES] ?? opts.spriteKey;
		enemy.tileX = opts.spot.x;
		enemy.tileY = opts.spot.y;
		enemy.hp = opts.hp;
		enemy.maxHp = opts.hp;
		enemy.alive = true;
		enemy.sprite = opts.spriteKey;
		enemy.behavior = opts.behavior;
		enemy.damage = opts.damage;
		enemy.stepIntervalMs = opts.stepIntervalMs;
		enemy.isBoss = false;
		enemy.scale = 1;
		this.state.enemies.set(opts.id, enemy);
	}

	/**
	 * Collect up to `count` walkable, unoccupied tiles spread across the map,
	 * sorted by distance from the top-left player spawn cluster (descending) so
	 * enemies don't all spawn on top of the player.
	 */
	private findSpawnSpots(count: number): { x: number; y: number }[] {
		const candidates: { x: number; y: number; score: number }[] = [];
		for (let y = 1; y < this.map.height - 1; y++) {
			for (let x = 1; x < this.map.width - 1; x++) {
				if (!isWalkable(this.map, x, y)) continue;
				if (this.tileOccupied(x, y, '')) continue;
				// Bias score: prefer tiles further from (1,1) (player spawn corner)
				// with a small deterministic jitter so layouts feel varied.
				const dist = Math.max(Math.abs(x - 1), Math.abs(y - 1));
				const jitter = ((x * 73856093) ^ (y * 19349663)) & 0xff;
				candidates.push({ x, y, score: dist * 100 + (jitter % 100) });
			}
		}
		candidates.sort((a, b) => b.score - a.score);
		const out: { x: number; y: number }[] = [];
		const minSep = 3;
		for (const c of candidates) {
			if (out.length >= count) break;
			let ok = true;
			for (const o of out) {
				if (Math.max(Math.abs(o.x - c.x), Math.abs(o.y - c.y)) < minSep) {
					ok = false;
					break;
				}
			}
			if (ok) out.push({ x: c.x, y: c.y });
		}
		// If the separation filter starved us, top up with whatever is left.
		if (out.length < count) {
			for (const c of candidates) {
				if (out.length >= count) break;
				if (out.some((o) => o.x === c.x && o.y === c.y)) continue;
				out.push({ x: c.x, y: c.y });
			}
		}
		return out;
	}

	/**
	 * Scatter a handful of consumable power-ups across walkable tiles each
	 * floor. Sitrus Berries are the common pickup; Rare Candies are the rare
	 * permanent-stat reward.
	 */
	private spawnFloorPowerups(): void {
		const spots: { x: number; y: number }[] = [];
		const wantBerries = SITRUS_BERRY_PER_FLOOR;
		const wantCandy = this.rng() < RARE_CANDY_SPAWN_CHANCE ? 1 : 0;
		const total = wantBerries + wantCandy;

		// Collect candidate tiles: walkable, currently unoccupied by enemies/players/powerups.
		const candidates: { x: number; y: number }[] = [];
		for (let y = 1; y < this.map.height - 1; y++) {
			for (let x = 1; x < this.map.width - 1; x++) {
				if (!isWalkable(this.map, x, y)) continue;
				if (this.tileOccupied(x, y, '')) continue;
				if (this.powerupAt(x, y)) continue;
				candidates.push({ x, y });
			}
		}
		// Fisher-Yates style shuffle using the seeded RNG, take first `total`.
		for (let i = candidates.length - 1; i > 0 && spots.length < total; i--) {
			const j = Math.floor(this.rng() * (i + 1));
			[candidates[i], candidates[j]] = [candidates[j], candidates[i]];
		}
		for (let i = 0; i < total && i < candidates.length; i++) {
			spots.push(candidates[i]);
		}

		let idx = 0;
		for (let i = 0; i < wantBerries && idx < spots.length; i++, idx++) {
			this.spawnPowerupAt('sitrusBerry', spots[idx]);
		}
		for (let i = 0; i < wantCandy && idx < spots.length; i++, idx++) {
			this.spawnPowerupAt('rareCandy', spots[idx]);
		}

		logger.info(
			{
				roomId: this.roomId,
				floor: this.state.floor,
				berries: wantBerries,
				candy: wantCandy,
				placed: idx,
			},
			'powerups spawned',
		);
	}

	private spawnPowerupAt(kind: PowerupKind, spot: { x: number; y: number }): void {
		const id = `pw-${++this.powerupSeq}`;
		const pw = new Powerup();
		pw.id = id;
		pw.kind = kind;
		pw.tileX = spot.x;
		pw.tileY = spot.y;
		this.state.powerups.set(id, pw);
	}

	private powerupAt(x: number, y: number): Powerup | null {
		for (const pw of this.state.powerups.values()) {
			if (pw.tileX === x && pw.tileY === y) return pw;
		}
		return null;
	}

	/**
	 * Apply pickup for the player's current tile, if any. Emits a
	 * `powerupCollected` event for client-side feedback and removes the
	 * powerup from state. Buffs persist on the Player schema across floors.
	 */
	private tryPickupPowerup(player: Player): void {
		const pw = this.powerupAt(player.tileX, player.tileY);
		if (!pw) return;

		switch (pw.kind as PowerupKind) {
			case 'rareCandy':
				player.bonusMaxHp += RARE_CANDY_BONUS_MAX_HP;
				player.bonusDamage += RARE_CANDY_BONUS_DAMAGE;
				player.maxHp += RARE_CANDY_BONUS_MAX_HP;
				// Heal proportional to the new max so the candy also feels rewarding.
				player.hp = Math.min(player.maxHp, player.hp + RARE_CANDY_BONUS_MAX_HP);
				player.candyCount += 1;
				break;
			case 'sitrusBerry':
				player.hp = player.maxHp;
				break;
		}

		this.broadcast('powerupCollected', {
			type: 'powerupCollected',
			sessionId: player.sessionId,
			powerupId: pw.id,
			kind: pw.kind,
			tileX: pw.tileX,
			tileY: pw.tileY,
		});
		this.state.powerups.delete(pw.id);
		logger.info(
			{ roomId: this.roomId, sessionId: player.sessionId, kind: pw.kind, floor: this.state.floor },
			'powerup picked up',
		);
	}

	private findFloorTileFar(from: { x: number; y: number }): { x: number; y: number } | null {
		// Pick the walkable, unoccupied tile with the largest distance from `from`.
		// Players spawn from the top-left scan order, so we score with Chebyshev
		// distance from `from` plus a small bias toward the bottom-right of the
		// map. That keeps the aggressive enemy away from both the timid spawn
		// (center) AND the player spawn cluster (top-left).
		let best: { x: number; y: number } | null = null;
		let bestScore = -Infinity;
		for (let y = 1; y < this.map.height - 1; y++) {
			for (let x = 1; x < this.map.width - 1; x++) {
				if (!isWalkable(this.map, x, y)) continue;
				if (x === from.x && y === from.y) continue;
				if (this.tileOccupied(x, y, '')) continue;
				const cheb = Math.max(Math.abs(x - from.x), Math.abs(y - from.y));
				// Bias: corners closer to (width-1, height-1) win ties.
				const bias = (x + y) / (this.map.width + this.map.height);
				const score = cheb + bias;
				if (score > bestScore) {
					bestScore = score;
					best = { x, y };
				}
			}
		}
		return best;
	}

	private findFloorTile(): { x: number; y: number } | null {
		for (let y = 1; y < this.map.height - 1; y++) {
			for (let x = 1; x < this.map.width - 1; x++) {
				if (isWalkable(this.map, x, y)) return { x, y };
			}
		}
		return null;
	}

	/**
	 * Find the walkable, unoccupied tile with the smallest Chebyshev distance
	 * from `from`. Used so the timid enemy spawns near the map center even when
	 * the exact center tile is a wall.
	 */
	private findFloorTileNear(from: { x: number; y: number }): { x: number; y: number } | null {
		let best: { x: number; y: number } | null = null;
		let bestDist = Infinity;
		for (let y = 1; y < this.map.height - 1; y++) {
			for (let x = 1; x < this.map.width - 1; x++) {
				if (!isWalkable(this.map, x, y)) continue;
				if (this.tileOccupied(x, y, '')) continue;
				const d = Math.max(Math.abs(x - from.x), Math.abs(y - from.y));
				if (d < bestDist) {
					bestDist = d;
					best = { x, y };
					if (d === 0) return best;
				}
			}
		}
		return best;
	}

	private update(dt: number): void {
		this.state.tick++;
		for (const [sessionId, player] of this.state.players) {
			const input = this.inputs.get(sessionId);
			if (!input) continue;
			input.moveCooldownMs = Math.max(0, input.moveCooldownMs - dt);
			if (player.hp <= 0) continue;
			if (input.direction && input.moveCooldownMs === 0) {
				const [dx, dy] = directionDelta(input.direction);
				const nx = player.tileX + dx;
				const ny = player.tileY + dy;
				player.direction = input.direction;
				if (isWalkable(this.map, nx, ny) && !this.tileOccupied(nx, ny, sessionId)) {
					player.tileX = nx;
					player.tileY = ny;
					player.x = nx * TILE_SIZE;
					player.y = ny * TILE_SIZE;
					input.moveCooldownMs = STEP_INTERVAL_MS;
					this.tryPickupPowerup(player);
				}
			}
		}

		if (!this.state.gameOver && !this.floorClearing) {
			const aiResult = tickEnemyAI(this.state, this.map, Date.now());
			for (const event of aiResult.events) {
				this.broadcast(event.type, event);
			}
			if (aiResult.allPlayersDead && !this.state.gameOver) {
				this.state.gameOver = true;
				this.broadcast('gameOver', { type: 'gameOver', winners: [] });
				logger.info({ roomId: this.roomId, floor: this.state.floor }, 'all players defeated');
			}
		}
	}

	private tileOccupied(x: number, y: number, exceptSessionId: string): boolean {
		for (const [sid, p] of this.state.players) {
			if (sid === exceptSessionId) continue;
			if (p.tileX === x && p.tileY === y) return true;
		}
		for (const enemy of this.state.enemies.values()) {
			if (enemy.alive && enemy.tileX === x && enemy.tileY === y) return true;
		}
		return false;
	}

	private findSpawnTile(): { x: number; y: number } {
		for (let y = 1; y < this.map.height - 1; y++) {
			for (let x = 1; x < this.map.width - 1; x++) {
				if (isWalkable(this.map, x, y) && !this.tileOccupied(x, y, '')) {
					return { x, y };
				}
			}
		}
		return { x: 1, y: 1 };
	}
}

function directionDelta(d: Direction): [number, number] {
	switch (d) {
		case 'up':
			return [0, -1];
		case 'down':
			return [0, 1];
		case 'left':
			return [-1, 0];
		case 'right':
			return [1, 0];
	}
}

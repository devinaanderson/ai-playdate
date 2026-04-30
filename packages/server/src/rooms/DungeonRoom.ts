import { Room, Client } from '@colyseus/core';
import seedrandom from 'seedrandom';
import {
	isWalkable,
	TILE_SIZE,
	TICK_MS,
	MAX_PLAYERS,
	PLAYER_SPRITE_KEYS,
	DUNGEON_THEME_KEYS,
	DUNGEON_THEMES,
	DEFAULT_DUNGEON_THEME,
	ENEMY_DISPLAY_NAMES,
	ENEMY_MAX_HP,
	FLOOR_CLEAR_DELAY_MS,
	ENEMY_HP_SCALE_PER_FLOOR,
	type DungeonThemeKey,
	type ClientMessage,
	type Direction,
	type TileMapData,
} from '@ai-playdate/shared';
import { DungeonState } from './schema/DungeonState.js';
import { Player } from './schema/Player.js';
import { Enemy } from './schema/Enemy.js';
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
	maxClients = MAX_PLAYERS;
	state = new DungeonState();

	private map!: TileMapData;
	private inputs = new Map<string, PlayerInput>();
	private rng!: seedrandom.PRNG;
	private floorClearing = false;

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

		this.spawnDemoEnemy();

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
		const chosenSprite = options.sprite && PLAYER_SPRITE_KEYS.includes(options.sprite as any)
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
		this.spawnDemoEnemy();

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

	private spawnDemoEnemy(): void {
		const cx = Math.floor(this.map.width / 2);
		const cy = Math.floor(this.map.height / 2);
		let spot = { x: cx, y: cy };
		if (!isWalkable(this.map, spot.x, spot.y)) {
			spot = this.findFloorTile() ?? spot;
		}
		const scaledHp = ENEMY_MAX_HP + (this.state.floor - 1) * ENEMY_HP_SCALE_PER_FLOOR;
		const themeKey = (this.state.theme as DungeonThemeKey) || DEFAULT_DUNGEON_THEME;
		const theme = DUNGEON_THEMES[themeKey] ?? DUNGEON_THEMES[DEFAULT_DUNGEON_THEME];
		const spriteKey = theme.enemySprite;
		const enemy = new Enemy();
		enemy.id = 'boss';
		enemy.name = ENEMY_DISPLAY_NAMES[spriteKey];
		enemy.tileX = spot.x;
		enemy.tileY = spot.y;
		enemy.hp = scaledHp;
		enemy.maxHp = scaledHp;
		enemy.alive = true;
		enemy.sprite = spriteKey;
		this.state.enemies.set(enemy.id, enemy);
		logger.info(
			{
				roomId: this.roomId,
				x: enemy.tileX,
				y: enemy.tileY,
				hp: scaledHp,
				floor: this.state.floor,
				theme: themeKey,
				sprite: spriteKey,
			},
			'enemy spawned',
		);
	}

	private findFloorTile(): { x: number; y: number } | null {
		for (let y = 1; y < this.map.height - 1; y++) {
			for (let x = 1; x < this.map.width - 1; x++) {
				if (isWalkable(this.map, x, y)) return { x, y };
			}
		}
		return null;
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

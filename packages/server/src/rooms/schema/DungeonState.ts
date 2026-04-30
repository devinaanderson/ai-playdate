import { Schema, MapSchema, ArraySchema, type } from '@colyseus/schema';
import { DEFAULT_DUNGEON_THEME } from '@ai-playdate/shared';
import { Player } from './Player.js';
import { Enemy } from './Enemy.js';
import { Powerup } from './Powerup.js';

export class DungeonState extends Schema {
	@type('number') width = 0;
	@type('number') height = 0;
	/** Flattened tile array of length width*height. */
	@type(['number']) tiles = new ArraySchema<number>();
	@type({ map: Player }) players = new MapSchema<Player>();
	@type({ map: Enemy }) enemies = new MapSchema<Enemy>();
	@type({ map: Powerup }) powerups = new MapSchema<Powerup>();
	@type('number') tick = 0;
	/** Seed used for dungeon generation (enables reproducible debugging). */
	@type('string') seed = '';
	/** True once all enemies are defeated. */
	@type('boolean') gameOver = false;
	/** Current dungeon floor (increments on floor clear). */
	@type('number') floor = 1;
	/**
	 * Biome theme for this run. Picked on room create from DUNGEON_THEME_KEYS
	 * and held constant across all floors so the dungeon's visual identity
	 * stays consistent from start to finish.
	 */
	@type('string') theme: string = DEFAULT_DUNGEON_THEME;
	/** 4-digit numeric room code for player-friendly sharing. */
	@type('string') roomCode = '';
}

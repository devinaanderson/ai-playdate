/**
 * Dungeon biome themes.
 *
 * Each theme is a palette used by the client to colorize tiles, accents, and
 * the canvas background. The server picks one theme per room (using its
 * seeded RNG) and keeps it constant across all floors of that run, so the
 * visual identity of a dungeon stays consistent from start to finish.
 *
 * Hex strings are CSS colors (used directly by Phaser via `Phaser.Display.Color.HexStringToColor`).
 */
import type { EnemySpriteKey } from './sprites.js';

export const DUNGEON_THEME_KEYS = ['forest', 'cave', 'volcano', 'ice'] as const;
export type DungeonThemeKey = (typeof DUNGEON_THEME_KEYS)[number];

export interface DungeonTheme {
	key: DungeonThemeKey;
	displayName: string;
	/** Hex color for the canvas backdrop (visible behind/around the map). */
	background: string;
	/** Floor tile base color. */
	floor: string;
	/** Subtle alt floor tone, applied to ~25% of floor tiles for variety. */
	floorAlt: string;
	/** Tiny speck color sprinkled on a small fraction of floor tiles. */
	floorSpeck: string;
	/** Wall tile base color. */
	wall: string;
	/** Wall top/highlight color (drawn as a 1-tile-tall band on top of walls). */
	wallTop: string;
	/** Grid line color between tiles. */
	grid: string;
	/** Enemy sprite key spawned in dungeons of this biome. */
	enemySprite: EnemySpriteKey;
}

export const DUNGEON_THEMES: Record<DungeonThemeKey, DungeonTheme> = {
	forest: {
		key: 'forest',
		displayName: 'Tiny Woods',
		background: '#0d1f10',
		floor: '#3a6b3a',
		floorAlt: '#456f44',
		floorSpeck: '#7ec45c',
		wall: '#1f3a1c',
		wallTop: '#2f5a2c',
		grid: '#0a1a0a',
		enemySprite: 'rattata',
	},
	cave: {
		key: 'cave',
		displayName: 'Stony Cave',
		background: '#0e0e12',
		floor: '#4a4a52',
		floorAlt: '#54545c',
		floorSpeck: '#8a8a92',
		wall: '#26262c',
		wallTop: '#3a3a42',
		grid: '#1a1a1f',
		enemySprite: 'zubat',
	},
	volcano: {
		key: 'volcano',
		displayName: 'Magma Cavern',
		background: '#1a0808',
		floor: '#5a2418',
		floorAlt: '#6e2c1c',
		floorSpeck: '#ff7a18',
		wall: '#2a0e08',
		wallTop: '#7a1f10',
		grid: '#150404',
		enemySprite: 'geodude',
	},
	ice: {
		key: 'ice',
		displayName: 'Frosty Forest',
		background: '#0a1622',
		floor: '#a8cfe8',
		floorAlt: '#b8dbf0',
		floorSpeck: '#ffffff',
		wall: '#3f6a90',
		wallTop: '#6ea0c5',
		grid: '#1b3550',
		enemySprite: 'spheal',
	},
};

export const DEFAULT_DUNGEON_THEME: DungeonThemeKey = 'forest';

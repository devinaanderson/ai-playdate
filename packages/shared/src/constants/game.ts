/** Tile size in pixels (sprite resolution per tile). */
export const TILE_SIZE = 32;

/** Server simulation tick rate (Hz). */
export const TICK_RATE = 20;

/** Milliseconds per tick. */
export const TICK_MS = 1000 / TICK_RATE;

/** Default Colyseus server port. */
export const SERVER_PORT = 2567;

/** Room name registered with the Colyseus matchmaker. */
export const DUNGEON_ROOM_NAME = 'dungeon';

/** Player movement speed in tiles per second. */
export const PLAYER_SPEED_TILES_PER_SEC = 4;

/** Maximum players per dungeon room (demo). */
export const MAX_PLAYERS = 4;

/** Player max HP (demo). */
export const PLAYER_MAX_HP = 100;

/** Enemy starting HP for the demo boss. */
export const ENEMY_MAX_HP = 50;

/** Damage dealt by the basic attack ability. */
export const ATTACK_DAMAGE = 10;

/** Cooldown for the basic attack ability (ms). */
export const ATTACK_COOLDOWN_MS = 600;

/** Maximum range (in tiles, Chebyshev distance) for the basic attack. */
export const ATTACK_RANGE_TILES = 3;

/** Delay (ms) between floor-cleared broadcast and advancing to the next floor. */
export const FLOOR_CLEAR_DELAY_MS = 3000;

/** Extra HP added to each enemy per floor beyond floor 1. */
export const ENEMY_HP_SCALE_PER_FLOOR = 10;

/** Milliseconds between enemy AI movement steps. */
export const ENEMY_STEP_INTERVAL_MS = 320;

/** Damage dealt by an enemy basic attack. */
export const ENEMY_ATTACK_DAMAGE = 5;

/** Cooldown between enemy basic attacks (ms). */
export const ENEMY_ATTACK_COOLDOWN_MS = 900;

/** Range (Chebyshev tile distance) within which enemies will attack. */
export const ENEMY_ATTACK_RANGE_TILES = 1;

/** Range (Chebyshev tile distance) within which an enemy will pursue a player. */
export const ENEMY_AGGRO_RANGE_TILES = 8;

// ---------------------------------------------------------------------------
// Power-ups
// ---------------------------------------------------------------------------

/** Power-up identifiers (also used as sprite/texture keys on the client). */
export const POWERUP_KINDS = ['rareCandy', 'sitrusBerry'] as const;
export type PowerupKind = (typeof POWERUP_KINDS)[number];

/** Display names used in pickup notifications and tooltips. */
export const POWERUP_DISPLAY_NAMES: Record<PowerupKind, string> = {
	rareCandy: 'Rare Candy',
	sitrusBerry: 'Sitrus Berry',
};

/** Number of Sitrus Berries to spawn per floor. */
export const SITRUS_BERRY_PER_FLOOR = 2;

/** Probability (0..1) that a Rare Candy spawns on a given floor. */
export const RARE_CANDY_SPAWN_CHANCE = 0.5;

/** Permanent bonus max HP granted by a Rare Candy. */
export const RARE_CANDY_BONUS_MAX_HP = 15;

/** Permanent bonus attack damage granted by a Rare Candy. */
export const RARE_CANDY_BONUS_DAMAGE = 2;

// ---------------------------------------------------------------------------
// Difficulty scaling
// ---------------------------------------------------------------------------

/** Boss appears every Nth floor (e.g. 5, 10, 15...). */
export const BOSS_FLOOR_INTERVAL = 5;

/** Base number of enemies on floor 1 (excluding the timid one). */
export const ENEMY_COUNT_BASE = 2;

/** Hard cap on enemy count per floor regardless of depth. */
export const ENEMY_COUNT_MAX = 8;

/** Extra damage added to each enemy attack per floor beyond floor 1. */
export const ENEMY_DAMAGE_SCALE_PER_FLOOR = 1;

/** Milliseconds shaved off the enemy step interval per floor beyond floor 1. */
export const ENEMY_SPEED_SCALE_PER_FLOOR = 18;

/** Floor on which enemies reach their fastest step interval. */
export const ENEMY_MIN_STEP_INTERVAL_MS = 140;

/** Boss HP multiplier applied on top of the per-floor scaled HP. */
export const BOSS_HP_MULTIPLIER = 8;

/** Boss damage multiplier applied on top of the per-floor scaled damage. */
export const BOSS_DAMAGE_MULTIPLIER = 2;

/** Boss visual scale (clients render at scale * normal size). */
export const BOSS_SPRITE_SCALE = 2;

/** Boss step interval (ms) — chunky and deliberate but unstoppable. */
export const BOSS_STEP_INTERVAL_MS = 260;

/** Number of minions that spawn alongside the boss. */
export const BOSS_MINION_COUNT = 2;

/** Returns true if the given (1-based) floor is a boss floor. */
export function isBossFloor(floor: number): boolean {
	return floor > 0 && floor % BOSS_FLOOR_INTERVAL === 0;
}

/** Number of regular enemies to spawn on a non-boss floor. */
export function enemyCountForFloor(floor: number): number {
	return Math.min(ENEMY_COUNT_MAX, ENEMY_COUNT_BASE + Math.max(0, floor - 1));
}

/** Per-enemy HP for a given floor (boss floors not included). */
export function enemyHpForFloor(floor: number): number {
	return ENEMY_MAX_HP + Math.max(0, floor - 1) * ENEMY_HP_SCALE_PER_FLOOR;
}

/** Per-enemy attack damage for a given floor. */
export function enemyDamageForFloor(floor: number): number {
	return ENEMY_ATTACK_DAMAGE + Math.max(0, floor - 1) * ENEMY_DAMAGE_SCALE_PER_FLOOR;
}

/** Per-enemy step interval (ms) for a given floor — smaller = faster. */
export function enemyStepIntervalForFloor(floor: number): number {
	const scaled = ENEMY_STEP_INTERVAL_MS - Math.max(0, floor - 1) * ENEMY_SPEED_SCALE_PER_FLOOR;
	return Math.max(ENEMY_MIN_STEP_INTERVAL_MS, scaled);
}

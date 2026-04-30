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

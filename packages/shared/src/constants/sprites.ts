/**
 * Player & enemy pixel-art sprite catalogue.
 *
 * The server randomly selects one of the player keys when a player joins.
 * The client owns the actual pixel-art bitmap data and generates textures
 * keyed by these identifiers in its BootScene.
 */
export const PLAYER_SPRITE_KEYS = ['pikachu', 'charmander', 'bulbasaur', 'squirtle'] as const;

export type PlayerSpriteKey = (typeof PLAYER_SPRITE_KEYS)[number];

export const DEFAULT_PLAYER_SPRITE: PlayerSpriteKey = 'pikachu';

export const ENEMY_SPRITE_KEYS = ['rattata', 'zubat', 'geodude', 'spheal'] as const;
export type EnemySpriteKey = (typeof ENEMY_SPRITE_KEYS)[number];
export const DEFAULT_ENEMY_SPRITE: EnemySpriteKey = 'rattata';

/** Display name shown in the HUD / damage feed for each enemy sprite. */
export const ENEMY_DISPLAY_NAMES: Record<EnemySpriteKey, string> = {
	rattata: 'Rattata',
	zubat: 'Zubat',
	geodude: 'Geodude',
	spheal: 'Spheal',
};

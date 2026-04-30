import { Schema, type } from '@colyseus/schema';
import { DEFAULT_PLAYER_SPRITE, PLAYER_MAX_HP } from '@ai-playdate/shared';

export class Player extends Schema {
	@type('string') sessionId = '';
	@type('string') name = '';
	/** Tile coordinates (server-authoritative). */
	@type('number') tileX = 0;
	@type('number') tileY = 0;
	/** Smoothed pixel position for rendering interpolation. */
	@type('number') x = 0;
	@type('number') y = 0;
	@type('string') direction: 'up' | 'down' | 'left' | 'right' = 'down';
	/** Pixel-art sprite key (one of PLAYER_SPRITE_KEYS). Assigned by the server on join. */
	@type('string') sprite: string = DEFAULT_PLAYER_SPRITE;
	/** Current HP. Demo: never decreases (no enemy damage yet). */
	@type('number') hp: number = PLAYER_MAX_HP;
	@type('number') maxHp: number = PLAYER_MAX_HP;
	/** Server timestamp (ms) when the attack ability is next usable. */
	@type('number') attackReadyAt: number = 0;
	/** Permanent +damage from collected Rare Candies (persists across floors). */
	@type('number') bonusDamage: number = 0;
	/** Permanent +max HP from collected Rare Candies (persists across floors). */
	@type('number') bonusMaxHp: number = 0;
	/** Number of Rare Candies this player has collected this run. */
	@type('number') candyCount: number = 0;
}

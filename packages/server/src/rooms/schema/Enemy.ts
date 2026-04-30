import { Schema, type } from '@colyseus/schema';
import { DEFAULT_ENEMY_SPRITE, ENEMY_ATTACK_DAMAGE, ENEMY_MAX_HP, ENEMY_STEP_INTERVAL_MS } from '@ai-playdate/shared';

export type EnemyBehavior = 'aggressive' | 'timid';

export class Enemy extends Schema {
	@type('string') id = '';
	@type('string') name = 'Rattata';
	@type('number') tileX = 0;
	@type('number') tileY = 0;
	@type('number') hp: number = ENEMY_MAX_HP;
	@type('number') maxHp: number = ENEMY_MAX_HP;
	/** When false, the client should hide the enemy (combat over). */
	@type('boolean') alive: boolean = true;
	/** Pixel-art sprite key (one of ENEMY_SPRITE_KEYS). */
	@type('string') sprite: string = DEFAULT_ENEMY_SPRITE;
	/** AI behavior profile: 'aggressive' chases & attacks, 'timid' flees & only attacks if cornered. */
	@type('string') behavior: EnemyBehavior = 'aggressive';
	/** Server timestamp (ms) when this enemy may take its next AI step. */
	@type('number') nextMoveAt: number = 0;
	/** Server timestamp (ms) when this enemy may attack again. */
	@type('number') attackReadyAt: number = 0;
	/** Damage dealt per basic attack (scales with floor). */
	@type('number') damage: number = ENEMY_ATTACK_DAMAGE;
	/** Milliseconds between movement steps (scales with floor). */
	@type('number') stepIntervalMs: number = ENEMY_STEP_INTERVAL_MS;
	/** Boss flag — clients render bigger and HUD highlights this enemy. */
	@type('boolean') isBoss: boolean = false;
	/** Visual scale multiplier — bosses render larger than normal enemies. */
	@type('number') scale: number = 1;
}

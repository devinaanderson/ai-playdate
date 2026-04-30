import { Schema, type } from '@colyseus/schema';
import type { PowerupKind } from '@ai-playdate/shared';

/**
 * A consumable item lying on a dungeon tile. Picked up by walking onto it.
 *  - rareCandy: permanent +max HP and +attack damage.
 *  - sitrusBerry: heals current HP back to full.
 */
export class Powerup extends Schema {
	@type('string') id = '';
	@type('string') kind: PowerupKind = 'sitrusBerry';
	@type('number') tileX = 0;
	@type('number') tileY = 0;
}

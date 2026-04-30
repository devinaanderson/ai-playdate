import Phaser from 'phaser';
import type { PowerupKind } from '@ai-playdate/shared';
import { SPRITE_PIXEL_SIZE } from './playerSprites.js';

interface PixelSprite {
	palette: Record<string, string>;
	rows: string[];
}

// ---------------------------------------------------------------------------
// Sitrus Berry — round, golden-orange berry with a green leaf and stem.
// ---------------------------------------------------------------------------
const SITRUS_BERRY: PixelSprite = {
	palette: {
		'.': '',
		o: '#3a1d05',
		s: '#1f3a14', // stem dark
		l: '#3fa14a', // leaf base
		L: '#7ed25a', // leaf highlight
		y: '#f7b733', // berry main
		Y: '#ffd86b', // berry highlight
		r: '#c75a14', // berry shadow
		w: '#ffffff', // shine
	},
	rows: [
		'................',
		'.......os.......',
		'......osLs......',
		'.....oLLLLso....',
		'....oLLLLLLso...',
		'....oslLLLLso...',
		'.....osssoo.....',
		'....oyyyYYyo....',
		'...oyYYwYYyyo...',
		'..oyYwwwYYyyro..',
		'..oyYYYYyyyrro..',
		'..oyyyyyyyrrro..',
		'..oyyyyyyrrrro..',
		'...orrrrrrrro...',
		'....oorrrroo....',
		'......oooo......',
	],
};

// ---------------------------------------------------------------------------
// Rare Candy — small wrapped candy. Pink center with twisted yellow ends.
// ---------------------------------------------------------------------------
const RARE_CANDY: PixelSprite = {
	palette: {
		'.': '',
		o: '#2a0a14',
		y: '#f6d34a', // wrapper yellow
		Y: '#fff09a', // wrapper highlight
		s: '#9a7a1a', // wrapper shade
		p: '#ff5fa1', // candy pink
		P: '#ffb3d4', // candy highlight
		r: '#c2206f', // candy shade
		w: '#ffffff', // sparkle
	},
	rows: [
		'................',
		'................',
		'.....oooooo.....',
		'....oyYyyYyo....',
		'.ooooyyyyyyoooo.',
		'oysyooyyyyooysyo',
		'oyysyoppppoysyyo',
		'oYysyopPPpoysyYo',
		'oyysyopPwPoysyyo',
		'oyysyopppproysyo',
		'oysyooppprrooyso',
		'.ooooyyyyyyoooo.',
		'....oyYyyYyo....',
		'.....oooooo.....',
		'................',
		'................',
	],
};

const POWERUP_SPRITES: Record<PowerupKind, PixelSprite> = {
	sitrusBerry: SITRUS_BERRY,
	rareCandy: RARE_CANDY,
};

/** Texture key used by Phaser for a given powerup kind. */
export function powerupTextureKey(kind: PowerupKind | string): string {
	return `powerup-${kind}`;
}

/** Generate Phaser textures for every powerup kind. Idempotent. */
export function generatePowerupSpriteTextures(scene: Phaser.Scene): void {
	for (const [kind, sprite] of Object.entries(POWERUP_SPRITES) as [PowerupKind, PixelSprite][]) {
		const key = powerupTextureKey(kind);
		if (scene.textures.exists(key)) continue;
		const tex = scene.textures.createCanvas(key, SPRITE_PIXEL_SIZE, SPRITE_PIXEL_SIZE);
		if (!tex) continue;
		const ctx = tex.getContext();
		ctx.clearRect(0, 0, SPRITE_PIXEL_SIZE, SPRITE_PIXEL_SIZE);
		for (let y = 0; y < SPRITE_PIXEL_SIZE; y++) {
			const row = sprite.rows[y] ?? '';
			for (let x = 0; x < SPRITE_PIXEL_SIZE; x++) {
				const ch = row[x] ?? '.';
				const color = sprite.palette[ch];
				if (!color) continue;
				ctx.fillStyle = color;
				ctx.fillRect(x, y, 1, 1);
			}
		}
		tex.refresh();
	}
}

import Phaser from 'phaser';
import { generatePlayerSpriteTextures } from '../sprites/playerSprites.js';
import { generateThemeTileTextures } from '../sprites/tileSprites.js';

/**
 * BootScene generates pixel-art textures procedurally and then transitions to
 * DungeonScene. No external image files — sprites are painted onto in-memory
 * CanvasTextures from palette+grid definitions.
 */
export class BootScene extends Phaser.Scene {
	constructor() {
		super('BootScene');
	}

	create(): void {
		generatePlayerSpriteTextures(this);
		generateThemeTileTextures(this);
		this.scene.start('DungeonScene');
	}
}

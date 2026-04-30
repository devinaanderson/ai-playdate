import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene.js';
import { DungeonScene } from './scenes/DungeonScene.js';

export function createPhaserGame(parent: HTMLElement): Phaser.Game {
	return new Phaser.Game({
		type: Phaser.AUTO,
		parent,
		backgroundColor: '#111',
		scale: {
			mode: Phaser.Scale.NONE,
			autoCenter: Phaser.Scale.CENTER_BOTH,
		},
		pixelArt: true,
		scene: [BootScene, DungeonScene],
	});
}

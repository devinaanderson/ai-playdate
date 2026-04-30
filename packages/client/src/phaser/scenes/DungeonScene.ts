import Phaser from 'phaser';
import {
	TILE_SIZE,
	TileType,
	DEFAULT_PLAYER_SPRITE,
	DEFAULT_ENEMY_SPRITE,
	DEFAULT_DUNGEON_THEME,
	DUNGEON_THEMES,
	ATTACK_COOLDOWN_MS,
	type DungeonTheme,
	type DungeonThemeKey,
	type Direction,
} from '@ai-playdate/shared';
import { useGameStore, type EnemyView, type MapView, type PlayerView, type PowerupView } from '../../ui/store.js';
import { send, COMBAT_EVENT, type CombatEventDetail } from '../../network/colyseusClient.js';
import { SPRITE_PIXEL_SIZE } from '../sprites/playerSprites.js';
import { FLOOR_VARIANT_COUNT, WALL_TOP_HEIGHT, tileTextureKey } from '../sprites/tileSprites.js';
import { POWERUP_DISPLAY_NAMES, type PowerupKind } from '@ai-playdate/shared';
import { powerupTextureKey } from '../sprites/powerupSprites.js';

const HP_BAR_WIDTH = TILE_SIZE - 8;
const HP_BAR_HEIGHT = 4;

/** Hash a string to a 0..1 float — used to decorate tiles deterministically. */
function tileNoise(x: number, y: number): number {
	const h = (x * 374761393 + y * 668265263) >>> 0;
	const m = ((h ^ (h >>> 13)) * 1274126177) >>> 0;
	return ((m ^ (m >>> 16)) >>> 0) / 0xffffffff;
}

function hexToInt(hex: string): number {
	return Phaser.Display.Color.HexStringToColor(hex).color;
}

function resolveTheme(key: string): DungeonTheme {
	return DUNGEON_THEMES[key as DungeonThemeKey] ?? DUNGEON_THEMES[DEFAULT_DUNGEON_THEME];
}

interface PlayerSprite {
	image: Phaser.GameObjects.Image;
	label: Phaser.GameObjects.Text;
	ring: Phaser.GameObjects.Ellipse;
	hpBg: Phaser.GameObjects.Rectangle;
	hpFill: Phaser.GameObjects.Rectangle;
	spriteKey: string;
}

interface EnemySprite {
	image: Phaser.GameObjects.Image;
	label: Phaser.GameObjects.Text;
	hpBg: Phaser.GameObjects.Rectangle;
	hpFill: Phaser.GameObjects.Rectangle;
	spriteKey: string;
}

interface PowerupSprite {
	image: Phaser.GameObjects.Image;
	bobBaseY: number;
	tween: Phaser.Tweens.Tween;
	kind: string;
}

export class DungeonScene extends Phaser.Scene {
	private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
	private wasd!: Record<'up' | 'down' | 'left' | 'right', Phaser.Input.Keyboard.Key>;
	private attackKey!: Phaser.Input.Keyboard.Key;
	private sprites = new Map<string, PlayerSprite>();
	private enemySprites = new Map<string, EnemySprite>();
	private powerupSprites = new Map<string, PowerupSprite>();
	private lastDirSent: Direction | 'stop' | null = null;
	private lastAttackSentAt = 0;
	private unsubscribe?: () => void;
	private combatHandler?: (e: Event) => void;
	private mapBuilt = false;
	private currentMapRef: MapView | null = null;
	private tileObjects: Phaser.GameObjects.GameObject[] = [];

	constructor() {
		super('DungeonScene');
	}

	create(): void {
		this.cursors = this.input.keyboard!.createCursorKeys();
		this.wasd = {
			up: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.W),
			down: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.S),
			left: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.A),
			right: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.D),
		};
		this.attackKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);

		// Guard the store subscription against a torn-down scene. After
		// `game.destroy(true)` (e.g. on a page refresh / React effect cleanup)
		// in-flight Colyseus state changes can still push into Zustand, and the
		// subscriber would otherwise call `this.add`/`this.cameras` after they
		// have been nulled by Phaser. `scene.isActive()` is false during and
		// after shutdown, so this is a clean sentinel.
		this.unsubscribe = useGameStore.subscribe((state) => {
			if (!this.scene || !this.scene.isActive()) return;
			if (state.map && state.map !== this.currentMapRef) {
				if (this.mapBuilt) {
					this.clearTilemap();
				}
				this.buildTilemap(state.map);
				this.currentMapRef = state.map;
			}
			if (this.mapBuilt) {
				this.syncPlayers(state.players, state.selfSessionId);
				this.syncEnemies(state.enemies);
				this.syncPowerups(state.powerups);
			}
		});

		// In case the map was already in the store before this scene started.
		const s = useGameStore.getState();
		if (s.map) {
			this.buildTilemap(s.map);
			this.currentMapRef = s.map;
			this.syncPlayers(s.players, s.selfSessionId);
			this.syncEnemies(s.enemies);
			this.syncPowerups(s.powerups);
		}

		this.combatHandler = (event: Event) => {
			const detail = (event as CustomEvent<CombatEventDetail>).detail;
			if (detail.type === 'damage') {
				this.spawnDamageText(detail.tileX, detail.tileY, detail.amount);
			} else if (detail.type === 'attackPerformed') {
				this.spawnAttackEffect(detail);
			} else if (detail.type === 'powerupCollected') {
				this.spawnPickupText(detail.tileX, detail.tileY, detail.kind);
			}
		};
		window.addEventListener(COMBAT_EVENT, this.combatHandler);

		// Unsubscribe on both shutdown and destroy. SHUTDOWN fires on normal
		// scene stop; DESTROY fires on `game.destroy()`. Either alone has
		// race windows during HMR / unmount, so we wire both and make the
		// teardown idempotent.
		const teardown = () => {
			this.unsubscribe?.();
			this.unsubscribe = undefined;
			if (this.combatHandler) {
				window.removeEventListener(COMBAT_EVENT, this.combatHandler);
				this.combatHandler = undefined;
			}
		};
		this.events.once(Phaser.Scenes.Events.SHUTDOWN, teardown);
		this.events.once(Phaser.Scenes.Events.DESTROY, teardown);
	}

	private buildTilemap(map: MapView): void {
		const theme = resolveTheme(map.theme);
		const themeKey = theme.key;
		const bgInt = hexToInt(theme.background);

		this.cameras.main.setBackgroundColor(bgInt);

		for (let y = 0; y < map.height; y++) {
			for (let x = 0; x < map.width; x++) {
				const tile = map.tiles[y * map.width + x];
				const isWall = tile === TileType.Wall;
				const noise = tileNoise(x, y);

				if (isWall) {
					const wallImg = this.add
						.image(x * TILE_SIZE, y * TILE_SIZE, tileTextureKey(themeKey, 'wall'))
						.setOrigin(0, 0);
					this.tileObjects.push(wallImg);

					// Wall "top" ledge band — placed when this wall has a floor tile
					// directly below it, giving the silhouette some depth.
					const tileBelowIsFloor = y + 1 < map.height && map.tiles[(y + 1) * map.width + x] !== TileType.Wall;
					if (tileBelowIsFloor) {
						const top = this.add
							.image(
								x * TILE_SIZE,
								(y + 1) * TILE_SIZE - WALL_TOP_HEIGHT,
								tileTextureKey(themeKey, 'wallTop'),
							)
							.setOrigin(0, 0);
						this.tileObjects.push(top);
					}
				} else {
					// Pick one of the floor variants deterministically per cell.
					const variant = Math.floor(noise * FLOOR_VARIANT_COUNT) % FLOOR_VARIANT_COUNT;
					const floorImg = this.add
						.image(x * TILE_SIZE, y * TILE_SIZE, tileTextureKey(themeKey, 'floor', variant))
						.setOrigin(0, 0);
					this.tileObjects.push(floorImg);
				}
			}
		}

		const worldW = map.width * TILE_SIZE;
		const worldH = map.height * TILE_SIZE;
		this.cameras.main.setBounds(0, 0, worldW, worldH);
		this.scale.resize(worldW, worldH);
		this.mapBuilt = true;
	}

	private clearTilemap(): void {
		for (const obj of this.tileObjects) {
			obj.destroy();
		}
		this.tileObjects = [];

		for (const ps of this.sprites.values()) {
			ps.image.destroy();
			ps.label.destroy();
			ps.ring.destroy();
			ps.hpBg.destroy();
			ps.hpFill.destroy();
		}
		this.sprites.clear();

		for (const es of this.enemySprites.values()) {
			es.image.destroy();
			es.label.destroy();
			es.hpBg.destroy();
			es.hpFill.destroy();
		}
		this.enemySprites.clear();

		for (const ps of this.powerupSprites.values()) {
			ps.tween.stop();
			ps.image.destroy();
		}
		this.powerupSprites.clear();

		this.mapBuilt = false;
	}

	update(): void {
		const dir = this.readDirection();
		if (dir !== this.lastDirSent) {
			if (dir === null) {
				send({ type: 'stop' });
			} else {
				send({ type: 'move', direction: dir });
			}
			this.lastDirSent = dir;
		}
		if (Phaser.Input.Keyboard.JustDown(this.attackKey)) {
			const now = Date.now();
			// Local debounce mirrors server cooldown so we don't spam the wire.
			if (now - this.lastAttackSentAt >= ATTACK_COOLDOWN_MS - 50) {
				send({ type: 'attack' });
				this.lastAttackSentAt = now;
			}
		}
	}

	private readDirection(): Direction | null {
		if (this.cursors.up.isDown || this.wasd.up.isDown) return 'up';
		if (this.cursors.down.isDown || this.wasd.down.isDown) return 'down';
		if (this.cursors.left.isDown || this.wasd.left.isDown) return 'left';
		if (this.cursors.right.isDown || this.wasd.right.isDown) return 'right';
		return null;
	}

	private syncPlayers(players: Record<string, PlayerView>, selfSessionId: string | null): void {
		const seen = new Set<string>();
		const spriteScale = TILE_SIZE / SPRITE_PIXEL_SIZE;
		for (const p of Object.values(players)) {
			seen.add(p.sessionId);
			const px = p.tileX * TILE_SIZE + TILE_SIZE / 2;
			const py = p.tileY * TILE_SIZE + TILE_SIZE / 2;
			const isSelf = p.sessionId === selfSessionId;
			const desiredKey = p.sprite && this.textures.exists(p.sprite) ? p.sprite : DEFAULT_PLAYER_SPRITE;
			let sprite = this.sprites.get(p.sessionId);
			const hpBarY = py - TILE_SIZE / 2 - 6;
			if (!sprite) {
				const ring = this.add.ellipse(
					px,
					py + TILE_SIZE / 2 - 4,
					TILE_SIZE - 8,
					6,
					isSelf ? 0x4caf50 : 0x2196f3,
					0.55,
				);
				const image = this.add.image(px, py, desiredKey);
				image.setScale(spriteScale);
				const label = this.add.text(px, py + TILE_SIZE / 2 + 2, p.name, {
					fontSize: '10px',
					color: '#ffffff',
				});
				label.setOrigin(0.5, 0);
				const hpBg = this.add
					.rectangle(px, hpBarY, HP_BAR_WIDTH, HP_BAR_HEIGHT, 0x000000, 0.65)
					.setOrigin(0.5, 0.5);
				const hpFill = this.add
					.rectangle(px - HP_BAR_WIDTH / 2, hpBarY, HP_BAR_WIDTH, HP_BAR_HEIGHT, 0x4caf50)
					.setOrigin(0, 0.5);
				sprite = { image, label, ring, hpBg, hpFill, spriteKey: desiredKey };
				this.sprites.set(p.sessionId, sprite);
			} else {
				if (sprite.spriteKey !== desiredKey) {
					sprite.image.setTexture(desiredKey);
					sprite.spriteKey = desiredKey;
				}
				this.tweens.add({
					targets: sprite.image,
					x: px,
					y: py,
					duration: 120,
					ease: 'Linear',
					onUpdate: () => {
						sprite!.ring.setPosition(sprite!.image.x, sprite!.image.y + TILE_SIZE / 2 - 4);
						sprite!.hpBg.setPosition(sprite!.image.x, sprite!.image.y - TILE_SIZE / 2 - 6);
						sprite!.hpFill.setPosition(
							sprite!.image.x - HP_BAR_WIDTH / 2,
							sprite!.image.y - TILE_SIZE / 2 - 6,
						);
					},
				});
				sprite.label.setPosition(px, py + TILE_SIZE / 2 + 2);
				sprite.label.setText(p.name);
			}
			const ratio = p.maxHp > 0 ? Math.max(0, Math.min(1, p.hp / p.maxHp)) : 0;
			sprite.hpFill.width = HP_BAR_WIDTH * ratio;
			sprite.hpFill.fillColor = ratio > 0.5 ? 0x4caf50 : ratio > 0.25 ? 0xff9800 : 0xf44336;
		}
		for (const [id, sprite] of this.sprites) {
			if (!seen.has(id)) {
				sprite.image.destroy();
				sprite.label.destroy();
				sprite.ring.destroy();
				sprite.hpBg.destroy();
				sprite.hpFill.destroy();
				this.sprites.delete(id);
			}
		}
	}

	private syncEnemies(enemies: Record<string, EnemyView>): void {
		const seen = new Set<string>();
		const baseSpriteScale = TILE_SIZE / SPRITE_PIXEL_SIZE;
		for (const e of Object.values(enemies)) {
			seen.add(e.id);
			const px = e.tileX * TILE_SIZE + TILE_SIZE / 2;
			const py = e.tileY * TILE_SIZE + TILE_SIZE / 2;
			const enemyScale = e.scale > 0 ? e.scale : 1;
			const spriteScale = baseSpriteScale * enemyScale;
			const visualHalf = (TILE_SIZE * enemyScale) / 2;
			const hpBarY = py - visualHalf - 6;
			const hpBarWidth = e.isBoss ? HP_BAR_WIDTH * 2 : HP_BAR_WIDTH;
			const hpBarHeight = e.isBoss ? HP_BAR_HEIGHT + 2 : HP_BAR_HEIGHT;
			const desiredKey = e.sprite && this.textures.exists(e.sprite) ? e.sprite : DEFAULT_ENEMY_SPRITE;
			let sprite = this.enemySprites.get(e.id);
			if (!sprite) {
				const image = this.add.image(px, py, desiredKey);
				image.setScale(spriteScale);
				if (e.isBoss) image.setDepth(5);
				const label = this.add.text(px, py + visualHalf + 2, e.name, {
					fontSize: e.isBoss ? '12px' : '10px',
					color: e.isBoss ? '#ff6b6b' : '#ffd1f4',
					fontStyle: e.isBoss ? 'bold' : 'normal',
				});
				label.setOrigin(0.5, 0);
				const hpBg = this.add
					.rectangle(px, hpBarY, hpBarWidth, hpBarHeight, 0x000000, 0.65)
					.setOrigin(0.5, 0.5);
				const hpFill = this.add
					.rectangle(px - hpBarWidth / 2, hpBarY, hpBarWidth, hpBarHeight, e.isBoss ? 0xff1744 : 0xf44336)
					.setOrigin(0, 0.5);
				sprite = { image, label, hpBg, hpFill, spriteKey: desiredKey };
				this.enemySprites.set(e.id, sprite);
			} else {
				if (sprite.spriteKey !== desiredKey) {
					sprite.image.setTexture(desiredKey);
					sprite.spriteKey = desiredKey;
				}
				sprite.image.setScale(spriteScale);
				sprite.image.setPosition(px, py);
				sprite.label.setPosition(px, py + visualHalf + 2);
				sprite.hpBg.setPosition(px, hpBarY);
				sprite.hpBg.width = hpBarWidth;
				sprite.hpBg.height = hpBarHeight;
				sprite.hpFill.setPosition(px - hpBarWidth / 2, hpBarY);
				sprite.hpFill.height = hpBarHeight;
			}
			const ratio = e.maxHp > 0 ? Math.max(0, Math.min(1, e.hp / e.maxHp)) : 0;
			sprite.hpFill.width = hpBarWidth * ratio;
			const visible = e.alive;
			sprite.image.setVisible(visible);
			sprite.label.setVisible(visible);
			sprite.hpBg.setVisible(visible);
			sprite.hpFill.setVisible(visible);
		}
		for (const [id, sprite] of this.enemySprites) {
			if (!seen.has(id)) {
				sprite.image.destroy();
				sprite.label.destroy();
				sprite.hpBg.destroy();
				sprite.hpFill.destroy();
				this.enemySprites.delete(id);
			}
		}
	}

	private syncPowerups(powerups: Record<string, PowerupView>): void {
		const seen = new Set<string>();
		const spriteScale = TILE_SIZE / SPRITE_PIXEL_SIZE;
		for (const pw of Object.values(powerups)) {
			seen.add(pw.id);
			const px = pw.tileX * TILE_SIZE + TILE_SIZE / 2;
			const py = pw.tileY * TILE_SIZE + TILE_SIZE / 2;
			const texKey = powerupTextureKey(pw.kind);
			const fallbackKey = this.textures.exists(texKey) ? texKey : powerupTextureKey('sitrusBerry');
			let sprite = this.powerupSprites.get(pw.id);
			if (!sprite) {
				const image = this.add.image(px, py, fallbackKey);
				image.setScale(spriteScale);
				image.setDepth(1);
				const tween = this.tweens.add({
					targets: image,
					y: py - 3,
					duration: 700,
					ease: 'Sine.easeInOut',
					yoyo: true,
					repeat: -1,
				});
				sprite = { image, bobBaseY: py, tween, kind: pw.kind };
				this.powerupSprites.set(pw.id, sprite);
			} else if (sprite.bobBaseY !== py || sprite.kind !== pw.kind) {
				sprite.tween.stop();
				sprite.image.setTexture(fallbackKey);
				sprite.image.setPosition(px, py);
				sprite.bobBaseY = py;
				sprite.kind = pw.kind;
				sprite.tween = this.tweens.add({
					targets: sprite.image,
					y: py - 3,
					duration: 700,
					ease: 'Sine.easeInOut',
					yoyo: true,
					repeat: -1,
				});
			}
		}
		for (const [id, sprite] of this.powerupSprites) {
			if (!seen.has(id)) {
				sprite.tween.stop();
				sprite.image.destroy();
				this.powerupSprites.delete(id);
			}
		}
	}

	private spawnPickupText(tileX: number, tileY: number, kind: string): void {
		const x = tileX * TILE_SIZE + TILE_SIZE / 2;
		const y = tileY * TILE_SIZE + TILE_SIZE / 2;
		const display = POWERUP_DISPLAY_NAMES[kind as PowerupKind] ?? kind;
		const isCandy = kind === 'rareCandy';
		const text = this.add.text(x, y, `+ ${display}!`, {
			fontSize: isCandy ? '16px' : '13px',
			color: isCandy ? '#ffd86b' : '#9aff8a',
			fontStyle: 'bold',
		});
		text.setOrigin(0.5, 1);
		this.tweens.add({
			targets: text,
			y: y - 36,
			alpha: 0,
			duration: 1100,
			ease: 'Cubic.easeOut',
			onComplete: () => text.destroy(),
		});
	}

	private spawnDamageText(tileX: number, tileY: number, amount: number): void {
		const x = tileX * TILE_SIZE + TILE_SIZE / 2;
		const y = tileY * TILE_SIZE + TILE_SIZE / 2;
		const text = this.add.text(x, y, `-${amount}`, {
			fontSize: '14px',
			color: '#ffeb3b',
			fontStyle: 'bold',
		});
		text.setOrigin(0.5, 1);
		this.tweens.add({
			targets: text,
			y: y - 28,
			alpha: 0,
			duration: 700,
			ease: 'Cubic.easeOut',
			onComplete: () => text.destroy(),
		});
	}

	private spawnAttackEffect(detail: {
		sessionId: string;
		attackerSpriteKey: string;
		fromTileX: number;
		fromTileY: number;
		toTileX: number;
		toTileY: number;
	}): void {
		const spriteKey = detail.attackerSpriteKey || DEFAULT_PLAYER_SPRITE;
		const fromX = detail.fromTileX * TILE_SIZE + TILE_SIZE / 2;
		const fromY = detail.fromTileY * TILE_SIZE + TILE_SIZE / 2;
		const toX = detail.toTileX * TILE_SIZE + TILE_SIZE / 2;
		const toY = detail.toTileY * TILE_SIZE + TILE_SIZE / 2;

		switch (spriteKey) {
			case 'pikachu':
				this.fxLightning(fromX, fromY, toX, toY);
				break;
			case 'bulbasaur':
				this.fxLeaves(fromX, fromY, toX, toY);
				break;
			case 'charmander':
				this.fxFire(fromX, fromY, toX, toY);
				break;
			case 'squirtle':
				this.fxWater(fromX, fromY, toX, toY);
				break;
			default:
				this.fxBite(toX, toY);
				break;
		}
	}

	/** Pikachu — yellow zigzag lightning bolt with a quick flash. */
	private fxLightning(fromX: number, fromY: number, toX: number, toY: number): void {
		const g = this.add.graphics();
		g.lineStyle(3, 0xfff066, 1);
		const segments = 6;
		const dx = (toX - fromX) / segments;
		const dy = (toY - fromY) / segments;
		const perpX = -dy;
		const perpY = dx;
		const perpLen = Math.hypot(perpX, perpY) || 1;
		g.beginPath();
		g.moveTo(fromX, fromY);
		for (let i = 1; i < segments; i++) {
			const baseX = fromX + dx * i;
			const baseY = fromY + dy * i;
			const jitter = (Math.random() - 0.5) * 10;
			g.lineTo(baseX + (perpX / perpLen) * jitter, baseY + (perpY / perpLen) * jitter);
		}
		g.lineTo(toX, toY);
		g.strokePath();

		// Bright outer glow line.
		g.lineStyle(1, 0xffffff, 0.9);
		g.strokePath();

		const flash = this.add.circle(toX, toY, TILE_SIZE * 0.35, 0xfff066, 0.6);
		this.tweens.add({
			targets: [g, flash],
			alpha: 0,
			duration: 220,
			ease: 'Cubic.easeOut',
			onComplete: () => {
				g.destroy();
				flash.destroy();
			},
		});
	}

	/** Bulbasaur — small green leaves spinning toward the target. */
	private fxLeaves(fromX: number, fromY: number, toX: number, toY: number): void {
		const colors = [0x66cc55, 0x3c9a3c, 0x99dd66];
		for (let i = 0; i < 5; i++) {
			const color = colors[i % colors.length];
			const startOffsetX = (Math.random() - 0.5) * 8;
			const startOffsetY = (Math.random() - 0.5) * 8;
			const endOffsetX = (Math.random() - 0.5) * 14;
			const endOffsetY = (Math.random() - 0.5) * 14;
			const leaf = this.add.ellipse(fromX + startOffsetX, fromY + startOffsetY, 6, 3, color);
			leaf.setRotation(Math.random() * Math.PI * 2);
			this.tweens.add({
				targets: leaf,
				x: toX + endOffsetX,
				y: toY + endOffsetY,
				rotation: leaf.rotation + Math.PI * 3,
				delay: i * 35,
				duration: 360,
				ease: 'Cubic.easeIn',
				onComplete: () => leaf.destroy(),
			});
		}
		this.time.delayedCall(380, () => {
			const burst = this.add.circle(toX, toY, 4, 0x88e070, 0.85);
			this.tweens.add({
				targets: burst,
				scale: 3,
				alpha: 0,
				duration: 260,
				ease: 'Cubic.easeOut',
				onComplete: () => burst.destroy(),
			});
		});
	}

	/** Charmander — orange/red flame puffs streaming to the target. */
	private fxFire(fromX: number, fromY: number, toX: number, toY: number): void {
		const colors = [0xffd23a, 0xff7a18, 0xe63946];
		for (let i = 0; i < 6; i++) {
			const color = colors[i % colors.length];
			const t = i / 6;
			const startX = fromX + (toX - fromX) * t * 0.2 + (Math.random() - 0.5) * 6;
			const startY = fromY + (toY - fromY) * t * 0.2 + (Math.random() - 0.5) * 6;
			const puff = this.add.circle(startX, startY, 5, color, 0.95);
			this.tweens.add({
				targets: puff,
				x: toX + (Math.random() - 0.5) * 10,
				y: toY + (Math.random() - 0.5) * 10,
				scale: 0.4,
				alpha: 0,
				delay: i * 30,
				duration: 380,
				ease: 'Cubic.easeOut',
				onComplete: () => puff.destroy(),
			});
		}
		const burst = this.add.circle(toX, toY, TILE_SIZE * 0.3, 0xff7a18, 0.55);
		this.tweens.add({
			targets: burst,
			scale: 1.6,
			alpha: 0,
			duration: 320,
			ease: 'Cubic.easeOut',
			onComplete: () => burst.destroy(),
		});
	}

	/** Squirtle — blue water droplets in an arcing stream. */
	private fxWater(fromX: number, fromY: number, toX: number, toY: number): void {
		const colors = [0x7fb6e0, 0x3a6a99, 0xc8e0f5];
		for (let i = 0; i < 7; i++) {
			const color = colors[i % colors.length];
			const drop = this.add.circle(fromX, fromY, 3, color, 0.95);
			this.tweens.add({
				targets: drop,
				x: toX + (Math.random() - 0.5) * 8,
				y: toY + (Math.random() - 0.5) * 8,
				delay: i * 28,
				duration: 320,
				ease: 'Sine.easeIn',
				onComplete: () => drop.destroy(),
			});
		}
		this.time.delayedCall(320, () => {
			const splash = this.add.circle(toX, toY, 4, 0x7fb6e0, 0.8);
			this.tweens.add({
				targets: splash,
				scale: 3,
				alpha: 0,
				duration: 280,
				ease: 'Cubic.easeOut',
				onComplete: () => splash.destroy(),
			});
		});
	}

	/** Rattata — chomping fang slashes at the target. */
	private fxBite(toX: number, toY: number): void {
		const g = this.add.graphics();
		const drawFangs = (open: number) => {
			g.clear();
			g.lineStyle(2, 0xffffff, 1);
			g.fillStyle(0xffffff, 1);
			const r = TILE_SIZE * 0.4;
			// Upper fang triangle.
			g.beginPath();
			g.moveTo(toX - r * 0.6, toY - r);
			g.lineTo(toX, toY - open);
			g.lineTo(toX + r * 0.6, toY - r);
			g.closePath();
			g.fillPath();
			g.strokePath();
			// Lower fang triangle.
			g.beginPath();
			g.moveTo(toX - r * 0.6, toY + r);
			g.lineTo(toX, toY + open);
			g.lineTo(toX + r * 0.6, toY + r);
			g.closePath();
			g.fillPath();
			g.strokePath();
		};
		const state = { open: TILE_SIZE * 0.35 };
		drawFangs(state.open);
		this.tweens.add({
			targets: state,
			open: 1,
			duration: 180,
			ease: 'Cubic.easeIn',
			yoyo: true,
			onUpdate: () => drawFangs(state.open),
			onComplete: () => {
				this.tweens.add({
					targets: g,
					alpha: 0,
					duration: 120,
					onComplete: () => g.destroy(),
				});
			},
		});
		const slash = this.add.rectangle(toX, toY, TILE_SIZE * 0.9, 2, 0xff5566, 0.85);
		slash.setRotation(Math.PI / 4);
		this.tweens.add({
			targets: slash,
			alpha: 0,
			scaleX: 1.4,
			duration: 280,
			ease: 'Cubic.easeOut',
			onComplete: () => slash.destroy(),
		});
	}
}

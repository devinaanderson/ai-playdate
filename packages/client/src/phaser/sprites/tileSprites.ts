/**
 * Procedural pixel-art dungeon tile textures.
 *
 * Each biome theme produces:
 *   - 4 floor variants (subtle ground variations + biome-flavored decorations)
 *   - 1 wall texture (stone block style with theme accents)
 *   - 1 wallTop band overlay (thin highlight strip placed atop walls that
 *     border floors, providing a "ledge" silhouette)
 *
 * Textures are drawn directly onto Phaser CanvasTextures at TILE_SIZE pixels
 * and consumed by DungeonScene as Image objects, one per tile.
 *
 * Decorations are deterministic per (theme, variant): a seeded xorshift RNG
 * places stamps consistently across runs so the look is stable.
 */
import Phaser from 'phaser';
import {
	TILE_SIZE,
	DUNGEON_THEME_KEYS,
	DUNGEON_THEMES,
	type DungeonTheme,
	type DungeonThemeKey,
} from '@ai-playdate/shared';

export const FLOOR_VARIANT_COUNT = 4;
export const WALL_TOP_HEIGHT = 8;

export function tileTextureKey(theme: DungeonThemeKey, kind: 'floor' | 'wall' | 'wallTop', variant = 0): string {
	return `tile:${theme}:${kind}:${variant}`;
}

type Ctx = CanvasRenderingContext2D;
type Rng = () => number;

function makeRng(seed: number): Rng {
	let s = seed >>> 0 || 1;
	return () => {
		s ^= s << 13;
		s >>>= 0;
		s ^= s >>> 17;
		s ^= s << 5;
		s >>>= 0;
		return s / 0xffffffff;
	};
}

function clamp(v: number): number {
	return Math.max(0, Math.min(255, Math.round(v)));
}

function shade(hex: string, amt: number): string {
	const c = Phaser.Display.Color.HexStringToColor(hex);
	return `rgb(${clamp(c.red + amt)},${clamp(c.green + amt)},${clamp(c.blue + amt)})`;
}

function px(ctx: Ctx, x: number, y: number, color: string, w = 1, h = 1): void {
	ctx.fillStyle = color;
	ctx.fillRect(x, y, w, h);
}

function paintFloorBase(ctx: Ctx, theme: DungeonTheme, alt: boolean, rng: Rng): void {
	const base = alt ? theme.floorAlt : theme.floor;
	ctx.fillStyle = base;
	ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
	// Per-pixel grain — ~25 specks at +/- ~30 brightness for natural surface noise.
	for (let i = 0; i < 28; i++) {
		const x = Math.floor(rng() * TILE_SIZE);
		const y = Math.floor(rng() * TILE_SIZE);
		const amt = (rng() - 0.5) * 36;
		px(ctx, x, y, shade(base, amt));
	}
}

// ---------------------------------------------------------------------------
// Forest — Tiny Woods
// ---------------------------------------------------------------------------
function drawForestFloor(ctx: Ctx, variant: number, theme: DungeonTheme, rng: Rng): void {
	paintFloorBase(ctx, theme, variant === 2, rng);
	if (variant === 0) {
		// Tufts of grass blades.
		const blade = '#8ed95a';
		const bladeDark = '#3a7a2a';
		for (let i = 0; i < 6; i++) {
			const x = 2 + Math.floor(rng() * (TILE_SIZE - 4));
			const y = 6 + Math.floor(rng() * (TILE_SIZE - 10));
			px(ctx, x, y + 1, bladeDark);
			px(ctx, x, y, blade);
			if (rng() > 0.5) px(ctx, x + 1, y, blade);
		}
	} else if (variant === 1) {
		// Two fallen leaves.
		const leaf = '#9ad94c';
		const leafDark = '#3a7a2a';
		for (let i = 0; i < 2; i++) {
			const x = 4 + Math.floor(rng() * (TILE_SIZE - 10));
			const y = 4 + Math.floor(rng() * (TILE_SIZE - 10));
			px(ctx, x + 1, y, leaf);
			px(ctx, x, y + 1, leaf);
			px(ctx, x + 1, y + 1, leaf);
			px(ctx, x + 2, y + 1, leaf);
			px(ctx, x + 1, y + 2, leafDark);
			px(ctx, x + 2, y + 2, leaf);
			px(ctx, x + 3, y + 2, leafDark); // stem
		}
	} else if (variant === 2) {
		// Pink flower on darker forest soil.
		const cx = 8 + Math.floor(rng() * (TILE_SIZE - 16));
		const cy = 8 + Math.floor(rng() * (TILE_SIZE - 16));
		const petal = '#f4a8c8';
		const petalDark = '#c06090';
		px(ctx, cx, cy, '#ffd23a');
		px(ctx, cx - 1, cy, petal);
		px(ctx, cx + 1, cy, petal);
		px(ctx, cx, cy - 1, petal);
		px(ctx, cx, cy + 1, petal);
		px(ctx, cx - 1, cy - 1, petalDark);
		px(ctx, cx + 1, cy + 1, petalDark);
	} else {
		// Twig + pebble cluster.
		const wood = '#5a3a1a';
		const woodLight = '#8a5a2a';
		const sx = 4 + Math.floor(rng() * (TILE_SIZE - 14));
		const sy = 6 + Math.floor(rng() * (TILE_SIZE - 12));
		for (let i = 0; i < 6; i++) px(ctx, sx + i, sy + Math.floor(i / 3), wood);
		px(ctx, sx + 1, sy - 1, woodLight);
		px(ctx, sx + 4, sy, woodLight);
		const stone = '#8a7a5a';
		px(ctx, sx + 7, sy + 2, stone, 2, 2);
		px(ctx, sx + 7, sy + 3, '#4a3a1a');
	}
}

function drawForestWall(ctx: Ctx, theme: DungeonTheme, rng: Rng): void {
	drawStoneWallBase(ctx, theme, rng);
	// Hanging vines / moss tufts in the upper band.
	const moss = '#5fb83a';
	const mossDark = '#2a7a2a';
	for (let i = 0; i < 5; i++) {
		const x = Math.floor(rng() * TILE_SIZE);
		px(ctx, x, 0, moss);
		px(ctx, x, 1, moss);
		px(ctx, x, 2, mossDark);
		if (rng() > 0.5) px(ctx, x, 3, mossDark);
	}
	// Dirt-bank specks.
	for (let i = 0; i < 8; i++) {
		const x = Math.floor(rng() * TILE_SIZE);
		const y = 6 + Math.floor(rng() * (TILE_SIZE - 6));
		px(ctx, x, y, '#3a2818');
	}
}

function drawForestWallTop(ctx: Ctx, theme: DungeonTheme, rng: Rng): void {
	drawWallTopBase(ctx, theme);
	// Tiny pink flowers / grass tufts on the ledge.
	for (let i = 0; i < 3; i++) {
		const x = 2 + Math.floor(rng() * (TILE_SIZE - 4));
		px(ctx, x, 1, '#f4a8c8');
		px(ctx, x, 0, '#ffd23a');
	}
	for (let i = 0; i < 4; i++) {
		const x = Math.floor(rng() * TILE_SIZE);
		px(ctx, x, 0, '#7ed95a');
	}
}

// ---------------------------------------------------------------------------
// Cave — Stony Cave
// ---------------------------------------------------------------------------
function drawCaveFloor(ctx: Ctx, variant: number, theme: DungeonTheme, rng: Rng): void {
	paintFloorBase(ctx, theme, variant === 2, rng);
	if (variant === 0) {
		// Pebble pile.
		for (let i = 0; i < 4; i++) {
			const x = 4 + Math.floor(rng() * (TILE_SIZE - 8));
			const y = 6 + Math.floor(rng() * (TILE_SIZE - 10));
			px(ctx, x, y, '#a8a8b0', 2, 2);
			px(ctx, x, y + 1, '#5a5a62');
			px(ctx, x + 1, y, '#dcdce4');
		}
	} else if (variant === 1) {
		// Jagged crack across the tile.
		const crack = '#15151a';
		let x = 4 + Math.floor(rng() * 6);
		let y = 6 + Math.floor(rng() * 6);
		for (let i = 0; i < 14; i++) {
			px(ctx, x, y, crack);
			x += rng() > 0.5 ? 1 : 2;
			y += rng() > 0.7 ? 1 : 0;
			if (x >= TILE_SIZE - 1 || y >= TILE_SIZE - 1) break;
		}
	} else if (variant === 2) {
		// Mineral fleck cluster.
		for (let i = 0; i < 4; i++) {
			const x = 6 + Math.floor(rng() * (TILE_SIZE - 12));
			const y = 6 + Math.floor(rng() * (TILE_SIZE - 12));
			px(ctx, x, y, '#c8e8ff');
			px(ctx, x + 1, y, '#7aaad0');
		}
	} else {
		// Big slab outline.
		const sx = 6 + Math.floor(rng() * 6);
		const sy = 8 + Math.floor(rng() * 6);
		const w = 10 + Math.floor(rng() * 6);
		const h = 8 + Math.floor(rng() * 4);
		ctx.strokeStyle = '#22222a';
		ctx.lineWidth = 1;
		ctx.strokeRect(sx + 0.5, sy + 0.5, w, h);
		px(ctx, sx + 1, sy + 1, '#6a6a72');
	}
}

function drawCaveWall(ctx: Ctx, theme: DungeonTheme, rng: Rng): void {
	drawStoneWallBase(ctx, theme, rng);
	// Vertical cracks in the body.
	const crack = '#0a0a10';
	for (let i = 0; i < 2; i++) {
		const x = 4 + Math.floor(rng() * (TILE_SIZE - 8));
		let y = 4 + Math.floor(rng() * 6);
		for (let j = 0; j < 8 + Math.floor(rng() * 6); j++) {
			px(ctx, x + (rng() > 0.7 ? 1 : 0), y, crack);
			y++;
			if (y >= TILE_SIZE) break;
		}
	}
	// Mineral specks.
	for (let i = 0; i < 4; i++) {
		const x = Math.floor(rng() * TILE_SIZE);
		const y = 4 + Math.floor(rng() * (TILE_SIZE - 4));
		px(ctx, x, y, '#c8e8ff');
	}
}

function drawCaveWallTop(ctx: Ctx, theme: DungeonTheme, rng: Rng): void {
	drawWallTopBase(ctx, theme);
	// Loose rocks on the ledge.
	for (let i = 0; i < 4; i++) {
		const x = 2 + Math.floor(rng() * (TILE_SIZE - 4));
		px(ctx, x, 1, '#a8a8b0');
		px(ctx, x, 2, '#5a5a62');
	}
}

// ---------------------------------------------------------------------------
// Volcano — Magma Cavern
// ---------------------------------------------------------------------------
function drawVolcanoFloor(ctx: Ctx, variant: number, theme: DungeonTheme, rng: Rng): void {
	paintFloorBase(ctx, theme, variant === 2, rng);
	if (variant === 0) {
		// Glowing magma crack.
		const inner = '#ffe066';
		const mid = '#ff7a18';
		const outer = '#aa2010';
		let x = 2 + Math.floor(rng() * 8);
		let y = 4 + Math.floor(rng() * 8);
		for (let i = 0; i < 18; i++) {
			px(ctx, x, y, outer);
			px(ctx, x, y + 1, mid);
			px(ctx, x, y, inner); // overdraw center
			x += rng() > 0.4 ? 1 : 2;
			y += rng() > 0.7 ? 1 : 0;
			if (x >= TILE_SIZE - 1) break;
		}
	} else if (variant === 1) {
		// Black obsidian shard.
		const sx = 6 + Math.floor(rng() * 14);
		const sy = 8 + Math.floor(rng() * 10);
		const obs = '#15050a';
		const obsHi = '#5a2a30';
		px(ctx, sx, sy, obs);
		px(ctx, sx + 1, sy, obs);
		px(ctx, sx, sy + 1, obs);
		px(ctx, sx + 1, sy + 1, obsHi);
		px(ctx, sx + 2, sy + 1, obs);
		px(ctx, sx + 1, sy + 2, obs);
	} else if (variant === 2) {
		// Ember sparks on dark soil.
		for (let i = 0; i < 5; i++) {
			const x = 4 + Math.floor(rng() * (TILE_SIZE - 8));
			const y = 4 + Math.floor(rng() * (TILE_SIZE - 8));
			px(ctx, x, y, '#ffe066');
			px(ctx, x, y + 1, '#ff7a18');
		}
	} else {
		// Ash patch.
		for (let i = 0; i < 14; i++) {
			const x = 6 + Math.floor(rng() * (TILE_SIZE - 12));
			const y = 6 + Math.floor(rng() * (TILE_SIZE - 12));
			px(ctx, x, y, '#3a2820');
		}
	}
}

function drawVolcanoWall(ctx: Ctx, theme: DungeonTheme, rng: Rng): void {
	drawStoneWallBase(ctx, theme, rng);
	// Glowing magma vein down the wall.
	const inner = '#ffd23a';
	const mid = '#ff7a18';
	let x = 6 + Math.floor(rng() * (TILE_SIZE - 12));
	for (let y = 4; y < TILE_SIZE; y++) {
		px(ctx, x, y, mid);
		px(ctx, x, y, inner);
		if (rng() > 0.7) x += rng() > 0.5 ? 1 : -1;
		x = Math.max(2, Math.min(TILE_SIZE - 3, x));
	}
	// Smoldering embers.
	for (let i = 0; i < 4; i++) {
		const ex = Math.floor(rng() * TILE_SIZE);
		const ey = 6 + Math.floor(rng() * (TILE_SIZE - 6));
		px(ctx, ex, ey, '#ffe066');
	}
}

function drawVolcanoWallTop(ctx: Ctx, theme: DungeonTheme, rng: Rng): void {
	drawWallTopBase(ctx, theme);
	// Glowing edge specks.
	for (let i = 0; i < 5; i++) {
		const x = Math.floor(rng() * TILE_SIZE);
		px(ctx, x, 0, '#ffd23a');
		px(ctx, x, 1, '#ff7a18');
	}
}

// ---------------------------------------------------------------------------
// Ice — Frosty Forest
// ---------------------------------------------------------------------------
function drawIceFloor(ctx: Ctx, variant: number, theme: DungeonTheme, rng: Rng): void {
	paintFloorBase(ctx, theme, variant === 2, rng);
	if (variant === 0) {
		// Snow tuft.
		const cx = 6 + Math.floor(rng() * (TILE_SIZE - 12));
		const cy = 8 + Math.floor(rng() * (TILE_SIZE - 12));
		const snow = '#ffffff';
		px(ctx, cx, cy, snow, 3, 1);
		px(ctx, cx + 1, cy - 1, snow);
		px(ctx, cx, cy + 1, snow, 3, 1);
		px(ctx, cx + 4, cy, snow);
		px(ctx, cx - 1, cy, snow);
	} else if (variant === 1) {
		// Snowflake (cross pattern).
		const cx = 8 + Math.floor(rng() * (TILE_SIZE - 16));
		const cy = 8 + Math.floor(rng() * (TILE_SIZE - 16));
		const flake = '#ffffff';
		px(ctx, cx, cy, flake);
		px(ctx, cx - 2, cy, flake);
		px(ctx, cx + 2, cy, flake);
		px(ctx, cx, cy - 2, flake);
		px(ctx, cx, cy + 2, flake);
		px(ctx, cx - 1, cy - 1, flake);
		px(ctx, cx + 1, cy + 1, flake);
		px(ctx, cx - 1, cy + 1, flake);
		px(ctx, cx + 1, cy - 1, flake);
	} else if (variant === 2) {
		// Frost crack on packed snow.
		const crack = shade(theme.floorAlt, -50);
		let x = 4 + Math.floor(rng() * 10);
		let y = 6 + Math.floor(rng() * 10);
		for (let i = 0; i < 12; i++) {
			px(ctx, x, y, crack);
			x += rng() > 0.4 ? 1 : 2;
			y += rng() > 0.7 ? 1 : 0;
			if (x >= TILE_SIZE - 1) break;
		}
	} else {
		// Ice shard.
		const sx = 8 + Math.floor(rng() * 14);
		const sy = 10 + Math.floor(rng() * 10);
		const shard = '#dceefb';
		const shardLite = '#ffffff';
		px(ctx, sx, sy + 2, shard);
		px(ctx, sx + 1, sy + 1, shard);
		px(ctx, sx + 1, sy, shardLite);
		px(ctx, sx + 2, sy, shard);
		px(ctx, sx + 2, sy - 1, shardLite);
		px(ctx, sx + 3, sy - 1, shard);
	}
}

function drawIceWall(ctx: Ctx, theme: DungeonTheme, rng: Rng): void {
	drawStoneWallBase(ctx, theme, rng);
	// Snow cap drips.
	const snow = '#ffffff';
	for (let x = 0; x < TILE_SIZE; x++) {
		const dripDepth = 2 + Math.floor(rng() * 3);
		for (let y = 0; y < dripDepth; y++) px(ctx, x, y, snow);
	}
	// Random icicle drops.
	for (let i = 0; i < 3; i++) {
		const x = 2 + Math.floor(rng() * (TILE_SIZE - 4));
		const yMax = 4 + Math.floor(rng() * 5);
		for (let y = 0; y < yMax; y++) {
			px(ctx, x, y, snow);
			if (y > 1 && y === yMax - 1) px(ctx, x, y, '#a8d0e8');
		}
	}
	// Frosty specks.
	for (let i = 0; i < 5; i++) {
		const x = Math.floor(rng() * TILE_SIZE);
		const y = 8 + Math.floor(rng() * (TILE_SIZE - 8));
		px(ctx, x, y, '#dceefb');
	}
}

function drawIceWallTop(ctx: Ctx, theme: DungeonTheme, rng: Rng): void {
	drawWallTopBase(ctx, theme);
	// Heavy snow accumulation along the top.
	for (let x = 0; x < TILE_SIZE; x++) {
		px(ctx, x, 0, '#ffffff');
		if (rng() > 0.5) px(ctx, x, 1, '#ffffff');
	}
}

// ---------------------------------------------------------------------------
// Shared helpers — generic stone wall and ledge band
// ---------------------------------------------------------------------------
function drawStoneWallBase(ctx: Ctx, theme: DungeonTheme, rng: Rng): void {
	ctx.fillStyle = theme.wall;
	ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
	// Per-pixel grain.
	for (let i = 0; i < 30; i++) {
		const x = Math.floor(rng() * TILE_SIZE);
		const y = Math.floor(rng() * TILE_SIZE);
		const amt = (rng() - 0.5) * 30;
		px(ctx, x, y, shade(theme.wall, amt));
	}
	// Brick seams: a horizontal seam line at each row, with offset vertical
	// ticks giving a running-bond brick feel.
	const seam = shade(theme.wall, -32);
	const rowH = 10;
	for (let row = 0; row * rowH < TILE_SIZE; row++) {
		const y = row * rowH + 6;
		if (y >= TILE_SIZE) break;
		for (let x = 0; x < TILE_SIZE; x++) px(ctx, x, y, seam);
		const off = row % 2 === 0 ? 0 : Math.floor(TILE_SIZE / 2);
		for (let dy = 0; dy < rowH && y - dy - 1 >= 0; dy++) {
			px(ctx, off, y - dy - 1, seam);
			px(ctx, (off + Math.floor(TILE_SIZE / 2)) % TILE_SIZE, y - dy - 1, seam);
		}
	}
}

function drawWallTopBase(ctx: Ctx, theme: DungeonTheme): void {
	ctx.fillStyle = theme.wallTop;
	ctx.fillRect(0, 0, TILE_SIZE, WALL_TOP_HEIGHT);
	// Bottom shadow line.
	ctx.fillStyle = shade(theme.wallTop, -40);
	ctx.fillRect(0, WALL_TOP_HEIGHT - 1, TILE_SIZE, 1);
	// Top highlight line.
	ctx.fillStyle = shade(theme.wallTop, 30);
	ctx.fillRect(0, 0, TILE_SIZE, 1);
}

// ---------------------------------------------------------------------------
// Dispatch & generation
// ---------------------------------------------------------------------------
type FloorDrawer = (ctx: Ctx, variant: number, theme: DungeonTheme, rng: Rng) => void;
type DecorDrawer = (ctx: Ctx, theme: DungeonTheme, rng: Rng) => void;

const FLOOR_DRAWERS: Record<DungeonThemeKey, FloorDrawer> = {
	forest: drawForestFloor,
	cave: drawCaveFloor,
	volcano: drawVolcanoFloor,
	ice: drawIceFloor,
};

const WALL_DRAWERS: Record<DungeonThemeKey, DecorDrawer> = {
	forest: drawForestWall,
	cave: drawCaveWall,
	volcano: drawVolcanoWall,
	ice: drawIceWall,
};

const WALL_TOP_DRAWERS: Record<DungeonThemeKey, DecorDrawer> = {
	forest: drawForestWallTop,
	cave: drawCaveWallTop,
	volcano: drawVolcanoWallTop,
	ice: drawIceWallTop,
};

function makeCanvasTexture(scene: Phaser.Scene, key: string, w: number, h: number): Ctx | null {
	if (scene.textures.exists(key)) return null;
	const tex = scene.textures.createCanvas(key, w, h);
	if (!tex) return null;
	const ctx = tex.getContext();
	ctx.clearRect(0, 0, w, h);
	return ctx;
}

function refresh(scene: Phaser.Scene, key: string): void {
	const tex = scene.textures.get(key) as Phaser.Textures.CanvasTexture | undefined;
	tex?.refresh?.();
}

/**
 * Generate every tile texture for every biome theme. Idempotent — safe to
 * call from BootScene multiple times.
 */
export function generateThemeTileTextures(scene: Phaser.Scene): void {
	for (const themeKey of DUNGEON_THEME_KEYS) {
		const theme = DUNGEON_THEMES[themeKey];

		for (let v = 0; v < FLOOR_VARIANT_COUNT; v++) {
			const key = tileTextureKey(themeKey, 'floor', v);
			const ctx = makeCanvasTexture(scene, key, TILE_SIZE, TILE_SIZE);
			if (!ctx) continue;
			const rng = makeRng(hashString(`${themeKey}:floor:${v}`));
			FLOOR_DRAWERS[themeKey](ctx, v, theme, rng);
			refresh(scene, key);
		}

		const wallKey = tileTextureKey(themeKey, 'wall');
		const wallCtx = makeCanvasTexture(scene, wallKey, TILE_SIZE, TILE_SIZE);
		if (wallCtx) {
			WALL_DRAWERS[themeKey](wallCtx, theme, makeRng(hashString(`${themeKey}:wall`)));
			refresh(scene, wallKey);
		}

		const wallTopKey = tileTextureKey(themeKey, 'wallTop');
		const wallTopCtx = makeCanvasTexture(scene, wallTopKey, TILE_SIZE, WALL_TOP_HEIGHT);
		if (wallTopCtx) {
			WALL_TOP_DRAWERS[themeKey](wallTopCtx, theme, makeRng(hashString(`${themeKey}:wallTop`)));
			refresh(scene, wallTopKey);
		}
	}
}

function hashString(s: string): number {
	let h = 2166136261 >>> 0;
	for (let i = 0; i < s.length; i++) {
		h ^= s.charCodeAt(i);
		h = Math.imul(h, 16777619);
	}
	return h >>> 0;
}

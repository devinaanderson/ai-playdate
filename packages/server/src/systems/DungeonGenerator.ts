import { Worker } from 'node:worker_threads';
import seedrandom from 'seedrandom';
import { TileType, type TileMapData } from '@ai-playdate/shared';

export interface GenerateDungeonOptions {
	/** Deterministic seed. Same seed → identical output. */
	seed: string;
	/** Map width in tiles. Default 20. */
	width?: number;
	/** Map height in tiles. Default 15. */
	height?: number;
	/** Number of interior pillar (wall) tiles to scatter. Default 4. */
	pillars?: number;
}

const DEFAULT_WIDTH = 20;
const DEFAULT_HEIGHT = 15;
const DEFAULT_PILLARS = 4;

/**
 * Pure, synchronous dungeon generator.
 *
 * Demo-minimum: produces a single rectangular room surrounded by walls, with a
 * few interior pillars scattered using a seedable PRNG. Identical output for
 * identical seeds — relied upon by the QA seedable-RNG smoke test.
 *
 * Kept pure (no I/O, no globals) so it can be called directly from tests, from
 * the main thread, or from inside a worker_thread (see `generateDungeonInWorker`).
 */
export function generateDungeon(opts: GenerateDungeonOptions): TileMapData {
	const width = opts.width ?? DEFAULT_WIDTH;
	const height = opts.height ?? DEFAULT_HEIGHT;
	const pillarCount = opts.pillars ?? DEFAULT_PILLARS;

	if (width < 4 || height < 4) {
		throw new Error(`generateDungeon: width/height must be >= 4 (got ${width}x${height})`);
	}

	const rng = seedrandom(opts.seed);

	// Build the rectangular room: border = wall, interior = floor.
	const tiles: TileType[][] = [];
	for (let y = 0; y < height; y++) {
		const row: TileType[] = [];
		for (let x = 0; x < width; x++) {
			const isBorder = x === 0 || y === 0 || x === width - 1 || y === height - 1;
			row.push(isBorder ? TileType.Wall : TileType.Floor);
		}
		tiles.push(row);
	}

	// Reserve a 2-tile margin around (1,1) as a safe spawn corridor.
	const isReservedSpawn = (x: number, y: number) => x <= 2 && y <= 2;

	// Scatter pillars deterministically. Skip duplicates and the spawn area.
	const placed = new Set<string>();
	let attempts = 0;
	const maxAttempts = pillarCount * 10;
	while (placed.size < pillarCount && attempts < maxAttempts) {
		attempts++;
		const x = 1 + Math.floor(rng() * (width - 2));
		const y = 1 + Math.floor(rng() * (height - 2));
		const key = `${x},${y}`;
		if (placed.has(key)) continue;
		if (isReservedSpawn(x, y)) continue;
		placed.add(key);
		tiles[y][x] = TileType.Wall;
	}

	return { width, height, tiles };
}

/**
 * Run `generateDungeon` inside a Node worker_thread so the generation work
 * never stalls the Colyseus simulation tick. Resolves with the generated map.
 *
 * Falls back to the synchronous implementation if the worker fails to spawn
 * (e.g. worker file missing in some bundling scenarios) — generation is fast
 * enough on the demo scale that the main-thread fallback is acceptable.
 */
export function generateDungeonInWorker(opts: GenerateDungeonOptions): Promise<TileMapData> {
	return new Promise((resolve, reject) => {
		let settled = false;
		try {
			const workerUrl = new URL('./DungeonGenerator.worker.js', import.meta.url);
			const worker = new Worker(workerUrl, { workerData: opts });
			worker.once('message', (msg: { ok: true; map: TileMapData } | { ok: false; error: string }) => {
				settled = true;
				if (msg.ok) {
					resolve(msg.map);
				} else {
					reject(new Error(msg.error));
				}
				worker.terminate().catch(() => {});
			});
			worker.once('error', (err) => {
				if (settled) return;
				settled = true;
				reject(err);
			});
			worker.once('exit', (code) => {
				if (settled) return;
				if (code !== 0) reject(new Error(`DungeonGenerator worker exited with code ${code}`));
			});
		} catch (err) {
			// Worker construction failed — fall back to in-process generation.
			try {
				resolve(generateDungeon(opts));
			} catch (innerErr) {
				reject(innerErr);
			}
		}
	});
}

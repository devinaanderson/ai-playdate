import { TileType, type TileMapData } from '../types/map.js';

/**
 * Build the static demo tilemap: a rectangular room surrounded by walls.
 * Both the server (collision) and client (rendering) read this so they stay in sync.
 */
export function buildStaticDemoMap(width = 20, height = 15): TileMapData {
	const tiles: TileType[][] = [];
	for (let y = 0; y < height; y++) {
		const row: TileType[] = [];
		for (let x = 0; x < width; x++) {
			const isBorder = x === 0 || y === 0 || x === width - 1 || y === height - 1;
			row.push(isBorder ? TileType.Wall : TileType.Floor);
		}
		tiles.push(row);
	}
	return { width, height, tiles };
}

export function isWalkable(map: TileMapData, x: number, y: number): boolean {
	if (x < 0 || y < 0 || x >= map.width || y >= map.height) return false;
	return map.tiles[y][x] === TileType.Floor;
}

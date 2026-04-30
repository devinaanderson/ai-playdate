/** Tile types used by the static demo tilemap. */
export enum TileType {
	Floor = 0,
	Wall = 1,
}

/** Direction of player input / facing. */
export type Direction = 'up' | 'down' | 'left' | 'right';

/** A simple 2D grid map. `tiles[y][x]` is the tile at column x, row y. */
export interface TileMapData {
	width: number;
	height: number;
	tiles: TileType[][];
}

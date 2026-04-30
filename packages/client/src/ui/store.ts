import { create } from 'zustand';

export interface PlayerView {
	sessionId: string;
	name: string;
	tileX: number;
	tileY: number;
	direction: 'up' | 'down' | 'left' | 'right';
	sprite: string;
	hp: number;
	maxHp: number;
	attackReadyAt: number;
	bonusDamage: number;
	bonusMaxHp: number;
	candyCount: number;
}

export interface EnemyView {
	id: string;
	name: string;
	tileX: number;
	tileY: number;
	hp: number;
	maxHp: number;
	alive: boolean;
	sprite: string;
	isBoss: boolean;
	scale: number;
}

export interface PowerupView {
	id: string;
	kind: string;
	tileX: number;
	tileY: number;
}

export interface MapView {
	width: number;
	height: number;
	/** Flattened tile array [y * width + x]. */
	tiles: number[];
	/** Biome theme key (one of DUNGEON_THEME_KEYS). */
	theme: string;
}

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'error';

interface GameStore {
	status: ConnectionStatus;
	error: string | null;
	selfSessionId: string | null;
	roomCode: string | null;
	players: Record<string, PlayerView>;
	enemies: Record<string, EnemyView>;
	powerups: Record<string, PowerupView>;
	map: MapView | null;
	gameOver: boolean;
	winners: string[];
	floor: number;
	floorCleared: boolean;
	setStatus: (status: ConnectionStatus, error?: string | null) => void;
	setSelf: (sessionId: string) => void;
	setRoomCode: (code: string) => void;
	setMap: (map: MapView) => void;
	upsertPlayer: (p: PlayerView) => void;
	removePlayer: (sessionId: string) => void;
	upsertEnemy: (e: EnemyView) => void;
	removeEnemy: (id: string) => void;
	upsertPowerup: (p: PowerupView) => void;
	removePowerup: (id: string) => void;
	setGameOver: (winners: string[]) => void;
	setFloor: (floor: number) => void;
	setFloorCleared: (floor: number) => void;
	clearFloorCleared: () => void;
	reset: () => void;
}

export const useGameStore = create<GameStore>((set) => ({
	status: 'idle',
	error: null,
	selfSessionId: null,
	roomCode: null,
	players: {},
	enemies: {},
	powerups: {},
	map: null,
	gameOver: false,
	winners: [],
	floor: 1,
	floorCleared: false,
	setStatus: (status, error = null) => set({ status, error }),
	setSelf: (sessionId) => set({ selfSessionId: sessionId }),
	setRoomCode: (code) => set({ roomCode: code }),
	setMap: (map) => set({ map }),
	upsertPlayer: (p) => set((s) => ({ players: { ...s.players, [p.sessionId]: p } })),
	removePlayer: (sessionId) =>
		set((s) => {
			const next = { ...s.players };
			delete next[sessionId];
			return { players: next };
		}),
	upsertEnemy: (e) => set((s) => ({ enemies: { ...s.enemies, [e.id]: e } })),
	removeEnemy: (id) =>
		set((s) => {
			const next = { ...s.enemies };
			delete next[id];
			return { enemies: next };
		}),
	upsertPowerup: (p) => set((s) => ({ powerups: { ...s.powerups, [p.id]: p } })),
	removePowerup: (id) =>
		set((s) => {
			const next = { ...s.powerups };
			delete next[id];
			return { powerups: next };
		}),
	setGameOver: (winners) => set({ gameOver: true, winners }),
	setFloor: (floor) => set({ floor }),
	setFloorCleared: (floor) => set({ floorCleared: true, floor }),
	clearFloorCleared: () => set({ floorCleared: false }),
	reset: () =>
		set({
			status: 'idle',
			error: null,
			selfSessionId: null,
			roomCode: null,
			players: {},
			enemies: {},
			powerups: {},
			map: null,
			gameOver: false,
			winners: [],
			floor: 1,
			floorCleared: false,
		}),
}));

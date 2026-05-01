import { Client, Room, getStateCallbacks } from 'colyseus.js';
import {
	DUNGEON_ROOM_NAME,
	DEFAULT_PLAYER_SPRITE,
	DEFAULT_ENEMY_SPRITE,
	DEFAULT_DUNGEON_THEME,
	SERVER_PORT,
	type ClientMessage,
	type ServerEvent,
} from '@ai-playdate/shared';
import { useGameStore, type PlayerView, type EnemyView, type MapView, type PowerupView } from '../ui/store.js';

/** DOM event names the Phaser scene listens for (combat feedback). */
export const COMBAT_EVENT = 'ai-playdate:combat';
export type CombatEventDetail =
	| { type: 'damage'; targetId: string; amount: number; tileX: number; tileY: number }
	| {
			type: 'attackPerformed';
			sessionId: string;
			attackerSpriteKey: string;
			fromTileX: number;
			fromTileY: number;
			toTileX: number;
			toTileY: number;
	  }
	| {
			type: 'powerupCollected';
			sessionId: string;
			powerupId: string;
			kind: string;
			tileX: number;
			tileY: number;
	  };

let client: Client | null = null;
let room: Room | null = null;

function getClient(): Client {
	if (client) return client;
	const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
	// In dev, connect directly to the Colyseus port.
	// In production (single-origin Render deploy), use the same host.
	const defaultUrl = import.meta.env.DEV
		? `${proto}://localhost:${SERVER_PORT}`
		: `${proto}://${window.location.host}`;
	const url = import.meta.env.VITE_SERVER_URL ?? defaultUrl;
	client = new Client(url);
	return client;
}

export function getRoom(): Room | null {
	return room;
}

/** Host creates a new dungeon room. */
export async function createRoom(name: string, sprite: string): Promise<Room> {
	const store = useGameStore.getState();
	store.setStatus('connecting');
	try {
		const c = getClient();
		const r = await c.create(DUNGEON_ROOM_NAME, { name, sprite });
		setupRoom(r);
		return r;
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		store.setStatus('error', message);
		throw err;
	}
}

/** Joiner connects to an existing room by its 4-digit room code. */
export async function joinRoomByCode(code: string, name: string, sprite: string): Promise<Room> {
	const store = useGameStore.getState();
	store.setStatus('connecting');
	try {
		const c = getClient();
		const r = await c.join(DUNGEON_ROOM_NAME, { name, sprite, roomCode: code });
		setupRoom(r);
		return r;
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		store.setStatus('error', message);
		throw err;
	}
}

/** Join the first available open dungeon. */
export async function joinRandomRoom(name: string, sprite: string): Promise<Room> {
	const store = useGameStore.getState();
	store.setStatus('connecting');
	try {
		const c = getClient();
		const r = await c.join(DUNGEON_ROOM_NAME, { name, sprite });
		setupRoom(r);
		return r;
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		store.setStatus('error', message);
		throw err;
	}
}

function setupRoom(r: Room): void {
	room = r;
	const store = useGameStore.getState();
	store.setSelf(r.sessionId);
	store.setRoomCode(r.roomId);
	store.setStatus('connected');

	// The schema state usually isn't populated yet when create()/joinById() resolves —
	// it arrives in the first state patch. Push immediately if it happens to be ready,
	// then also push on the very first state change so we cover the async case.
	const state = r.state as any;
	if (state.roomCode) {
		store.setRoomCode(state.roomCode);
	}
	if (state.width > 0 && state.tiles.length > 0) {
		pushMapToStore(state);
	}
	r.onStateChange.once((s: any) => {
		if (s.roomCode) {
			useGameStore.getState().setRoomCode(s.roomCode);
		}
		if (s.width > 0 && s.tiles.length > 0 && !useGameStore.getState().map) {
			pushMapToStore(s);
		}
	});

	wireRoomEvents(r);
}

function pushMapToStore(state: any): void {
	const map: MapView = {
		width: state.width,
		height: state.height,
		tiles: Array.from(state.tiles) as number[],
		theme: state.theme || DEFAULT_DUNGEON_THEME,
	};
	useGameStore.getState().setMap(map);
}

export function leaveRoom(): void {
	if (room) {
		room.leave();
		room = null;
	}
	useGameStore.getState().reset();
}

export function send(msg: ClientMessage): void {
	if (!room) return;
	const { type, ...rest } = msg;
	room.send(type, rest);
}

function wireRoomEvents(r: Room): void {
	const store = useGameStore.getState();
	const $ = getStateCallbacks(r);

	$(r.state).players.onAdd((player: any, sessionId: string) => {
		store.upsertPlayer(toPlayerView(sessionId, player));
		$(player).onChange(() => {
			useGameStore.getState().upsertPlayer(toPlayerView(sessionId, player));
		});
	});

	$(r.state).players.onRemove((_player: any, sessionId: string) => {
		useGameStore.getState().removePlayer(sessionId);
	});

	$(r.state).enemies.onAdd((enemy: any, id: string) => {
		store.upsertEnemy(toEnemyView(id, enemy));
		$(enemy).onChange(() => {
			useGameStore.getState().upsertEnemy(toEnemyView(id, enemy));
		});
	});

	$(r.state).enemies.onRemove((_enemy: any, id: string) => {
		useGameStore.getState().removeEnemy(id);
	});

	$(r.state).powerups.onAdd((pw: any, id: string) => {
		store.upsertPowerup(toPowerupView(id, pw));
		$(pw).onChange(() => {
			useGameStore.getState().upsertPowerup(toPowerupView(id, pw));
		});
	});

	$(r.state).powerups.onRemove((_pw: any, id: string) => {
		useGameStore.getState().removePowerup(id);
	});

	$(r.state).listen('floor', (_newFloor: number) => {
		setTimeout(() => {
			const s = r.state as any;
			if (s.width > 0 && s.tiles.length > 0) {
				pushMapToStore(s);
			}
		}, 100);
	});

	r.onMessage('damage', (msg: ServerEvent) => {
		dispatchCombatEvent(msg as CombatEventDetail);
	});
	r.onMessage('attackPerformed', (msg: ServerEvent) => {
		dispatchCombatEvent(msg as CombatEventDetail);
	});
	r.onMessage('gameOver', (msg: { winners: string[] }) => {
		useGameStore.getState().setGameOver(msg.winners ?? []);
	});
	r.onMessage('floorCleared', (msg: { floor: number }) => {
		useGameStore.getState().setFloorCleared(msg.floor);
	});

	r.onMessage('powerupCollected', (msg: ServerEvent) => {
		dispatchCombatEvent(msg as CombatEventDetail);
	});

	r.onLeave(() => {
		useGameStore.getState().reset();
		room = null;
	});

	r.onError((code, message) => {
		useGameStore.getState().setStatus('error', `${code}: ${message ?? ''}`);
	});
}

function dispatchCombatEvent(detail: CombatEventDetail): void {
	window.dispatchEvent(new CustomEvent<CombatEventDetail>(COMBAT_EVENT, { detail }));
}

function toPlayerView(sessionId: string, p: any): PlayerView {
	return {
		sessionId,
		name: p.name,
		tileX: p.tileX,
		tileY: p.tileY,
		direction: p.direction,
		sprite: p.sprite || DEFAULT_PLAYER_SPRITE,
		hp: p.hp,
		maxHp: p.maxHp,
		attackReadyAt: p.attackReadyAt,
		bonusDamage: p.bonusDamage ?? 0,
		bonusMaxHp: p.bonusMaxHp ?? 0,
		candyCount: p.candyCount ?? 0,
	};
}

function toEnemyView(id: string, e: any): EnemyView {
	return {
		id,
		name: e.name,
		tileX: e.tileX,
		tileY: e.tileY,
		hp: e.hp,
		maxHp: e.maxHp,
		alive: e.alive,
		sprite: e.sprite || DEFAULT_ENEMY_SPRITE,
		isBoss: !!e.isBoss,
		scale: typeof e.scale === 'number' && e.scale > 0 ? e.scale : 1,
	};
}

function toPowerupView(id: string, pw: any): PowerupView {
	return {
		id,
		kind: pw.kind || 'sitrusBerry',
		tileX: pw.tileX,
		tileY: pw.tileY,
	};
}

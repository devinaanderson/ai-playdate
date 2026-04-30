import type { Direction } from './map.js';

/** Messages sent from the client to the server. */
export type ClientMessage =
	| { type: 'move'; direction: Direction }
	| { type: 'stop' }
	| { type: 'attack' }
	| { type: 'ping'; t: number };

export type ClientMessageType = ClientMessage['type'];

/**
 * Server → client broadcasts (sent via `room.broadcast()`).
 * Pure event payloads, never authoritative state — state lives in the schema.
 */
export type ServerEvent =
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
	| { type: 'gameOver'; winners: string[] }
	| { type: 'floorCleared'; floor: number }
	| {
			type: 'powerupCollected';
			sessionId: string;
			powerupId: string;
			kind: string;
			tileX: number;
			tileY: number;
	  };

export type ServerEventType = ServerEvent['type'];

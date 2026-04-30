import { createServer } from 'node:http';
import express from 'express';
import { Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { monitor } from '@colyseus/monitor';
import { DUNGEON_ROOM_NAME, SERVER_PORT } from '@ai-playdate/shared';
import { DungeonRoom } from './rooms/DungeonRoom.js';
import logger from './logger.js';

const app = express();
app.get('/health', (_req, res) => res.json({ ok: true }));
app.use('/colyseus', monitor());

const httpServer = createServer(app);
const gameServer = new Server({
	transport: new WebSocketTransport({ server: httpServer }),
});

gameServer.define(DUNGEON_ROOM_NAME, DungeonRoom).filterBy(['roomCode']);

const port = Number(process.env.PORT ?? SERVER_PORT);
gameServer.listen(port).then(() => {
	logger.info({ port }, 'server listening on ws://localhost:%d', port);
	logger.info({ port }, 'monitor at http://localhost:%d/colyseus', port);
});

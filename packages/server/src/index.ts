import { createServer } from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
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

// Serve the compiled Vite client in production (single-service deploy)
const clientDist = path.resolve(process.cwd(), 'packages/client/dist');
if (process.env.NODE_ENV === 'production' && fs.existsSync(clientDist)) {
	app.use(express.static(clientDist));
	app.get('*', (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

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

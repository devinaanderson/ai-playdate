import { parentPort, workerData } from 'node:worker_threads';
import { generateDungeon, type GenerateDungeonOptions } from './DungeonGenerator.js';

if (!parentPort) {
	throw new Error('DungeonGenerator.worker.ts must be run inside a worker_thread');
}

try {
	const map = generateDungeon(workerData as GenerateDungeonOptions);
	parentPort.postMessage({ ok: true, map });
} catch (err) {
	parentPort.postMessage({ ok: false, error: err instanceof Error ? err.message : String(err) });
}

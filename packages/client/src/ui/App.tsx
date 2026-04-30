import { useEffect, useRef, useState } from 'react';
import Phaser from 'phaser';
import { ATTACK_COOLDOWN_MS, FLOOR_CLEAR_DELAY_MS, PLAYER_SPRITE_KEYS } from '@ai-playdate/shared';
import { useGameStore } from './store.js';
import { createRoom, joinRoomByCode, joinRandomRoom, leaveRoom } from '../network/colyseusClient.js';
import { createPhaserGame } from '../phaser/PhaserGame.js';

const SPRITE_COLORS: Record<string, string> = {
	pikachu: '#f7d63a',
	charmander: '#e87040',
	bulbasaur: '#5dba6b',
	squirtle: '#5090d0',
};

export function App() {
	const status = useGameStore((s) => s.status);
	const error = useGameStore((s) => s.error);
	const players = useGameStore((s) => s.players);
	const enemies = useGameStore((s) => s.enemies);
	const selfSessionId = useGameStore((s) => s.selfSessionId);
	const roomCode = useGameStore((s) => s.roomCode);
	const gameOver = useGameStore((s) => s.gameOver);
	const winners = useGameStore((s) => s.winners);
	const floor = useGameStore((s) => s.floor);
	const floorCleared = useGameStore((s) => s.floorCleared);
	const [name, setName] = useState('Hero');
	const [joinCode, setJoinCode] = useState('');
	const [selectedSprite, setSelectedSprite] = useState<string>('pikachu');
	const [now, setNow] = useState(Date.now());
	const containerRef = useRef<HTMLDivElement | null>(null);
	const gameRef = useRef<Phaser.Game | null>(null);

	useEffect(() => {
		if (status !== 'connected') return;
		const id = setInterval(() => setNow(Date.now()), 100);
		return () => clearInterval(id);
	}, [status]);

	useEffect(() => {
		if (floorCleared) {
			const timer = setTimeout(() => {
				useGameStore.getState().clearFloorCleared();
			}, FLOOR_CLEAR_DELAY_MS);
			return () => clearTimeout(timer);
		}
	}, [floorCleared]);

	useEffect(() => {
		if (status !== 'connected') return;
		if (!containerRef.current) return;
		if (gameRef.current) return;
		gameRef.current = createPhaserGame(containerRef.current);
		return () => {
			gameRef.current?.destroy(true);
			gameRef.current = null;
		};
	}, [status]);

	if (status !== 'connected') {
		return (
			<div style={styles.center}>
				<div style={styles.card}>
					<h1 style={{ margin: 0 }}>AI Playdate</h1>
					<p style={{ opacity: 0.7 }}>Real-time co-op dungeon crawler demo</p>
					<label style={styles.label}>
						Name
						<input
							style={styles.input}
							value={name}
							onChange={(e) => setName(e.target.value)}
							maxLength={16}
						/>
					</label>
					<div
						style={{
							display: 'grid',
							gridTemplateColumns: `repeat(${PLAYER_SPRITE_KEYS.length}, 1fr)`,
							gap: 8,
						}}
					>
						{PLAYER_SPRITE_KEYS.map((key) => (
							<button
								key={key}
								onClick={() => setSelectedSprite(key)}
								style={{
									...styles.spriteBtn,
									border: selectedSprite === key ? '2px solid #ffeb3b' : '2px solid #333',
									background: selectedSprite === key ? '#2a2f3a' : '#0f1218',
								}}
							>
								<div
									style={{
										width: 32,
										height: 32,
										borderRadius: 4,
										background: SPRITE_COLORS[key] ?? '#888',
									}}
								/>
								<span style={{ fontSize: 11, textTransform: 'capitalize' }}>{key}</span>
							</button>
						))}
					</div>
					<button
						style={styles.button}
						onClick={() => void createRoom(name, selectedSprite)}
						disabled={status === 'connecting'}
					>
						{status === 'connecting' ? 'Connecting...' : 'Host New Dungeon'}
					</button>
					<div style={styles.divider}>— or join an existing room —</div>
					<button
						style={{ ...styles.button, background: '#ff9800' }}
						onClick={() => void joinRandomRoom(name, selectedSprite)}
						disabled={status === 'connecting'}
					>
						Join Random Dungeon
					</button>
					<label style={styles.label}>
						Room Code
						<input
							style={styles.input}
							value={joinCode}
							onChange={(e) => setJoinCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
							placeholder="0000"
							maxLength={4}
							pattern="[0-9]*"
							inputMode="numeric"
						/>
					</label>
					<button
						style={{ ...styles.button, background: '#2196f3' }}
						onClick={() => void joinRoomByCode(joinCode.trim(), name, selectedSprite)}
						disabled={status === 'connecting' || !joinCode.trim()}
					>
						Join Room
					</button>
					{error && <div style={styles.error}>Error: {error}</div>}
				</div>
			</div>
		);
	}

	return (
		<div style={styles.layout}>
			<div ref={containerRef} id="game-container" />
			<div style={styles.hud}>
				{roomCode && (
					<div style={styles.roomCodeBox}>
						<span style={{ opacity: 0.6 }}>Room Code:</span>{' '}
						<strong style={{ fontSize: 16, letterSpacing: 1 }}>{roomCode}</strong>
						<button
							style={styles.copyBtn}
							onClick={() => void navigator.clipboard.writeText(roomCode)}
							title="Copy room code"
						>
							Copy
						</button>
					</div>
				)}
				<strong>Players</strong>
				<ul style={{ margin: 0, paddingLeft: 16 }}>
					{Object.values(players).map((p) => (
						<li key={p.sessionId}>
							{p.name}
							{p.sessionId === selfSessionId ? ' (you)' : ''} — HP {p.hp}/{p.maxHp}
						</li>
					))}
				</ul>
				{Object.values(enemies).length > 0 && (
					<>
						<strong style={{ display: 'block', marginTop: 8 }}>Enemies</strong>
						<ul style={{ margin: 0, paddingLeft: 16 }}>
							{Object.values(enemies).map((e) => (
								<li key={e.id} style={{ opacity: e.alive ? 1 : 0.4 }}>
									{e.name} — HP {e.hp}/{e.maxHp}
									{!e.alive ? ' (defeated)' : ''}
								</li>
							))}
						</ul>
					</>
				)}
				<button style={{ ...styles.button, marginTop: 8 }} onClick={leaveRoom}>
					Leave
				</button>
				{(() => {
					const me = selfSessionId ? players[selfSessionId] : null;
					if (!me) return null;
					const remaining = Math.max(0, (me.attackReadyAt ?? 0) - now);
					const ratio = 1 - Math.min(1, remaining / ATTACK_COOLDOWN_MS);
					const ready = remaining <= 0;
					return (
						<div style={{ marginTop: 10 }}>
							<div style={{ fontSize: 11, opacity: 0.7, marginBottom: 4 }}>
								Attack {ready ? '(ready)' : `(${(remaining / 1000).toFixed(1)}s)`}
							</div>
							<div style={styles.cooldownBg}>
								<div
									style={{
										...styles.cooldownFill,
										width: `${ratio * 100}%`,
										background: ready ? '#4caf50' : '#ff9800',
									}}
								/>
							</div>
						</div>
					);
				})()}
				<div style={{ fontSize: 11, opacity: 0.6, marginTop: 8 }}>
					Move: arrow keys / WASD
					<br />
					Attack: Space
				</div>
			</div>
			{floorCleared && (
				<div style={styles.victoryOverlay}>
					<div style={styles.victoryCard}>
						<h1 style={{ margin: 0, color: '#ffeb3b' }}>Floor {floor} Cleared!</h1>
						<p style={{ opacity: 0.8 }}>Preparing next floor...</p>
					</div>
				</div>
			)}
		</div>
	);
}

const styles: Record<string, React.CSSProperties> = {
	center: {
		minHeight: '100vh',
		display: 'flex',
		alignItems: 'center',
		justifyContent: 'center',
	},
	card: {
		background: '#1c1f27',
		padding: 24,
		borderRadius: 8,
		minWidth: 320,
		display: 'flex',
		flexDirection: 'column',
		gap: 12,
	},
	label: { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 14 },
	spriteBtn: {
		display: 'flex',
		flexDirection: 'column' as const,
		alignItems: 'center',
		gap: 4,
		padding: 8,
		borderRadius: 6,
		cursor: 'pointer',
		color: '#eee',
	},
	input: {
		padding: 8,
		fontSize: 14,
		background: '#0f1218',
		border: '1px solid #333',
		color: '#eee',
		borderRadius: 4,
	},
	button: {
		padding: '10px 14px',
		background: '#4caf50',
		border: 0,
		borderRadius: 4,
		color: 'white',
		fontSize: 14,
		cursor: 'pointer',
	},
	error: { color: '#ff6b6b', fontSize: 13 },
	divider: { textAlign: 'center', opacity: 0.4, fontSize: 12 },
	layout: { display: 'flex', gap: 16, padding: 16 },
	hud: {
		background: '#1c1f27',
		padding: 12,
		borderRadius: 6,
		minWidth: 220,
		fontSize: 13,
		height: 'fit-content',
	},
	roomCodeBox: {
		marginBottom: 8,
		padding: '6px 8px',
		background: '#0f1218',
		borderRadius: 4,
		display: 'flex',
		alignItems: 'center',
		gap: 6,
	},
	copyBtn: {
		marginLeft: 'auto',
		padding: '2px 8px',
		background: '#333',
		border: 0,
		borderRadius: 3,
		color: '#ccc',
		fontSize: 11,
		cursor: 'pointer',
	},
	victoryOverlay: {
		position: 'fixed',
		inset: 0,
		background: 'rgba(0, 0, 0, 0.65)',
		display: 'flex',
		alignItems: 'center',
		justifyContent: 'center',
		zIndex: 100,
	},
	cooldownBg: {
		width: '100%',
		height: 6,
		background: '#0f1218',
		borderRadius: 3,
		overflow: 'hidden',
	},
	cooldownFill: {
		height: '100%',
		transition: 'width 80ms linear',
	},
	victoryCard: {
		background: '#1c1f27',
		padding: 32,
		borderRadius: 8,
		display: 'flex',
		flexDirection: 'column',
		gap: 12,
		alignItems: 'center',
		textAlign: 'center',
		minWidth: 320,
		boxShadow: '0 0 40px rgba(255, 235, 59, 0.3)',
	},
};

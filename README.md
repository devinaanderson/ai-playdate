# AI Playdate

Real-time co-op Pokemon Mystery Dungeon browser game (POC demo).

## Quick start

```bash
npm install
npm run dev
```

- Server: <http://localhost:2567>
- Client: <http://localhost:5173>

Open the client in two browser windows and use the **Host** / **Join** flow to test multiplayer.

## Workspaces

- `packages/shared` — shared types, constants, message contracts
- `packages/server` — Colyseus authoritative game server
- `packages/client` — Phaser + React + Vite browser client

## Scripts

- `npm run dev` — build shared once, then run server + client in watch mode
- `npm run build` — build all packages for production
- `npm run typecheck` — project-wide TypeScript build (no emit)

See [`docs/TECHNICAL_PLAN.md`](docs/TECHNICAL_PLAN.md) for architecture.

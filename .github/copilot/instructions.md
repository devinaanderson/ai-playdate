# AI Playdate — Copilot Instructions

## Project Overview

This is a **one-day proof-of-concept demo** of a Real-Time Co-op Pokemon Mystery Dungeon browser game. The goal is two laptops connecting via a room code, walking around a procedurally generated room together, and using one ability to defeat a single enemy. **Phases 1–3 (foundation, dungeon generation, combat) are the priority. Phases 4+ are out of scope.**

## Tech Stack (Demo)

- **Monorepo**: npm workspaces, TypeScript throughout, `tsc --build` project references
- **Client**: Phaser 3 + React 18 + Zustand (UI-projection only) + Vite
- **Server**: Colyseus (pinned minor version) on Node.js 20 LTS
- **Persistence**: **None.** All state is in-memory inside the Colyseus room. Server restart = clean slate.
- **Auth**: **None.** Anonymous Colyseus session IDs. Lobby is a room code (`client.create("dungeon")` → share `room.roomId`; `client.joinById(code)`).
- **Networking**: WebSockets via Colyseus, server-authoritative, **input-delay model only — no client-side prediction or reconciliation.**
- **Assets**: `assetpack` (Phaser-official, free, Vite plugin). Placeholders are acceptable.
- **Logging**: `pino` structured JSON.
- **Hosting (demo)**: `npm run dev` on the host laptop. Cross-network fallback: `ngrok http 5173` + `ngrok http 2567`.
- **Shared Package**: `packages/shared/` — types and constants shared between client and server.

**Deferred (do NOT implement for the demo):** PostgreSQL, Drizzle, Redis, Passport/JWT/OAuth, client-side prediction, lag compensation, mobile, Docker, CI/CD, Fly.io, leaderboards, evolution, items, XP/leveling, type chart, AI pathfinding, multi-room dungeon generation, fog of war, minimap, chat, audio.

## Key Architecture Principles

1. **Server-Authoritative**: All game logic runs on the server. The client sends input intents and renders state. Never trust the client.
2. **Shared Types**: Game types live in `packages/shared/` and are imported by both client and server.
3. **Pure Grid Movement**: Tile-to-tile movement only. Adjacency checks for combat. No AABB, no continuous physics, no aim cones.
4. **Input-Delay Networking**: Client sends `{ dir }` or `{ type: "attack" }`, waits for the server schema update, tweens to the new tile (~150ms). No prediction.
5. **Phaser ↔ React Boundary**: React owns the DOM overlay (Host/Join screen, HP, win state). Phaser owns the canvas and per-frame state. Zustand carries only the **UI projection** — never push 20Hz state into React.
6. **Worker-thread Dungeon Generation**: `DungeonGenerator` runs in a `worker_thread` with a seedable PRNG so generation never stalls the simulation tick and is reproducible.

## Code Conventions

- TypeScript strict mode everywhere
- Prefer `interface` over `type` for object shapes
- Use barrel exports (`index.ts`) in each module directory
- Name files in PascalCase for classes/components, camelCase for utilities
- Colyseus state schemas go in `packages/server/src/rooms/schema/`
- Phaser scenes go in `packages/client/src/phaser/scenes/`
- React components/screens go in `packages/client/src/ui/`

## Project Structure

```
packages/
  shared/    — Shared TypeScript types, constants
  server/    — Colyseus game server (in-memory only)
  client/    — Phaser + React browser client
docs/        — Technical plan
```

## Important Context

- See [docs/TECHNICAL_PLAN.md](../../docs/TECHNICAL_PLAN.md) for the full demo plan, architecture diagram, and demo-minimum checklists per phase.
- This is a one-day demo that will likely not be touched after demo day. Pokemon names/mechanics are used as reference — IP risk is accepted because nothing is being publicly hosted.
- Performance targets are loose: 60fps client and a stable Colyseus room are sufficient. No CCU goals.

# Real-Time Co-op Pokemon Mystery Dungeon — Technical Plan

> **POC Demo Scope (current build target):** This plan is being executed as a **one-day proof-of-concept demo** between two laptops on different browsers. Phases 1–3 (foundation, dungeon generation, combat) are the priority. Phases 4–6 (progression, multiplayer polish, content) are **stretch / unlikely to be reached** and are kept here only as future direction. There is no auth, no database, no client-side prediction, and no IP sanitization for the demo. Sections below have been trimmed accordingly; deferred subsystems are explicitly called out.

## Vision

A browser-based, real-time co-op dungeon crawler inspired by Pokemon Mystery Dungeon. Players team up (2–4 players) to explore procedurally generated dungeons, fight enemies in real-time combat, recruit Pokemon, and progress through a story campaign — all from a web browser with no install required.

**Demo vertical slice:** Two players join via a room code, walk around a small generated room together, and use one ability to defeat a single enemy.

---

## Core Game Pillars

| Pillar                  | Description                                                                    |
| ----------------------- | ------------------------------------------------------------------------------ |
| **Real-Time Combat**    | Action-combat with cooldowns, dodging, and ability targeting — not turn-based  |
| **Co-op Multiplayer**   | 2–4 players per dungeon run, seamless join via lobby/invite link               |
| **Procedural Dungeons** | Roguelike floor generation with rooms, corridors, traps, items, and boss rooms |
| **Pokemon Progression** | Recruit Pokemon, level up, learn moves, evolve — persistent across runs        |
| **Browser-Native**      | Runs in any modern browser, no plugins, mobile-friendly stretch goal           |

---

## Technology Stack

### Game Client (Browser)

| Layer                | Technology                    | Rationale                                                                                                                                                                                                 |
| -------------------- | ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Game Engine**      | **Phaser 3**                  | Best-in-class 2D browser engine. Tilemap support, sprite animations, camera systems, input handling. Perfect for top-down dungeon crawlers.                                                               |
| **Language**         | **TypeScript**                | Type safety across the full stack. Catches bugs at compile time in a complex game codebase.                                                                                                               |
| **UI Overlay**       | **React 18**                  | Menus, HUD, inventory, chat, party management — rendered as DOM overlay on top of Phaser canvas.                                                                                                          |
| **State Management** | **Zustand**                   | Lightweight. Used **only** as a one-way bridge for UI-projection state (HP, room code, win state). Per-frame data stays inside Phaser — never push 20Hz state into React or you'll trigger render storms. |
| **Build Tool**       | **Vite**                      | Fast HMR for development. Tree-shaking for production. First-class TypeScript support.                                                                                                                    |
| **Asset Loading**    | **assetpack** + Phaser Loader | `assetpack` (Phaser-official, free, Vite plugin) replaces TexturePacker / Free Texture Packer. No manual sprite-sheet exports. Tiled JSON for maps.                                                       |

### Game Server

| Layer                  | Technology                            | Rationale                                                                                                                                        |
| ---------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Framework**          | **Colyseus 0.15+**                    | Purpose-built multiplayer game server for Node.js. Room-based architecture, automatic state synchronization, matchmaking, reconnection handling. |
| **Language**           | **TypeScript**                        | Shared types/interfaces with client. Same language across the stack.                                                                             |
| **Runtime**            | **Node.js 20 LTS**                    | Non-blocking I/O ideal for managing many concurrent WebSocket connections.                                                                       |
| **Game Logic**         | **Server-Authoritative**              | All combat resolution, movement validation, loot drops, and dungeon state run on the server. Client is a dumb renderer + input sender.           |
| **Physics/Collision**  | **Pure grid (tile-based)**            | Tile-to-tile movement only. Adjacency checks for combat. No AABB, no continuous physics. Simplest correct model for the demo.                    |
| **Dungeon Generation** | **`worker_thread`**                   | Generation runs off the main event loop so it never stalls the simulation tick. Trivial to set up and avoids a known footgun.                    |
| **RNG**                | **Seedable PRNG** (e.g. `seedrandom`) | Deterministic dungeon generation from day one — enables reproducible bug repros and tests.                                                       |

### Networking (Demo Configuration)

| Concern             | Approach                                                                                                                                                                                            |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Transport**       | WebSockets via Colyseus.                                                                                                                                                                            |
| **State Sync**      | Colyseus Schema-based sync — automatic delta compression. Keep schemas lean (`MapSchema` of primitive-fielded entities). Avoid nested `ArraySchema<ArraySchema>`.                                   |
| **Input Model**     | **Input-delay only.** Client sends an intent (`{ dir: "N" }` / `{ type: "attack" }`), waits for the server schema update, then tweens the sprite to its new tile. No prediction, no reconciliation. |
| **Tween duration**  | ~150ms tile-to-tile tween on the client to mask round-trip latency. Feels fine on LAN/ngrok.                                                                                                        |
| **Reconnection**    | Colyseus default seat reservation. Free if rooms are architected normally; not a demo goal but don't actively break it.                                                                             |
| **Lobby / Join**    | Host calls `client.create("dungeon")` and shares `room.roomId` (or a 4-char alias generated in `onCreate`) as the **room code**. Joiner calls `client.joinById(code)`. No accounts.                 |
| **Sticky sessions** | Required if ever hosted behind a load balancer. Not relevant for the single-process demo, but documented so devs don't get surprised later.                                                         |

> **Deferred (post-demo):** client-side prediction, server reconciliation, lag compensation, entity interpolation buffers, latency indicators, host migration.

### Database & Persistence

**Demo:** None. All state lives in-process inside the Colyseus room. Server restart = clean slate. No PostgreSQL, no Redis, no ORM, no auth.

**If/when persistence is needed (post-demo):**

| Layer                | Technology                           | Rationale                                                                                                |
| -------------------- | ------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| **Primary DB**       | SQLite (local) → PostgreSQL (hosted) | Start with SQLite via Drizzle for zero setup; only swap in Postgres when running on managed infra.       |
| **ORM**              | Drizzle ORM                          | Same query builder works against both.                                                                   |
| **Cache / Sessions** | Skip until multi-instance            | An in-process `Map` covers matchmaking queues for <500 CCU. Add Redis only when scaling horizontally.    |
| **Auth**             | Light JWT module (~30 LOC)           | Drop Passport/OAuth. Optional guest handle in `localStorage` is enough until real accounts are required. |

### Asset Pipeline

**Demo:** Placeholder colored rectangles are acceptable. Swap in real sprites only if there is leftover time.

| Asset Type                     | Tool                                                 | Format                                                                                                                        |
| ------------------------------ | ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| **Tilemaps**                   | Tiled Map Editor (optional for demo)                 | JSON export, loaded by Phaser. A hand-built single rectangular room is fine for the demo.                                     |
| **Sprites**                    | Aseprite (or any pixel editor)                       | PNG sprite sheets.                                                                                                            |
| **Texture Packing / Pipeline** | **`assetpack`** (Phaser-official, free, Vite plugin) | Replaces TexturePacker / Free Texture Packer. Watches `src/assets/`, produces atlases + Phaser-compatible JSON automatically. |
| **Audio**                      | Audacity / LMMS (post-demo)                          | OGG Vorbis for music, WAV/MP3 for SFX.                                                                                        |

### Infrastructure & DevOps

**Demo:** Run everything on the host laptop.

- `npm run dev` boots Vite (`:5173`) + Colyseus (`:2567`) concurrently.
- Same-LAN demo: share host LAN IP + room code with the second laptop.
- Cross-network demo (fallback): `ngrok http 5173` and `ngrok http 2567` — no deploy needed.
- **Logging:** `pino` from day one (structured JSON, free observability, ~5 minutes to set up).

**Deferred for post-demo:** Docker, GitHub Actions CI/CD, Fly.io/Railway, Cloudflare Pages/Vercel, Neon/Supabase, Grafana + Prometheus.

---

## Project Structure (Demo)

```
ai-playdate/
├── docs/
│   └── TECHNICAL_PLAN.md
├── packages/
│   ├── shared/                    # Shared types, constants
│   │   ├── src/
│   │   │   ├── types/             # Player, Enemy, Tile, ClientMessage
│   │   │   ├── constants/         # Tile size, tick rate, ability data
│   │   │   └── index.ts
│   │   └── package.json
│   ├── server/                    # Colyseus server
│   │   ├── src/
│   │   │   ├── rooms/
│   │   │   │   ├── DungeonRoom.ts
│   │   │   │   └── schema/
│   │   │   │       ├── DungeonState.ts
│   │   │   │       ├── Player.ts
│   │   │   │       └── Enemy.ts
│   │   │   ├── systems/
│   │   │   │   ├── MovementSystem.ts
│   │   │   │   ├── CombatSystem.ts
│   │   │   │   └── DungeonGenerator.ts   # runs in worker_thread, seedable RNG
│   │   │   └── index.ts
│   │   └── package.json
│   └── client/                    # Phaser + React
│       ├── src/
│       │   ├── phaser/
│       │   │   ├── scenes/
│       │   │   │   ├── BootScene.ts
│       │   │   │   └── DungeonScene.ts
│       │   │   └── PhaserGame.ts
│       │   ├── ui/
│       │   │   ├── App.tsx              # Host / Join screen + minimal HUD
│       │   │   └── store.ts             # Zustand UI-projection store
│       │   ├── network/
│       │   │   └── colyseusClient.ts
│       │   ├── assets/                  # Managed by assetpack
│       │   └── main.tsx
│       ├── index.html
│       ├── vite.config.ts
│       └── package.json
├── .github/
│   └── copilot/
│       ├── instructions.md
│       └── agents/
├── package.json                   # npm workspaces root
├── tsconfig.base.json             # uses TS project references
└── README.md
```

**Deferred directories:** `assets-source/`, `packages/server/src/db/`, `packages/server/src/rooms/LobbyRoom.ts`, `.github/workflows/`, `docker-compose.yml`, `packages/server/src/systems/AISystem.ts`, `ItemSystem.ts`, `ProgressionSystem.ts`.

---

## Architecture Diagram (Demo)

```
┌────────────── Laptop A (Host) ───────────────┐    ┌────── Laptop B (Joiner) ──────┐
│  Browser                                     │    │  Browser                      │
│  ┌──────────┐   ┌──────────┐                 │    │  ┌──────────┐  ┌──────────┐  │
│  │ Phaser   │   │ React    │ Host/Join UI    │    │  │ Phaser   │  │ React    │  │
│  │ Dungeon  │   │ HUD      │                 │    │  │ Scene    │  │ HUD      │  │
│  │ Scene    │   │          │                 │    │  │          │  │          │  │
│  └────┬─────┘   └────┬─────┘                 │    │  └────┬─────┘  └────┬─────┘  │
│       └── Zustand UI-projection store ──┘    │    │       └── Zustand ──┘        │
│                  │                           │    │              │               │
│       Colyseus client SDK                    │    │   Colyseus client SDK        │
│                  │  WebSocket                │    │              │  WebSocket    │
│  ┌───────────────▼───────────────────────┐   │    │              │               │
│  │ Node.js + Colyseus (localhost:2567)   │◄──┼────┼──────────────┘               │
│  │  - DungeonRoom (in-memory state)      │   │    │  (LAN IP or ngrok tunnel)    │
│  │  - DungeonGenerator (worker_thread,   │   │    │                              │
│  │    seedable RNG)                      │   │    │                              │
│  │  - MovementSystem, CombatSystem       │   │    │                              │
│  └───────────────────────────────────────┘   │    │                              │
└──────────────────────────────────────────────┘    └──────────────────────────────┘

No database. No Redis. No auth. Server restart = clean slate.
```

---

## Key Technical Decisions

### Why Colyseus over raw WebSockets?

Colyseus provides room management, automatic state delta synchronization, reconnection handling, matchmaking, and a client SDK — all battle-tested for multiplayer games. Building this from scratch would take months.

### Why Phaser over Unity WebGL or Three.js?

PMD is a 2D tile-based game. Phaser is the gold standard for 2D browser games with built-in tilemap support, sprite animation, and camera systems. Unity WebGL has massive bundle sizes (20MB+). Three.js is 3D-focused.

### Why Server-Authoritative?

In a multiplayer game, the server must be the source of truth for combat, loot, and progression. Client-side authority enables cheating. All game logic runs on the server; the client only sends inputs and renders the received state.

### Why TypeScript Monorepo?

Shared types between client and server eliminate an entire class of bugs. npm workspaces + `tsc --build` project references keep it simple without Turborepo/Nx overhead.

### Why Pure Grid Movement (Demo)?

The original plan called for "grid + real-time aim" — feasible long-term but requires a hitbox system, server tick design, and reconciliation work that doesn't fit a one-day demo. Pure tile-to-tile movement with adjacency-based combat is the cheapest correct model and reads as "PMD-style" out of the box.

### Why No Client Prediction?

Building correct prediction + reconciliation is weeks of work and Colyseus does not give it for free. At LAN/ngrok latency (~50ms RTT) input-delay with a short tween feels fine. Add prediction only if playtesting demands it.

### Why Room Codes Instead of Auth?

Demo only requires "Host computer A, join from computer B." Colyseus's built-in `roomId` (or a 4-char alias generated in `onCreate`) does this with no accounts, no JWT, no OAuth, no DB.

---

## Development Phases

> **Demo focus:** Phases 1–3 are the build target for the one-day POC. Each is scoped down to its **demo-minimum** below. Phases 4–6 are kept as forward-looking scope but **will not be touched** during the demo.

### Phase 1 — Foundation (DEMO PRIORITY)

**Demo-minimum:** Two laptops connect, both spawn in a static room, both can move.

- [x] Monorepo scaffolding (npm workspaces, TS project references), shared types, Vite + Colyseus dev scripts
- [x] `pino` structured logging on the server (free observability)
- [x] Colyseus `DungeonRoom` with `onCreate`/`onJoin`/`onLeave`
- [x] React Host / Join screen using `client.create("dungeon")` and `client.joinById(code)`
- [x] Phaser `BootScene` + `DungeonScene` rendering a hard-coded tilemap (or colored tiles)
- [x] Player schema (`{ x, y }` in a `MapSchema`); arrow-key movement → server validates → client tweens
- [x] Zustand UI-projection store (room code, connection status only)

### Phase 2 — Dungeon Generation (DEMO PRIORITY)

**Demo-minimum:** A single procedurally-sized rectangular room rendered from server-generated data.

- [x] `DungeonGenerator` with **seedable RNG** running in a `worker_thread`
- [x] For the demo, generate a single rectangular room (~20x15) with walkable + wall tiles
- [x] Phaser tilemap renders from the server-provided grid
- [ ] _Stretch (post-demo):_ BSP/CA multi-room generation, floor transitions, fog of war, minimap

### Phase 3 — Combat System (DEMO PRIORITY)

**Demo-minimum:** One enemy, one ability, one win condition.

- [x] `Enemy` schema with `{ x, y, hp }` spawned at room center
- [x] `Space` key → `{ type: "attack" }` message
- [x] `CombatSystem`: if any player is adjacent to the enemy, deal fixed damage and broadcast
- [x] Floating damage text (Phaser tween)
- [x] HP bars over each player + the enemy
- [x] Simple cooldown indicator on the ability
- [x] On `enemy.hp <= 0` → broadcast `gameOver`; React HUD shows **"You Win!"**
- [ ] _Stretch (post-demo):_ Pokemon stats/types/move pools, type chart, AI pathfinding, status effects, KO/revival

---

### Phase 4: Progression & Items _(NOT IN DEMO SCOPE)_

XP, leveling, move learning, evolution, items, recruitment. Requires the database layer and significant balance work. Not pursued.

### Phase 5: Multiplayer Polish _(NOT IN DEMO SCOPE)_

Real lobby/party UI, chat, full reconnection flow, lag compensation, account persistence. Demo's room-code flow is enough to ship the POC.

### Phase 6: Content & Polish _(NOT IN DEMO SCOPE)_

Multiple biomes, bosses, story, audio, particles, mobile, leaderboards. Out of scope.

---

## Demo Definition of Done

- [x] Two browsers on two laptops connect via a room code (LAN or ngrok).
- [x] Both players can see each other move in real time.
- [x] Both players can attack the enemy; HP and death sync correctly to both clients.
- [ ] No server crash during a 5-minute play session.
- [x] Fallback to placeholder colored squares if no real sprites by demo time.

---

## Team Roles (AI Agent Definitions)

Each role has a corresponding `.agent.md` file in `.github/copilot/agents/`. **Demo-active** agents are needed for the one-day build; **deferred** agents are kept for future scope but should not be invoked during the demo.

| Agent                     | Demo Status   | Demo Responsibility                                                                                                                       |
| ------------------------- | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| **Game Server Developer** | ACTIVE        | `DungeonRoom`, schemas, `MovementSystem`, `CombatSystem`, `DungeonGenerator` (worker_thread + seedable RNG).                              |
| **Game Client Developer** | ACTIVE        | `BootScene`, `DungeonScene`, sprite tweening on schema updates, input → server. **No client prediction.**                                 |
| **UI/UX Developer**       | ACTIVE (slim) | Host/Join screen, room-code display, minimal HUD (HP + win state). React subscribes only to UI-projection state.                          |
| **Network Engineer**      | ACTIVE (slim) | Define the message protocol (`move`, `attack`), keep schemas lean, document the input-delay model. **No prediction/reconciliation work.** |
| **Game Designer**         | LIGHT         | One ability, one enemy, fixed damage. Full Pokemon data deferred.                                                                         |
| **QA Engineer**           | LIGHT         | Seedable-RNG smoke test on `DungeonGenerator`; one Colyseus integration test that two clients can join and see shared state.              |
| **Pixel Artist**          | DEFERRED      | Placeholders are fine for the demo.                                                                                                       |
| **Sound Designer**        | DEFERRED      | No audio for the demo.                                                                                                                    |
| **DevOps Engineer**       | DEFERRED      | No Docker/CI/CD for the demo; `npm run dev` + ngrok is the deployment story.                                                              |

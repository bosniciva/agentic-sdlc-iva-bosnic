# User Story Inventory

## Bounded Contexts

| Context | Domain ID | Owner |
|---------|-----------|-------|
| Gameplay | GAMEPLAY | Game Client (React 18 / TypeScript) |
| Leaderboard | LEADERBOARD | Game API + Game Database (Python / FastAPI / SQLite) |
| Identity | — | External (Google Sign-In) — no stories |

---

## Story Inventory

| Story ID | Title | Domain | Priority | Status | Bundle |
|----------|-------|--------|----------|--------|--------|
| GAMEPLAY-STORY-001 | Move PacMan through the maze | GAMEPLAY | Core | Implemented | [gameplay.md](./gameplay.md) |
| GAMEPLAY-STORY-002 | Eat pellets and earn points | GAMEPLAY | Core | Implemented | [gameplay.md](./gameplay.md) |
| LEADERBOARD-STORY-001 | Submit a score | LEADERBOARD | Core | Implemented | [leaderboard.md](./leaderboard.md) |
| GAMEPLAY-STORY-003 | Ghosts chase PacMan and a collision costs a life | GAMEPLAY | Supporting | Implemented | [gameplay.md](./gameplay.md) |
| GAMEPLAY-STORY-004 | Power pellet makes ghosts vulnerable | GAMEPLAY | Supporting | Implemented | [gameplay.md](./gameplay.md) |
| GAMEPLAY-STORY-005 | Game over with final score | GAMEPLAY | Supporting | Implemented | [gameplay.md](./gameplay.md) |
| LEADERBOARD-STORY-002 | View the leaderboard | LEADERBOARD | Supporting | Implemented | [leaderboard.md](./leaderboard.md) |
| LEADERBOARD-STORY-003 | Reject an invalid or missing ID token | LEADERBOARD | Supporting | Implemented | [leaderboard.md](./leaderboard.md) |
| LEADERBOARD-STORY-004 | Reject a plausibility-failing score | LEADERBOARD | Supporting | Implemented | [leaderboard.md](./leaderboard.md) |
| GAMEPLAY-STORY-006 | Display submission result to the player | GAMEPLAY | Supporting | Implemented | [gameplay.md](./gameplay.md) |
| GAMEPLAY-STORY-007 | Ghost behaviour — BFS pathing, personalities, release and frightened movement | GAMEPLAY | Supporting | Implemented | [gameplay.md](./gameplay.md) |
| GAMEPLAY-STORY-008 | Leaderboard view and game controls | GAMEPLAY | Supporting | Implemented | [gameplay.md](./gameplay.md) |
| GAMEPLAY-STORY-009 | Dark arcade theme | GAMEPLAY | Supporting | Implemented | [gameplay.md](./gameplay.md) |
| GAMEPLAY-STORY-010 | Pause and resume | GAMEPLAY | Supporting | Implemented | [gameplay.md](./gameplay.md) |
| GAMEPLAY-STORY-011 | Classic character look | GAMEPLAY | Supporting | Implemented | [gameplay.md](./gameplay.md) |
| GAMEPLAY-STORY-012 | Personal best | GAMEPLAY | Supporting | Implemented | [gameplay.md](./gameplay.md) |

---

## Pareto Analysis

### Why these three stories are Core

**GAMEPLAY-STORY-001**, **GAMEPLAY-STORY-002**, and **LEADERBOARD-STORY-001** are the Core stories (3 of 10 = 30%, rounded up from 20% minimum of 2; justified below).

**GAMEPLAY-STORY-001** — Move PacMan through the maze: required for MVP (Maze, Game Engine, Input Handler, and Renderer must exist before any other Gameplay story); all five remaining Gameplay stories depend on it; exercises four Gameplay components; primary player value.

**GAMEPLAY-STORY-002** — Eat pellets and earn points: movement alone produces no score, so LEADERBOARD-STORY-001 (Core) cannot be completed without pellet-scoring existing. GAMEPLAY-STORY-001 without pellets is not a playable game. Scores the most points that reach the leaderboard; depends only on GAMEPLAY-STORY-001 (also Core), satisfying the rule that a core story must not depend on a supporting story.

**LEADERBOARD-STORY-001** — Submit a score: MVP blocker for all Leaderboard functionality; absorbs the Google Sign-In flow (OIDC/API Client) so it has no dependency on a supporting story; exercises Score Endpoint, Auth Verification, Score Validation, Repository, Identity Provider, and API Client. Its INFRA/BE/FE sub-stories can be built and tested from a submitted score payload independently of the Gameplay stories; only the end-to-end scenario that starts from a real played game depends on GAMEPLAY-STORY-005.

Going to 3 Core (30%) is justified because GAMEPLAY-STORY-002 is a direct structural prerequisite of LEADERBOARD-STORY-001: without a Scoring component, no final score exists to submit.

### Architecture references per story

| Story ID | `docs/architecture/` file + exact heading or ID |
|----------|---------------------------------------------|
| GAMEPLAY-STORY-001 | `01` §"Key Requirements"; `05` §"Component View - Game Client", §"Building Block Responsibilities"; `06` §"Play a game and submit the score"; `08` §"Input and Score Validation"; ADR-002; Q1 |
| GAMEPLAY-STORY-002 | `01` §"Key Requirements"; `05` §"Building Block Responsibilities"; `06` §"Play a game and submit the score"; `08` §"Input and Score Validation"; ADR-002; Q1, Q2 |
| GAMEPLAY-STORY-003 | `01` §"Key Requirements"; `05` §"Building Block Responsibilities"; `06` §"Play a game and submit the score"; ADR-002; Q1, Q2 |
| GAMEPLAY-STORY-004 | `01` §"Key Requirements"; `05` §"Building Block Responsibilities"; `06` §"Play a game and submit the score"; ADR-002; Q1 |
| GAMEPLAY-STORY-005 | `01` §"Key Requirements"; `05` §"Building Block Responsibilities"; `06` §"Play a game and submit the score"; ADR-002; Q1, Q2 |
| LEADERBOARD-STORY-001 | `01` §"Key Requirements"; `03` §"Business Context", §"Technical Context"; `05` §"Building Block Responsibilities"; `06` §"Log in with Google Sign-In", §"Play a game and submit the score"; `08` §"Authentication and Authorization", §"Error Handling", §"Logging", §"Input and Score Validation", §"API Contract and Versioning", §"Persistence Access", §"Configuration and Secrets"; ADR-001, ADR-003, ADR-004; Q3, Q5, Q6, Q7; R1, R3 |
| LEADERBOARD-STORY-002 | `01` §"Key Requirements"; `03` §"Business Context", §"Technical Context"; `05` §"Building Block Responsibilities"; `06` §"View the leaderboard without login"; `08` §"Persistence Access", §"API Contract and Versioning"; ADR-004; Q7 |
| LEADERBOARD-STORY-003 | `01` §"Key Requirements"; `05` §"Building Block Responsibilities"; `06` §"Play a game and submit the score"; `08` §"Authentication and Authorization", §"Error Handling"; ADR-003; Q5; R3 |
| LEADERBOARD-STORY-004 | `01` §"Key Requirements"; `05` §"Building Block Responsibilities"; `06` §"Play a game and submit the score"; `08` §"Input and Score Validation", §"Error Handling"; ADR-001 §"Consequences"; Q6; R1 |
| GAMEPLAY-STORY-006 | `03` §"Business Context"; `05` §"Building Block Responsibilities"; `06` §"Play a game and submit the score"; `08` §"Error Handling"; Q5, Q6 |
| GAMEPLAY-STORY-007 | `01` §"Key Requirements", §"Out of Scope"; `05` §"Building Block Responsibilities"; `06` §"Play a game and submit the score"; `08` §"Testing Approach"; ADR-002; Q1, Q2; R6 |
| GAMEPLAY-STORY-008 | `03` §"Business Context"; `05` §"Building Block Responsibilities" — API Client, Renderer; `06` §"View the leaderboard without login", §"Log in with Google Sign-In", §"Play a game and submit the score"; `08` §"Authentication and Authorization", §"Error Handling"; ADR-002, ADR-003; Q2 |
| GAMEPLAY-STORY-009 | `05` §"Building Block Responsibilities" — Renderer, Game Client; `08` §"Testing Approach"; ADR-001 §"Frontend"; ADR-002; Q2 |
| GAMEPLAY-STORY-010 | `05` §"Building Block Responsibilities" — Game Engine, Input Handler, Renderer; `06` §"Play a game and submit the score"; `08` §"Input and Score Validation", §"Logging"; ADR-002; Q1, Q2 |
| GAMEPLAY-STORY-011 | `05` §"Building Block Responsibilities" — Renderer, Game Engine, Ghost AI, Input Handler; `06` §"Play a game and submit the score"; `08` §"Testing Approach"; ADR-001 §"Game loop and rendering"; ADR-002; Q1, Q2 |
| GAMEPLAY-STORY-012 | `05` §"Building Block Responsibilities" — Game Client, Scoring, Renderer, API Client; `06` §"Play a game and submit the score"; `08` §"Configuration and Secrets", §"Logging"; ADR-001 §"Frontend"; ADR-002; Q1, Q2 |

### Dependency chart

```
GAMEPLAY-STORY-001  [Core]
  ├─► GAMEPLAY-STORY-002  [Core]
  │     └─► GAMEPLAY-STORY-005  (game over + final score;
  │           also needs GAMEPLAY-STORY-003)
  └─► GAMEPLAY-STORY-003  [Supporting]
        └─► GAMEPLAY-STORY-005  [Supporting]
              └─► LEADERBOARD-STORY-001  [Core — end-to-end scenario only;
                    │                     INFRA/BE/FE sub-stories are independent]
                    ├─► LEADERBOARD-STORY-002  [Supporting]
                    ├─► LEADERBOARD-STORY-003  [Supporting]
                    ├─► LEADERBOARD-STORY-004  [Supporting]
                    └─► GAMEPLAY-STORY-006     [Supporting]

GAMEPLAY-STORY-004  [Supporting]
  depends on: GAMEPLAY-STORY-002 (Scoring must exist),
              GAMEPLAY-STORY-003 (Ghost AI must exist)

GAMEPLAY-STORY-007  [Supporting]
  depends on: GAMEPLAY-STORY-003 (Ghost AI component must exist),
              GAMEPLAY-STORY-004 (vulnerability window and eaten-ghost flow must exist)
  supersedes: GAMEPLAY-FE-003.1 (Manhattan-distance rule replaced by BFS)
              GAMEPLAY-STORY-004 Decisions rule 3 (flee-to-max-distance replaced by random frightened movement)

GAMEPLAY-STORY-008  [Supporting]
  depends on: GAMEPLAY-STORY-005 (game-over panel and final score must exist),
              GAMEPLAY-STORY-006 (submit control and result display must exist),
              LEADERBOARD-STORY-002 (leaderboard data and API Client fetch must exist)
  supersedes/fixes: bug in GAMEPLAY-STORY-006 (double leaderboard section, disappearing controls)

GAMEPLAY-STORY-009  [Supporting]
  depends on: GAMEPLAY-STORY-008 (all UI class names must be stable before theming)

GAMEPLAY-STORY-010  [Supporting]
  depends on: GAMEPLAY-STORY-003 (Game Engine and Ghost AI must exist),
              GAMEPLAY-STORY-004 (vulnerability window must exist — e2e scenario)

GAMEPLAY-STORY-011  [Supporting]
  depends on: GAMEPLAY-STORY-007 (GhostState.direction and GameEngine tick counter
                                   must be stable before visual changes)
  supersedes/amends: GAMEPLAY-FE-004.4-S1 THEN clause (#ff2121 → GHOST_COLORS[ghost.index])
                     GAMEPLAY-FE-007.4-S2 THEN clause (#ff2121 → GHOST_COLORS[ghost.index])
                     GAMEPLAY-FE-007.4-S3 THEN clause (#ff2121 → GHOST_COLORS[ghost.index])
                     GAMEPLAY-STORY-007-S2 THEN clause (#ff2121 → GHOST_COLORS[ghost.index])
                     GAMEPLAY-FE-001.4-S3 THEN clause (plain circle → mouth wedge + eye)

GAMEPLAY-STORY-012  [Supporting]
  depends on: GAMEPLAY-STORY-005 (game over and final score must exist),
              GAMEPLAY-STORY-006 (submit flow must exist — isolation scenario)
```

Notes:
- GAMEPLAY-STORY-005 depends on GAMEPLAY-STORY-002 and GAMEPLAY-STORY-003 only, not on GAMEPLAY-STORY-004.
- LEADERBOARD-STORY-001 INFRA/BE/FE sub-stories start from a score payload and can be built independently. Only its end-to-end scenario requires a real played game (GAMEPLAY-STORY-005 done).
- Q2 (game-logic testability without canvas/browser), Q3 (backend testability without browser), and Q4 (one-command startup) are covered as INFRA sub-stories inside the relevant bundles, not as standalone stories.

---

## Progress

📊 Pareto Progress: 3/3 core stories (100% of 20% core stories)
🎯 Core functionality coverage: ~80% of 80% target

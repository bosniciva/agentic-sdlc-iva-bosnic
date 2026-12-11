# GAMEPLAY-STORY-001: Move PacMan through the maze

**Priority**: Core (Pareto 20%)

**Architecture References**:
- `01-introduction-and-goals.md` §"Key Requirements" items 1, 2
- `05-building-block-view.md` §"Component View - Game Client"; §"Building Block Responsibilities" — Game Engine, Maze, Input Handler, Renderer
- `06-runtime-view.md` §"Play a game and submit the score"
- `08-cross-cutting-concepts.md` §"Input and Score Validation"; §"Logging"
- `09-architecture-decisions.md` ADR-002 "Run the game loop client-side"
- `10-quality-requirements.md` Q1
- `11-risks-and-technical-debts.md` R6

---

## Open Questions

**OQ-001** — Sign-in and game-state loss on redirect

`06-runtime-view.md` §"Log in with Google Sign-In" states that the API Client "redirects the player to Google Sign-In using OAuth2/OIDC." `09-architecture-decisions.md` ADR-002 §"Consequences" states that "game state is lost on reload." A full-page redirect navigates away from the SPA, which would lose any in-progress game. It is not clear from the architecture whether the sign-in flow uses a full-page redirect (losing game state), a pop-up window, or a silent token refresh.

This question does not affect GAMEPLAY-STORY-001 (movement does not involve sign-in), but it must be resolved before LEADERBOARD-STORY-001 is written. Sign-in scenarios in this bundle are written neutrally where they appear.

**Decision (2026-12-01)**: The API Client uses a pop-up window for Google Sign-In, so the SPA page and any in-progress game state are not lost. This differs from `06-runtime-view.md`, which says "redirect"; that document needs updating.

---

## Original Story

AS A player
I WANT to move PacMan through the maze using the keyboard, with the Maze enforcing walls and the Renderer drawing each frame on the Canvas
SO THAT I can navigate the game and play without any network round trips during gameplay

### SCENARIO 1: PacMan moves in a valid direction

**Scenario ID**: GAMEPLAY-STORY-001-S1

**GIVEN**
* The Game Client SPA is loaded in a desktop browser
* A game is in progress and PacMan is on a corridor tile with an open tile to the right

**WHEN**
* The player presses the ArrowRight key and the Game Engine processes the next frame

**THEN**
* PacMan's tile position advances exactly one tile to the right
* The Renderer draws the updated position on the HTML5 Canvas
* 0 network requests are made during this frame

### SCENARIO 2: PacMan is blocked by a wall

**Scenario ID**: GAMEPLAY-STORY-001-S2

**GIVEN**
* A game is in progress and PacMan is on a corridor tile adjacent to a wall tile in the right direction

**WHEN**
* The player presses the ArrowRight key and the Game Engine processes the next frame

**THEN**
* PacMan's tile position is unchanged
* The Renderer draws the same position on the Canvas
* The game loop continues without error

### SCENARIO 3: An unsupported key is ignored

**Scenario ID**: GAMEPLAY-STORY-001-S3

**GIVEN**
* A game is in progress and PacMan's last movement intent was "right"

**WHEN**
* The player presses a key that the Input Handler does not map to a movement intent (for example the "z" key)

**THEN**
* PacMan's movement intent remains "right"
* PacMan's position is unchanged from what the current intent would produce
* No error is thrown and the game loop continues

### SCENARIO 4: Frame time stays within the 16.7 ms budget (Q1 / R6)

**Scenario ID**: GAMEPLAY-STORY-001-S4

**GIVEN**
* A game is running in a desktop browser on the course workstation
* PacMan has been moving continuously for at least 60 consecutive frames

**WHEN**
* The Renderer completes each of those frames

**THEN**
* Each frame completes in ≤ 16.7 ms
* The sustained frame rate is 60 FPS
* 0 network requests are made during those 60 frames

---

## INFRA Sub-Stories

### GAMEPLAY-INFRA-001.1: Build and serve the Game Client as the `web` Docker Compose service

The `kata-tests` Docker image (`docker build -t kata-tests .` / `docker run --rm kata-tests`) covers the backend pytest suite only and is defined in LEADERBOARD-INFRA-001.1. The Gameplay context has no Python code; its tests run under Vitest in a Node 20 container, covered by GAMEPLAY-INFRA-001.2 when frontend code exists.

**Architecture References**:
- `07-deployment-view.md` §"Local Development"; §"Container Mapping" (`web` row)
- `09-architecture-decisions.md` ADR-001 §"Packaging and CI/CD"
- `02-constraints.md` §"Technical Constraints" — Docker, Node 20, React 18

AS A developer
I WANT the Game Client SPA built by a Node 20 Docker build and served by the `web` Compose service (Caddy) on localhost
SO THAT the game is reachable locally with one command and the same image is produced by the CI job without further changes

#### SCENARIO 1: `web` service starts and serves the SPA locally (Q4)

**Scenario ID**: GAMEPLAY-INFRA-001.1-S1

**GIVEN**
* Docker and Docker Compose are installed on the local machine
* The repository is checked out and the `web` service image has been built

**WHEN**
* The developer runs `docker compose up`

**THEN**
* `docker compose ps web` reports the `web` service as healthy within 60 seconds
* A GET request to `http://localhost:8080` returns HTTP 200 with a response body that contains the React SPA HTML
* A request to `http://localhost:8080/api/` is forwarded to the `api` service and not served as a static file
* No database server is installed or started on the host machine

#### SCENARIO 2: The SPA image is built and run locally with `docker build` and `docker run`

**Scenario ID**: GAMEPLAY-INFRA-001.1-S2

**GIVEN**
* Docker is installed on the local machine
* The repository is checked out and contains the frontend source and the `web` service Dockerfile

**WHEN**
* The developer runs `docker build -t web .` (from the frontend build directory) followed by `docker run --rm -p 8080:8080 web`

**THEN**
* The `docker build` step exits with code 0
* The `docker run` step starts the container and a GET request to `http://localhost:8080` returns HTTP 200 with the SPA HTML
* The CI pipeline runs the identical `docker build` command for the `web` image; this scenario verifies that command locally

Note: the `web` container listens on port 8080 internally (Caddyfile `:8080`), mapped to host port 8080 with `-p 8080:8080`.

INFRA Production deployment: out of scope — localhost Docker only (`07-deployment-view.md` §"Production Environment"; `09-architecture-decisions.md` ADR-005). TLS termination and the registered production domain are not covered by any scenario.

---

### GAMEPLAY-INFRA-001.2: Run the Vitest game-logic suite in a Node 20 container, no browser or canvas

**Architecture References**:
- `07-deployment-view.md` §"CI Environment"
- `08-cross-cutting-concepts.md` §"Testing Approach"
- `09-architecture-decisions.md` ADR-001 §"Testing" row; ADR-002 §"Consequences" ("Game logic must be written in TypeScript and kept separate from rendering")
- `10-quality-requirements.md` Q2
- `02-constraints.md` §"Technical Constraints" — Vitest, Node 20

AS A developer
I WANT Vitest configured to run Game Engine, Maze, Input Handler, and Renderer unit tests on Node 20 inside a Docker container, with no browser, canvas, or API process
SO THAT every change verifies game-logic correctness in a reproducible environment on the local machine, and the CI job `web-test` runs the identical command, as required by Q2

#### SCENARIO 1: Vitest runs game-logic tests with no browser or API in a Node 20 container (Q2)

**Scenario ID**: GAMEPLAY-INFRA-001.2-S1

**GIVEN**
* Docker is installed on the local machine
* The frontend source and `vitest.config.*` are present in `web/`
* No browser and no Game API process have been started

**WHEN**
* The developer runs `docker run --rm -v "$PWD/web":/app -w /app node:20 sh -c "npm ci && npx vitest run"`

**THEN**
* The container prints the Vitest summary for all game-logic tests (Game Engine, Maze, Input Handler, Renderer) and exits with code 0
* 0 browser processes are started
* 0 network calls are made during the test run
* The CI job `web-test` runs the identical `docker run` command and exits 0

#### SCENARIO 2: A failing game-logic test makes the container exit non-zero

**Scenario ID**: GAMEPLAY-INFRA-001.2-S2

**GIVEN**
* At least one Vitest test for Game Engine, Maze, or Input Handler is failing

**WHEN**
* The same `docker run --rm -v "$PWD/web":/app -w /app node:20 sh -c "npm ci && npx vitest run"` command is executed

**THEN**
* The container prints the failure details for the failing test
* The container exits with a non-zero code
* The identical CI job `web-test` also fails

---

INFRA Data store: N/A — the Gameplay context holds no persistent data; game state lives only in the browser session and is not persisted (`05-building-block-view.md` §"Bounded Contexts"; `09-architecture-decisions.md` ADR-002 §"Consequences": "game state is lost on reload").

INFRA Events: N/A — the Gameplay context has no message queues or event topics; all state is local to the browser session (`05-building-block-view.md` §"Bounded Contexts").

INFRA Monitoring: The Game Client writes only errors to the browser console during play and makes no server-side log entries during the game loop (`08-cross-cutting-concepts.md` §"Logging"). No server-side monitoring story applies to the Gameplay context.

---

## BE Sub-Stories

BE: N/A — the Gameplay context runs entirely in the Game Client (browser). There is no server-side component in the Gameplay bounded context (`05-building-block-view.md` §"Bounded Contexts"; `09-architecture-decisions.md` ADR-002).

---

## FE Sub-Stories

### GAMEPLAY-FE-001.1: Implement the Game Engine — frame loop coordinating Maze, Input Handler, and Renderer

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Game Engine, Maze, Input Handler, Renderer
- `06-runtime-view.md` §"Play a game and submit the score"
- `08-cross-cutting-concepts.md` §"Input and Score Validation"
- `09-architecture-decisions.md` ADR-002
- `10-quality-requirements.md` Q1, Q2
- `11-risks-and-technical-debts.md` R6

AS A developer
I WANT the Game Engine to run a frame loop that reads the Input Handler, advances game state through the Maze, and calls the Renderer each frame, entirely within the browser
SO THAT PacMan can be moved without any network calls, satisfying requirement 2 and Q1

#### SCENARIO 1: Game Engine processes one frame — valid move

**Scenario ID**: GAMEPLAY-FE-001.1-S1

**GIVEN**
* A Game Engine is initialised with a Maze layout and PacMan at a starting corridor tile (Vitest environment, no browser or canvas)
* The Input Handler reports intent "right"
* The tile to the right of PacMan is a walkable corridor

**WHEN**
* `GameEngine.tick()` is called once

**THEN**
* PacMan's tile position is the corridor tile one step to the right of the starting tile
* `Renderer.drawFrame()` is called exactly once with the updated game state
* No network call is made

#### SCENARIO 2: Game Engine processes one frame — wall blocks move

**Scenario ID**: GAMEPLAY-FE-001.1-S2

**GIVEN**
* PacMan is on a corridor tile adjacent to a wall tile to the right
* The Input Handler reports intent "right"

**WHEN**
* `GameEngine.tick()` is called once

**THEN**
* PacMan's tile position is unchanged
* `Renderer.drawFrame()` is called once with the unchanged position


#### SCENARIO 3: Queued turn — PacMan keeps moving until the turn is possible

**Scenario ID**: GAMEPLAY-FE-001.1-S3

**GIVEN**
* PacMan has just moved one tile to the right along a corridor
* The Input Handler now reports intent "up" and the tile above PacMan is a wall

**WHEN**
* `GameEngine.tick()` is called

**THEN**
* PacMan moves one more tile to the right (he continues in his current direction)
* `Renderer.drawFrame()` is called once with the updated position
* On a later tick where the tile above PacMan is walkable, PacMan moves up and his current direction becomes "up"

#### SCENARIO 4: Movement speed — one step per STEP_INTERVAL_MS

**Scenario ID**: GAMEPLAY-FE-001.1-S4

**GIVEN**
* A Game Engine with `STEP_INTERVAL_MS = 125` (8 tiles per second)
* The Input Handler reports intent "right" and the tile to the right of PacMan is walkable

**WHEN**
* `GameEngine.advance(100)` is called, and then `GameEngine.advance(30)`

**THEN**
* After `advance(100)` PacMan's position is unchanged and `Renderer.drawFrame()` has not been called
* After `advance(30)` exactly one tick has run: PacMan is one tile to the right and `Renderer.drawFrame()` has been called once
* Time left over after a step is carried over: `advance(250)` from a fresh engine runs exactly two ticks

---

### GAMEPLAY-FE-001.2: Implement the Maze component — fixed layout and walkability rules

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Maze
- `08-cross-cutting-concepts.md` §"Input and Score Validation"
- `09-architecture-decisions.md` ADR-002
- `10-quality-requirements.md` Q2

AS A developer
I WANT the Maze to hold the single fixed layout and expose walkability checks to the Game Engine
SO THAT PacMan can only move through valid corridors, as required by requirement 1

#### SCENARIO 1: Maze reports a corridor tile as walkable

**Scenario ID**: GAMEPLAY-FE-001.2-S1

**GIVEN**
* The Maze is initialised from the fixed layout (Vitest environment)
* A known corridor tile coordinate is used

**WHEN**
* `Maze.isWalkable(corridorTile)` is called

**THEN**
* The return value is `true`

#### SCENARIO 2: Maze reports a wall tile as not walkable

**Scenario ID**: GAMEPLAY-FE-001.2-S2

**GIVEN**
* The Maze is initialised from the fixed layout
* A known wall tile coordinate is used

**WHEN**
* `Maze.isWalkable(wallTile)` is called

**THEN**
* The return value is `false`

---

### GAMEPLAY-FE-001.3: Implement the Input Handler — keyboard events to movement intents

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Input Handler
- `08-cross-cutting-concepts.md` §"Input and Score Validation"
- `09-architecture-decisions.md` ADR-002
- `10-quality-requirements.md` Q2

AS A developer
I WANT the Input Handler to map ArrowUp, ArrowDown, ArrowLeft, and ArrowRight to movement intents and silently ignore all other keys
SO THAT the player can control PacMan and unsupported keys have no effect, as required by requirement 1 and Chapter 8 §"Input and Score Validation"

#### SCENARIO 1: Arrow key maps to a movement intent

**Scenario ID**: GAMEPLAY-FE-001.3-S1

**GIVEN**
* The Input Handler is initialised (Vitest environment)

**WHEN**
* A `keydown` event for `ArrowRight` is dispatched

**THEN**
* `InputHandler.currentIntent()` returns `"right"`

#### SCENARIO 2: Unsupported key leaves the intent unchanged

**Scenario ID**: GAMEPLAY-FE-001.3-S2

**GIVEN**
* `InputHandler.currentIntent()` returns `"right"`

**WHEN**
* A `keydown` event for `"z"` is dispatched

**THEN**
* `InputHandler.currentIntent()` still returns `"right"`

---

### GAMEPLAY-FE-001.4: Implement the Renderer — draw game state to the HTML5 Canvas

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Renderer
- `08-cross-cutting-concepts.md` §"Logging" (errors only to console during play)
- `09-architecture-decisions.md` ADR-001 §"Game loop and rendering"; ADR-002
- `10-quality-requirements.md` Q1
- `11-risks-and-technical-debts.md` R6

AS A developer
I WANT the Renderer to draw the current game state to the HTML5 Canvas each frame without making network calls
SO THAT the player sees the maze and PacMan position and the 60 FPS / 16.7 ms frame budget is not broken by I/O, as required by Q1 and R6

#### SCENARIO 1: Renderer draws a frame without throwing errors

**Scenario ID**: GAMEPLAY-FE-001.4-S1

**GIVEN**
* A Canvas 2D context mock is provided (Vitest environment)
* A game state with a valid Maze layout and PacMan at a corridor tile is available

**WHEN**
* `Renderer.drawFrame(gameState, context)` is called once

**THEN**
* No exception is thrown
* At least one drawing call (`fillRect` or equivalent) is made on the context mock

#### SCENARIO 2: Renderer makes no network calls across 60 frames

**Scenario ID**: GAMEPLAY-FE-001.4-S2

**GIVEN**
* A Canvas 2D context mock and a network-call recorder are provided

**WHEN**
* `Renderer.drawFrame(gameState, context)` is called 60 times

**THEN**
* The network-call recorder reports 0 calls


#### SCENARIO 3: PacMan is drawn as a filled circle

**Scenario ID**: GAMEPLAY-FE-001.4-S3

**GIVEN**
* A fake canvas context that records its calls (Vitest environment, no browser)
* A Maze layout and PacMan on a corridor tile

**WHEN**
* `Renderer.drawFrame()` is called once

**THEN**
* PacMan is drawn with `beginPath()`, one `arc()` centred on the middle of his tile with a radius smaller than half a tile, and `fill()` using the PacMan colour *(amended by GAMEPLAY-STORY-011: the arc has a mouth wedge — a non-zero angular gap facing `pacmanDirection` — and a dark eye is drawn above the wedge; supersedes the plain-circle description)*
* No `fillRect()` call uses the PacMan colour

---

## Implementation Order

```
GAMEPLAY-INFRA-001.1   (web Compose service, Node 20 build, Caddy)
GAMEPLAY-INFRA-001.2   (Vitest in a Node 20 container, run locally)
       ↓
GAMEPLAY-FE-001.2      (Maze — layout and walkability)
GAMEPLAY-FE-001.3      (Input Handler — keyboard to intents)
GAMEPLAY-FE-001.4      (Renderer — Canvas draw, no network calls)
       ↓
GAMEPLAY-FE-001.1      (Game Engine — integrates Maze, Input Handler, Renderer)
       ↓
GAMEPLAY-STORY-001     (end-to-end: player moves PacMan in a browser,
                        frame rate ≤ 16.7 ms, 0 network calls during play)
```

---

# GAMEPLAY-STORY-002: Eat pellets and earn points

**Priority**: Core (Pareto 20%)

**Architecture References**:
- `01-introduction-and-goals.md` §"Key Requirements" items 1, 2
- `05-building-block-view.md` §"Building Block Responsibilities" — Maze ("Holds the layout, pellets, and walkability rules"), Scoring ("Tracks pickups and collisions and computes the final score"), Renderer ("Draws the current game state to the HTML5 Canvas")
- `05-building-block-view.md` §"Bounded Contexts" — Gameplay model includes "pellet, game score"
- `06-runtime-view.md` §"Play a game and submit the score"
- `08-cross-cutting-concepts.md` §"Input and Score Validation"
- `09-architecture-decisions.md` ADR-002 "Run the game loop client-side"
- `10-quality-requirements.md` Q1, Q2
- `11-risks-and-technical-debts.md` R6
- `12-glossary.md` §"Domain Terms" — Pellet ("A small item placed throughout the maze that PacMan eats to gain points"), Power pellet ("A larger pellet that temporarily allows PacMan to eat ghosts")

---

## Architecture Gap

**GAP-001 — Point values are not defined in the architecture.**

The architecture confirms that eating pellets gains points (Ch12 §"Domain Terms", Pellet definition) and that Scoring "computes the final score" (Ch5 §"Building Block Responsibilities"), but no numeric point values are specified anywhere in the architecture files. The scenarios below use the named constants `PELLET_POINTS` and `POWER_PELLET_POINTS` in place of concrete numbers.

**Decision needed**: What is the point value for a standard pellet, and what is the point value for a power pellet? These values must be defined before the Scoring component can be implemented and before the Score Validation plausibility check (Q6, LEADERBOARD-STORY-004) can set a maximum score bound.

---

## Original Story

AS A player
I WANT PacMan to collect pellets as I move through the maze, with each pellet removed from the maze and its points added to my score
SO THAT I accumulate a score during play that reflects how many pellets I collected

### SCENARIO 1: PacMan eats a pellet — score increases and pellet is removed

**Scenario ID**: GAMEPLAY-STORY-002-S1

**GIVEN**
* A game is in progress
* PacMan is on a corridor tile adjacent to a tile containing a standard pellet

**WHEN**
* The player moves PacMan onto the pellet tile and the Game Engine processes that frame

**THEN**
* The pellet is removed from the Maze (the tile no longer contains a pellet)
* Scoring adds `PELLET_POINTS` to the current score
* The Renderer draws the updated score and the now-empty tile in the same frame
* 0 network requests are made

### SCENARIO 2: PacMan walks over an empty tile — score is unchanged

**Scenario ID**: GAMEPLAY-STORY-002-S2

**GIVEN**
* A game is in progress
* PacMan is adjacent to a corridor tile that contains no pellet (already collected or never had one)
* The current score is S

**WHEN**
* The player moves PacMan onto that empty tile and the Game Engine processes the frame

**THEN**
* The score remains S (unchanged)
* The Maze tile state is unchanged

---

## INFRA Sub-Stories

INFRA Deployment: reference — GAMEPLAY-INFRA-001.1 (web Compose service, Node 20 SPA build, local `docker build`/`docker run` on `http://localhost:8080`); no additional deployment work is needed for this story.

INFRA Data store: N/A — pellet state and score are in-memory game state inside the Game Client; they are not persisted (`05-building-block-view.md` §"Bounded Contexts": "Lives only in the browser during a game; not persisted").

INFRA Events: N/A — the Gameplay context has no message queues or event topics (`05-building-block-view.md` §"Bounded Contexts").

INFRA Monitoring: reference — GAMEPLAY-INFRA-001.2 (Vitest in a Node 20 container, run locally with `docker run`). When GAMEPLAY-INFRA-001.2 is implemented, Scoring tests run under the same Vitest setup (Q2: "Vitest tests for Game Engine, Maze, Ghost AI, and Scoring execute and pass"). No new INFRA sub-story is needed.

---

## BE Sub-Stories

BE: N/A — Scoring and Maze pellet tracking run entirely in the Game Client browser. There is no server-side component in the Gameplay bounded context (`05-building-block-view.md` §"Bounded Contexts"; `09-architecture-decisions.md` ADR-002).

---

## FE Sub-Stories

### GAMEPLAY-FE-002.1: Implement Scoring — pellet point accumulation and current score

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Scoring ("Tracks pickups and collisions and computes the final score")
- `06-runtime-view.md` §"Play a game and submit the score"
- `08-cross-cutting-concepts.md` §"Input and Score Validation"
- `09-architecture-decisions.md` ADR-002
- `10-quality-requirements.md` Q1, Q2
- `11-risks-and-technical-debts.md` R6

AS A developer
I WANT Scoring to add `PELLET_POINTS` to the current score each time PacMan collects a pellet, and to expose `currentScore()` for the Renderer and `finalScore()` for the API Client
SO THAT the score accurately reflects the player's pickups and can be displayed and eventually submitted

#### SCENARIO 1: Collecting a pellet adds PELLET_POINTS (Q2)

**Scenario ID**: GAMEPLAY-FE-002.1-S1

**GIVEN**
* A `Scoring` instance is initialised with score 0 (Vitest environment, no browser or canvas)

**WHEN**
* `Scoring.onPelletCollected()` is called once

**THEN**
* `Scoring.currentScore()` returns exactly `PELLET_POINTS`

#### SCENARIO 2: Collecting N pellets accumulates N × PELLET_POINTS (Q2)

**Scenario ID**: GAMEPLAY-FE-002.1-S2

**GIVEN**
* A `Scoring` instance is initialised with score 0

**WHEN**
* `Scoring.onPelletCollected()` is called N times (N > 1)

**THEN**
* `Scoring.currentScore()` returns exactly `N × PELLET_POINTS`

#### SCENARIO 3: Collecting a power pellet adds POWER_PELLET_POINTS (Q2)

**Scenario ID**: GAMEPLAY-FE-002.1-S3

**GIVEN**
* A `Scoring` instance is initialised with score 0

**WHEN**
* `Scoring.onPowerPelletCollected()` is called once

**THEN**
* `Scoring.currentScore()` returns exactly `POWER_PELLET_POINTS`

#### SCENARIO 4: Score computation runs without canvas or browser (Q2)

**Scenario ID**: GAMEPLAY-FE-002.1-S4

**GIVEN**
* The Vitest suite runs on Node 20 with no browser, canvas, or API process started

**WHEN**
* All `Scoring` unit tests execute

**THEN**
* All tests pass and exit with code 0
* 0 browser processes are started
* 0 network calls are made

---

### GAMEPLAY-FE-002.2: Extend Maze pellet tracking — collection and duplicate-collection guard

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Maze ("Holds the layout, pellets, and walkability rules")
- `08-cross-cutting-concepts.md` §"Input and Score Validation"
- `09-architecture-decisions.md` ADR-002
- `10-quality-requirements.md` Q2

AS A developer
I WANT the Maze to remove a pellet when PacMan collects it and to prevent the same pellet being collected twice
SO THAT Scoring receives exactly one `onPelletCollected()` call per pellet and the displayed maze reflects the correct remaining pellets

#### SCENARIO 1: Collecting a pellet removes it from the Maze (Q2)

**Scenario ID**: GAMEPLAY-FE-002.2-S1

**GIVEN**
* A `Maze` instance is initialised from the fixed layout (Vitest environment)
* Tile T is a standard pellet tile: `Maze.hasPellet(T)` returns `true`

**WHEN**
* `Maze.collectPellet(T)` is called

**THEN**
* `Maze.hasPellet(T)` returns `false`
* `Maze.pelletsRemaining()` decreases by exactly 1

#### SCENARIO 2: The same pellet cannot be collected twice (Q2)

**Scenario ID**: GAMEPLAY-FE-002.2-S2

**GIVEN**
* `Maze.collectPellet(T)` has already been called for tile T

**WHEN**
* `Maze.collectPellet(T)` is called a second time

**THEN**
* `Maze.hasPellet(T)` remains `false`
* `Maze.pelletsRemaining()` does not decrease further
* No exception is thrown

#### SCENARIO 3: Walking over an empty tile does not trigger a pellet event (Q2)

**Scenario ID**: GAMEPLAY-FE-002.2-S3

**GIVEN**
* Tile T is an empty corridor tile: `Maze.hasPellet(T)` returns `false`

**WHEN**
* The Game Engine moves PacMan onto tile T and checks `Maze.hasPellet(T)`

**THEN**
* `Maze.hasPellet(T)` returns `false`
* `Scoring.onPelletCollected()` is not called

---

### GAMEPLAY-FE-002.3: Extend the Renderer to display the current score

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Renderer ("Draws the current game state to the HTML5 Canvas")
- `09-architecture-decisions.md` ADR-001 §"Game loop and rendering"; ADR-002
- `10-quality-requirements.md` Q1
- `11-risks-and-technical-debts.md` R6

AS A player
I WANT the Renderer to display the current score on the Canvas each frame
SO THAT I can see my score change as I collect pellets, without any network calls

#### SCENARIO 1: Renderer includes the current score in the frame (Q1)

**Scenario ID**: GAMEPLAY-FE-002.3-S1

**GIVEN**
* A Canvas 2D context mock is provided (Vitest environment)
* A game state with `currentScore` set to a value V > 0 is available

**WHEN**
* `Renderer.drawFrame(gameState, context)` is called

**THEN**
* At least one drawing call on the context mock includes or references the value V (for example via `fillText`)
* No exception is thrown
* 0 network calls are made


#### SCENARIO 2: The Renderer draws the remaining pellets and power pellets

**Scenario ID**: GAMEPLAY-FE-002.3-S2

**GIVEN**
* A fake canvas context that records its calls (Vitest environment, no browser)
* A Maze in which one standard pellet and one power pellet have been collected

**WHEN**
* `Renderer.drawFrame()` is called once

**THEN**
* Every remaining standard pellet is drawn as a small filled circle at the centre of its tile (radius 2)
* Every remaining power pellet is drawn as a larger filled circle at the centre of its tile (radius 5)
* No circle is drawn for the two collected pellets

---

## Implementation Order

```
GAMEPLAY-INFRA-001.1 (reference — web Compose service — see GAMEPLAY-STORY-001)
GAMEPLAY-INFRA-001.2 (reference — Vitest in a Node 20 container — see GAMEPLAY-STORY-001; Scoring tests run under existing setup per Q2)
       ↓
GAMEPLAY-FE-002.2    (Maze pellet tracking — extend from GAMEPLAY-FE-001.2)
GAMEPLAY-FE-002.1    (Scoring — pellet accumulation and currentScore/finalScore)
GAMEPLAY-FE-002.3    (Renderer score display — extend from GAMEPLAY-FE-001.4)
       ↓
GAMEPLAY-STORY-002   (end-to-end: player collects pellets in a browser,
                      score increments by PELLET_POINTS per pellet,
                      pellet removed from maze, 0 network calls)
```

---

# GAMEPLAY-STORY-003: Ghosts chase PacMan and a collision costs a life

**Priority**: Supporting

**Architecture References**:
- `01-introduction-and-goals.md` §"Key Requirements" items 1 ("avoid or eat ghosts"), 7 ("Game logic (maze, ghosts, collisions) is testable on its own")
- `05-building-block-view.md` §"Building Block Responsibilities" — Ghost AI ("Determines ghost movement and behaviour"), Game Engine ("Advances game state each frame and coordinates the other game components"), Scoring ("Tracks pickups and collisions"), Renderer; §"Bounded Contexts" (Gameplay model includes "ghost, life")
- `06-runtime-view.md` §"Play a game and submit the score" ("the engine reads the Maze, updates Ghost AI and Scoring, and draws through the Renderer, all without a network call")
- `08-cross-cutting-concepts.md` §"Input and Score Validation"; §"Testing Approach"
- `09-architecture-decisions.md` ADR-002 ("Run the game loop client-side"; "collision detection ... in the client")
- `10-quality-requirements.md` Q1, Q2
- `11-risks-and-technical-debts.md` R6
- `12-glossary.md` §"Domain Terms" — Ghost ("One of four enemies whose movement is controlled by the Ghost AI component"), Life ("One of the remaining chances PacMan has before the game ends")

---

## Decisions (GAP-002)

The architecture states that there are exactly four ghosts (`01-introduction-and-goals.md` §"Out of scope": "One fixed maze and four ghosts only"), that Ghost AI "determines ghost movement and behaviour" (Ch5 §"Building Block Responsibilities"), and that Scoring "tracks pickups and collisions", but it does not define the chase algorithm, the starting life count, or the post-collision reset. The following decisions close that gap:

1. **`STARTING_LIVES` = 3.** The constant name is kept in the sub-story text; scenarios use the concrete value 3.
2. **Ghost movement.** On each tick every ghost moves one walkable tile: among the four neighbouring tiles that `Maze.isWalkable()` accepts, the ghost picks the one with the smallest Manhattan distance to PacMan's tile; ties are broken in the fixed order up, left, down, right.
3. **Post-collision reset.** A collision decreases lives by 1, and PacMan and all four ghosts return to their start tiles. The Maze layout gains four ghost start tiles (an extension of the fixed layout from GAMEPLAY-FE-001.2; the approved bundle is not changed here — this line defines the addition).
4. **Same-frame position swap counts as a collision.**

---

## Original Story

AS A player
I WANT the four ghosts to chase PacMan through the maze each frame, with a collision costing one of my lives
SO THAT the game has tension and my remaining lives are tracked correctly, all without network round trips

### SCENARIO 1: A ghost moves toward PacMan and a collision costs a life

**Scenario ID**: GAMEPLAY-STORY-003-S1

**GIVEN**
* A game is in progress with 3 lives remaining
* Ghost G is on a corridor tile and PacMan is on the tile that G's next step enters

**WHEN**
* The Game Engine processes the next frame and moves G onto PacMan's tile

**THEN**
* The collision is detected and one life is deducted: 2 lives remain
* Scoring is notified of the collision exactly once
* PacMan and all four ghosts return to their start tiles (Decisions GAP-002, rule 3)
* 0 network requests are made

### SCENARIO 2: Ghosts move without crossing walls

**Scenario ID**: GAMEPLAY-STORY-003-S2

**GIVEN**
* A game is in progress and all four ghosts are on corridor tiles
* A ghost is adjacent to a wall tile in its intended direction

**WHEN**
* The Game Engine processes the next frame

**THEN**
* The ghost moves to a walkable corridor tile only; no ghost occupies a wall tile
* The Renderer draws the updated ghost positions on the Canvas
* 0 network requests are made

### SCENARIO 3: A ghost passes PacMan's tile without stopping on it — no collision when positions swap

**Scenario ID**: GAMEPLAY-STORY-003-S3

**GIVEN**
* PacMan is on tile A and ghost G is on tile B, adjacent
* PacMan's next move enters B while G's next move enters A in the same frame

**WHEN**
* The Game Engine processes that frame

**THEN**
* The same-frame swap counts as a collision (Decisions GAP-002, rule 4): 2 lives remain and all characters return to their start tiles

---

## INFRA Sub-Stories

INFRA Deployment: reference — GAMEPLAY-INFRA-001.1 (web Compose service, local `docker build`/`docker run` on `http://localhost:8080`); no additional deployment work is needed for this story.

INFRA Data store: N/A — ghost positions and lives are in-memory game state inside the Game Client; they are not persisted (`05-building-block-view.md` §"Bounded Contexts": "Lives only in the browser during a game; not persisted").

INFRA Events: N/A — the Gameplay context has no message queues or event topics (`05-building-block-view.md` §"Bounded Contexts").

INFRA Monitoring: reference — GAMEPLAY-INFRA-001.2 (Vitest in a Node 20 container, run locally with `docker run`). Ghost AI tests are part of the Q2 scope ("Vitest tests for Game Engine, Maze, Ghost AI, and Scoring execute and pass"), so they run under the existing setup; no new INFRA sub-story is needed.

---

## BE Sub-Stories

BE: N/A — Ghost AI, collision detection, and lives run entirely in the Game Client browser. There is no server-side component in the Gameplay bounded context (`05-building-block-view.md` §"Bounded Contexts"; `09-architecture-decisions.md` ADR-002).

---

## FE Sub-Stories

### GAMEPLAY-FE-003.1: Implement Ghost AI — one ghost step per frame, walkable tiles only, toward PacMan

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Ghost AI
- `06-runtime-view.md` §"Play a game and submit the score"
- `08-cross-cutting-concepts.md` §"Testing Approach"
- `09-architecture-decisions.md` ADR-002
- `10-quality-requirements.md` Q2
- `12-glossary.md` §"Domain Terms" — Ghost

AS A developer
I WANT Ghost AI to move each of the four ghosts at most one tile per frame: among the walkable neighbouring tiles, the one with the smallest Manhattan distance to PacMan, ties broken up, left, down, right
SO THAT ghosts chase the player within the maze rules and the logic is unit-testable without a canvas, satisfying Q2

> Movement rule per Decisions GAP-002, rule 2. The four ghost start tiles are part of the Maze layout (rule 3).

#### SCENARIO 1: Ghost moves one walkable step toward PacMan (Q2)

**Scenario ID**: GAMEPLAY-FE-003.1-S1

**GIVEN**
* A `GhostAI` instance is initialised with a maze, ghost G on tile `(5, 5)`, and PacMan on tile `(5, 9)` (Vitest environment, no browser or canvas)
* The tiles between them along the corridor are walkable

**WHEN**
* `GhostAI.nextMove(G)` is called once

**THEN**
* The returned tile is `(5, 6)` — Manhattan distance to PacMan drops from 4 to 3

#### SCENARIO 2: Ghost never enters a wall tile (Q2)

**Scenario ID**: GAMEPLAY-FE-003.1-S2

**GIVEN**
* Ghost G is on a corridor tile whose only non-wall neighbour tiles are behind it

**WHEN**
* `GhostAI.nextMove(G)` is called once

**THEN**
* The returned tile is a corridor tile with `Maze.isWalkable(tile) === true`
* The returned tile is never a wall tile

#### SCENARIO 3: Ties are broken up, left, down, right (Q2)

**Scenario ID**: GAMEPLAY-FE-003.1-S3

**GIVEN**
* Ghost G is on tile `(5, 6)` and PacMan is on tile `(4, 5)`, so the up neighbour `(4, 6)` and the left neighbour `(5, 5)` both have Manhattan distance 1 to PacMan

**WHEN**
* `GhostAI.nextMove(G)` is called once

**THEN**
* The returned tile is `(4, 6)` (tie-break order up before left)
* `Maze.isWalkable((4, 6))` is `true`

#### SCENARIO 4: Ghost moves at most one tile per frame (Q2)

**Scenario ID**: GAMEPLAY-FE-003.1-S4

**GIVEN**
* Ghost G is on tile `(5, 5)` and PacMan is far away (more than one tile)

**WHEN**
* `GhostAI.nextMove(G)` is called once for a single frame

**THEN**
* The returned tile is adjacent to `(5, 5)` (Manhattan distance exactly 1)
* No network call is made

---

### GAMEPLAY-FE-003.2: Extend the Game Engine — update Ghost AI each frame and detect collisions

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Game Engine ("Advances game state each frame and coordinates the other game components")
- `06-runtime-view.md` §"Play a game and submit the score" ("the engine ... updates Ghost AI and Scoring, and draws through the Renderer, all without a network call")
- `09-architecture-decisions.md` ADR-002 ("Run the game loop, state updates, collision detection, and Canvas rendering in the client")
- `10-quality-requirements.md` Q1, Q2

AS A developer
I WANT the Game Engine to update all four ghosts through Ghost AI on every frame and to detect when a ghost's tile equals PacMan's tile
SO THAT collisions are caught exactly at the frame they happen and the engine stays inside the 16.7 ms frame budget, satisfying Q1

#### SCENARIO 1: Engine moves ghosts and calls Scoring on collision (Q1, Q2)

**Scenario ID**: GAMEPLAY-FE-003.2-S1

**GIVEN**
* A `GameEngine` is initialised with a Maze, PacMan at tile P, four ghosts, a mocked Ghost AI, and a mocked Scoring (Vitest environment)
* The mocked Ghost AI returns tile P as the next move of ghost G

**WHEN**
* `GameEngine.tick()` is called once

**THEN**
* `GhostAI.nextMove()` is called once for each of the four ghosts
* `Scoring.onCollision()` is called exactly once (ghost G shares PacMan's tile)
* PacMan and all four ghosts are placed back on their start tiles in the game state
* `Renderer.drawFrame()` is called once with the reset positions
* No network call is made

#### SCENARIO 2: No collision when tiles differ (Q1, Q2)

**Scenario ID**: GAMEPLAY-FE-003.2-S2

**GIVEN**
* All four ghosts are on tiles different from PacMan's tile after the move

**WHEN**
* `GameEngine.tick()` is called once

**THEN**
* `Scoring.onCollision()` is not called
* Ghost positions are updated in the game state

#### SCENARIO 3: Frame with ghost updates stays within the frame budget (Q1)

**Scenario ID**: GAMEPLAY-FE-003.2-S3

**GIVEN**
* A game is running in a desktop browser with four ghosts active

**WHEN**
* The Game Engine processes 60 consecutive frames that include Ghost AI updates and collision checks

**THEN**
* Each frame completes in ≤ 16.7 ms
* 0 network requests are made during those frames

---

### GAMEPLAY-FE-003.3: Extend Scoring — track lives and decrement on collision

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Scoring ("Tracks pickups and collisions"); §"Bounded Contexts" (Gameplay model includes "life")
- `08-cross-cutting-concepts.md` §"Input and Score Validation"
- `09-architecture-decisions.md` ADR-002
- `10-quality-requirements.md` Q2
- `12-glossary.md` §"Domain Terms" — Life

AS A developer
I WANT Scoring to track the remaining lives starting at `STARTING_LIVES` = 3 and to decrement by exactly one on each collision, and to report `livesRemaining() === 0` when the last life is lost
SO THAT the game can detect the game-over condition in GAMEPLAY-STORY-005 and the player sees a correct life count

> `STARTING_LIVES` = 3 per Decisions GAP-002, rule 1. On `livesRemaining() === 0`, the engine triggers the reset of PacMan and all four ghosts to their start tiles (rule 3) — the game-over flow itself is GAMEPLAY-STORY-005.

#### SCENARIO 1: Lives start at 3 and decrement on collision (Q2)

**Scenario ID**: GAMEPLAY-FE-003.3-S1

**GIVEN**
* A `Scoring` instance is initialised with `STARTING_LIVES` = 3 (Vitest environment)

**WHEN**
* `Scoring.onCollision()` is called once

**THEN**
* `Scoring.livesRemaining()` returns `2`

#### SCENARIO 2: Reaching zero lives reports game over (Q2)

**Scenario ID**: GAMEPLAY-FE-003.3-S2

**GIVEN**
* `Scoring.livesRemaining()` returns `1`

**WHEN**
* `Scoring.onCollision()` is called once

**THEN**
* `Scoring.livesRemaining()` returns `0`
* `Scoring.isGameOver()` returns `true`

#### SCENARIO 3: Lives never go below zero (Q2)

**Scenario ID**: GAMEPLAY-FE-003.3-S3

**GIVEN**
* `Scoring.livesRemaining()` returns `0`

**WHEN**
* `Scoring.onCollision()` is called once

**THEN**
* `Scoring.livesRemaining()` still returns `0`
* No exception is thrown

---

### GAMEPLAY-FE-003.4: Extend the Renderer — draw the four ghosts and the remaining lives

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Renderer ("Draws the current game state to the HTML5 Canvas")
- `09-architecture-decisions.md` ADR-001 §"Game loop and rendering"; ADR-002
- `10-quality-requirements.md` Q1
- `11-risks-and-technical-debts.md` R6
- `12-glossary.md` §"Domain Terms" — Ghost, Life

AS A player
I WANT the Renderer to draw the four ghosts at their current tiles and the number of remaining lives each frame
SO THAT I can see the threats and my life count while playing, without network calls

#### SCENARIO 1: Renderer draws all four ghosts (Q1)

**Scenario ID**: GAMEPLAY-FE-003.4-S1

**GIVEN**
* A Canvas 2D context mock is provided (Vitest environment)
* A game state with four ghosts at distinct corridor tiles is available

**WHEN**
* `Renderer.drawFrame(gameState, context)` is called once

**THEN**
* At least four drawing calls (`fillRect` or equivalent) place the ghosts at their tiles
* No exception is thrown
* 0 network calls are made

#### SCENARIO 2: Renderer includes the remaining life count (Q1)

**Scenario ID**: GAMEPLAY-FE-003.4-S2

**GIVEN**
* A Canvas 2D context mock is provided
* A game state with `livesRemaining` set to L

**WHEN**
* `Renderer.drawFrame(gameState, context)` is called once

**THEN**
* At least one drawing call on the context mock includes or references the value L (for example via `fillText`)
* 0 network calls are made

---

## Implementation Order

```
GAMEPLAY-INFRA-001.1 (reference — web Compose service — see GAMEPLAY-STORY-001)
GAMEPLAY-INFRA-001.2 (reference — Vitest in a Node 20 container — see GAMEPLAY-STORY-001;
       Ghost AI tests run under the same setup per Q2)
       ↓
GAMEPLAY-FE-003.1    (Ghost AI — one walkable step per frame toward PacMan)
GAMEPLAY-FE-003.3    (Scoring — lives tracking, STARTING_LIVES = 3)
       ↓
GAMEPLAY-FE-003.2    (Game Engine — ghost updates per frame + collision detection)
       ↓
GAMEPLAY-FE-003.4    (Renderer — ghosts and life count)
       ↓
GAMEPLAY-STORY-003   (end-to-end: ghosts chase PacMan in a browser, collision
                      costs one life, 0 network calls, 60 FPS)
```

---

# GAMEPLAY-STORY-004: Power pellet makes ghosts vulnerable

**Priority**: Supporting

**Architecture References**:
- `01-introduction-and-goals.md` §"Key Requirements" items 1 ("avoid or eat ghosts"), 7
- `05-building-block-view.md` §"Building Block Responsibilities" — Maze ("Holds the layout, pellets, and walkability rules"), Ghost AI ("Determines ghost movement and behaviour"), Scoring ("Tracks pickups and collisions"), Game Engine, Renderer
- `06-runtime-view.md` §"Play a game and submit the score"
- `08-cross-cutting-concepts.md` §"Input and Score Validation"
- `09-architecture-decisions.md` ADR-002
- `10-quality-requirements.md` Q1, Q2
- `12-glossary.md` §"Domain Terms" — Power pellet ("A larger pellet that temporarily allows PacMan to eat ghosts"), Ghost, Score

---

## Decisions (architecture-silent values)

The architecture names power pellets and ghost eating but fixes no numbers or behaviour details. These decisions close the silence; they also resolve GAP-001 from GAMEPLAY-STORY-002:

> **Note — tick rate alignment (see GAMEPLAY-STORY-007 §"Decision / GAP").** The word "frame" in earlier drafts of this story meant one engine tick, not one rendered frame. All timing numbers in this story use ticks (`TICKS_PER_SECOND = 8`, `STEP_INTERVAL_MS = 125 ms`). Rendering stays at 60 FPS; the game-logic loop fires 8 times per second.

1. **Point values.** `PELLET_POINTS` = 10, `POWER_PELLET_POINTS` = 50, `GHOST_EAT_POINTS` = 200. These are the concrete values behind the constants in GAMEPLAY-STORY-002 and LEADERBOARD-STORY-001.
2. **Vulnerable window.** Collecting a power pellet makes all four ghosts vulnerable for `VULNERABLE_SECONDS` = 6 seconds (`VULNERABLE_TICKS` = 48 = `VULNERABLE_SECONDS × TICKS_PER_SECOND`, where `TICKS_PER_SECOND = 1000 / STEP_INTERVAL_MS = 8`), measured by the Game Engine's tick counter. Rendering stays at 60 FPS; only the game-logic tick rate is 8/s.
3. **Vulnerable movement.** During the window each ghost moves one walkable tile per tick to the neighbouring tile with the largest Manhattan distance from PacMan (fleeing), same tie-break order up, left, down, right.
4. **Eating a ghost.** When PacMan's tile equals a vulnerable ghost's tile, the ghost is eaten: `GHOST_EAT_POINTS` = 200 is added to the score and the ghost returns to its start tile, vulnerable state removed. Colliding with a non-vulnerable ghost follows GAMEPLAY-STORY-003 (one life lost).
5. **Window end.** When the 48 ticks elapse, all remaining ghosts become non-vulnerable in the same tick.

---

## Original Story

AS A player
I WANT collecting a power pellet to make the ghosts vulnerable for 6 seconds so that I can eat them for 200 points each
SO THAT I can defend myself against the ghosts and earn extra score, without network round trips

### SCENARIO 1: PacMan eats a power pellet and then a vulnerable ghost

**Scenario ID**: GAMEPLAY-STORY-004-S1

**GIVEN**
* A game is in progress with score 100 and no power pellet collected yet
* A power pellet is on the tile PacMan enters

**WHEN**
* PacMan moves onto the power pellet tile and, within the next ticks, moves onto the tile of a vulnerable ghost

**THEN**
* The power pellet is removed from the Maze and 50 points are added (score 150)
* All four ghosts become vulnerable for 48 ticks (`VULNERABLE_TICKS = VULNERABLE_SECONDS × TICKS_PER_SECOND = 6 × 8`)
* Eating the vulnerable ghost adds 200 points (score 350) and returns that ghost to its start tile as non-vulnerable
* 0 network requests are made

### SCENARIO 2: The vulnerability window expires

**Scenario ID**: GAMEPLAY-STORY-004-S2

**GIVEN**
* A power pellet was collected 48 ticks ago and no other power pellet was collected since
* PacMan has not eaten any of the ghosts

**WHEN**
* The Game Engine processes tick 49

**THEN**
* All four ghosts are non-vulnerable again
* A subsequent collision with a ghost costs one life per GAMEPLAY-STORY-003, not points
* No power pellet is present on PacMan's previously entered tile (it is not restored)

### SCENARIO 3: Collision during the window with an already-eaten ghost's start tile

**Scenario ID**: GAMEPLAY-STORY-004-S3

**GIVEN**
* The vulnerability window is still active (fewer than 48 ticks since collection)
* An eaten ghost has returned to its start tile as non-vulnerable

**WHEN**
* PacMan moves onto that ghost's start tile while the ghost occupies it

**THEN**
* The collision is a normal one: one life is lost and all characters reset to their start tiles (GAMEPLAY-STORY-003 rule)

---

## INFRA Sub-Stories

INFRA Deployment: reference — GAMEPLAY-INFRA-001.1 (web Compose service, local `docker build`/`docker run` on `http://localhost:8080`); no additional deployment work is needed for this story.

INFRA Data store: N/A — the vulnerability window and power pellet state are in-memory game state inside the Game Client; they are not persisted (`05-building-block-view.md` §"Bounded Contexts").

INFRA Events: N/A — the Gameplay context has no message queues or event topics (`05-building-block-view.md` §"Bounded Contexts").

INFRA Monitoring: reference — GAMEPLAY-INFRA-001.2 (Vitest in a Node 20 container, run locally with `docker run`). Power pellet and vulnerable-ghost tests are part of the Q2 scope ("Vitest tests for Game Engine, Maze, Ghost AI, and Scoring execute and pass"); no new INFRA sub-story is needed.

---

## BE Sub-Stories

BE: N/A — power pellet, vulnerability, and ghost-eating logic run entirely in the Game Client browser. There is no server-side component in the Gameplay bounded context (`05-building-block-view.md` §"Bounded Contexts"; `09-architecture-decisions.md` ADR-002).

---

## FE Sub-Stories

### GAMEPLAY-FE-004.1: Extend Maze — power pellet tiles and collection

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Maze ("Holds the layout, pellets, and walkability rules")
- `08-cross-cutting-concepts.md` §"Input and Score Validation"
- `09-architecture-decisions.md` ADR-002
- `10-quality-requirements.md` Q2
- `12-glossary.md` §"Domain Terms" — Power pellet

AS A developer
I WANT the Maze to hold the power pellet tiles of the fixed layout, expose `hasPowerPellet(t)` / `collectPowerPellet(t)`, and prevent double collection
SO THAT the power pellet is consumed exactly once and the Game Engine can start the vulnerability window, per Decisions rule 2

#### SCENARIO 1: Collecting a power pellet removes it (Q2)

**Scenario ID**: GAMEPLAY-FE-004.1-S1

**GIVEN**
* A `Maze` instance is initialised from the fixed layout (Vitest environment)
* Tile T is a power pellet tile: `Maze.hasPowerPellet(T)` returns `true`

**WHEN**
* `Maze.collectPowerPellet(T)` is called

**THEN**
* `Maze.hasPowerPellet(T)` returns `false`
* `Maze.powerPelletsRemaining()` decreases by exactly 1

#### SCENARIO 2: The same power pellet cannot be collected twice (Q2)

**Scenario ID**: GAMEPLAY-FE-004.1-S2

**GIVEN**
* `Maze.collectPowerPellet(T)` has already been called for tile T

**WHEN**
* `Maze.collectPowerPellet(T)` is called a second time

**THEN**
* `Maze.hasPowerPellet(T)` remains `false`
* `Maze.powerPelletsRemaining()` does not decrease further
* No exception is thrown

---

### GAMEPLAY-FE-004.2: Extend Ghost AI — vulnerable movement and the 6-second window

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Ghost AI
- `06-runtime-view.md` §"Play a game and submit the score"
- `09-architecture-decisions.md` ADR-002
- `10-quality-requirements.md` Q1, Q2
- `12-glossary.md` §"Domain Terms" — Power pellet, Ghost

AS A developer
I WANT Ghost AI to move vulnerable ghosts to the walkable neighbour with the largest Manhattan distance from PacMan (tie-break up, left, down, right), and the Game Engine to end vulnerability after 48 ticks (`VULNERABLE_TICKS`)
SO THAT ghosts visibly flee during the 6-second window and become dangerous again exactly when it expires, per Decisions rules 2, 3, and 5

#### SCENARIO 1: Vulnerable ghost flees PacMan (Q2)

**Scenario ID**: GAMEPLAY-FE-004.2-S1

**GIVEN**
* A `GhostAI` instance is initialised with a maze, ghost G on tile `(5, 5)`, PacMan on tile `(5, 9)`, and `vulnerable = true` (Vitest environment)
* The corridor tiles behind G are walkable

**WHEN**
* `GhostAI.nextMove(G)` is called once

**THEN**
* The returned tile is `(5, 4)` — Manhattan distance to PacMan grows from 4 to 5

#### SCENARIO 2: Window ends exactly at tick 48 (Q2)

**Scenario ID**: GAMEPLAY-FE-004.2-S2

**GIVEN**
* A power pellet was collected on tick 0
* A `GameEngine` tick counter is at 47 with all four ghosts vulnerable

**WHEN**
* `GameEngine.tick()` runs tick 48

**THEN**
* All four ghosts still have `vulnerable = true`

**WHEN**
* `GameEngine.tick()` runs tick 49

**THEN**
* All four ghosts have `vulnerable = false`

#### SCENARIO 3: Non-vulnerable ghost keeps chasing (Q2)

**Scenario ID**: GAMEPLAY-FE-004.2-S3

**GIVEN**
* Ghost G is on tile `(5, 5)`, PacMan on tile `(5, 9)`, and `vulnerable = false`

**WHEN**
* `GhostAI.nextMove(G)` is called once

**THEN**
* The returned tile is `(5, 6)` (chase rule from GAMEPLAY-FE-003.1)

---

### GAMEPLAY-FE-004.3: Extend Scoring — ghost eating and the vulnerable collision rule

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Scoring ("Tracks pickups and collisions")
- `08-cross-cutting-concepts.md` §"Input and Score Validation"
- `09-architecture-decisions.md` ADR-002
- `10-quality-requirements.md` Q2
- `12-glossary.md` §"Domain Terms" — Score, Power pellet

AS A developer
I WANT Scoring to add 200 points on `onGhostEaten()` and the Game Engine to treat a collision with a vulnerable ghost as an eat (ghost to its start tile) and with a non-vulnerable ghost as a life loss
SO THAT the two collision outcomes are correct and testable, per Decisions rule 4

#### SCENARIO 1: Eating a vulnerable ghost adds 200 points (Q2)

**Scenario ID**: GAMEPLAY-FE-004.3-S1

**GIVEN**
* A `Scoring` instance with score 150 and 3 lives (Vitest environment)

**WHEN**
* `Scoring.onGhostEaten()` is called once

**THEN**
* `Scoring.currentScore()` returns `350`
* `Scoring.livesRemaining()` still returns `3` (no life lost)

#### SCENARIO 2: Engine routes the two collision outcomes (Q2)

**Scenario ID**: GAMEPLAY-FE-004.3-S2

**GIVEN**
* A `GameEngine` with mocked Ghost AI, Scoring, and Renderer
* Ghost G1 is vulnerable and on PacMan's next tile; ghost G2 is non-vulnerable

**WHEN**
* PacMan moves onto G1's tile and `GameEngine.tick()` is called

**THEN**
* `Scoring.onGhostEaten()` is called once; `Scoring.onCollision()` is not called
* G1 is placed on its start tile with `vulnerable = false`

**WHEN**
* Later, PacMan moves onto G2's tile while it is non-vulnerable

**THEN**
* `Scoring.onCollision()` is called once; `Scoring.onGhostEaten()` is not called
* All characters reset to their start tiles (GAMEPLAY-STORY-003 rule)

---

### GAMEPLAY-FE-004.4: Extend the Renderer — draw vulnerable ghosts distinctly

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Renderer
- `09-architecture-decisions.md` ADR-001 §"Game loop and rendering"; ADR-002
- `10-quality-requirements.md` Q1
- `11-risks-and-technical-debts.md` R6

AS A player
I WANT the Renderer to draw vulnerable ghosts in a distinct fill colour (palette value `VULNERABLE_COLOR = "#2121ff"`) and normal ghosts in `GHOST_COLOR = "#ff2121"` *(amended by GAMEPLAY-STORY-011: each ghost's normal colour is `GHOST_COLORS[ghost.index]`, not a single constant)*
SO THAT I can see at a glance which ghosts I can eat, without network calls

#### SCENARIO 1: Vulnerable and normal ghosts use different colours (Q1)

**Scenario ID**: GAMEPLAY-FE-004.4-S1

**GIVEN**
* A Canvas 2D context mock is provided (Vitest environment)
* A game state with ghost G1 `vulnerable = true` and ghost G2 `vulnerable = false`

**WHEN**
* `Renderer.drawFrame(gameState, context)` is called once

**THEN**
* At least one drawing call for G1 uses fill colour `#2121ff`
* At least one drawing call for G2 uses fill colour `#ff2121` *(amended by GAMEPLAY-STORY-011: replace `#ff2121` with the index colour for G2 — `GHOST_COLORS[ghost.index]`)*
* 0 network calls are made

---

## Implementation Order

```
GAMEPLAY-INFRA-001.1 / 001.2 (references — see GAMEPLAY-STORY-001)
       ↓
GAMEPLAY-FE-004.1    (Maze power pellet tiles — extends GAMEPLAY-FE-002.2)
GAMEPLAY-FE-004.2    (Ghost AI vulnerable movement + 48-tick window —
                      extends GAMEPLAY-FE-003.1 and the Game Engine)
       ↓
GAMEPLAY-FE-004.3    (Scoring onGhostEaten + collision routing —
                      extends GAMEPLAY-FE-002.1 and GAMEPLAY-FE-003.2)
       ↓
GAMEPLAY-FE-004.4    (Renderer vulnerable colour — extends GAMEPLAY-FE-003.4)
       ↓
GAMEPLAY-STORY-004   (end-to-end: power pellet collected in a browser,
                      ghosts flee for 6 s, eaten ghost gives 200 points,
                      0 network calls)
```

---

# GAMEPLAY-STORY-005: Game over with final score

**Priority**: Supporting

**Architecture References**:
- `01-introduction-and-goals.md` §"Key Requirements" items 1 ("reach an end-of-game state with a final score"), 4
- `05-building-block-view.md` §"Building Block Responsibilities" — Game Engine, Scoring ("computes the final score"), API Client, Renderer; §"Component View - Game Client" ("Scoring hands the final score to the API Client")
- `06-runtime-view.md` §"Play a game and submit the score" ("The Game Engine measures play time from game start to game over. At game over, Scoring hands the final score and play time to the API Client")
- `08-cross-cutting-concepts.md` §"Input and Score Validation"
- `09-architecture-decisions.md` ADR-002
- `10-quality-requirements.md` Q1, Q2
- `12-glossary.md` §"Domain Terms" — Score, Play time, Life

---

## Decisions (architecture-silent values)

> **Note — tick rate alignment (see GAMEPLAY-STORY-007 §"Decision / GAP").** The word "frame" in earlier drafts of this story meant one engine tick. All timing numbers here use ticks (`TICKS_PER_SECOND = 8`). Rendering stays at 60 FPS.

1. **Game-over conditions.** The game ends when either (a) `Scoring.livesRemaining() === 0` (loss), or (b) `Maze.pelletsRemaining() === 0` and `Maze.powerPelletsRemaining() === 0` (win: every standard and power pellet collected). No other end condition exists.
2. **Play time.** The Game Engine counts ticks from game start to game over; play time in seconds is `floor(ticks / TICKS_PER_SECOND)` where `TICKS_PER_SECOND = 8` (`1000 / STEP_INTERVAL_MS`). Rendering stays at 60 FPS; only the game-logic tick rate is 8/s.
3. **End state.** On game over the engine stops updating game state (no further ghost or PacMan movement) and hands `Scoring.finalScore()` and the play time to the API Client exactly once. The submission UI is GAMEPLAY-STORY-006.

---

## Original Story

AS A player
I WANT the game to end with a final score and play time when I lose my last life or eat every pellet
SO THAT a well-defined result exists that can be submitted to the leaderboard

### SCENARIO 1: Losing the last life ends the game with the final score

**Scenario ID**: GAMEPLAY-STORY-005-S1

**GIVEN**
* A game is in progress with 1 life remaining, score 500, and 300 ticks elapsed

**WHEN**
* PacMan collides with a non-vulnerable ghost (losing the last life)

**THEN**
* `Scoring.isGameOver()` returns `true` and the game state stops updating
* `Scoring.finalScore()` returns `500`
* The play time handed over is `37` seconds (`floor(300 / TICKS_PER_SECOND)` = `floor(300 / 8)`)
* The final score and play time are handed to the API Client exactly once
* 0 network requests are made during the handoff (the POST itself is LEADERBOARD-STORY-001 / GAMEPLAY-STORY-006)

### SCENARIO 2: Eating the last pellet ends the game

**Scenario ID**: GAMEPLAY-STORY-005-S2

**GIVEN**
* A game is in progress with 2 lives, score 900, 420 ticks elapsed
* `Maze.pelletsRemaining()` is `1` and `Maze.powerPelletsRemaining()` is `0`

**WHEN**
* PacMan moves onto the last standard pellet tile

**THEN**
* `Scoring.isGameOver()` returns `true` and the game state stops updating
* `Scoring.finalScore()` returns `900`
* The play time handed over is `52` seconds (`floor(420 / 8)`)
* The final score and play time are handed to the API Client exactly once

### SCENARIO 3: Input after game over has no effect

**Scenario ID**: GAMEPLAY-STORY-005-S3

**GIVEN**
* The game has ended (`Scoring.isGameOver()` is `true`)

**WHEN**
* The player presses ArrowRight 10 times

**THEN**
* PacMan's tile position is unchanged across 10 further engine frames
* The ghost positions are unchanged
* No second handoff to the API Client occurs

---

## INFRA Sub-Stories

INFRA Deployment: reference — GAMEPLAY-INFRA-001.1 (web Compose service, local `docker build`/`docker run` on `http://localhost:8080`); no additional deployment work is needed for this story.

INFRA Data store: N/A — the final score and play time are in-memory game state; nothing is persisted until LEADERBOARD-STORY-001 writes through the Repository (`05-building-block-view.md` §"Bounded Contexts"; `09-architecture-decisions.md` ADR-002).

INFRA Events: N/A — the Gameplay context has no message queues or event topics (`05-building-block-view.md` §"Bounded Contexts").

INFRA Monitoring: reference — GAMEPLAY-INFRA-001.2 (Vitest in a Node 20 container, run locally with `docker run`). Game-over tests are part of the Q2 scope ("Vitest tests for Game Engine, Maze, Ghost AI, and Scoring execute and pass"); no new INFRA sub-story is needed.

---

## BE Sub-Stories

BE: N/A — game-over detection and the final-score handoff run entirely in the Game Client browser. The Game API first becomes involved at submission, covered by LEADERBOARD-STORY-001 (`05-building-block-view.md` §"Bounded Contexts"; `09-architecture-decisions.md` ADR-002).

---

## FE Sub-Stories

### GAMEPLAY-FE-005.1: Extend the Game Engine — end conditions and the one-time handoff

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Game Engine, API Client
- `06-runtime-view.md` §"Play a game and submit the score"
- `09-architecture-decisions.md` ADR-002
- `10-quality-requirements.md` Q1, Q2

AS A developer
I WANT the Game Engine to stop updating game state when `Scoring.isGameOver()` is `true` or all pellets are collected, and to hand the final score and play time to the API Client exactly once
SO THAT the game cannot continue after its end and the submission has one well-defined trigger, per Decisions rules 1 and 3

#### SCENARIO 1: Zero lives stops the loop and triggers the handoff (Q2)

**Scenario ID**: GAMEPLAY-FE-005.1-S1

**GIVEN**
* A `GameEngine` with mocked Scoring and API Client (Vitest environment), 1 life remaining, 300 ticks elapsed

**WHEN**
* `Scoring.onCollision()` fires (last life lost) and `GameEngine.tick()` is called

**THEN**
* `APIClient.receiveFinalScore(500, 37)` is called exactly once (score and play time in seconds: `floor(300 / 8)`)
* A further `GameEngine.tick()` changes no ghost or PacMan position

#### SCENARIO 2: Last pellet stops the loop and triggers the handoff (Q2)

**Scenario ID**: GAMEPLAY-FE-005.1-S2

**GIVEN**
* A `GameEngine` with 2 lives, 420 ticks elapsed, `Maze.pelletsRemaining()` = 1, `Maze.powerPelletsRemaining()` = 0

**WHEN**
* PacMan's move collects the last standard pellet

**THEN**
* `APIClient.receiveFinalScore(900, 52)` is called exactly once (`floor(420 / 8)`)
* `Maze.pelletsRemaining()` returns `0` and the engine takes no further movement updates

---

### GAMEPLAY-FE-005.2: Extend Scoring — finalScore and play time reporting

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Scoring ("computes the final score")
- `06-runtime-view.md` §"Play a game and submit the score" ("Scoring hands the final score and play time to the API Client")
- `08-cross-cutting-concepts.md` §"Input and Score Validation"
- `09-architecture-decisions.md` ADR-002
- `10-quality-requirements.md` Q2
- `12-glossary.md` §"Domain Terms" — Score, Play time

AS A developer
I WANT Scoring to expose `finalScore()` (the score accumulated at game over, frozen) and the Game Engine to derive play time as `floor(ticks / TICKS_PER_SECOND)` where `TICKS_PER_SECOND = 8`
SO THAT the submitted payload carries one stable final score and an integer play time in seconds, per Decisions rule 2

#### SCENARIO 1: finalScore is frozen after game over (Q2)

**Scenario ID**: GAMEPLAY-FE-005.2-S1

**GIVEN**
* A `Scoring` instance with score 500 and `isGameOver() === true` (Vitest environment)

**WHEN**
* `Scoring.onPelletCollected()` is called twice more

**THEN**
* `Scoring.finalScore()` still returns `500`

#### SCENARIO 2: Play time is floor(ticks / TICKS_PER_SECOND) (Q2)

**Scenario ID**: GAMEPLAY-FE-005.2-S2

**GIVEN**
* A `GameEngine` at tick 299 of a game that ends on tick 300

**WHEN**
* Game over occurs on tick 300

**THEN**
* The play time handed to the API Client is `37` seconds (`floor(300 / 8)`)

#### SCENARIO 3: Play time for a sub-second game is 0 (Q2)

**Scenario ID**: GAMEPLAY-FE-005.2-S3

**GIVEN**
* A game ends on tick 7

**WHEN**
* Game over occurs

**THEN**
* The play time handed over is `0` seconds (`floor(7 / 8) = 0`)

---

### GAMEPLAY-FE-005.3: Extend the Renderer — game-over state on the Canvas

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Renderer
- `09-architecture-decisions.md` ADR-001 §"Game loop and rendering"; ADR-002
- `10-quality-requirements.md` Q1
- `11-risks-and-technical-debts.md` R6

AS A player
I WANT the Renderer to draw a static game-over state showing the final score
SO THAT I can see the game has ended and what my result is, without network calls (the submission prompt is GAMEPLAY-STORY-006)

#### SCENARIO 1: Renderer draws the final score in the game-over state (Q1)

**Scenario ID**: GAMEPLAY-FE-005.3-S1

**GIVEN**
* A Canvas 2D context mock is provided (Vitest environment)
* A game state with `isGameOver = true` and `finalScore` = 500

**WHEN**
* `Renderer.drawFrame(gameState, context)` is called once

**THEN**
* At least one drawing call includes or references the value `500` (for example via `fillText`)
* No exception is thrown and 0 network calls are made

#### SCENARIO 2: Renderer keeps drawing after game over without state changes (Q1)

**Scenario ID**: GAMEPLAY-FE-005.3-S2

**GIVEN**
* The game state is game-over and static

**WHEN**
* `Renderer.drawFrame(gameState, context)` is called 60 times

**THEN**
* Each frame completes in ≤ 16.7 ms
* PacMan and ghost positions are identical in all 60 frames
* 0 network calls are made

---

## Implementation Order

```
GAMEPLAY-INFRA-001.1 / 001.2 (references — see GAMEPLAY-STORY-001)
       ↓
GAMEPLAY-FE-005.2    (Scoring finalScore + play time — extends GAMEPLAY-FE-002.1)
       ↓
GAMEPLAY-FE-005.1    (Game Engine end conditions + one-time handoff —
                      extends GAMEPLAY-FE-003.2)
       ↓
GAMEPLAY-FE-005.3    (Renderer game-over state — extends GAMEPLAY-FE-003.4)
       ↓
GAMEPLAY-STORY-005   (end-to-end: game ends by loss or last pellet,
                      final score and play time handed to the API Client,
                      0 network calls during play)
```

---

# GAMEPLAY-STORY-006: Display submission result to the player

**Priority**: Supporting

**Architecture References**:
- `03-context-and-scope.md` §"Business Context" (rows "Player – submitting a score" / result feedback)
- `05-building-block-view.md` §"Building Block Responsibilities" — API Client, Scoring; §"Component View - Game Client"
- `06-runtime-view.md` §"Play a game and submit the score" ("otherwise the Repository stores the score in SQLite and a confirmation is returned")
- `08-cross-cutting-concepts.md` §"Error Handling" (401 re-sign-in; 422 rejected score; 5xx as server failures)
- `10-quality-requirements.md` Q5, Q6
- `12-glossary.md` §"Technical Terms" — API Client, SPA

---

## Coverage note (no re-specification)

The 401 reaction (token discarded, re-sign-in prompt, no retry) is specified in LEADERBOARD-FE-003.1 and the 422 reaction (rejection reason shown, no retry) in LEADERBOARD-FE-004.1; both are referenced here, not re-specified. The submission itself (POST payload, token handling) is LEADERBOARD-FE-001.2. New in this bundle: the success display after a 201, a generic failure message for network errors and 5xx, and the disabled state of the submit control while a submission is in flight.

## Decisions (architecture-silent values)

1. **Success display.** After a 201 the SPA shows a confirmation containing the submitted score value (from the local game state) and a button that opens the leaderboard view (LEADERBOARD-STORY-002). No rank is computed client-side; ranking is read from `GET /api/leaderboard`.
2. **Generic failure.** Network errors and 5xx responses produce one message: "submission failed, try again". Unlike 401 and 422, a retry is player-initiated and allowed, because the same payload can succeed later.
3. **Submit control.** The submit control is disabled from the moment the POST is dispatched until any outcome (201, 401, 422, 5xx, network error) arrives, so at most one POST per game-over is in flight; double activation is impossible.

---

## Original Story

AS A player
I WANT to see the result of my score submission — success, a specific rejection, or a failed request — and to have the submit button protected against double submission
SO THAT I always know the state of my submission and never accidentally submit twice

### SCENARIO 1: Successful submission shows the score (end-to-end)

**Scenario ID**: GAMEPLAY-STORY-006-S1

**GIVEN**
* A game has ended with final score 900 and play time 45 seconds (GAMEPLAY-STORY-005 complete)
* The player is signed in and the `api` service answers 201 on `POST /api/scores` (routed through Caddy at `http://localhost:8080`)

**WHEN**
* The player activates the submit control once

**THEN**
* Exactly one POST is sent
* The SPA shows a confirmation containing the value `900`
* A control that opens the leaderboard view is visible

### SCENARIO 2: Network error shows a generic failure and allows retry

**Scenario ID**: GAMEPLAY-STORY-006-S2

**GIVEN**
* The `api` container is stopped (a GET to `http://localhost:8080/api/openapi.json` fails)
* The player activates the submit control

**WHEN**
* The POST fails with a network error

**THEN**
* The SPA shows "submission failed, try again"
* The submit control is re-enabled
* A player-initiated second activation sends exactly one new POST after the `api` service is running again

### SCENARIO 3: Double activation during an in-flight submission sends one POST

**Scenario ID**: GAMEPLAY-STORY-006-S3

**GIVEN**
* The submit control was activated and the POST is in flight (no response yet)

**WHEN**
* The player activates the control 3 more times

**THEN**
* 0 additional POST requests are sent
* The control is disabled for the whole in-flight period
* When the 201 arrives, the confirmation is shown and the control is re-enabled

---

## INFRA Sub-Stories

INFRA Deployment: reference — GAMEPLAY-INFRA-001.1 (web Compose service, `http://localhost:8080`) and LEADERBOARD-INFRA-001.2 (`api` on `http://localhost:8000`); no additional deployment work is needed for this story.

INFRA Data store: N/A — this story only displays results; the stored row is written by LEADERBOARD-STORY-001 (`05-building-block-view.md` §"Bounded Contexts").

INFRA Events: N/A — the Gameplay context has no message queues or event topics (`05-building-block-view.md` §"Bounded Contexts").

INFRA Monitoring: reference — GAMEPLAY-INFRA-001.1/001.2 (Vitest in a Node 20 container): the result-display tests run under the same local `docker run` setup per Q2; the API-side log line for the 201 is covered by LEADERBOARD-INFRA-001.5-S1.

---

## BE Sub-Stories

BE: N/A — the result display and submit-control state are pure Game Client behaviour; the API responses (201/401/422/5xx) are already specified in LEADERBOARD-STORY-001/003/004 (`05-building-block-view.md` §"Bounded Contexts"; `09-architecture-decisions.md` ADR-002).

---

## FE Sub-Stories

### GAMEPLAY-FE-006.1: Success result display after a 201

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — API Client, Renderer context
- `06-runtime-view.md` §"Play a game and submit the score" ("a confirmation is returned")
- Decision rule 1

AS A player
I WANT the SPA to show a confirmation with my submitted score after a 201, plus a way to open the leaderboard
SO THAT I know the submission succeeded and can see how I rank

#### SCENARIO 1: 201 shows the submitted score (Q2)

**Scenario ID**: GAMEPLAY-FE-006.1-S1

**GIVEN**
* A game ended with final score 900 and the POST returned 201 (Vitest/React test environment)

**WHEN**
* The result view renders

**THEN**
* The view contains the text `900` and a success indication
* A leaderboard control is present and, when activated, opens the leaderboard view of LEADERBOARD-FE-002.2
* No rank value is displayed

#### SCENARIO 2: 201 confirmation ends the game-over flow (Q2)

**Scenario ID**: GAMEPLAY-FE-006.1-S2

**GIVEN**
* The confirmation is showing

**WHEN**
* The player activates "new game"

**THEN**
* A fresh game starts (score 0, 3 lives) and the confirmation is no longer visible

---

### GAMEPLAY-FE-006.2: Generic failure message for network errors and 5xx

**Architecture References**:
- `08-cross-cutting-concepts.md` §"Error Handling"
- `06-runtime-view.md` §"Play a game and submit the score"
- Decision rule 2

AS A player
I WANT a single generic failure message when the submission cannot reach the API or the API answers 5xx, with a player-initiated retry
SO THAT I understand the failure is temporary and can try again — unlike 401/422, which have their own non-retry handling (LEADERBOARD-FE-003.1, LEADERBOARD-FE-004.1)

#### SCENARIO 1: 5xx shows the generic message and re-enables the control (Q2)

**Scenario ID**: GAMEPLAY-FE-006.2-S1

**GIVEN**
* The POST returned HTTP 500 with an empty body

**WHEN**
* The result view renders

**THEN**
* The view shows "submission failed, try again"
* No raw status code or stack trace is shown to the player
* The submit control is re-enabled

#### SCENARIO 2: Network error behaves identically (Q2)

**Scenario ID**: GAMEPLAY-FE-006.2-S2

**GIVEN**
* The POST failed with a network error (connection refused)

**WHEN**
* The result view renders

**THEN**
* The view shows the same message "submission failed, try again"
* The submit control is re-enabled and a player-initiated retry sends exactly one new POST

---

### GAMEPLAY-FE-006.3: Submit control state — no double submission

**Architecture References**:
- `06-runtime-view.md` §"Play a game and submit the score"
- `08-cross-cutting-concepts.md` §"Error Handling"
- Decision rule 3

AS A player
I WANT the submit control disabled while the submission is in flight and re-enabled on every outcome
SO THAT I cannot send a second POST for the same game result

#### SCENARIO 1: Control is disabled for the whole in-flight period (Q2)

**Scenario ID**: GAMEPLAY-FE-006.3-S1

**GIVEN**
* The POST is in flight and has not answered

**WHEN**
* The player attempts to activate the control 3 times

**THEN**
* The control reports `disabled = true` throughout
* 0 additional POSTs are sent

#### SCENARIO 2: Control is re-enabled on every outcome (Q2)

**Scenario ID**: GAMEPLAY-FE-006.3-S2

**GIVEN**
* The POST completed with one of: 201, 401, 422, 500, network error

**WHEN**
* The outcome is processed

**THEN**
* The control reports `disabled = false` in every case
* For 401 and 422 the specific handling of LEADERBOARD-FE-003.1 / LEADERBOARD-FE-004.1 takes over (prompt / rejection message, no retry path)

---

## Implementation Order

```
GAMEPLAY-INFRA-001.1 / 001.2 (references — see GAMEPLAY-STORY-001)
       ↓
GAMEPLAY-FE-006.3    (submit control state machine — depends on the
                      submit flow of LEADERBOARD-FE-001.2)
       ↓
GAMEPLAY-FE-006.1    (success display after 201)
GAMEPLAY-FE-006.2    (generic failure for network/5xx)
       ↓
GAMEPLAY-STORY-006   (end-to-end: submit at http://localhost:8080, see
                      the 900-score confirmation, leaderboard control,
                      no double submission, generic failure on api stop)
```

---

# GAMEPLAY-STORY-007: Ghost behaviour — BFS pathing, personalities, release and frightened movement

**Priority**: Supporting

**Architecture References**:
- `01-introduction-and-goals.md` §"Key Requirements" items 1 ("avoid or eat ghosts"), 7 ("Game logic (maze, ghosts, collisions) is testable on its own"); §"Out of Scope" ("One fixed maze and four ghosts only")
- `05-building-block-view.md` §"Building Block Responsibilities" — Ghost AI ("Determines ghost movement and behaviour"), Game Engine ("Advances game state each frame and coordinates the other game components"), Renderer ("Draws the current game state to the HTML5 Canvas"); §"Bounded Contexts" — Gameplay model ("ghost")
- `06-runtime-view.md` §"Play a game and submit the score" ("the engine reads the Maze, updates Ghost AI and Scoring, and draws through the Renderer, all without a network call")
- `08-cross-cutting-concepts.md` §"Testing Approach" ("Game logic is covered by Vitest unit tests for the Game Engine, Maze, Ghost AI, and Scoring, with no canvas or browser")
- `09-architecture-decisions.md` ADR-002 ("Run the game loop, state updates, collision detection, and Canvas rendering in the client")
- `10-quality-requirements.md` Q1 (60 FPS / 16.7 ms frame budget), Q2 (Vitest tests for Ghost AI run without canvas or browser)
- `11-risks-and-technical-debts.md` R6 (frame-rate regression)
- `12-glossary.md` §"Domain Terms" — Ghost ("One of four enemies whose movement is controlled by the Ghost AI component"), Maze ("The single fixed layout of walls and corridors that defines where PacMan and the ghosts can move")

---

## Decision / GAP

**Tick rate vs. rendering frame rate mismatch (discovered during implementation review).**

The Game Engine advances game logic once per `STEP_INTERVAL_MS = 125 ms` (`web/src/constants.ts`), giving `TICKS_PER_SECOND = 1000 / STEP_INTERVAL_MS = 8` logic ticks per second. `requestAnimationFrame` drives the Renderer at 60 FPS independently. Earlier drafts of GAMEPLAY-STORY-004, GAMEPLAY-STORY-005, and this story used the word "frame" to mean one engine tick. Because of that ambiguity several numbers were stated against a 60-FPS clock instead of the 8-tick/s clock, producing values that were ~7.5× too large.

**Decision**: in all Gameplay stories, **"frame" means one engine tick**. All timing is specified in seconds and converted with `TICKS_PER_SECOND = 8`. Rendering stays at 60 FPS; only the game-logic loop fires at 8 ticks/s.

The corrected constants are:

| Concept | Old (frames @ 60 FPS) | New (ticks @ 8/s) |
|---|---|---|
| Vulnerable window | 360 frames | `VULNERABLE_TICKS = 48` (`VULNERABLE_SECONDS × TICKS_PER_SECOND = 6 × 8`) |
| Ghost release delays | `[0, 30, 60, 90]` frames | `GHOST_RELEASE_TICKS = [0, 4, 8, 12]` ticks (`[0, 0.5, 1, 1.5] × 8`) |
| Play time formula | `floor(frames / 60)` | `floor(ticks / TICKS_PER_SECOND)` = `floor(ticks / 8)` |

Every scenario in STORY-004, STORY-005, and STORY-007 that referenced the old frame counts has been updated to use the corrected tick counts. The rendering frame rate (60 FPS, `requestAnimationFrame`) is unaffected.

---

## Decisions (architecture-silent values)

The architecture states there are four ghosts and that Ghost AI "determines ghost movement and behaviour", but fixes no pathing algorithm, personality targets, release schedule, reversal rule, frightened movement rule, or same-tile tie-break. The following decisions close that gap and supersede the Manhattan-distance movement decision from GAMEPLAY-STORY-003 (GAP-002, rule 2) and the flee-to-maximum-distance rule from GAMEPLAY-STORY-004 (Decisions rule 3), because those rules caused the bugs listed in the Open Questions below.

1. **Pathfinding — BFS over walkable tiles.** Ghost AI computes the shortest path from a ghost's current tile to its target tile using BFS over tiles where `Maze.isWalkable()` is `true`. At each junction the ghost takes the first step of that path. If no path exists the ghost stays on its current tile. Manhattan distance is never used for movement decisions.

2. **Ghost personalities and target tiles.** Ghosts are numbered 0–3. On each frame each ghost computes its target tile according to its personality:
   - Ghost 0 (chaser): target = PacMan's current tile.
   - Ghost 1 (ambusher): target = the tile 4 steps ahead of PacMan in PacMan's current direction. If that tile is a wall or out of bounds, the target is the nearest walkable tile along that direction; if no walkable tile exists in that direction within 4 steps, target falls back to PacMan's current tile.
   - Ghost 2 (flanker): target = the tile 4 steps behind PacMan in PacMan's current direction (opposite of Ghost 1). Same fallback rule.
   - Ghost 3 (patrol): if the BFS distance from Ghost 3's current tile to PacMan's tile is greater than 8 tiles, target = PacMan's tile; otherwise target = Ghost 3's assigned corner tile.
   - Corner tiles (constants): `CORNER_GHOST3 = { row: 1, col: MAZE_COLS - 2 }` (top-right walkable corner). The exact row/column index depends on the fixed maze layout. **This constant must be verified against the real layout before implementation** (OQ-007-001).

3. **Release from the ghost box.** Each ghost i leaves the box after `GHOST_RELEASE_TICKS[i]` ticks from game start: `[0, 4, 8, 12]` (= `[0, 0.5, 1, 1.5] × TICKS_PER_SECOND`). Before release a ghost stays on its start tile inside the box. At release Ghost AI computes a BFS path from the ghost's start tile to the first walkable corridor tile outside the box (the box exit tile, a constant `BOX_EXIT_TILE`). The ghost follows this path one step per tick until it reaches `BOX_EXIT_TILE`, after which normal personality targeting applies. **`BOX_EXIT_TILE` must be confirmed from the fixed maze layout before implementation** (OQ-007-001).

4. **Eaten-ghost return and re-release.** When a ghost is eaten (GAMEPLAY-STORY-004) it returns to its start tile by following the BFS shortest path from wherever it was eaten (one step per tick, same speed as normal movement, `vulnerable` state cleared immediately on eating). Box tiles are treated as walkable during this return path only (OQ-007-004). Once back on its start tile the same `GHOST_RELEASE_TICKS[i]` delay restarts; the ghost waits that many ticks before exiting the box again.

5. **No reversing.** A ghost never moves back to the tile it came from (its previous tile) in the same step, unless that is the only walkable neighbour reachable by BFS, or the mode just changed to or from vulnerable (the frame the power pellet is collected, and the frame the vulnerability window expires). On those two transition frames the no-reverse rule is lifted for that frame only.

6. **Frightened movement.** When a ghost is vulnerable, at a junction (a tile with two or more walkable neighbours excluding the previous tile) the ghost picks a walkable direction uniformly at random, excluding reverse, using an injectable seeded RNG (`GhostAI` accepts an `rng: () => number` parameter, defaulting to `Math.random`). Vulnerable ghosts advance one step every 2 frames (half speed); on odd frames they stay on their current tile.

7. **Vulnerability end.** At tick `powerPelletTick + 48` (the first tick after the 48-tick window closes, `VULNERABLE_TICKS = VULNERABLE_SECONDS × TICKS_PER_SECOND = 6 × 8`) every ghost that has not been eaten transitions from `vulnerable = true` to `vulnerable = false` in the same Game Engine tick, and the Renderer draws them in `GHOST_COLORS[ghost.index]` from that tick onward *(amended by GAMEPLAY-STORY-011: replaces `GHOST_COLOR = "#ff2121"`)*. This transition is enforced through GameEngine → GameState → Renderer, not only inside GhostAI.

8. **Same-tile collision tie-break.** If two ghosts would arrive at the same tile in the same frame, the lower-index ghost takes the computed step and the higher-index ghost stays on its previous tile (it retries its BFS next frame). This prevents any two ghosts from ever occupying the same tile at the end of a frame.

9. **Ghost 2 stationary fallback.** If PacMan has not moved since game start (direction is undefined), Ghost 2 targets PacMan's current tile (same as Ghost 0). (OQ-007-003 resolved to this default.)

10. **Re-release during active vulnerability window.** A ghost released from the box during an active vulnerability window starts with `vulnerable = true`. (OQ-007-005 resolved to yes.)

---

## Open Questions

**OQ-007-001 — Corner tile and box exit tile coordinates.**
Decisions 2 and 3 name `CORNER_GHOST3` and `BOX_EXIT_TILE` as constants derived from the fixed maze layout. The exact coordinates are not in the architecture. They must be read from the layout array and recorded as named constants in the codebase before GAMEPLAY-FE-007.1 is implemented.

**OQ-007-002 — BFS tie-break direction when multiple first steps are equidistant.**
When two or more first steps yield equally short BFS paths, the tie-break is the fixed order up, left, down, right (matching GAMEPLAY-STORY-003 GAP-002, rule 2). Confirm before coding if a different order is preferred.

**OQ-007-003 — Ghost 2 (flanker) "behind" direction when PacMan is stationary.**
Resolved by Decision 9: Ghost 2 falls back to PacMan's current tile. No further action needed unless overridden.

**OQ-007-004 — Eaten-ghost return path through box interior.**
Resolved by Decision 4: box tiles are treated as walkable for the return path only. Confirm whether the box interior tiles are represented as a distinct tile type (e.g. `BOX`) or as walls in the fixed layout, since the BFS implementation must check this.

**OQ-007-005 — Ghost re-released during active vulnerability window.**
Resolved by Decision 10: the ghost starts vulnerable. No further action needed unless overridden.

---

## Original Story

AS A player
I WANT the four ghosts to navigate via shortest-path BFS, each follow a distinct target strategy, leave the ghost box on a staggered schedule, and during a power pellet move randomly at half speed — with the vulnerability colour restored to normal at exactly tick 48
SO THAT the ghosts look and behave distinctly, never get stuck on walls, and the power-pellet window ends reliably, without any network round trips

### SCENARIO 1: Ghosts spread out from start — four distinct positions after 5 ticks

**Scenario ID**: GAMEPLAY-STORY-007-S1

**GIVEN**
* A game is in progress from tick 0 (Vitest environment, no browser or canvas)
* `GHOST_RELEASE_TICKS = [0, 4, 8, 12]`
* The maze is fully walkable around the box exit

**WHEN**
* The Game Engine processes 5 ticks

**THEN**
* Ghost 0 and Ghost 1 are both outside the box and on different tiles (Ghost 0 released at tick 0, Ghost 1 at tick 4)
* Ghost 2 and Ghost 3 are still on their respective start tiles inside the box (Ghost 2 releases at tick 8, Ghost 3 at tick 12)
* No two ghosts share the same tile at the end of tick 5

### SCENARIO 2: Vulnerable ghosts return to `#ff2121` at exactly tick 48 (Q1, Q2)

**Scenario ID**: GAMEPLAY-STORY-007-S2

**GIVEN**
* A power pellet was collected on tick 0 and no ghost has been eaten since
* All four ghosts are outside the box and have `vulnerable = true`

**WHEN**
* The Game Engine processes tick 48 and then the Renderer draws that tick

**THEN**
* All four ghosts have `vulnerable = false` in the game state at the end of tick 48
* The Renderer draws every ghost with its own index colour (`GHOST_COLORS[ghost.index]`) in that tick *(amended by GAMEPLAY-STORY-011: replaces `#ff2121`)*
* No ghost is drawn with `#2121ff` across 10 further ticks

### SCENARIO 3: Ghost never gets stuck — BFS guarantees progress when a path exists

**Scenario ID**: GAMEPLAY-STORY-007-S3

**GIVEN**
* Ghost 0 is on a corridor tile that has an open BFS path to PacMan's tile
* The game runs for 10 consecutive frames

**WHEN**
* The Game Engine processes those 10 frames

**THEN**
* Ghost 0's BFS distance to PacMan decreases by at least 1 over those 10 frames
* Ghost 0 never occupies a wall tile across those 10 frames

### SCENARIO 4: Two ghosts never share a tile at frame end

**Scenario ID**: GAMEPLAY-STORY-007-S4

**GIVEN**
* Ghost 0 and Ghost 1 both compute the same tile T as their BFS next step in the same frame

**WHEN**
* The Game Engine resolves that frame

**THEN**
* Ghost 0 (lower index) moves to tile T
* Ghost 1 stays on its previous tile
* No two ghosts share the same tile at the end of the frame

---

## INFRA Sub-Stories

INFRA Deployment: reference — GAMEPLAY-INFRA-001.1 (web Compose service, local `docker build`/`docker run` on `http://localhost:8080`); no additional deployment work is needed for this story.

INFRA Data store: N/A — ghost state (position, previous tile, release frame counter, vulnerable flag) is in-memory game state inside the Game Client; it is not persisted (`05-building-block-view.md` §"Bounded Contexts": "Lives only in the browser during a game; not persisted").

INFRA Events: N/A — the Gameplay context has no message queues or event topics (`05-building-block-view.md` §"Bounded Contexts").

INFRA Monitoring: reference — GAMEPLAY-INFRA-001.2 (Vitest in a Node 20 container, run locally with `docker run`). Ghost AI BFS and release tests are part of the Q2 scope ("Vitest tests for Game Engine, Maze, Ghost AI, and Scoring execute and pass"); no new INFRA sub-story is needed.

---

## BE Sub-Stories

BE: N/A — Ghost AI, BFS pathing, release scheduling, and frightened movement run entirely in the Game Client browser. There is no server-side component in the Gameplay bounded context (`05-building-block-view.md` §"Bounded Contexts"; `09-architecture-decisions.md` ADR-002).

---

## FE Sub-Stories

### GAMEPLAY-FE-007.1: Replace Ghost AI movement with BFS shortest-path targeting

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Ghost AI ("Determines ghost movement and behaviour")
- `08-cross-cutting-concepts.md` §"Testing Approach"
- `09-architecture-decisions.md` ADR-002
- `10-quality-requirements.md` Q2
- `12-glossary.md` §"Domain Terms" — Ghost, Maze

AS A developer
I WANT `GhostAI.nextStep(ghost, gameState)` to compute the first step of a BFS shortest path from the ghost's current tile to its personality-driven target tile, never to a wall tile, and to return the ghost's current tile if no path exists
SO THAT all four ghosts navigate correctly through the maze without getting stuck, satisfying Q2 and superseding the Manhattan-distance rule from GAMEPLAY-FE-003.1

> Supersedes GAMEPLAY-FE-003.1 (Manhattan distance). Personality targets follow Decisions rule 2. BFS tie-break follows up, left, down, right (OQ-007-002).

#### SCENARIO 1: Ghost 0 (chaser) moves one BFS step toward PacMan (Q2)

**Scenario ID**: GAMEPLAY-FE-007.1-S1

**GIVEN**
* A `GhostAI` with a known corridor maze (Vitest, no browser or canvas)
* Ghost 0 is at tile `(5, 1)` and PacMan is at tile `(5, 9)`
* Row 5, columns 1–9 is fully walkable

**WHEN**
* `GhostAI.nextStep(ghost0, gameState)` is called once

**THEN**
* The returned tile is `(5, 2)` — the first BFS step toward `(5, 9)`
* `Maze.isWalkable({row:5, col:2})` is `true`
* No network call is made

#### SCENARIO 2: Ghost stays put when no BFS path exists (Q2)

**Scenario ID**: GAMEPLAY-FE-007.1-S2

**GIVEN**
* Ghost 0 is enclosed by wall tiles on all four neighbours
* PacMan is on a reachable tile elsewhere in the maze

**WHEN**
* `GhostAI.nextStep(ghost0, gameState)` is called once

**THEN**
* The returned tile equals the ghost's current tile (no movement)
* No exception is thrown

#### SCENARIO 3: Ghost 1 (ambusher) targets 4 tiles ahead of PacMan (Q2)

**Scenario ID**: GAMEPLAY-FE-007.1-S3

**GIVEN**
* PacMan is at `(5, 5)` moving right; tiles `(5, 6)`, `(5, 7)`, `(5, 8)`, `(5, 9)` are all walkable
* Ghost 1 is at `(1, 1)`

**WHEN**
* `GhostAI.nextStep(ghost1, gameState)` is called

**THEN**
* The computed target tile is `(5, 9)` (4 steps ahead in the right direction)
* The returned first step is the BFS first step from `(1, 1)` toward `(5, 9)`

#### SCENARIO 4: Ghost 1 target falls back when 4 tiles ahead is a wall (Q2)

**Scenario ID**: GAMEPLAY-FE-007.1-S4

**GIVEN**
* PacMan is at `(5, 5)` moving right; tile `(5, 6)` is a wall
* Ghost 1 is at `(1, 1)`

**WHEN**
* `GhostAI.nextStep(ghost1, gameState)` is called

**THEN**
* The computed target tile is `(5, 5)` (fallback to PacMan's tile because no walkable tile exists 1–4 steps ahead)

#### SCENARIO 5: Ghost 3 (patrol) switches target at BFS distance threshold 8 (Q2)

**Scenario ID**: GAMEPLAY-FE-007.1-S5

**GIVEN**
* Ghost 3 is at BFS distance 10 from PacMan (far away)

**WHEN**
* `GhostAI.nextStep(ghost3, gameState)` is called

**THEN**
* The computed target is PacMan's tile (distance > 8, chase mode)

**GIVEN**
* Ghost 3 is now at BFS distance 7 from PacMan (close)

**WHEN**
* `GhostAI.nextStep(ghost3, gameState)` is called again

**THEN**
* The computed target is `CORNER_GHOST3` (distance ≤ 8, corner mode)

#### SCENARIO 6: BFS tie-break is up, left, down, right (Q2)

**Scenario ID**: GAMEPLAY-FE-007.1-S6

**GIVEN**
* Ghost G is at `(5, 5)` and two equally short BFS paths exist: one going up first and one going left first

**WHEN**
* `GhostAI.nextStep(G, gameState)` is called

**THEN**
* The returned tile is the up neighbour `(4, 5)` (up wins the tie-break before left)

---

### GAMEPLAY-FE-007.2: Implement ghost release scheduling and eaten-ghost return

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Ghost AI, Game Engine
- `06-runtime-view.md` §"Play a game and submit the score"
- `09-architecture-decisions.md` ADR-002
- `10-quality-requirements.md` Q2

AS A developer
I WANT `GhostAI` to hold each ghost in its start tile until its `GHOST_RELEASE_TICKS[i]` tick, then guide it to `BOX_EXIT_TILE` via BFS before switching to personality targeting; and when a ghost is eaten, to guide it back to its start tile via BFS (treating box tiles as walkable) and restart the same delay
SO THAT ghosts leave the box staggered and eaten ghosts return and re-release correctly, with no two ghosts on the same tile at any tick end

#### SCENARIO 1: Ghost 0 leaves the box at tick 0 (Q2)

**Scenario ID**: GAMEPLAY-FE-007.2-S1

**GIVEN**
* A `GhostAI` initialised at tick 0 with `GHOST_RELEASE_TICKS = [0, 4, 8, 12]` (Vitest, no browser)
* Ghost 0 is on its start tile inside the box; `BOX_EXIT_TILE` is a known walkable corridor tile

**WHEN**
* `GhostAI.nextStep(ghost0, gameState)` is called on tick 0

**THEN**
* The returned tile is a step toward `BOX_EXIT_TILE`, not PacMan's tile
* `Maze.isWalkable(returnedTile)` is `true`

#### SCENARIO 2: Ghost 1 stays inside the box until tick 4 (Q2)

**Scenario ID**: GAMEPLAY-FE-007.2-S2

**GIVEN**
* Tick counter is at tick 3

**WHEN**
* `GhostAI.nextStep(ghost1, gameState)` is called on tick 3

**THEN**
* The returned tile equals ghost 1's current tile (stays put)

**WHEN**
* `GhostAI.nextStep(ghost1, gameState)` is called on tick 4

**THEN**
* The returned tile is a BFS step toward `BOX_EXIT_TILE`

#### SCENARIO 3: Eaten ghost returns to start tile via BFS, clearing vulnerable immediately (Q2)

**Scenario ID**: GAMEPLAY-FE-007.2-S3

**GIVEN**
* Ghost 0 was eaten at tile `(10, 10)` and is now in the return state
* Its start tile is `(13, 13)` (example; actual coordinates per OQ-007-001)

**WHEN**
* `GhostAI.nextStep(ghost0, gameState)` is called once

**THEN**
* The returned tile is a BFS step from `(10, 10)` toward `(13, 13)`
* `ghost0.vulnerable` is `false`

#### SCENARIO 4: Eaten ghost restarts its release delay on reaching its start tile (Q2)

**Scenario ID**: GAMEPLAY-FE-007.2-S4

**GIVEN**
* Ghost 0's BFS return path reaches the start tile on tick F
* `GHOST_RELEASE_TICKS[0] = 0`

**WHEN**
* `GhostAI.nextStep(ghost0, gameState)` is called on tick F

**THEN**
* The returned tile is a step toward `BOX_EXIT_TILE` (delay 0 for ghost 0, so it exits immediately)

#### SCENARIO 5: Same-tile tie-break — lower-index ghost wins (Q2)

**Scenario ID**: GAMEPLAY-FE-007.2-S5

**GIVEN**
* Ghost 0 and Ghost 1 both compute the same tile T as their BFS next step in frame F

**WHEN**
* `GhostAI.resolveConflicts([ghost0, ghost1], nextSteps)` is called

**THEN**
* Ghost 0 is assigned tile T
* Ghost 1 is assigned its previous tile (stays put this frame)
* No two ghosts share the same tile at the end of frame F

---

### GAMEPLAY-FE-007.3: Implement no-reverse and frightened-movement rules

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Ghost AI
- `08-cross-cutting-concepts.md` §"Testing Approach"
- `09-architecture-decisions.md` ADR-002
- `10-quality-requirements.md` Q2

AS A developer
I WANT `GhostAI` to exclude the previous tile from BFS candidates (no-reverse), lift the exclusion on mode transitions, and during frightened mode pick a random walkable direction (excluding reverse) from an injectable seeded RNG, moving only on even frames
SO THAT ghosts never oscillate, frightened movement is random but reproducible in tests, and the no-reverse rule is correctly suspended on mode transitions

#### SCENARIO 1: Ghost does not reverse (Q2)

**Scenario ID**: GAMEPLAY-FE-007.3-S1

**GIVEN**
* Ghost G moved from tile A to tile B in the previous frame
* BFS from tile B would compute tile A as the first step
* At least one other walkable neighbour of B exists (tile C)

**WHEN**
* `GhostAI.nextStep(G, gameState)` is called

**THEN**
* The returned tile is tile C (or another walkable non-reverse neighbour), not tile A
* Tile A is excluded from consideration

#### SCENARIO 2: Ghost may reverse when it is the only option (Q2)

**Scenario ID**: GAMEPLAY-FE-007.3-S2

**GIVEN**
* Ghost G moved from tile A to tile B; tile B's only walkable neighbour is tile A (a dead end)

**WHEN**
* `GhostAI.nextStep(G, gameState)` is called

**THEN**
* The returned tile is tile A (reversal is the only walkable move)

#### SCENARIO 3: No-reverse rule is lifted on the frame a power pellet is collected (Q2)

**Scenario ID**: GAMEPLAY-FE-007.3-S3

**GIVEN**
* Ghost G moved from A to B in the previous frame
* A power pellet is collected in the current frame (mode changes to vulnerable)

**WHEN**
* `GhostAI.nextStep(G, gameState)` is called on this transition frame

**THEN**
* Tile A is a valid candidate for the returned tile (no-reverse exclusion is lifted this frame)

#### SCENARIO 4: Frightened ghost picks random direction from seeded RNG, excluding reverse (Q2)

**Scenario ID**: GAMEPLAY-FE-007.3-S4

**GIVEN**
* Ghost G is at a junction with walkable neighbours N, E, S (W is the previous tile and is excluded)
* `GhostAI` was constructed with a seeded RNG that returns a fixed sequence
* Ghost G has `vulnerable = true`
* The current frame number is even (frightened movement frame)

**WHEN**
* `GhostAI.nextStep(G, gameState)` is called

**THEN**
* The returned tile is one of N, E, or S — never the previous tile W
* Calling the method again with the same RNG seed and identical state returns the same tile (deterministic from seed)

#### SCENARIO 5: Frightened ghost does not move on odd ticks (Q2)

**Scenario ID**: GAMEPLAY-FE-007.3-S5

**GIVEN**
* Ghost G has `vulnerable = true` and is at tile B
* The current tick number is odd (e.g., tick 101)

**WHEN**
* `GhostAI.nextStep(G, gameState)` is called on tick 101

**THEN**
* The returned tile equals tile B (no movement on odd ticks during frightened mode)

---

### GAMEPLAY-FE-007.4: Enforce vulnerability-end transition through GameEngine → GameState → Renderer

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Game Engine, Renderer
- `06-runtime-view.md` §"Play a game and submit the score"
- `09-architecture-decisions.md` ADR-002; ADR-001 §"Game loop and rendering"
- `10-quality-requirements.md` Q1, Q2
- `11-risks-and-technical-debts.md` R6

AS A developer
I WANT the Game Engine to set `ghost.vulnerable = false` for every non-eaten ghost at tick `powerPelletTick + 48` (`VULNERABLE_TICKS = 48`), and the Renderer to draw those ghosts in `#ff2121` from that tick onward, with the state transition observable through `GameState` and not only inside `GhostAI`
SO THAT the 48-tick window ends reliably across the full component chain and no ghost stays blue forever, satisfying Q1 and R6

#### SCENARIO 1: Game Engine flips all ghosts to non-vulnerable at tick 48 (Q2)

**Scenario ID**: GAMEPLAY-FE-007.4-S1

**GIVEN**
* A `GameEngine` with mocked `GhostAI` and mocked `Renderer` (Vitest, no browser or canvas)
* A power pellet was collected on tick 0; tick counter is at 47
* All four ghosts have `vulnerable = true` in `GameState`

**WHEN**
* `GameEngine.tick()` is called (tick 48)

**THEN**
* `GameState.ghosts` contains all four ghosts with `vulnerable = false`
* `Renderer.drawFrame()` is called once with that updated `GameState`
* No ghost in that `GameState` has `vulnerable = true`

#### SCENARIO 2: Renderer uses `#ff2121` for every non-vulnerable ghost (Q2)

**Scenario ID**: GAMEPLAY-FE-007.4-S2

**GIVEN**
* A fake Canvas 2D context that records `fillStyle` values (Vitest, no browser)
* A `GameState` where all four ghosts have `vulnerable = false`

**WHEN**
* `Renderer.drawFrame(gameState, context)` is called once

**THEN**
* Every ghost drawing call uses `fillStyle = GHOST_COLORS[ghost.index]` *(amended by GAMEPLAY-STORY-011: replaces `"#ff2121"`)*
* No ghost drawing call uses `fillStyle = "#2121ff"`

#### SCENARIO 3: Renderer uses `#2121ff` during the window, then `#ff2121` after (Q2)

**Scenario ID**: GAMEPLAY-FE-007.4-S3

**GIVEN**
* Tick 47: `GameState.ghosts` have `vulnerable = true`
* Tick 48: `GameState.ghosts` have `vulnerable = false` (after Game Engine tick)

**WHEN**
* `Renderer.drawFrame()` is called with the tick-47 state, then with the tick-48 state

**THEN**
* In the tick-47 draw: every ghost drawing call uses `fillStyle = "#2121ff"`
* In the tick-48 draw: every ghost drawing call uses `fillStyle = GHOST_COLORS[ghost.index]` *(amended by GAMEPLAY-STORY-011: replaces `"#ff2121"`)*

---

## Implementation Order

```
GAMEPLAY-INFRA-001.1 / 001.2 (references — see GAMEPLAY-STORY-001)
       ↓
GAMEPLAY-FE-007.1    (BFS targeting + personality targets — supersedes
                      Manhattan-distance rule from GAMEPLAY-FE-003.1)
       ↓
GAMEPLAY-FE-007.2    (release scheduling + eaten-ghost return +
                      same-tile conflict resolution)
       ↓
GAMEPLAY-FE-007.3    (no-reverse rule + mode-transition lift +
                      frightened seeded-RNG movement + half-speed)
       ↓
GAMEPLAY-FE-007.4    (vulnerability-end transition enforced through
                      GameEngine → GameState → Renderer)
       ↓
GAMEPLAY-STORY-007   (end-to-end: ghosts spread from box, never stack,
                      never get stuck, blue window ends at exactly
                      tick 48 in Renderer colour, 0 network calls)
```

---

# GAMEPLAY-STORY-008: Leaderboard view and game controls

**Priority**: Supporting

**Architecture References**:
- `03-context-and-scope.md` §"Business Context" (player submits a score and reads results)
- `05-building-block-view.md` §"Building Block Responsibilities" — API Client ("Submits the score with the ID token and reads the leaderboard; translates between contexts"), Renderer ("Draws the current game state to the HTML5 Canvas"), Game Engine
- `06-runtime-view.md` §"View the leaderboard without login" ("returns them to the API Client for display"); §"Log in with Google Sign-In" ("The API Client redirects the player to Google Sign-In"); §"Play a game and submit the score"
- `08-cross-cutting-concepts.md` §"Authentication and Authorization" ("The SPA stores no client secret and keeps the ID token only for the current session"); §"Error Handling"
- `09-architecture-decisions.md` ADR-002 ("game state is lost on reload" — New game must reset state without reloading the page); ADR-003 ("Delegate all login to Google Sign-In")
- `10-quality-requirements.md` Q2

---

## Decisions

1. **Single leaderboard section.** The page contains exactly one `<section class="leaderboard-panel">` element, rendered unconditionally in the JSX tree at all times. The "Leaderboard" button scrolls that section into view or toggles its visibility; it never mounts a second copy. Any component that previously rendered a leaderboard on button-click must be refactored to scroll-or-reveal instead of mount.

2. **Leaderboard table structure.** The leaderboard section contains a `<table class="leaderboard-table">` with a `<thead>` row of four cells (`Rank`, `Player`, `Score`, `Time`) and a `<tbody>` of data rows. When the API returns an empty list the `<tbody>` contains one row with a single cell spanning all four columns: "No scores yet". When the fetch fails the `<tbody>` shows "Could not load leaderboard". Rank is a 1-based index from the array position; no double numbering (no `<ol>` inside a table cell).

3. **Leaderboard refresh.** `APIClient.loadLeaderboard()` is called on two triggers: (a) immediately after a 201 response to a score submission, and (b) when "New game" is activated. No page reload occurs.

4. **Game-over panel visibility.** The panel showing the final score, the submit-score control, the "Leaderboard" button, and the "New game" button is rendered whenever `isGameOver === true`. Opening the leaderboard section does not unmount this panel.

5. **New game button.** A `<button class="new-game-btn">New game</button>` is present during active play (when `isGameOver === false`) and during the game-over state (when `isGameOver === true`). Activating it at any point resets the game to score 0, `STARTING_LIVES` = 3, ghosts in their start tiles inside the box, all pellets restored, and `isGameOver = false`. It does not sign the player out and does not submit any score.

6. **Sign-out button.** A `<button class="sign-out-btn">Sign out</button>` is rendered only when `APIClient.isSignedIn()` returns `true`. It calls `google.accounts.id.disableAutoSelect()` on the real Google Sign-In library (the test injects a fake) and then drops the in-memory token so `APIClient.isSignedIn()` returns `false`. The player's display name (from the ID token's `name` claim) is shown in a `<span class="player-name">` while signed in; the span is absent when signed out. Sign-out does not modify game state (score, lives, ghosts, game-over flag) or submit any score.

7. **Submit score after sign-out.** After a successful sign-out, if the player activates the submit-score control, the API Client must require sign-in first (same flow as an unsigned player, per LEADERBOARD-FE-001.1).

---

## Open Questions

**OQ-008-001 — `google.accounts.id` injection in tests.**
The real `window.google.accounts.id.disableAutoSelect` is not present in a Vitest/jsdom environment. The sign-out sub-story injects a fake `googleSignIn` dependency so the test can verify the call without importing the real SDK. Confirm whether the existing API Client already abstracts the Google SDK behind an injectable interface, or whether a new thin wrapper is needed. This must be resolved before GAMEPLAY-FE-008.3 is implemented.

---

## Original Story

AS A player
I WANT to see exactly one leaderboard section that reloads after submission and on new game, to have "New game" available at all times, and to be able to sign out without losing my game state
SO THAT I never see duplicate UI, the leaderboard is always current, and I control my session independently of my game

### SCENARIO 1: One leaderboard section, correct table structure (happy path)

**Scenario ID**: GAMEPLAY-STORY-008-S1

**GIVEN**
* The SPA is running at `http://localhost:8080` and `GET /api/leaderboard` returns two entries

**WHEN**
* The player clicks "Leaderboard"

**THEN**
* Exactly one `<section class="leaderboard-panel">` element is present in the DOM
* The `<table class="leaderboard-table">` has a `<thead>` with cells "Rank", "Player", "Score", "Time"
* The `<tbody>` contains exactly 2 rows; the first row shows rank 1 and the highest score
* No double numbering (no `1. 1.` pattern anywhere in the table)

### SCENARIO 2: Leaderboard reloads after submission; game-over panel stays visible

**Scenario ID**: GAMEPLAY-STORY-008-S2

**GIVEN**
* A game ended and the player submitted a score that returned 201
* The game-over panel was visible before submission

**WHEN**
* The 201 response is processed

**THEN**
* `APIClient.loadLeaderboard()` is called exactly once more (the reload)
* The leaderboard table shows the updated entries
* The game-over panel (final score, submit control, "Leaderboard" button, "New game" button) is still visible

### SCENARIO 3: "New game" resets state and reloads the leaderboard

**Scenario ID**: GAMEPLAY-STORY-008-S3

**GIVEN**
* The game is in the game-over state with score 500 and 0 lives
* The leaderboard is showing stale data

**WHEN**
* The player activates "New game"

**THEN**
* Score resets to 0, lives reset to `STARTING_LIVES` = 3, all pellets are restored, ghosts return to their start tiles, `isGameOver` = false — without a page reload
* `APIClient.loadLeaderboard()` is called exactly once (the reload on new game)

### SCENARIO 4: Sign-out drops the token and shows the player name while signed in

**Scenario ID**: GAMEPLAY-STORY-008-S4

**GIVEN**
* The player is signed in and `<span class="player-name">` shows their display name
* The game is in progress (not game over)

**WHEN**
* The player activates "Sign out"

**THEN**
* `APIClient.isSignedIn()` returns `false`
* `google.accounts.id.disableAutoSelect()` was called exactly once (via the injected fake)
* `<button class="sign-out-btn">` is no longer present in the DOM
* `<span class="player-name">` is no longer present in the DOM
* The game state (score, lives, ghost positions, game-over flag) is unchanged

---

## INFRA Sub-Stories

INFRA: N/A — this story extends the existing Game Client SPA; no new container, build step, volume, event, or monitoring configuration is required. Deployment reference: GAMEPLAY-INFRA-001.1 (`web` Compose service, `docker compose up`, SPA served at `http://localhost:8080`). Vitest test execution reference: GAMEPLAY-INFRA-001.2.

---

## BE Sub-Stories

BE: N/A — this story is entirely within the Game Client. The only backend interaction is `GET /api/leaderboard` (already specified in LEADERBOARD-STORY-002) and `POST /api/scores` (LEADERBOARD-STORY-001). No new server-side component is added (`05-building-block-view.md` §"Bounded Contexts"; `09-architecture-decisions.md` ADR-002).

---

## FE Sub-Stories

### GAMEPLAY-FE-008.1: Enforce a single leaderboard section with correct table structure

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — API Client, Renderer context (SPA view)
- `06-runtime-view.md` §"View the leaderboard without login"
- `08-cross-cutting-concepts.md` §"Error Handling"
- Decision rules 1, 2

AS A player
I WANT the SPA to render exactly one `<section class="leaderboard-panel">` containing a `<table class="leaderboard-table">` with the correct thead, data rows, empty-state row, and error-state row
SO THAT the leaderboard is never duplicated, rank numbers are never doubled, and missing or failed data has a clear message

#### SCENARIO 1: Table renders correct thead and data rows (Q2)

**Scenario ID**: GAMEPLAY-FE-008.1-S1

**GIVEN**
* `APIClient.loadLeaderboard()` resolves with `[{ rank: 1, name: "Alice", score: 1200, playTime: 60 }, { rank: 2, name: "Bob", score: 900, playTime: 45 }]` (Vitest / `renderToStaticMarkup` environment)

**WHEN**
* The leaderboard section renders

**THEN**
* Exactly one `<section class="leaderboard-panel">` exists in the output
* The `<thead>` row contains cells with text "Rank", "Player", "Score", "Time" in that order
* The `<tbody>` contains exactly 2 `<tr>` elements
* The first `<tr>` contains cells "1", "Alice", "1200", and the play-time value
* No `<ol>` element appears inside the table

#### SCENARIO 2: Empty leaderboard shows "No scores yet" (Q2)

**Scenario ID**: GAMEPLAY-FE-008.1-S2

**GIVEN**
* `APIClient.loadLeaderboard()` resolves with `[]`

**WHEN**
* The leaderboard section renders

**THEN**
* The `<tbody>` contains exactly one `<tr>` with a cell whose text is "No scores yet"
* The `<thead>` is still rendered with all four column headers

#### SCENARIO 3: Fetch failure shows "Could not load leaderboard" (Q2)

**Scenario ID**: GAMEPLAY-FE-008.1-S3

**GIVEN**
* `APIClient.loadLeaderboard()` rejects with a network error

**WHEN**
* The leaderboard section renders

**THEN**
* The `<tbody>` contains exactly one `<tr>` with a cell whose text is "Could not load leaderboard"
* No uncaught exception propagates

#### SCENARIO 4: "Leaderboard" button does not add a second section (Q2)

**Scenario ID**: GAMEPLAY-FE-008.1-S4

**GIVEN**
* The page has rendered once and the leaderboard section is already present

**WHEN**
* The "Leaderboard" button is activated

**THEN**
* The DOM still contains exactly one `<section class="leaderboard-panel">`
* The section is scrolled into view or becomes visible (a `scrollIntoView` call or a visibility class change is recorded on the section element)

---

### GAMEPLAY-FE-008.2: Leaderboard reload after submission and on "New game"

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — API Client
- `06-runtime-view.md` §"Play a game and submit the score"; §"View the leaderboard without login"
- Decision rules 3, 4, 5

AS A player
I WANT `APIClient.loadLeaderboard()` called automatically after a successful submission (201) and when I start a new game, so the leaderboard always reflects the latest scores
SO THAT I see my own entry in the table as soon as it is stored, and so stale data is cleared when I start fresh

#### SCENARIO 1: 201 response triggers exactly one leaderboard reload (Q2)

**Scenario ID**: GAMEPLAY-FE-008.2-S1

**GIVEN**
* `APIClient.submitScore()` resolves with HTTP 201 (fake fetch, Vitest environment)
* `APIClient.loadLeaderboard` is a spy

**WHEN**
* The submission callback processes the 201 response

**THEN**
* `loadLeaderboard` has been called exactly once since the 201 arrived
* The game-over panel (`isGameOver === true`) is still mounted

#### SCENARIO 2: "New game" triggers a leaderboard reload and resets game state (Q2)

**Scenario ID**: GAMEPLAY-FE-008.2-S2

**GIVEN**
* `APIClient.loadLeaderboard` is a spy
* The game is in the game-over state (score 500, lives 0)

**WHEN**
* The "New game" button is activated

**THEN**
* `loadLeaderboard` is called exactly once
* The game state reflects score 0, lives 3, `isGameOver = false` — without a page reload (the same component instance is still mounted)

#### SCENARIO 3: "New game" button is present during active play (Q2)

**Scenario ID**: GAMEPLAY-FE-008.2-S3

**GIVEN**
* The game is running (`isGameOver === false`, score 100, lives 2)

**WHEN**
* The component renders

**THEN**
* A `<button class="new-game-btn">` with text "New game" is present in the output
* Activating it resets the game to score 0, lives 3, `isGameOver = false`

---

### GAMEPLAY-FE-008.3: Sign-in state display and sign-out

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — API Client ("Submits the score with the ID token and reads the leaderboard; translates between contexts")
- `06-runtime-view.md` §"Log in with Google Sign-In"
- `08-cross-cutting-concepts.md` §"Authentication and Authorization" ("The SPA stores no client secret and keeps the ID token only for the current session")
- `09-architecture-decisions.md` ADR-003
- Decision rules 6, 7

AS A player
I WANT to see my name and a "Sign out" button only when I am signed in, and to have sign-out drop my token without changing my game state or submitting a score
SO THAT I control my session independently of the game and the page never shows stale auth state

#### SCENARIO 1: Player name and sign-out button appear when signed in (Q2)

**Scenario ID**: GAMEPLAY-FE-008.3-S1

**GIVEN**
* `APIClient.isSignedIn()` returns `true` and the display name is "Alice" (Vitest / `renderToStaticMarkup`, fake sign-in state)

**WHEN**
* The component renders

**THEN**
* A `<span class="player-name">` with text "Alice" is present in the output
* A `<button class="sign-out-btn">` with text "Sign out" is present in the output

#### SCENARIO 2: Player name and sign-out button are absent when signed out (Q2)

**Scenario ID**: GAMEPLAY-FE-008.3-S2

**GIVEN**
* `APIClient.isSignedIn()` returns `false`

**WHEN**
* The component renders

**THEN**
* No `<span class="player-name">` is present in the output
* No `<button class="sign-out-btn">` is present in the output

#### SCENARIO 3: Activating "Sign out" drops the token and calls disableAutoSelect (Q2)

**Scenario ID**: GAMEPLAY-FE-008.3-S3

**GIVEN**
* `APIClient.isSignedIn()` returns `true` with display name "Alice"
* A fake `googleSignIn` object with a `disableAutoSelect` spy is injected
* The game is in progress: score 300, lives 2, `isGameOver = false`

**WHEN**
* The "Sign out" button is activated

**THEN**
* The injected `disableAutoSelect` spy was called exactly once
* `APIClient.isSignedIn()` returns `false`
* The game state is unchanged: score 300, lives 2, `isGameOver = false`
* No POST to `/api/scores` was made

#### SCENARIO 4: Submit score after sign-out requires sign-in (Q2)

**Scenario ID**: GAMEPLAY-FE-008.3-S4

**GIVEN**
* The player just signed out (`APIClient.isSignedIn()` is `false`)
* The game is in the game-over state with a final score available

**WHEN**
* The player activates the submit-score control

**THEN**
* The API Client does not send a POST
* The SPA shows the sign-in prompt (same state as an unsigned player per LEADERBOARD-FE-001.1)

---

## Implementation Order

```
GAMEPLAY-INFRA-001.1 / 001.2 (references — see GAMEPLAY-STORY-001)
       ↓
GAMEPLAY-FE-008.1    (single leaderboard section + correct table structure)
       ↓
GAMEPLAY-FE-008.2    (leaderboard reload after 201 + on new game;
                      new-game state reset; new-game button always visible)
       ↓
GAMEPLAY-FE-008.3    (sign-in state display + sign-out)
       ↓
GAMEPLAY-STORY-008   (end-to-end: one leaderboard section in browser,
                      reload after 201, new game resets state,
                      sign-out drops token without changing game)
```

---

# GAMEPLAY-STORY-009: Dark arcade theme

**Priority**: Supporting

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Renderer ("Draws the current game state to the HTML5 Canvas"), Game Client ("Runs the game loop, renders the maze, handles input, computes the score, and talks to the API")
- `08-cross-cutting-concepts.md` §"Testing Approach" ("Vitest unit tests for the Game Engine, Maze, Ghost AI, and Scoring, with no canvas or browser required. The Renderer and Input Handler get only thin integration checks.")
- `09-architecture-decisions.md` ADR-001 §"Frontend" (React 18 SPA, TypeScript); ADR-002 ("Game logic must be written in TypeScript and kept separate from rendering")
- `10-quality-requirements.md` Q2

---

## Decisions

1. **Colour palette — CSS custom properties.** All colours are declared as CSS custom properties in one stylesheet file (e.g. `src/styles/arcade.css`). No colour value is hardcoded as an inline `style` prop in any component. The palette constants are:

   | Variable | Value |
   |----------|-------|
   | `--color-bg` | `#000000` |
   | `--color-text` | `#e0e0e0` |
   | `--color-accent` | `#ffcc00` |
   | `--color-btn-hover` | `#ffd700` |
   | `--color-row-alt` | `#111111` |
   | `--color-border` | `#333333` |

2. **Typography.** Headings and button labels use the `--color-accent` value. Body text uses `--color-text`. These are achieved through CSS rules in the same stylesheet, not through inline styles.

3. **Layout.** The game board (canvas) is centered horizontally. The leaderboard table occupies at most the width of the canvas (`max-width` matching the canvas width). No horizontal scrollbar appears at 800 px viewport width or wider; this is verified by checking the absence of `overflow-x: scroll` or `overflow-x: auto` on the `<body>` and by asserting the computed stylesheet contains no such rule for screens ≥ 800 px.

4. **Table readability.** Leaderboard rows alternate background between `--color-bg` and `--color-row-alt` (zebra rows) OR borders use `--color-border`. At least one of these is declared in the stylesheet.

5. **Button states.** Buttons declare a `:hover` rule using `--color-btn-hover` and a `:focus-visible` rule with a visible outline (minimum `outline-width: 2px`). These rules are present in the stylesheet text.

6. **Class name contract.** The following class names are used by the components (required for testability):
   - `game-wrapper` — the root container div
   - `game-board` — the `<canvas>` element's wrapper or the canvas itself
   - `leaderboard-panel` — the leaderboard section (defined in GAMEPLAY-STORY-008)
   - `leaderboard-table` — the `<table>` (defined in GAMEPLAY-STORY-008)
   - `new-game-btn` — the new-game button (defined in GAMEPLAY-STORY-008)
   - `sign-out-btn` — the sign-out button (defined in GAMEPLAY-STORY-008)
   - `player-name` — the signed-in player name span (defined in GAMEPLAY-STORY-008)
   These names may not be changed in this story; if they conflict with existing code, that must be noted as an Open Question before implementation.

7. **Canvas colours.** The Canvas drawing colours (PacMan yellow, ghost colours, maze wall colour, pellet colour) are already defined as constants in the Game Engine / Renderer TypeScript (`PACMAN_COLOR`, `GHOST_COLORS`, `VULNERABLE_COLOR`). They are not changed by this story *(amended by GAMEPLAY-STORY-011: `GHOST_COLOR` is replaced by a per-index array `GHOST_COLORS`).*

8. **Contrast.** The declared palette must satisfy WCAG AA large-text contrast between `--color-accent` (`#ffcc00`) on `--color-bg` (`#000000`), which yields a contrast ratio > 7:1. This is stated as a constant; no browser is required to verify it.

---

## Open Questions

**OQ-009-001 — Existing inline styles.**
If any component currently uses inline `style` props with colour values, they must be replaced by CSS class rules before this story is complete. The existence of such inline styles must be checked in the codebase before implementation begins. Flag any conflicts here.

**OQ-009-002 — Font import.**
A monospace or arcade-style font (e.g. `'Courier New'` or a Google Font) would strengthen the theme, but importing a web font adds an external dependency and a network request at load time. Decide whether a system monospace font is sufficient or whether a web font import is acceptable before GAMEPLAY-FE-009.1 is implemented.

---

## Original Story

AS A player
I WANT the game page to use a dark arcade look (black background, yellow accents, centered board, readable table) with all colours declared as CSS variables in one stylesheet
SO THAT the visual style is consistent, maintainable, and verifiable without opening a browser

### SCENARIO 1: Stylesheet declares all required CSS variables

**Scenario ID**: GAMEPLAY-STORY-009-S1

**GIVEN**
* The arcade stylesheet file is read as raw text (no browser required)

**WHEN**
* The raw text is searched for each required variable name

**THEN**
* All six variables (`--color-bg`, `--color-text`, `--color-accent`, `--color-btn-hover`, `--color-row-alt`, `--color-border`) are declared with their specified values in the stylesheet text

### SCENARIO 2: Components use the specified class names; no inline colour values

**Scenario ID**: GAMEPLAY-STORY-009-S2

**GIVEN**
* The component source files are read as raw text

**WHEN**
* Each source file is searched for inline `style` props containing a colour value (hex string or `rgb(...)`)

**THEN**
* No inline colour value is found in any component source file
* The class names `game-wrapper`, `game-board`, `leaderboard-panel`, `leaderboard-table`, `new-game-btn`, `sign-out-btn`, `player-name` each appear in at least one component source file

### SCENARIO 3: Stylesheet contains button hover and focus rules

**Scenario ID**: GAMEPLAY-STORY-009-S3

**GIVEN**
* The arcade stylesheet file is read as raw text

**WHEN**
* The raw text is searched for button state rules

**THEN**
* At least one `:hover` rule references `--color-btn-hover` or the value `#ffd700`
* At least one `:focus-visible` rule declares `outline-width` of `2px` or greater

### SCENARIO 4: Stylesheet contains a zebra or border rule for the leaderboard table

**Scenario ID**: GAMEPLAY-STORY-009-S4

**GIVEN**
* The arcade stylesheet file is read as raw text

**WHEN**
* The raw text is searched for table row rules

**THEN**
* At least one of the following is present: a rule targeting `.leaderboard-table tr:nth-child(even)` or `.leaderboard-table tr:nth-child(odd)` with `--color-row-alt`, OR a rule targeting `.leaderboard-table td` or `.leaderboard-table th` with `border` using `--color-border`

---

## INFRA Sub-Stories

INFRA: N/A — this story adds and modifies static source files only. No new container, build step, volume, event topic, or monitoring configuration is introduced. Deployment reference: GAMEPLAY-INFRA-001.1 (`web` Compose service, `docker compose up`, SPA served at `http://localhost:8080`). Vitest test execution reference: GAMEPLAY-INFRA-001.2.

---

## BE Sub-Stories

BE: N/A — theming is entirely within the Game Client; no server-side component is involved (`05-building-block-view.md` §"Bounded Contexts"; `09-architecture-decisions.md` ADR-002).

---

## FE Sub-Stories

### GAMEPLAY-FE-009.1: Create the arcade stylesheet with the required CSS variables and rules

**Architecture References**:
- `09-architecture-decisions.md` ADR-001 §"Frontend" (React 18 SPA, TypeScript)
- Decision rules 1, 2, 3, 4, 5

AS A developer
I WANT one stylesheet file (`src/styles/arcade.css`) that declares all six colour variables, applies them to body background and text, centers the game board, provides a leaderboard with zebra rows or borders, and declares hover and focus rules on buttons
SO THAT every component that imports this stylesheet gets a consistent dark arcade look without any inline colour values, verifiable by reading the stylesheet as raw text

#### SCENARIO 1: Stylesheet declares all six colour variables with correct values (Q2)

**Scenario ID**: GAMEPLAY-FE-009.1-S1

**GIVEN**
* `fs.readFileSync('src/styles/arcade.css', 'utf-8')` is called in a Vitest test (Node 20, no browser)

**WHEN**
* The raw text is checked for each variable declaration

**THEN**
* The text contains `:root {` or a selector block that declares all of:
  `--color-bg: #000000`, `--color-text: #e0e0e0`, `--color-accent: #ffcc00`, `--color-btn-hover: #ffd700`, `--color-row-alt: #111111`, `--color-border: #333333`

#### SCENARIO 2: Stylesheet contains body background and text rules (Q2)

**Scenario ID**: GAMEPLAY-FE-009.1-S2

**GIVEN**
* The stylesheet raw text is loaded as in S1

**WHEN**
* The text is searched for body-level rules

**THEN**
* A rule targeting `body` or `html` sets `background` or `background-color` to `var(--color-bg)` or `#000000`
* A rule targeting `body` or `html` sets `color` to `var(--color-text)` or `#e0e0e0`

#### SCENARIO 3: Stylesheet contains a centering rule for the game board (Q2)

**Scenario ID**: GAMEPLAY-FE-009.1-S3

**GIVEN**
* The stylesheet raw text is loaded as in S1

**WHEN**
* The text is searched for centering rules

**THEN**
* A rule targeting `.game-board` or `.game-wrapper` declares `margin: 0 auto` or `display: flex` with `justify-content: center`

#### SCENARIO 4: Stylesheet contains hover and focus rules for buttons (Q2)

**Scenario ID**: GAMEPLAY-FE-009.1-S4

**GIVEN**
* The stylesheet raw text is loaded as in S1

**WHEN**
* The text is searched for button state rules

**THEN**
* A `:hover` selector on a button class or the `button` element sets background or color to `var(--color-btn-hover)` or `#ffd700`
* A `:focus-visible` selector on a button class or the `button` element sets `outline-width` to `2px` or more

#### SCENARIO 5: Stylesheet contains a leaderboard zebra or border rule (Q2)

**Scenario ID**: GAMEPLAY-FE-009.1-S5

**GIVEN**
* The stylesheet raw text is loaded as in S1

**WHEN**
* The text is searched for table rules

**THEN**
* At least one of the following is true:
  - A rule matching `.leaderboard-table tr:nth-child(even)` or `.leaderboard-table tr:nth-child(odd)` sets background to `var(--color-row-alt)` or `#111111`
  - A rule matching `.leaderboard-table td` or `.leaderboard-table th` declares a `border` property referencing `var(--color-border)` or `#333333`

---

### GAMEPLAY-FE-009.2: Apply class names to all components

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Renderer, Game Client
- `08-cross-cutting-concepts.md` §"Testing Approach"
- Decision rules 6, 7

AS A developer
I WANT every component to carry the class names specified in Decision 6 and to import `arcade.css`, with no inline colour values anywhere in the component source files
SO THAT the stylesheet rules apply correctly and the colour palette is the single source of truth

#### SCENARIO 1: Required class names appear in component source files (Q2)

**Scenario ID**: GAMEPLAY-FE-009.2-S1

**GIVEN**
* The component source files in `src/` are read as raw text in a Vitest test (Node 20, no browser)

**WHEN**
* Each required class name is searched across the raw text of all component files

**THEN**
* `game-wrapper` appears in at least one file
* `game-board` appears in at least one file
* `leaderboard-panel` appears in at least one file
* `leaderboard-table` appears in at least one file
* `new-game-btn` appears in at least one file
* `sign-out-btn` appears in at least one file
* `player-name` appears in at least one file

#### SCENARIO 2: No inline colour values in component source files (Q2)

**Scenario ID**: GAMEPLAY-FE-009.2-S2

**GIVEN**
* The component source files are read as raw text

**WHEN**
* Each file is searched for the pattern `style=` followed by a hex colour (`#[0-9a-fA-F]{3,6}`) or `rgb(...)` within the same attribute value

**THEN**
* No such pattern is found in any component file
* The pattern `import.*arcade.css` appears in at least one component or entry file

---

## Implementation Order

```
GAMEPLAY-INFRA-001.1 / 001.2 (references — see GAMEPLAY-STORY-001)
       ↓
GAMEPLAY-FE-009.1    (arcade.css — variables, body rules, centering,
                      table zebra/border, button hover/focus)
       ↓
GAMEPLAY-FE-009.2    (class names on all components; arcade.css imported;
                      no inline colours)
       ↓
GAMEPLAY-STORY-009   (end-to-end: stylesheet raw text declares all variables;
                      components use class names; no inline colours;
                      no horizontal scroll at 800 px)
```

---

# GAMEPLAY-STORY-010: Pause and resume

**Priority**: Supporting

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Game Engine ("Advances game state each frame and coordinates the other game components"), Input Handler ("Converts keyboard input into movement intents"), Renderer ("Draws the current game state to the HTML5 Canvas")
- `06-runtime-view.md` §"Play a game and submit the score" ("The player's keys become movement intents for the Game Engine. On each frame the engine reads the Maze, updates Ghost AI and Scoring, and draws through the Renderer, all without a network call.")
- `08-cross-cutting-concepts.md` §"Input and Score Validation" ("The Input Handler converts only supported keys into movement intents and ignores all other input"); §"Logging" ("During play the Game Client writes only errors to the browser console")
- `09-architecture-decisions.md` ADR-002 ("Run the game loop, state updates, collision detection, and Canvas rendering in the Game Client inside the browser")
- `10-quality-requirements.md` Q1 ("0 network requests during play"), Q2

---

## Decisions

1. **Pause flag in GameState.** The Game Engine exposes `pause()` and `resume()` methods and holds an `isPaused: boolean` flag in `GameState`. When `isPaused` is `true`, `advance(deltaMs)` accumulates no elapsed time, fires no ticks, and returns immediately. The tick counter, vulnerability countdown, and ghost release timers are therefore unchanged — time resumes exactly where it stopped.

2. **No time debt.** Real-time milliseconds that pass while paused are discarded. `advance(deltaMs)` while paused neither increments any internal accumulator nor queues ticks for later. After `resume()`, the next `advance(deltaMs)` starts fresh from zero accumulated time.

3. **Input during pause.** Arrow-key movement intents are ignored by the Game Engine when `isPaused` is `true`. The Input Handler may still record the key; the Game Engine rejects it on the next tick attempt.

4. **Pause not available at game over.** `pause()` and `resume()` have no effect when `isGameOver` is `true`. The P key and the Pause/Resume button are both ignored in that state.

5. **UI controls.** The Renderer (or the React component wrapping it) shows a "Paused" text overlay on the canvas when `isPaused` is `true`. A `<button class="pause-btn">` toggles pause/resume; it is hidden (or absent from the DOM) when `isGameOver` is `true`. The P key dispatches the same toggle.

6. **Network calls.** Pause/resume makes 0 network calls. This is consistent with Q1 ("0 network requests during play").

7. **Testing.** All scenarios are tested with `advance(deltaMs)` and a fake canvas context in Vitest (Q2). No browser or real timer is required.

---

## Original Story

AS A player
I WANT to pause and resume a game in progress by pressing P or clicking a Pause/Resume button
SO THAT I can step away mid-game without losing my position, with PacMan, ghosts, timers, and the vulnerability window all frozen while paused

### SCENARIO 1: Pause freezes movement and timers; resume continues exactly where stopped

**Scenario ID**: GAMEPLAY-STORY-010-S1

**GIVEN**
* A game is in progress with score 200, lives 2, tick counter at 10, and all four ghosts moving
* The player presses P (or clicks the Pause button)

**WHEN**
* 2 seconds of real time pass (simulated by `advance(2000)` in Vitest)
* The player presses P again (or clicks Resume)
* One more `advance(125)` is called

**THEN**
* PacMan's position is unchanged from before the pause
* The tick counter is 11 (one tick after resume, not 10 + 16 ticks for the 2 seconds)
* Ghost positions are unchanged from before the pause
* 0 network calls are made throughout

### SCENARIO 2: Pause is not available at game over

**Scenario ID**: GAMEPLAY-STORY-010-S2

**GIVEN**
* The game is in the game-over state (`isGameOver = true`)

**WHEN**
* The player presses P or clicks the Pause button

**THEN**
* `isPaused` remains `false`
* The game-over panel is still rendered
* No `<button class="pause-btn">` is present in the DOM

### SCENARIO 3: Paused time does not accumulate — power-pellet e2e

**Scenario ID**: GAMEPLAY-STORY-010-S3

**GIVEN**
* A power pellet was collected on tick 0; all four ghosts are vulnerable (48-tick window)
* The game is paused at tick 10 (`isPaused = true`), so 38 vulnerability ticks remain

**WHEN**
* `advance(10000)` is called (would be 80 ticks if running — far past the 48-tick window)
* The game is resumed

**THEN**
* `isPaused` becomes `false`
* All four ghosts still have `vulnerable = true`
* The vulnerability countdown still shows 38 ticks remaining
* The first `advance(125)` after resume fires exactly one tick (tick 11), and ghosts remain vulnerable

---

## INFRA Sub-Stories

INFRA: N/A — this story adds and modifies source files only. No new container, build step, volume, event topic, or monitoring configuration is introduced. Deployment reference: GAMEPLAY-INFRA-001.1 (`web` Compose service, `docker compose up`, SPA served at `http://localhost:8080`). Vitest test execution reference: GAMEPLAY-INFRA-001.2.

---

## BE Sub-Stories

BE: N/A — pause/resume is entirely within the Game Client; no server-side component is involved (`05-building-block-view.md` §"Bounded Contexts"; `09-architecture-decisions.md` ADR-002).

---

## FE Sub-Stories

### GAMEPLAY-FE-010.1: Game Engine — `pause()` / `resume()` methods; `advance(deltaMs)` fires no ticks while paused

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Game Engine
- `06-runtime-view.md` §"Play a game and submit the score"
- `09-architecture-decisions.md` ADR-002
- `10-quality-requirements.md` Q1, Q2
- Decision rules 1, 2, 3, 4, 7

AS A developer
I WANT `GameEngine.pause()` to set `isPaused = true` and `GameEngine.resume()` to set `isPaused = false`, with `advance(deltaMs)` accumulating no time and firing no ticks while paused, and both methods having no effect when `isGameOver` is `true`
SO THAT the game loop can be frozen and resumed without any time debt, verifiable with `advance(deltaMs)` calls in Vitest

#### SCENARIO 1: `advance(deltaMs)` while paused fires 0 ticks (Q2)

**Scenario ID**: GAMEPLAY-FE-010.1-S1

**GIVEN**
* A `GameEngine` in progress, tick counter at 5, power pellet collected at tick 0 (38 vulnerability ticks remain), `isPaused = false`
* `engine.pause()` is called — `isPaused` is now `true`

**WHEN**
* `engine.advance(5000)` is called (would be 40 ticks if running)

**THEN**
* The tick counter is still 5
* All four ghosts still have `vulnerable = true`
* Ghost positions are unchanged
* `Renderer.drawFrame()` has not been called during those 5000 ms

#### SCENARIO 2: Arrow-key intent is ignored while paused (Q2)

**Scenario ID**: GAMEPLAY-FE-010.1-S2

**GIVEN**
* A `GameEngine` in progress with PacMan at tile `(5, 5)`, facing right
* `engine.pause()` is called

**WHEN**
* An ArrowUp intent is submitted to the Input Handler
* `engine.advance(125)` is called

**THEN**
* PacMan's position remains `(5, 5)`
* PacMan's direction remains "right"
* The tick counter is unchanged

#### SCENARIO 3: Resume continues exactly where paused; no time debt (Q2)

**Scenario ID**: GAMEPLAY-FE-010.1-S3

**GIVEN**
* A `GameEngine` in progress, tick counter at 10, vulnerability ticks remaining = 20, `isPaused = false`
* `engine.pause()` is called; `engine.advance(2000)` is called (discarded)
* `engine.resume()` is called — `isPaused` is now `false`

**WHEN**
* `engine.advance(125)` is called

**THEN**
* The tick counter is 11 (exactly one tick after resume)
* Vulnerability ticks remaining = 19
* `Renderer.drawFrame()` has been called exactly once since resume

#### SCENARIO 4: `pause()` and `resume()` have no effect at game over (Q2)

**Scenario ID**: GAMEPLAY-FE-010.1-S4

**GIVEN**
* A `GameEngine` in the game-over state (`isGameOver = true`, `isPaused = false`)

**WHEN**
* `engine.pause()` is called, then `engine.advance(500)` is called

**THEN**
* `isPaused` remains `false`
* The tick counter is unchanged
* `Renderer.drawFrame()` is not called

---

### GAMEPLAY-FE-010.2: Input Handler and UI — P key and Pause/Resume button dispatch; button hidden at game over

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Input Handler, Renderer, Game Client
- `08-cross-cutting-concepts.md` §"Input and Score Validation"
- `09-architecture-decisions.md` ADR-002
- `10-quality-requirements.md` Q2
- Decision rules 3, 4, 5

AS A player
I WANT pressing P to toggle pause/resume and a `<button class="pause-btn">` to do the same, with both unavailable when `isGameOver` is `true`
SO THAT I can pause and resume from the keyboard or the mouse without additional menus

#### SCENARIO 1: P key calls `engine.pause()` when in progress (Q2)

**Scenario ID**: GAMEPLAY-FE-010.2-S1

**GIVEN**
* A `GameEngine` spy with `isPaused = false` and `isGameOver = false` (Vitest, `renderToStaticMarkup` environment)
* The Input Handler is listening for keyboard events

**WHEN**
* A "keydown" event for key "p" (or "P") is dispatched

**THEN**
* `engine.pause()` has been called exactly once
* `engine.resume()` has not been called

#### SCENARIO 2: P key calls `engine.resume()` when already paused (Q2)

**Scenario ID**: GAMEPLAY-FE-010.2-S2

**GIVEN**
* A `GameEngine` spy with `isPaused = true` and `isGameOver = false`
* The Input Handler is listening for keyboard events

**WHEN**
* A "keydown" event for key "p" (or "P") is dispatched

**THEN**
* `engine.resume()` has been called exactly once
* `engine.pause()` has not been called

#### SCENARIO 3: Pause/Resume button is absent when `isGameOver = true` (Q2)

**Scenario ID**: GAMEPLAY-FE-010.2-S3

**GIVEN**
* The component renders with `isGameOver = true` (Vitest, `renderToStaticMarkup`)

**WHEN**
* The HTML output is inspected

**THEN**
* No `<button class="pause-btn">` appears in the output

#### SCENARIO 4: P key has no effect when `isGameOver = true` (Q2)

**Scenario ID**: GAMEPLAY-FE-010.2-S4

**GIVEN**
* A `GameEngine` spy with `isGameOver = true`
* The Input Handler is listening for keyboard events

**WHEN**
* A "keydown" event for key "p" is dispatched

**THEN**
* Neither `engine.pause()` nor `engine.resume()` has been called

---

### GAMEPLAY-FE-010.3: Renderer — "Paused" overlay when `isPaused = true`

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Renderer
- `09-architecture-decisions.md` ADR-001 §"Game loop and rendering"; ADR-002
- `10-quality-requirements.md` Q2
- Decision rules 5, 7

AS A player
I WANT the Renderer to draw a "Paused" text overlay on the canvas whenever `GameState.isPaused` is `true`
SO THAT I can see at a glance that the game is frozen

#### SCENARIO 1: "Paused" text drawn when `isPaused = true` (Q2)

**Scenario ID**: GAMEPLAY-FE-010.3-S1

**GIVEN**
* A fake Canvas 2D context that records `fillText` calls (Vitest, no browser)
* A `GameState` with `isPaused = true`

**WHEN**
* `Renderer.drawFrame(gameState, context)` is called once

**THEN**
* At least one `fillText` call contains the string "Paused"

#### SCENARIO 2: No "Paused" text when `isPaused = false` (Q2)

**Scenario ID**: GAMEPLAY-FE-010.3-S2

**GIVEN**
* A fake Canvas 2D context that records `fillText` calls (Vitest, no browser)
* A `GameState` with `isPaused = false`

**WHEN**
* `Renderer.drawFrame(gameState, context)` is called once

**THEN**
* No `fillText` call contains the string "Paused"

---

## Implementation Order

```
GAMEPLAY-INFRA-001.1 / 001.2 (references — see GAMEPLAY-STORY-001)
       ↓
GAMEPLAY-FE-010.1    (Game Engine pause/resume — isPaused flag, no time debt,
                      advance fires no ticks while paused)
       ↓
GAMEPLAY-FE-010.2    (Input Handler + UI — P key and pause-btn dispatch;
                      button hidden at game over)
       ↓
GAMEPLAY-FE-010.3    (Renderer — "Paused" overlay)
       ↓
GAMEPLAY-STORY-010   (end-to-end: pause freezes tick counter and vulnerability
                      window; paused time discarded; resume continues exactly
                      where stopped; 0 network calls)
```

---

# GAMEPLAY-STORY-011: Classic character look

**Priority**: Supporting

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Renderer ("Draws the current game state to the HTML5 Canvas"), Game Engine ("Advances game state each frame"), Ghost AI ("Determines ghost movement and behaviour"), Input Handler ("Converts keyboard input into movement intents")
- `06-runtime-view.md` §"Play a game and submit the score"
- `08-cross-cutting-concepts.md` §"Testing Approach" ("The Renderer and Input Handler get only thin integration checks")
- `09-architecture-decisions.md` ADR-001 §"Game loop and rendering"; ADR-002 ("Game logic must be written in TypeScript and kept separate from rendering")
- `10-quality-requirements.md` Q1, Q2

---

## Decisions

1. **Ghost colour constants.** A single exported constant `GHOST_COLORS: readonly string[]` in `src/constants.ts` (or the equivalent constants file) holds the four normal colours indexed by ghost index: `["#ff0000", "#ffb8ff", "#00ffff", "#ffb852"]`. No ghost colour value is hardcoded anywhere else in the codebase. `VULNERABLE_COLOR` remains `"#2121ff"`. This supersedes the single `GHOST_COLOR = "#ff2121"` constant from GAMEPLAY-STORY-007 Decisions rule 7 and GAMEPLAY-FE-004.4.

2. **Vulnerable appearance.** Vulnerable ghosts are drawn with fill `VULNERABLE_COLOR = "#2121ff"`, white eyes (two white ellipses, no pupils), and a white zigzag mouth path. This overrides the normal eyes and mouth.

3. **Ghost shape.** The ghost body is drawn with a path: a semicircle (`arc()`) for the rounded top half, then a wavy bottom edge using a series of alternating convex/concave curves (e.g. two or three `quadraticCurveTo` or `bezierCurveTo` calls) ending back at the left side of the body. No `fillRect` is used for the ghost body.

4. **Ghost eyes.** Each non-vulnerable ghost has two white ellipses (`ellipse()`) with a dark-blue (`#0000bb`) circular pupil inside each. The pupils are offset in the direction of `GhostState.direction`: right → pupils shift right, left → shift left, up → shift up, down → shift down. When `direction` is `null` (ghost has not yet moved), pupils are centred in the ellipses.

5. **PacMan mouth.** PacMan is drawn with a filled arc whose `startAngle` and `endAngle` leave a wedge-shaped gap (the mouth). The gap faces `GameState.pacmanDirection`: right → gap opens right (angles `0.25π` to `1.75π`), left → gap opens left, up → gap opens up, down → gap opens down. On even `tickCounter` values the gap is `0.25π` radians wide (open); on odd values the gap is `0.05π` radians wide (almost closed). PacMan's colour remains `PACMAN_COLOR`.

6. **PacMan eye.** A small dark filled circle (`arc()` + `fill()`) is drawn above the mouth wedge, offset toward the top of PacMan's tile, using fill colour `#333333`.

7. **GameState fields.** `GameState` carries `pacmanDirection: "up" | "down" | "left" | "right" | null` (the last accepted movement intent, `null` before first move) and `tickCounter: number`. Each `GhostState` in `GameState.ghosts` carries `direction: "up" | "down" | "left" | "right" | null` (the last tile direction the ghost moved, `null` before first release). The Game Engine fills `pacmanDirection` from the Input Handler's last accepted intent; Ghost AI fills each ghost's `direction` after each move step.

8. **Out of scope.** Smooth movement between tiles (sub-tile interpolation), flashing at the end of the blue vulnerability window, and the eyes-only eaten-ghost appearance are not part of this story.

9. **Superseded scenarios.** This story amends the THEN clauses of GAMEPLAY-FE-004.4-S1, GAMEPLAY-FE-007.4-S2, GAMEPLAY-FE-007.4-S3, GAMEPLAY-STORY-007-S2, and GAMEPLAY-FE-001.4-S3. Those amendments are applied in the same commit (see the inline notes in those scenarios).

---

## Original Story

AS A player
I WANT PacMan drawn as a yellow mouth-wedge facing his direction with an eye, and each ghost drawn with its own colour, a rounded body, direction-aware eyes, and a vulnerable appearance when frightened
SO THAT the characters are visually distinct and recognisable without opening a browser

### SCENARIO 1: Each ghost drawn in its own colour; vulnerable in `#2121ff`; returns to own colour after window

**Scenario ID**: GAMEPLAY-STORY-011-S1

**GIVEN**
* A fake canvas context (Vitest, no browser)
* A `GameState` with ghost 0 (`vulnerable = false`), ghost 2 (`vulnerable = true`), all four ghosts present
* After 48 ticks, all ghosts transition to `vulnerable = false`

**WHEN**
* `Renderer.drawFrame()` is called before tick 48, then again after

**THEN**
* Before tick 48: ghost 0 drawing calls use `fillStyle = "#ff0000"`; ghost 2 drawing calls use `fillStyle = "#2121ff"`
* After tick 48: ghost 2 drawing calls use `fillStyle = GHOST_COLORS[2]` (`"#00ffff"`)
* No ghost drawing call ever uses `"#ff2121"`

### SCENARIO 2: PacMan drawn as mouth-wedge facing direction; mouth opens/closes on tick parity; eye present

**Scenario ID**: GAMEPLAY-STORY-011-S2

**GIVEN**
* A fake canvas context (Vitest, no browser)
* `GameState.pacmanDirection = "right"`, `tickCounter = 4` (even)

**WHEN**
* `Renderer.drawFrame()` is called once

**THEN**
* At least one `arc()` call for PacMan has a non-zero angular gap (mouth open, `0.25π` radians)
* The arc angles face right (startAngle ≈ `0.25π`, endAngle ≈ `1.75π`)
* At least one additional `arc()` + `fill()` call uses fill colour `"#333333"` (the eye)

---

## INFRA Sub-Stories

INFRA: N/A — this story adds and modifies source files only. No new container, build step, volume, event topic, or monitoring configuration is introduced. Deployment reference: GAMEPLAY-INFRA-001.1 (`web` Compose service, `docker compose up`, SPA served at `http://localhost:8080`). Vitest test execution reference: GAMEPLAY-INFRA-001.2.

---

## BE Sub-Stories

BE: N/A — character rendering is entirely within the Game Client; no server-side component is involved (`05-building-block-view.md` §"Bounded Contexts"; `09-architecture-decisions.md` ADR-002).

---

## FE Sub-Stories

### GAMEPLAY-FE-011.1: Ghost palette — per-index normal colours; vulnerable colour unchanged; return to own colour after window

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Renderer
- `09-architecture-decisions.md` ADR-002; ADR-001 §"Game loop and rendering"
- `10-quality-requirements.md` Q1, Q2
- Decision rules 1, 2, 9

AS A developer
I WANT `GHOST_COLORS` exported from `src/constants.ts` as `["#ff0000", "#ffb8ff", "#00ffff", "#ffb852"]` and the Renderer to use `GHOST_COLORS[ghost.index]` for non-vulnerable ghosts and `VULNERABLE_COLOR` for vulnerable ones
SO THAT each ghost has its own colour and the colour scheme is controlled in one place

#### SCENARIO 1: Each ghost drawn with its own index colour (Q2)

**Scenario ID**: GAMEPLAY-FE-011.1-S1

**GIVEN**
* A fake canvas context recording `fillStyle` values (Vitest, no browser)
* A `GameState` with four ghosts, all `vulnerable = false`, indices 0–3

**WHEN**
* `Renderer.drawFrame(gameState, context)` is called once

**THEN**
* Ghost 0 body drawing uses `fillStyle = "#ff0000"`
* Ghost 1 body drawing uses `fillStyle = "#ffb8ff"`
* Ghost 2 body drawing uses `fillStyle = "#00ffff"`
* Ghost 3 body drawing uses `fillStyle = "#ffb852"`
* No body drawing call uses `"#ff2121"`

#### SCENARIO 2: Vulnerable ghost drawn with `#2121ff` regardless of index (Q2)

**Scenario ID**: GAMEPLAY-FE-011.1-S2

**GIVEN**
* A fake canvas context (Vitest, no browser)
* A `GameState` where all four ghosts have `vulnerable = true`

**WHEN**
* `Renderer.drawFrame(gameState, context)` is called once

**THEN**
* Every ghost body drawing call uses `fillStyle = "#2121ff"`
* No ghost body drawing call uses any value from `GHOST_COLORS`

#### SCENARIO 3: Ghost returns to its own index colour after the vulnerability window ends (Q2)

**Scenario ID**: GAMEPLAY-FE-011.1-S3

**GIVEN**
* A fake canvas context (Vitest, no browser)
* Tick 47: all four ghosts have `vulnerable = true`
* Tick 48: all four ghosts have `vulnerable = false` (Game Engine has flipped the flag)

**WHEN**
* `Renderer.drawFrame()` is called with the tick-48 `GameState`

**THEN**
* Ghost 0 body drawing uses `fillStyle = "#ff0000"`
* Ghost 1 body drawing uses `fillStyle = "#ffb8ff"`
* Ghost 2 body drawing uses `fillStyle = "#00ffff"`
* Ghost 3 body drawing uses `fillStyle = "#ffb852"`

---

### GAMEPLAY-FE-011.2: Ghost shape — rounded top and wavy bottom edge

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Renderer
- `09-architecture-decisions.md` ADR-001 §"Game loop and rendering"; ADR-002
- `10-quality-requirements.md` Q2
- Decision rules 3, 8

AS A developer
I WANT the Renderer to draw each ghost body with an `arc()` for the rounded top and a wavy-bottom path using curve commands, without any `fillRect` for the ghost body
SO THAT ghosts have a recognisable classic shape verifiable from a recording canvas context in Vitest

#### SCENARIO 1: Ghost body uses `arc()` and curve commands; no `fillRect` for ghost body (Q2)

**Scenario ID**: GAMEPLAY-FE-011.2-S1

**GIVEN**
* A fake canvas context that records every drawing call (Vitest, no browser)
* A `GameState` with one ghost, `vulnerable = false`

**WHEN**
* `Renderer.drawFrame(gameState, context)` is called once

**THEN**
* At least one `arc()` call is recorded for the ghost's top (semicircle centred on the ghost's tile top half)
* At least two `quadraticCurveTo()` or `bezierCurveTo()` calls are recorded for the wavy bottom
* No `fillRect()` call uses the ghost body colour (`GHOST_COLORS[ghost.index]` or `VULNERABLE_COLOR`)

#### SCENARIO 2: Fill colour call precedes body path for each ghost (Q2)

**Scenario ID**: GAMEPLAY-FE-011.2-S2

**GIVEN**
* A fake canvas context recording call order (Vitest, no browser)
* A `GameState` with ghost 1 (`vulnerable = false`)

**WHEN**
* `Renderer.drawFrame(gameState, context)` is called once

**THEN**
* A `fillStyle` assignment to `"#ffb8ff"` appears before the first `arc()` call associated with ghost 1's body
* `beginPath()` is called before the arc

---

### GAMEPLAY-FE-011.3: Ghost eyes — white ellipses with direction-aware dark-blue pupils

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Renderer
- `09-architecture-decisions.md` ADR-002
- `10-quality-requirements.md` Q2
- Decision rules 4, 7, 8

AS A developer
I WANT the Renderer to draw two white `ellipse()` shapes and two dark-blue (`#0000bb`) pupils per non-vulnerable ghost, with pupils offset in `GhostState.direction` and centred when `direction` is `null`
SO THAT ghost eyes give a directional cue verifiable from a recording canvas context in Vitest

#### SCENARIO 1: Two white ellipses and two dark-blue pupils drawn per non-vulnerable ghost (Q2)

**Scenario ID**: GAMEPLAY-FE-011.3-S1

**GIVEN**
* A fake canvas context recording `ellipse()` calls and `fillStyle` values (Vitest, no browser)
* A `GameState` with one ghost, `vulnerable = false`, `direction = "right"`

**WHEN**
* `Renderer.drawFrame(gameState, context)` is called once

**THEN**
* Exactly 2 `ellipse()` calls with `fillStyle = "#ffffff"` (white sclera) are recorded for the ghost
* Exactly 2 `arc()` or `ellipse()` calls with `fillStyle = "#0000bb"` (dark-blue pupils) are recorded for the ghost

#### SCENARIO 2: Pupils offset toward `direction`; centred when `direction` is `null` (Q2)

**Scenario ID**: GAMEPLAY-FE-011.3-S2

**GIVEN**
* A fake canvas context (Vitest, no browser)
* Two `GameState` snapshots: one with `ghost.direction = "right"`, one with `ghost.direction = null`

**WHEN**
* `Renderer.drawFrame()` is called with each snapshot

**THEN**
* In the "right" snapshot: the x-coordinate of each pupil centre is greater than the x-coordinate of the corresponding sclera centre (pupils shifted right)
* In the `null` snapshot: each pupil centre x-coordinate equals the corresponding sclera centre x-coordinate (pupils centred horizontally)

---

### GAMEPLAY-FE-011.4: PacMan — mouth wedge facing direction; tick-parity open/close; dark eye

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Renderer
- `09-architecture-decisions.md` ADR-001 §"Game loop and rendering"; ADR-002
- `10-quality-requirements.md` Q2
- Decision rules 5, 6, 7

AS A developer
I WANT the Renderer to draw PacMan as a yellow arc with a mouth-wedge gap that faces `GameState.pacmanDirection`, is wider on even `tickCounter` values and narrower on odd ones, plus a small dark eye
SO THAT PacMan's direction and animation are verifiable from a recording canvas context in Vitest without a browser

#### SCENARIO 1: PacMan arc has a mouth wedge facing `pacmanDirection` (Q2)

**Scenario ID**: GAMEPLAY-FE-011.4-S1

**GIVEN**
* A fake canvas context (Vitest, no browser)
* `GameState.pacmanDirection = "right"`, `tickCounter = 2` (even — mouth open)

**WHEN**
* `Renderer.drawFrame(gameState, context)` is called once

**THEN**
* An `arc()` call uses `fillStyle = PACMAN_COLOR` with `startAngle ≈ 0.25π` (±0.05π) and `endAngle ≈ 1.75π` (±0.05π)
* The angular gap (`endAngle − startAngle` modulo `2π`) is approximately `0.5π` (±0.1π) — mouth open

#### SCENARIO 2: Mouth is narrower on odd tick (Q2)

**Scenario ID**: GAMEPLAY-FE-011.4-S2

**GIVEN**
* A fake canvas context (Vitest, no browser)
* `GameState.pacmanDirection = "right"`, `tickCounter = 3` (odd — mouth almost closed)

**WHEN**
* `Renderer.drawFrame(gameState, context)` is called once

**THEN**
* The angular gap of the PacMan `arc()` call is less than `0.15π` radians (mouth nearly closed)
* The gap is still non-zero (PacMan is not a full circle)

#### SCENARIO 3: Dark eye drawn above the mouth wedge (Q2)

**Scenario ID**: GAMEPLAY-FE-011.4-S3

**GIVEN**
* A fake canvas context (Vitest, no browser)
* `GameState.pacmanDirection = "right"`, `tickCounter = 2`

**WHEN**
* `Renderer.drawFrame(gameState, context)` is called once

**THEN**
* At least one `arc()` + `fill()` call uses `fillStyle = "#333333"`
* The y-coordinate of that arc's centre is less than the y-coordinate of PacMan's tile centre (eye is above centre)

---

### GAMEPLAY-FE-011.5: GameState carries `pacmanDirection` and `tickCounter`; each `GhostState` carries `direction`

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Game Engine, Ghost AI, Input Handler
- `06-runtime-view.md` §"Play a game and submit the score"
- `09-architecture-decisions.md` ADR-002
- `10-quality-requirements.md` Q2
- Decision rule 7

AS A developer
I WANT `GameState` to include `pacmanDirection` (last accepted Input Handler intent) and `tickCounter`, and each `GhostState` to include `direction` (last move direction), both filled by the Game Engine on every tick
SO THAT the Renderer has all the data it needs for direction-aware drawing without coupling it to game logic

#### SCENARIO 1: `GameState.pacmanDirection` matches the last accepted Input Handler intent (Q2)

**Scenario ID**: GAMEPLAY-FE-011.5-S1

**GIVEN**
* A `GameEngine` in progress (Vitest, no browser or canvas)
* The Input Handler accepted an ArrowLeft intent on the previous tick

**WHEN**
* `engine.advance(125)` is called (one tick)

**THEN**
* `engine.getState().pacmanDirection` equals `"left"`
* `engine.getState().tickCounter` equals the previous tick count plus 1

#### SCENARIO 2: Each `GhostState.direction` reflects the last tile the ghost moved toward (Q2)

**Scenario ID**: GAMEPLAY-FE-011.5-S2

**GIVEN**
* A `GameEngine` in progress; Ghost 0 moved one tile upward in the previous tick (Vitest, no browser)

**WHEN**
* `engine.advance(125)` is called (one tick) and Ghost 0 moves right

**THEN**
* `engine.getState().ghosts[0].direction` equals `"right"` (updated after this tick's move)
* `engine.getState().ghosts[0].direction` was `"up"` immediately before this tick (confirmed by snapshot)

---

## Implementation Order

```
GAMEPLAY-INFRA-001.1 / 001.2 (references — see GAMEPLAY-STORY-001)
       ↓
GAMEPLAY-FE-011.5    (GameState fields — pacmanDirection, tickCounter,
                      GhostState.direction; filled by Game Engine / Ghost AI)
       ↓
GAMEPLAY-FE-011.1    (Ghost palette — GHOST_COLORS constant; Renderer uses
                      index colour for normal, VULNERABLE_COLOR for vulnerable)
       ↓
GAMEPLAY-FE-011.2    (Ghost shape — arc top + wavy-bottom path; no fillRect)
       ↓
GAMEPLAY-FE-011.3    (Ghost eyes — white ellipses + direction-aware pupils)
       ↓
GAMEPLAY-FE-011.4    (PacMan mouth wedge + tick-parity + dark eye)
       ↓
GAMEPLAY-STORY-011   (end-to-end: ghost colours correct per index; vulnerable
                      blue; PacMan wedge faces direction; mouth animates;
                      0 network calls)
```

---

# GAMEPLAY-STORY-012: Personal best

**Priority**: Supporting

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Game Client ("Runs the game loop, renders the maze, handles input, computes the score, and talks to the API"), Scoring ("Tracks pickups and collisions and computes the final score"), Renderer ("Draws the current game state to the HTML5 Canvas"), API Client ("Submits the score with the ID token and reads the leaderboard")
- `06-runtime-view.md` §"Play a game and submit the score"
- `08-cross-cutting-concepts.md` §"Configuration and Secrets" ("The SPA stores no client secret and keeps the ID token only for the current session"); §"Logging" ("During play the Game Client writes only errors to the browser console")
- `09-architecture-decisions.md` ADR-002 ("Game state is lost on reload; only submitted scores persist"); ADR-001 §"Frontend"
- `10-quality-requirements.md` Q1 ("0 network requests during play"), Q2

---

## Decisions

1. **Storage key.** The personal best is stored under the key `"pacman.personalBest"` in the injectable storage. This key name is exported as the constant `PERSONAL_BEST_KEY = "pacman.personalBest"` from `src/constants.ts`.

2. **Injectable storage interface.** The personal-best module accepts a storage object implementing `{ getItem(key: string): string | null; setItem(key: string, value: string): void }`. In production the Game Client passes `window.localStorage`. Tests inject a fake in-memory object. This keeps every scenario runnable in Vitest without a browser.

3. **Read on mount.** When the Game Client mounts (or when a new game starts), it reads `PERSONAL_BEST_KEY` from storage and initialises `bestScore` to the parsed integer, or `0` if the key is absent or not a valid integer.

4. **Write on game over.** When the game reaches game over, the Game Engine (or the React component) compares the final score with `bestScore`. If `finalScore > bestScore`, it calls `storage.setItem(PERSONAL_BEST_KEY, String(finalScore))` and updates `bestScore`. An equal or lower score leaves storage and `bestScore` unchanged.

5. **Display.** The component renders `<span class="best-score">Best: {bestScore}</span>` at all times (during play, at game over, and after new game). "Best: 0" is shown when no value has been stored.

6. **Error isolation.** `storage.getItem()` and `storage.setItem()` are called inside a `try/catch`. If either throws, `bestScore` defaults to `0` on read and is left unchanged on write. The game continues, the submit flow (API Client POST) is not affected, and no error is surfaced to the player.

7. **No network.** The personal best is never sent to the API. It is completely separate from the leaderboard (`LEADERBOARD-STORY-001`). This is consistent with Q1 ("0 network requests during play").

8. **Persistence across page reload.** Because production uses `window.localStorage`, the value survives a page reload. In tests this is verified by re-injecting the same fake storage object after a simulated restart.

---

## Original Story

AS A player
I WANT my best final score shown as "Best: N" at all times (or "Best: 0" when none), stored in the browser, persisting across new games and page reloads, and updated only when I beat it
SO THAT I can track my personal improvement without the leaderboard and without network calls

### SCENARIO 1: Higher score replaces the stored best at game over

**Scenario ID**: GAMEPLAY-STORY-012-S1

**GIVEN**
* Fake storage with `"pacman.personalBest" = "800"` is injected (Vitest, no browser)
* The game ends with final score 1200

**WHEN**
* The game-over handler runs

**THEN**
* `storage.setItem("pacman.personalBest", "1200")` has been called exactly once
* The component renders `<span class="best-score">Best: 1200</span>`
* 0 calls to `APIClient.submitScore` carry the personal best

### SCENARIO 2: Equal or lower score does not update storage

**Scenario ID**: GAMEPLAY-STORY-012-S2

**GIVEN**
* Fake storage with `"pacman.personalBest" = "800"` is injected
* The game ends with final score 800

**WHEN**
* The game-over handler runs

**THEN**
* `storage.setItem` has not been called
* The component still renders `<span class="best-score">Best: 800</span>`

---

## INFRA Sub-Stories

INFRA: N/A — this story adds and modifies source files only. No new container, build step, volume, event topic, or monitoring configuration is introduced. Deployment reference: GAMEPLAY-INFRA-001.1 (`web` Compose service, `docker compose up`, SPA served at `http://localhost:8080`). Vitest test execution reference: GAMEPLAY-INFRA-001.2.

---

## BE Sub-Stories

BE: N/A — personal best is stored client-side only and never sent to the API (`05-building-block-view.md` §"Bounded Contexts"; `09-architecture-decisions.md` ADR-002; Decision rule 7).

---

## FE Sub-Stories

### GAMEPLAY-FE-012.1: Storage read/write — load best on mount; persist on game over when higher

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Scoring, Game Client
- `06-runtime-view.md` §"Play a game and submit the score"
- `09-architecture-decisions.md` ADR-002
- `10-quality-requirements.md` Q2
- Decision rules 1, 2, 3, 4, 8

AS A developer
I WANT a personal-best module that reads from injectable storage on initialisation, writes only when the new score is strictly higher, and survives re-injection of the same fake storage object
SO THAT personal best is correct at startup, updated only on improvement, and testable in Vitest without a browser

#### SCENARIO 1: No stored value returns `bestScore = 0` (Q2)

**Scenario ID**: GAMEPLAY-FE-012.1-S1

**GIVEN**
* Fake storage with no value at `"pacman.personalBest"` is injected (Vitest, no browser)

**WHEN**
* `loadBest(storage)` is called

**THEN**
* The return value is `0`

#### SCENARIO 2: `saveBest` writes the score under `PERSONAL_BEST_KEY` (Q2)

**Scenario ID**: GAMEPLAY-FE-012.1-S2

**GIVEN**
* Fake storage (empty) is injected; `bestScore = 0`

**WHEN**
* `saveBest(storage, 500)` is called

**THEN**
* `storage.getItem("pacman.personalBest")` returns `"500"`

#### SCENARIO 3: `saveBest` only called when `finalScore > bestScore` (Q2)

**Scenario ID**: GAMEPLAY-FE-012.1-S3

**GIVEN**
* Fake storage with `"pacman.personalBest" = "800"` and `bestScore = 800`

**WHEN**
* The game-over handler is called with `finalScore = 800` (equal)
* Then again with `finalScore = 700` (lower)

**THEN**
* `storage.setItem` has not been called in either case
* `bestScore` remains `800`

#### SCENARIO 4: "New game" does not reset the stored best (Q2)

**Scenario ID**: GAMEPLAY-FE-012.1-S4

**GIVEN**
* Fake storage with `"pacman.personalBest" = "1000"`
* The "New game" action is triggered (game state reset to score 0, lives 3)

**WHEN**
* `loadBest(storage)` is called after the reset

**THEN**
* The return value is `1000`
* `storage.setItem` has not been called

#### SCENARIO 5: Fake storage survives re-injection (simulated page reload) (Q2)

**Scenario ID**: GAMEPLAY-FE-012.1-S5

**GIVEN**
* Fake storage is populated with `"pacman.personalBest" = "1500"` during one test run
* The same fake storage object is re-injected into a fresh module instance

**WHEN**
* `loadBest(storage)` is called on the new instance

**THEN**
* The return value is `1500`

---

### GAMEPLAY-FE-012.2: Renderer / component — "Best: N" display at all times

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Renderer, Game Client
- `09-architecture-decisions.md` ADR-001 §"Frontend"; ADR-002
- `10-quality-requirements.md` Q2
- Decision rule 5

AS A player
I WANT `<span class="best-score">Best: N</span>` always present in the component output, showing `0` before any game has been completed
SO THAT I can see my personal best at a glance without opening any extra panel

#### SCENARIO 1: "Best: 0" rendered when no value is stored (Q2)

**Scenario ID**: GAMEPLAY-FE-012.2-S1

**GIVEN**
* Fake storage with no `"pacman.personalBest"` key is injected (Vitest, `renderToStaticMarkup`)

**WHEN**
* The component renders

**THEN**
* The output contains exactly one `<span class="best-score">` with text `"Best: 0"`

#### SCENARIO 2: "Best: 1500" rendered after a 1500-score game over (Q2)

**Scenario ID**: GAMEPLAY-FE-012.2-S2

**GIVEN**
* Fake storage with `"pacman.personalBest" = "1500"` is injected (Vitest, `renderToStaticMarkup`)

**WHEN**
* The component renders

**THEN**
* The output contains exactly one `<span class="best-score">` with text `"Best: 1500"`

---

### GAMEPLAY-FE-012.3: Storage error isolation — game and submit flow unaffected

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — API Client, Game Client
- `08-cross-cutting-concepts.md` §"Error Handling"; §"Logging"
- `09-architecture-decisions.md` ADR-002
- `10-quality-requirements.md` Q2
- Decision rules 6, 7

AS A player
I WANT storage errors to be swallowed silently so the game continues and the score-submit flow is unaffected even if the browser storage is full or blocked
SO THAT a storage failure never interrupts play or prevents a leaderboard submission

#### SCENARIO 1: `saveBest` throwing does not propagate; game state unchanged (Q2)

**Scenario ID**: GAMEPLAY-FE-012.3-S1

**GIVEN**
* Fake storage whose `setItem` always throws `DOMException: QuotaExceededError` is injected (Vitest, no browser)
* A game ends with final score 2000, `bestScore = 500`

**WHEN**
* The game-over handler runs

**THEN**
* No exception propagates to the caller
* `bestScore` remains `500` (the in-memory value is not updated when storage write fails)
* The game-over panel is still rendered with `isGameOver = true`

#### SCENARIO 2: `loadBest` throwing returns `0`; component renders "Best: 0" (Q2)

**Scenario ID**: GAMEPLAY-FE-012.3-S2

**GIVEN**
* Fake storage whose `getItem` always throws `SecurityError` is injected (Vitest, no browser)

**WHEN**
* `loadBest(storage)` is called

**THEN**
* The return value is `0`
* No exception propagates

#### SCENARIO 3: Submit flow proceeds even after storage throws (Q2)

**Scenario ID**: GAMEPLAY-FE-012.3-S3

**GIVEN**
* Fake storage whose `setItem` always throws, and a fake `APIClient.submitScore` spy
* A game ends with final score 2000 and the player is signed in

**WHEN**
* The game-over handler runs and the submit control is activated

**THEN**
* `APIClient.submitScore` is called exactly once with the final score `2000`
* The storage error does not prevent or delay the POST

---

## Implementation Order

```
GAMEPLAY-INFRA-001.1 / 001.2 (references — see GAMEPLAY-STORY-001)
       ↓
GAMEPLAY-FE-012.1    (storage read/write module — loadBest, saveBest,
                      PERSONAL_BEST_KEY; only writes when strictly higher;
                      error isolation)
       ↓
GAMEPLAY-FE-012.2    (component — Best: N span always rendered)
       ↓
GAMEPLAY-FE-012.3    (error isolation — storage throws do not affect
                      game state or API Client submit flow)
       ↓
GAMEPLAY-STORY-012   (end-to-end: higher score updates Best: N; equal/lower
                      does not; survives new game; survives re-inject;
                      0 network calls for best score)
```

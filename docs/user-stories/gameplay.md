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
* PacMan is drawn with `beginPath()`, one `arc()` centred on the middle of his tile with a radius smaller than half a tile, and `fill()` using the PacMan colour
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
* Ghost G is on tile `(5, 5)` and PacMan is on tile `(4, 4)`, so the up neighbour `(4, 5)` and the left neighbour `(5, 4)` both have Manhattan distance 1 to PacMan

**WHEN**
* `GhostAI.nextMove(G)` is called once

**THEN**
* The returned tile is `(4, 5)` (tie-break order up before left)
* `Maze.isWalkable((4, 5))` is `true`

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

1. **Point values.** `PELLET_POINTS` = 10, `POWER_PELLET_POINTS` = 50, `GHOST_EAT_POINTS` = 200. These are the concrete values behind the constants in GAMEPLAY-STORY-002 and LEADERBOARD-STORY-001.
2. **Vulnerable window.** Collecting a power pellet makes all four ghosts vulnerable for `VULNERABLE_SECONDS` = 6 seconds (360 frames at 60 FPS), measured by the Game Engine's frame counter.
3. **Vulnerable movement.** During the window each ghost moves one walkable tile per tick to the neighbouring tile with the largest Manhattan distance from PacMan (fleeing), same tie-break order up, left, down, right.
4. **Eating a ghost.** When PacMan's tile equals a vulnerable ghost's tile, the ghost is eaten: `GHOST_EAT_POINTS` = 200 is added to the score and the ghost returns to its start tile, vulnerable state removed. Colliding with a non-vulnerable ghost follows GAMEPLAY-STORY-003 (one life lost).
5. **Window end.** When the 360 frames elapse, all remaining ghosts become non-vulnerable in the same frame.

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
* PacMan moves onto the power pellet tile and, within the next frames, moves onto the tile of a vulnerable ghost

**THEN**
* The power pellet is removed from the Maze and 50 points are added (score 150)
* All four ghosts become vulnerable for 360 frames
* Eating the vulnerable ghost adds 200 points (score 350) and returns that ghost to its start tile as non-vulnerable
* 0 network requests are made

### SCENARIO 2: The vulnerability window expires

**Scenario ID**: GAMEPLAY-STORY-004-S2

**GIVEN**
* A power pellet was collected 360 frames ago and no other power pellet was collected since
* PacMan has not eaten any of the ghosts

**WHEN**
* The Game Engine processes frame 361

**THEN**
* All four ghosts are non-vulnerable again
* A subsequent collision with a ghost costs one life per GAMEPLAY-STORY-003, not points
* No power pellet is present on PacMan's previously entered tile (it is not restored)

### SCENARIO 3: Collision during the window with an already-eaten ghost's start tile

**Scenario ID**: GAMEPLAY-STORY-004-S3

**GIVEN**
* The vulnerability window is still active (fewer than 360 frames since collection)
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
I WANT Ghost AI to move vulnerable ghosts to the walkable neighbour with the largest Manhattan distance from PacMan (tie-break up, left, down, right), and the Game Engine to end vulnerability after 360 frames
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

#### SCENARIO 2: Window ends exactly at frame 360 (Q2)

**Scenario ID**: GAMEPLAY-FE-004.2-S2

**GIVEN**
* A power pellet was collected on frame 0
* A `GameEngine` frame counter is at 359 with all four ghosts vulnerable

**WHEN**
* `GameEngine.tick()` runs frame 360

**THEN**
* All four ghosts still have `vulnerable = true`

**WHEN**
* `GameEngine.tick()` runs frame 361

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
I WANT the Renderer to draw vulnerable ghosts in a distinct fill colour (palette value `VULNERABLE_COLOR = "#2121ff"`) and normal ghosts in `GHOST_COLOR = "#ff2121"`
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
* At least one drawing call for G2 uses fill colour `#ff2121`
* 0 network calls are made

---

## Implementation Order

```
GAMEPLAY-INFRA-001.1 / 001.2 (references — see GAMEPLAY-STORY-001)
       ↓
GAMEPLAY-FE-004.1    (Maze power pellet tiles — extends GAMEPLAY-FE-002.2)
GAMEPLAY-FE-004.2    (Ghost AI vulnerable movement + 360-frame window —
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

1. **Game-over conditions.** The game ends when either (a) `Scoring.livesRemaining() === 0` (loss), or (b) `Maze.pelletsRemaining() === 0` and `Maze.powerPelletsRemaining() === 0` (win: every standard and power pellet collected). No other end condition exists.
2. **Play time.** The Game Engine counts frames from game start to game over; play time in seconds is `floor(frames / 60)` at 60 FPS.
3. **End state.** On game over the engine stops updating game state (no further ghost or PacMan movement) and hands `Scoring.finalScore()` and the play time to the API Client exactly once. The submission UI is GAMEPLAY-STORY-006.

---

## Original Story

AS A player
I WANT the game to end with a final score and play time when I lose my last life or eat every pellet
SO THAT a well-defined result exists that can be submitted to the leaderboard

### SCENARIO 1: Losing the last life ends the game with the final score

**Scenario ID**: GAMEPLAY-STORY-005-S1

**GIVEN**
* A game is in progress with 1 life remaining, score 500, and 300 frames elapsed

**WHEN**
* PacMan collides with a non-vulnerable ghost (losing the last life)

**THEN**
* `Scoring.isGameOver()` returns `true` and the game state stops updating
* `Scoring.finalScore()` returns `500`
* The play time handed over is `5` seconds (300 frames / 60)
* The final score and play time are handed to the API Client exactly once
* 0 network requests are made during the handoff (the POST itself is LEADERBOARD-STORY-001 / GAMEPLAY-STORY-006)

### SCENARIO 2: Eating the last pellet ends the game

**Scenario ID**: GAMEPLAY-STORY-005-S2

**GIVEN**
* A game is in progress with 2 lives, score 900, 420 frames elapsed
* `Maze.pelletsRemaining()` is `1` and `Maze.powerPelletsRemaining()` is `0`

**WHEN**
* PacMan moves onto the last standard pellet tile

**THEN**
* `Scoring.isGameOver()` returns `true` and the game state stops updating
* `Scoring.finalScore()` returns `900`
* The play time handed over is `7` seconds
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
* A `GameEngine` with mocked Scoring and API Client (Vitest environment), 1 life remaining, 300 frames elapsed

**WHEN**
* `Scoring.onCollision()` fires (last life lost) and `GameEngine.tick()` is called

**THEN**
* `APIClient.receiveFinalScore(500, 5)` is called exactly once (score and play time in seconds)
* A further `GameEngine.tick()` changes no ghost or PacMan position

#### SCENARIO 2: Last pellet stops the loop and triggers the handoff (Q2)

**Scenario ID**: GAMEPLAY-FE-005.1-S2

**GIVEN**
* A `GameEngine` with 2 lives, 420 frames elapsed, `Maze.pelletsRemaining()` = 1, `Maze.powerPelletsRemaining()` = 0

**WHEN**
* PacMan's move collects the last standard pellet

**THEN**
* `APIClient.receiveFinalScore(900, 7)` is called exactly once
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
I WANT Scoring to expose `finalScore()` (the score accumulated at game over, frozen) and the Game Engine to derive play time as `floor(frames / 60)`
SO THAT the submitted payload carries one stable final score and an integer play time in seconds, per Decisions rule 2

#### SCENARIO 1: finalScore is frozen after game over (Q2)

**Scenario ID**: GAMEPLAY-FE-005.2-S1

**GIVEN**
* A `Scoring` instance with score 500 and `isGameOver() === true` (Vitest environment)

**WHEN**
* `Scoring.onPelletCollected()` is called twice more

**THEN**
* `Scoring.finalScore()` still returns `500`

#### SCENARIO 2: Play time is floor(frames / 60) (Q2)

**Scenario ID**: GAMEPLAY-FE-005.2-S2

**GIVEN**
* A `GameEngine` at frame 299 of a game that ends on frame 300

**WHEN**
* Game over occurs on frame 300

**THEN**
* The play time handed to the API Client is `5` seconds (floor(300/60))

#### SCENARIO 3: Play time for a sub-second game is 0 (Q2)

**Scenario ID**: GAMEPLAY-FE-005.2-S3

**GIVEN**
* A game ends on frame 59

**WHEN**
* Game over occurs

**THEN**
* The play time handed over is `0` seconds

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

1. **Success display.** After a 201 the SPA shows a confirmation containing the submitted score value (from the local game state) and a button that opens the leaderboard view (LEADERBOARD-STORY-002). No rank is computed client-side; ranking is read from `GET /leaderboard`.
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
* The player is signed in and the `api` service answers 201 on `http://localhost:8000/scores`

**WHEN**
* The player activates the submit control once

**THEN**
* Exactly one POST is sent
* The SPA shows a confirmation containing the value `900`
* A control that opens the leaderboard view is visible

### SCENARIO 2: Network error shows a generic failure and allows retry

**Scenario ID**: GAMEPLAY-STORY-006-S2

**GIVEN**
* The `api` container is stopped (a GET to `http://localhost:8000/openapi.json` fails)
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

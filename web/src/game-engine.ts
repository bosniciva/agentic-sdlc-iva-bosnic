import type { Maze, Tile } from "./maze";
import type { Intent } from "./input-handler";
import type { EngineState, GameState, GhostState } from "./renderer";
import { STEP_INTERVAL_MS, TICKS_PER_SECOND, VULNERABLE_TICKS } from "./constants";

/** What the engine reads from the Input Handler. */
export interface IntentSource {
  currentIntent(): Intent | null;
}

/** What the engine calls each frame to draw. */
export interface FrameDrawer {
  drawFrame(state: GameState, context?: unknown): void;
}

/** Pellet-event seam the Scoring component implements (GAMEPLAY-FE-002.1). */
export interface PelletEvents {
  onPelletCollected(): void;
  onPowerPelletCollected(): void;
}

/** What the engine reads from the Scoring component for rendering. */
export interface ScoringSource extends PelletEvents {
  currentScore(): number;
  /** A ghost caught PacMan (GAMEPLAY-FE-003.2); Scoring costs a life. */
  onCollision?(): void;
  /** A vulnerable ghost was eaten (GAMEPLAY-FE-004.3). */
  onGhostEaten?(): void;
  /** Lives left, drawn by the Renderer (GAMEPLAY-FE-003.4). */
  livesRemaining?(): number;
  /** True when the last life was lost (GAMEPLAY-FE-005.1). */
  isGameOver?(): boolean;
  /** The frozen final score at game over (GAMEPLAY-FE-005.2). */
  finalScore?(): number;
}

/**
 * Receives the final score and play time exactly once at game over
 * (GAMEPLAY-FE-005.1 / GAMEPLAY-STORY-005 Decisions rule 3).
 * No network calls are made by the engine; the implementor decides
 * how to forward the data (e.g. the APIClient queues a POST later).
 */
export interface HandoffTarget {
  receiveFinalScore(score: number, playTimeSeconds: number): void;
}

/** What the engine asks the Ghost AI each frame (GAMEPLAY-FE-003.1). */
export interface GhostSource {
  /**
   * Primary movement API (GAMEPLAY-FE-007.2): BFS pathing with release
   * delays, box-exit routing, personality targets, no-reverse, and
   * frightened half-speed.  The engine passes the current frame number so
   * the AI can gate release and frightened half-speed on it.
   * Optional so that existing stub tests that only implement nextMove
   * continue to compile and run.
   */
  nextStep?(ghost: Tile, ghostIndex: number, frame: number): Tile;
  /**
   * Legacy movement API — used by existing stub tests that pre-date
   * FE-007.  The engine falls back to this when nextStep is absent.
   */
  nextMove(ghost: Tile, ghostIndex?: number): Tile;
  /**
   * Resolve same-tile conflicts after all ghosts have computed their
   * next steps (GAMEPLAY-FE-007.2-S5 / Decision 8).  Optional so stubs
   * do not need to implement it.
   */
  resolveConflicts?(currentTiles: Tile[], nextSteps: Tile[]): Tile[];
  /** Mark all ghosts as vulnerable (power pellet collected). */
  makeVulnerable?(ghosts: Tile | readonly Tile[]): void;
  /** Clear vulnerability for one ghost by its index. */
  clearVulnerableByIndex?(index: number): void;
  /** Clear vulnerability for all ghosts (window expired). */
  endVulnerable?(): void;
  /** True while the ghost at this index is vulnerable. */
  isVulnerableByIndex?(index: number): boolean;
  /** True while the ghost at this tile is vulnerable (unit-test helper). */
  isVulnerable?(ghost: Tile): boolean;
}

function sameTile(a: Tile, b: Tile): boolean {
  return a.row === b.row && a.col === b.col;
}

/** Direction of a one-tile move, or null when the ghost did not move. */
function moveDirection(from: Tile, to: Tile): Intent | null {
  if (to.row === from.row - 1 && to.col === from.col) return "up";
  if (to.row === from.row + 1 && to.col === from.col) return "down";
  if (to.row === from.row && to.col === from.col - 1) return "left";
  if (to.row === from.row && to.col === from.col + 1) return "right";
  return null;
}

const DELTAS: Readonly<Record<Intent, Tile>> = {
  up: { row: -1, col: 0 },
  left: { row: 0, col: -1 },
  down: { row: 1, col: 0 },
  right: { row: 0, col: 1 },
};

/**
 * Frame loop coordinator (GAMEPLAY-FE-001.1): reads the Input Handler,
 * advances PacMan through the Maze, and calls the Renderer each frame.
 * Runs entirely in the browser with no network calls.
 *
 * Movement rule (GAMEPLAY-FE-001.1-S3 — queued turn):
 *   Each tick: if the intent tile is walkable, move there and make the
 *   intent the current direction; otherwise if the current direction's
 *   tile is walkable, keep moving; otherwise stay.
 *
 * Game-over rule (GAMEPLAY-STORY-005 Decisions):
 *   The game ends when scoring.isGameOver() OR
 *   (maze.pelletsRemaining()===0 AND maze.powerPelletsRemaining()===0).
 *   Evaluated at the END of tick(), after pellet collection and collision.
 *   Once over: tick() draws but does not move anything, and calls the
 *   HandoffTarget exactly once.
 */
export class GameEngine {
  #maze: Maze;
  #input: IntentSource;
  #drawer: FrameDrawer;
  #pacman: Tile;
  /** The direction PacMan is currently travelling, or null before first move. */
  #currentDir: Intent | null = null;
  /** Accumulated time in ms since the last step (GAMEPLAY-FE-001.1-S4). */
  #accumulator = 0;
  /** Notified of pellet pickups and read for the score (GAMEPLAY-FE-002.1). */
  #scoring: ScoringSource | null;
  /** Moves the ghosts each frame; null disables ghosts (GAMEPLAY-FE-003.2). */
  #ghostAI: GhostSource | null;
  /** Current ghost tiles; empty when no Ghost AI is wired. */
  #ghosts: Tile[];
  /** Last tile direction each ghost moved; null before first release. */
  #ghostDirections: (Intent | null)[];
  /** Receives final score + play time exactly once at game over. */
  #handoff: HandoffTarget | null;
  /** Frames processed since game start (GAMEPLAY-FE-005.2-S2). */
  #frames = 0;
  /** True after the game-over condition has been reached. */
  #gameOver = false;
  /** True while the game is paused (GAMEPLAY-FE-010.1); no time advances. */
  #paused = false;
  /** True after the handoff has been dispatched. */
  #handoffSent = false;
  /**
   * The frame number when the current vulnerability window started.
   * -1 means no active window (GAMEPLAY-FE-004.2-S2).
   */
  #vulnStartFrame = -1;

  constructor(
    maze: Maze,
    input: IntentSource,
    drawer: FrameDrawer,
    scoring?: ScoringSource,
    ghostAI?: GhostSource,
    handoff?: HandoffTarget,
  ) {
    this.#maze = maze;
    this.#input = input;
    this.#drawer = drawer;
    this.#scoring = scoring ?? null;
    this.#ghostAI = ghostAI ?? null;
    this.#handoff = handoff ?? null;
    this.#pacman = maze.pacmanStart();
    this.#ghosts = this.#ghostAI ? maze.ghostStarts() : [];
    this.#ghostDirections = new Array(this.#ghosts.length).fill(null);
  }

  /** PacMan's current tile position. */
  pacmanTile(): Tile {
    return this.#pacman;
  }

  /** Frames processed since game start. */
  tickCount(): number {
    return this.#frames;
  }

  /** The direction PacMan is currently travelling, or null before first move. */
  pacmanDirection(): Intent | null {
    return this.#currentDir;
  }

  /** True while the game is paused. */
  isPaused(): boolean {
    return this.#paused;
  }

  /** True after the game-over condition has been reached. */
  isGameOver(): boolean {
    return this.#gameOver;
  }

  /** Ticks left in the active vulnerability window; 0 when inactive. */
  vulnerabilityTicksRemaining(): number {
    if (this.#vulnStartFrame < 0) return 0;
    return Math.max(
      0,
      VULNERABLE_TICKS - (this.#frames - this.#vulnStartFrame),
    );
  }

  /**
   * Pause the game (GAMEPLAY-STORY-010): no ticks, no accumulated time.
   * No effect when the game is over.
   */
  pause(): void {
    if (this.#gameOver) return;
    this.#paused = true;
    this.#accumulator = 0; // discard any partial time; no time debt
  }

  /** Resume the game; no time debt accumulates while paused. */
  resume(): void {
    if (this.#gameOver) return;
    if (!this.#paused) return; // already running; nothing to reset
    this.#paused = false;
    this.#accumulator = 0; // start fresh from zero accumulated time
  }

  /** The current tiles of the four ghosts (empty without a Ghost AI). */
  ghostTiles(): Tile[] {
    return [...this.#ghosts];
  }

  /**
   * Feeds elapsed wall-clock time into the engine (GAMEPLAY-FE-001.1-S4).
   * Runs one tick per full STEP_INTERVAL_MS and carries the remainder
   * over to the next call.
   */
  advance(deltaMs: number): void {
    if (this.#paused) return; // paused: discard elapsed time, no time debt
    if (this.#gameOver) return; // game over: frozen; nothing advances
    this.#accumulator += deltaMs;
    while (this.#accumulator >= STEP_INTERVAL_MS) {
      this.tick();
      this.#accumulator -= STEP_INTERVAL_MS;
    }
  }

  /**
   * Processes exactly one frame.
   *
   * When game over: draws the static game-over state and dispatches the
   * handoff once; never moves PacMan or ghosts.
   *
   * Otherwise: ghosts choose their move from PacMan's position before he
   * moves; then PacMan moves; then a collision (shared tile, or a
   * same-frame swap) costs a life and resets every character to its start
   * tile (GAP-002, rules 3 and 4).  After all that, the game-over
   * condition is evaluated.
   */
  tick(): void {
    this.#frames += 1;

    // End vulnerability window after VULNERABLE_TICKS ticks
    // (GAMEPLAY-FE-004.2-S2 / GAMEPLAY-STORY-004 rule 5).
    if (
      this.#vulnStartFrame >= 0 &&
      this.#frames - this.#vulnStartFrame >= VULNERABLE_TICKS
    ) {
      this.#ghostAI?.endVulnerable?.();
      this.#vulnStartFrame = -1;
    }

    if (this.#gameOver) {
      // Draw the static end screen but do nothing else.
      this.#drawer.drawFrame(this.#state());
      return;
    }

    const before = this.#pacman;
    const ghostsBefore = this.#ghosts.map((ghost) => ({ ...ghost }));
    const rawMoves = this.#ghostAI
      ? this.#ghosts.map((ghost, i) =>
          this.#ghostAI!.nextStep
            ? this.#ghostAI!.nextStep(ghost, i, this.#frames)
            : this.#ghostAI!.nextMove(ghost, i),
        )
      : this.#ghosts;

    // Resolve same-tile conflicts: lower-index ghost wins (Decision 8).
    const ghostMoves = this.#ghostAI?.resolveConflicts
      ? this.#ghostAI.resolveConflicts(this.#ghosts, rawMoves)
      : rawMoves;

    this.#movePacman();

    // Check each ghost for a collision (same tile or same-frame swap).
    // Vulnerable ghost → eat (score +200, ghost to start, no life lost).
    // Non-vulnerable ghost → life lost (GAMEPLAY-FE-004.3-S2 / STORY-004).
    let lifeCollision = false;
    const newGhostTiles = [...ghostMoves];
    for (let i = 0; i < ghostMoves.length; i++) {
      const next = ghostMoves[i];
      const isCollision =
        sameTile(next, this.#pacman) ||
        (sameTile(next, before) && sameTile(this.#pacman, this.#ghosts[i]));
      if (!isCollision) continue;

      if (this.#ghostAI?.isVulnerableByIndex?.(i)) {
        // Eat: award points, return ghost to its start, clear vulnerability.
        this.#scoring?.onGhostEaten?.();
        this.#ghostAI?.clearVulnerableByIndex?.(i);
        newGhostTiles[i] = this.#maze.ghostStarts()[i];
      } else {
        lifeCollision = true;
      }
    }

    if (lifeCollision) {
      this.#scoring?.onCollision?.();
      this.#resetPositions();
    } else {
      this.#ghosts = newGhostTiles;
      for (let i = 0; i < ghostMoves.length; i++) {
        const from = ghostsBefore[i];
        const to = ghostMoves[i];
        if (from === undefined || to === undefined) continue;
        const direction = moveDirection(from, to);
        if (direction !== null) this.#ghostDirections[i] = direction;
      }
    }

    // Evaluate game-over AFTER pellet collection and collision handling.
    if (this.#isGameOverNow()) {
      this.#gameOver = true;
      this.#maybeDispatchHandoff();
    }

    this.#drawer.drawFrame(this.#state());
  }

  /** True when scoring says game over OR all pellets are cleared. */
  #isGameOverNow(): boolean {
    if (this.#scoring?.isGameOver?.()) return true;
    return (
      this.#maze.pelletsRemaining() === 0 &&
      this.#maze.powerPelletsRemaining() === 0
    );
  }

  /** Sends the final score + play time to the HandoffTarget exactly once. */
  #maybeDispatchHandoff(): void {
    if (this.#handoffSent || this.#handoff === null) return;
    this.#handoffSent = true;
    const score = this.#scoring?.finalScore?.() ?? this.#scoring?.currentScore() ?? 0;
    const playTimeSeconds = Math.floor(this.#frames / TICKS_PER_SECOND);
    this.#handoff.receiveFinalScore(score, playTimeSeconds);
  }

  /** Moves PacMan by the queued intent, else by his current direction. */
  #movePacman(): void {
    const intent = this.#input.currentIntent();

    // Try the queued intent first
    if (intent !== null) {
      const target = this.#step(this.#pacman, intent);
      if (this.#maze.isWalkable(target)) {
        this.#pacman = target;
        this.#currentDir = intent;
        this.#collectAt(target);
        return;
      }
    }

    // Fall back to the current direction
    if (this.#currentDir !== null) {
      const target = this.#step(this.#pacman, this.#currentDir);
      if (this.#maze.isWalkable(target)) {
        this.#pacman = target;
        this.#collectAt(target);
      }
    }
  }

  /** PacMan and every ghost go back to their start tiles. */
  #resetPositions(): void {
    this.#pacman = this.#maze.pacmanStart();
    this.#currentDir = null;
    this.#ghosts = this.#ghostAI ? this.#maze.ghostStarts() : [];
    this.#ghostDirections = new Array(this.#ghosts.length).fill(null);
  }

  /** Collects any pellet on PacMan's new tile and notifies the seam. */
  #collectAt(tile: Tile): void {
    if (this.#maze.hasPellet(tile)) {
      this.#maze.collectPellet(tile);
      this.#scoring?.onPelletCollected();
    }
    if (this.#maze.hasPowerPellet(tile)) {
      this.#maze.collectPowerPellet(tile);
      this.#scoring?.onPowerPelletCollected();
      // Start vulnerability window: mark all current ghosts vulnerable
      // and record the start frame (GAMEPLAY-FE-004.2-S2).
      this.#ghostAI?.makeVulnerable?.(this.#ghosts);
      this.#vulnStartFrame = this.#frames;
    }
  }

  /** The GameState for the current position, including game-over data. */
  #state(): EngineState {
    return {
      maze: this.#maze,
      pacman: this.#pacman,
      score: this.#scoring?.currentScore() ?? 0,
      ghosts: [...this.#ghosts],
      ghostStates: this.#ghosts.map((tile, i) => ({
        tile,
        vulnerable: this.#ghostAI?.isVulnerableByIndex?.(i) ?? false,
        direction: this.#ghostDirections[i] ?? null,
        index: i,
      })),
      lives: this.#scoring?.livesRemaining?.(),
      pacmanDirection: this.#currentDir,
      tickCounter: this.#frames,
      isGameOver: this.#gameOver,
      finalScore: this.#gameOver
        ? (this.#scoring?.finalScore?.() ?? this.#scoring?.currentScore() ?? 0)
        : undefined,
      isPaused: this.#paused,
    };
  }

  /** Current renderer-facing game state snapshot. */
  getState(): EngineState {
    const state = this.#state();
    return {
      ...state,
      ghosts: this.#ghosts.map((tile, i) => ({
        ...tile,
        direction: this.#ghostDirections[i] ?? null,
        index: i,
        vulnerable: this.#ghostAI?.isVulnerableByIndex?.(i) ?? false,
      })),
    };
  }

  /** Re-draw the current frame (e.g. after pause/resume toggles). */
  renderCurrentFrame(): void {
    this.#drawer.drawFrame(this.#state());
  }

  #step(from: Tile, dir: Intent): Tile {
    const delta = DELTAS[dir];
    return { row: from.row + delta.row, col: from.col + delta.col };
  }
}

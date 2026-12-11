import { useEffect, useReducer, useRef, useState } from "react";
import { Maze } from "./maze";
import { InputHandler } from "./input-handler";
import { Renderer } from "./renderer";
import { GameEngine } from "./game-engine";
import { Scoring } from "./scoring";
import { GhostAI } from "./ghost-ai";
import { API_BASE_URL, APIClient, LEADERBOARD_URL } from "./api-client";
import { LeaderboardScreen } from "./leaderboard-view";
import { SubmissionPanel } from "./submission-panel";
import { createSubmissionHandoff, type GameOverPayload } from "./submission-flow";
import { GOOGLE_CLIENT_ID_ENV, GoogleSignInProvider } from "./google-sign-in";
import { handleGameOver, loadBest, type PersonalBestStorage } from "./personal-best";
import { STARTING_LIVES } from "./constants";
import type { GameState } from "./renderer";

const TILE_SIZE = 16;

/** No-op storage when none can be reached; reads yield nothing, writes are dropped. */
const FALLBACK_STORAGE: PersonalBestStorage = {
  getItem: () => null,
  setItem: () => undefined,
};

/**
 * Resolve the personal-best storage (GAMEPLAY-STORY-012 Decision 2):
 * injected storage, else `window.localStorage`, else a no-op fallback.
 * Storage errors are isolated inside `loadBest` / `saveBest`.
 */
function resolveStorage(injected?: PersonalBestStorage): PersonalBestStorage {
  if (injected) return injected;
  try {
    return window.localStorage ?? FALLBACK_STORAGE;
  } catch {
    return FALLBACK_STORAGE; // e.g. blocked storage; game continues
  }
}

/** Observable in-game info mirrored into React state (not DOM-scraped). */
interface GameInfo {
  score: number;
  lives: number;
  isGameOver: boolean;
  isPaused: boolean;
}

/** Optional injection for tests; production uses real defaults. */
export interface AppProps {
  /** Injected API client; defaults to a real APIClient + GoogleSignInProvider. */
  apiClient?: APIClient;
  /** Initial game-over payload; defaults to null (no game-over panel). */
  initialGameOver?: GameOverPayload | null;
  /**
   * Injectable personal-best storage (GAMEPLAY-STORY-012 Decision 2);
   * production passes `window.localStorage`. Tests inject a fake.
   */
  storage?: PersonalBestStorage;
}

export function App(props: AppProps = {}) {
  const { initialGameOver = null } = props;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // LEADERBOARD-FE-002.2 + GAMEPLAY-STORY-006: one API client; leaderboard
  // needs no sign-in. Real Google Sign-In provider (OQ-001 pop-up); NO fake
  // token. Client ID from env; nothing secret is hardcoded. See
  // GoogleSignInProvider for what is still missing.
  const [apiClient] = useState<APIClient>(
    () =>
      props.apiClient ??
      new APIClient(
        new GoogleSignInProvider(
          (import.meta.env[GOOGLE_CLIENT_ID_ENV] as string | undefined) ?? "",
        ),
        undefined,
        API_BASE_URL,
      ),
  );

  // GAMEPLAY-STORY-005 handoff -> GAMEPLAY-STORY-006 submission UI.
  const [gameOver, setGameOver] = useState<GameOverPayload | null>(initialGameOver);
  // GAMEPLAY-FE-006.1-S2: new game restarts engine + scoring + maze.
  const [gameKey, bumpGameKey] = useReducer((n: number) => n + 1, 0);
  // GAMEPLAY-FE-008.2: bump to reload the single leaderboard (201 + new game).
  const [leaderboardVersion, bumpLeaderboard] = useReducer((n: number) => n + 1, 0);
  // GAMEPLAY-STORY-008-S3: observable score / lives / game-over for the UI.
  const [gameInfo, setGameInfo] = useState<GameInfo>({
    score: 0,
    lives: STARTING_LIVES,
    isGameOver: initialGameOver !== null,
    isPaused: false,
  });
  /** Toggle pause/resume; set inside the game effect (GAMEPLAY-STORY-010). */
  const togglePauseRef = useRef<() => void>(() => {});
  /** Personal best final score (GAMEPLAY-STORY-012); never sent to the API. */
  const [bestScore, setBestScore] = useState<number>(() =>
    loadBest(resolveStorage(props.storage)),
  );
  /**
   * In-memory mirror of `bestScore` for the game-over handler; lets us
   * update storage OUTSIDE any React state updater (keeps it pure and
   * `setItem` runs at most once per game over; React StrictMode safe).
   */
  const bestScoreRef = useRef<number>(bestScore);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }

    const maze = new Maze();
    canvas.width = maze.width() * TILE_SIZE;
    canvas.height = maze.height() * TILE_SIZE;

    const scoring = new Scoring();
    const renderer = new Renderer();

    // the Ghost AI chases PacMan, so it reads his tile and facing
    // direction from the engine (GAMEPLAY-FE-011.5 / classic character look)
    let engine: GameEngine;
    const ghostAI = new GhostAI(
      maze,
      () => engine.pacmanTile(),
      () => engine.pacmanDirection(),
    );

    // GAMEPLAY-STORY-010: P key + Pause/Resume button share one toggle;
    // re-draw the current frame so the "Paused" overlay appears/disappears.
    const pauseTarget = {
      pause(): void {
        engine.pause();
        engine.renderCurrentFrame();
      },
      resume(): void {
        engine.resume();
        engine.renderCurrentFrame();
      },
      isPaused(): boolean {
        return engine.isPaused();
      },
      isGameOver(): boolean {
        return engine.isGameOver();
      },
    };
    const input = new InputHandler(window, pauseTarget);
    // GAMEPLAY-STORY-005 + STORY-006: forward score + play time UNCHANGED to
    // APIClient.receiveFinalScore AND surface game over to React, once.
    // GAMEPLAY-STORY-012: on game over, update personal best (local only,
    // strictly-higher, storage errors isolated); submit flow unaffected.
    const personalBestStorage = resolveStorage(props.storage);
    const onGameOver = (payload: GameOverPayload): void => {
      // GAMEPLAY-STORY-012 + PERF-RENDER-S3: read personal best from
      // storage ONCE at game over (fresh value wins), then keep it in
      // state; `handleGameOver` only writes when finalScore is strictly
      // higher. No per-render / per-frame reads.
      const storedBest = loadBest(personalBestStorage);
      const nextBest = handleGameOver(
        personalBestStorage,
        storedBest,
        payload.score,
      );
      bestScoreRef.current = nextBest;
      setBestScore(nextBest);
      setGameOver(payload);
    };
    const handoff = createSubmissionHandoff(apiClient, onGameOver);
    const drawFrame = (state: GameState): void => {
      renderer.drawFrame(state, context);
      const next: GameInfo = {
        score: state.score ?? 0,
        lives: state.lives ?? STARTING_LIVES,
        isGameOver: state.isGameOver ?? false,
        isPaused: state.isPaused ?? false,
      };
      setGameInfo((prev) =>
        prev.score === next.score &&
        prev.lives === next.lives &&
        prev.isGameOver === next.isGameOver &&
        prev.isPaused === next.isPaused
          ? prev
          : next,
      );
    };
    engine = new GameEngine(
      maze,
      input,
      { drawFrame },
      scoring,
      ghostAI,
      handoff,
    );

    /** Same toggle the P key dispatches; button hidden + no-op at game over. */
    const togglePause = (): void => {
      if (engine.isGameOver()) return;
      if (engine.isPaused()) pauseTarget.resume();
      else pauseTarget.pause();
    };
    togglePauseRef.current = togglePause;

    // 60 FPS render loop; the engine advances one tile-based step per
    // STEP_INTERVAL_MS (GAMEPLAY-FE-001.1-S4) and keeps PacMan's current
    // direction between steps (GAMEPLAY-FE-001.1-S3)
    engine.tick(); // draw the first frame before the loop starts

    let frameHandle = 0;
    let lastTime = performance.now();
    const loop = (now: number) => {
      // cap the delta so a hidden tab does not fast-forward the game
      const deltaMs = Math.min(now - lastTime, 250);
      lastTime = now;
      engine.advance(deltaMs);
      frameHandle = requestAnimationFrame(loop);
    };
    frameHandle = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frameHandle);
      togglePauseRef.current = () => {};
    };
  }, [apiClient, gameKey]);

  // GAMEPLAY-FE-008.3 re-render session UI after auth changes
  const [, bumpAuth] = useReducer((n: number) => n + 1, 0);
  // GAMEPLAY-STORY-008-S4: sign out drops token + disables Google auto-select;
  // does NOT modify game state or submit any score.
  const handleSignOut = () => {
    apiClient.signOut();
    bumpAuth();
  };

  const startNewGame = () => {
    // GAMEPLAY-STORY-012: read personal best again on new game; never reset it.
    const nextBest = loadBest(resolveStorage(props.storage));
    bestScoreRef.current = nextBest;
    setBestScore(nextBest);
    setGameOver(null); // confirmation no longer visible (GAMEPLAY-FE-006.1-S2)
    // GAMEPLAY-STORY-008-S3: score 0, STARTING_LIVES=3, pellets restored,
    // ghosts to start tiles, isGameOver=false, NO page reload.
    setGameInfo({
      score: 0,
      lives: STARTING_LIVES,
      isGameOver: false,
      isPaused: false,
    });
    bumpGameKey(); // fresh score 0, 3 lives, fresh maze + fresh GhostAI + scoring
    bumpLeaderboard(); // GAMEPLAY-FE-008.2-S2: reload leaderboard once
  };

  return (
    <div className="game-wrapper">
      <main>
        <h1>PacMan</h1>
        {/* GAMEPLAY-STORY-008-S4 / GAMEPLAY-FE-008.3: signed-in name + sign-out */}
        <div className="session-bar">
          {apiClient.isSignedIn() ? (
            <span className="player-name">{apiClient.playerName()}</span>
          ) : null}
          {apiClient.isSignedIn() ? (
            <button
              type="button"
              className="sign-out-btn"
              onClick={handleSignOut}
            >
              Sign out
            </button>
          ) : null}
        </div>
        {/* GAMEPLAY-STORY-009: board wrapper class; canvas centered */}
        <div
          className="game-board"
          data-score={gameInfo.score}
          data-lives={gameInfo.lives}
          data-game-over={gameOver !== null ? "true" : "false"}
        >
          <canvas
            ref={canvasRef}
            id="game-canvas"
            aria-label="game canvas"
          />
        </div>
        <p>Use the arrow keys to move PacMan.</p>
        <p className="game-status">
          <span className="score">{`Score ${gameInfo.score}`}</span>{" "}
          <span className="lives">{`Lives ${gameInfo.lives}`}</span>
        </p>
        {/* GAMEPLAY-STORY-012: personal best, always shown; never sent to the API */}
        <span className="best-score">{`Best: ${bestScore}`}</span>
        {/* GAMEPLAY-STORY-010: Pause/Resume toggle; hidden at game over.
            Same dispatch as the P key. */}
        {!gameInfo.isGameOver ? (
          <button
            type="button"
            className="pause-btn"
            onClick={() => {
              togglePauseRef.current();
            }}
          >
            {gameInfo.isPaused ? "Resume" : "Pause"}
          </button>
        ) : null}
        {/* GAMEPLAY-FE-008.2-S3 / GAMEPLAY-STORY-009: "New game" ALWAYS visible */}
        <button type="button" className="new-game-btn" onClick={startNewGame}>
          New game
        </button>
        {/* GAMEPLAY-STORY-006: after game over show final score + submit control */}
        {gameOver ? (
          <SubmissionPanel
            key={gameKey}
            client={apiClient}
            score={gameOver.score}
            playTimeSeconds={gameOver.playTimeSeconds}
            onNewGame={startNewGame}
            leaderboardUrl={LEADERBOARD_URL}
            onLeaderboardReload={bumpLeaderboard}
            onAuthChange={bumpAuth}
          />
        ) : null}
        {/* LEADERBOARD-FE-002.2 + GAMEPLAY-STORY-008: ONE leaderboard; no token */}
        <LeaderboardScreen
          client={apiClient}
          leaderboardUrl={LEADERBOARD_URL}
          reloadKey={leaderboardVersion}
        />
      </main>
    </div>
  );
}

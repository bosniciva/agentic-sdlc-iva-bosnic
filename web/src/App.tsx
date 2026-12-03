import { useEffect, useRef, useState } from "react";
import { Maze } from "./maze";
import { InputHandler } from "./input-handler";
import { Renderer } from "./renderer";
import { GameEngine } from "./game-engine";
import { Scoring } from "./scoring";
import { GhostAI } from "./ghost-ai";
import { APIClient } from "./api-client";
import { LeaderboardScreen } from "./leaderboard-view";

const TILE_SIZE = 16;

/** Minimal no-op sign-in provider used until GAMEPLAY-STORY-006 wires sign-in. */
const noopSignIn = { signIn: () => Promise.resolve("") };

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // LEADERBOARD-FE-002.2: one API client; leaderboard needs no sign-in.
  const [apiClient] = useState(() => new APIClient(noopSignIn));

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

    const input = new InputHandler(window);
    const scoring = new Scoring();
    const renderer = new Renderer();

    // the Ghost AI chases PacMan, so it reads his tile from the engine
    let engine: GameEngine;
    const ghostAI = new GhostAI(maze, () => engine.pacmanTile());
    engine = new GameEngine(
      maze,
      input,
      { drawFrame: (state) => renderer.drawFrame(state, context) },
      scoring,
      ghostAI,
      apiClient,
    );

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
    };
  }, [apiClient]);

  return (
    <main>
      <h1>PacMan</h1>
      <canvas
        ref={canvasRef}
        id="game-canvas"
        aria-label="game canvas"
      />
      <p>Use the arrow keys to move PacMan.</p>
      {/* LEADERBOARD-FE-002.2 wiring: ranked list; no token required */}
      <LeaderboardScreen client={apiClient} leaderboardUrl="/api/leaderboard" />
    </main>
  );
}

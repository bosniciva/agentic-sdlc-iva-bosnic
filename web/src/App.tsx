import { useEffect, useRef } from "react";
import { Maze } from "./maze";
import { InputHandler } from "./input-handler";
import { Renderer } from "./renderer";
import { GameEngine } from "./game-engine";

const TILE_SIZE = 16;

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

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
    const renderer = new Renderer();
    const engine = new GameEngine(maze, input, {
      drawFrame: (state) => renderer.drawFrame(state, context),
    });

    // 60 FPS game loop; the engine advances one tile-based step per frame
    let frameHandle = 0;
    const loop = () => {
      engine.tick();
      frameHandle = requestAnimationFrame(loop);
    };
    frameHandle = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frameHandle);
    };
  }, []);

  return (
    <main>
      <h1>PacMan</h1>
      <canvas
        ref={canvasRef}
        id="game-canvas"
        aria-label="game canvas"
      />
      <p>Use the arrow keys to move PacMan.</p>
    </main>
  );
}

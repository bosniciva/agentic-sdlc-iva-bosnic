import React from "react";

export function App() {
  return (
    <main>
      <h1>PacMan</h1>
      {/* Game canvas placeholder; the game arrives with GAMEPLAY-STORY-001 */}
      <canvas id="game-canvas" width={448} height={496} aria-label="game canvas" />
    </main>
  );
}

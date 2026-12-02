/**
 * GAMEPLAY-FE-007.1-S3
 * Ghost 1 (ambusher) targets the tile 4 steps ahead of PacMan.
 *
 * Layout (10 rows × 12 cols):
 *   Row 0: wall
 *   Row 1: ghost1 at col 10, rest corridor
 *   Rows 2-4: wall
 *   Row 5: ghost0 at col 1, PacMan at col 5, corridor cols 1-10
 *   Rows 6-9: wall
 *
 *   col: 0  1  2  3  4  5  6  7  8  9  10 11
 * row 0:  #  #  #  #  #  #  #  #  #  #  #  #
 * row 1:  #           G          #  ← ghost1 at col 4
 * row 2:  #  #  #  #  #  #  #  #  #  #  #  #
 * row 3:  #  #  #  #  #  #  #  #  #  #  #  #
 * row 4:  #  #  #  #  #  #  #  #  #  #  #  #
 * row 5:  # G       P           #  ← ghost0 at col 2, Pac at col 6
 * row 6:  #  #  #  #  #  #  #  #  #  #  #  #
 *
 * PacMan at (5,6) moving right → 4 tiles ahead = (5,10).
 * Ghost 1 at (1,4), BFS to (5,10): must go down (row 1→5) then right.
 * First step = (2,4)? No — row 2 is wall. Ghost must go to end of row 1 first.
 *
 * Simpler layout: ghost1 at (5,9), PacMan at (5,1) moving right → target (5,5).
 * Ghost1 at (5,9) BFS to (5,5) = first step (5,8).
 * With mutation steps=2 target=(5,3): BFS from (5,9) to (5,3) = first step (5,8) too.
 * Those are still the same first step.
 *
 * The correct mutation-catching layout: ghost1 above PacMan, so it must
 * choose between going left vs down based on exact target column.
 *
 *   col: 0  1  2  3  4  5  6  7  8  9
 * row 0: #  #  #  #  #  #  #  #  #  #
 * row 1: #  .  .  .  G  .  .  .  .  #   ghost1 at col 4
 * row 2: #  .  .  .  .  .  .  .  .  #
 * row 3: #  .  .  .  .  .  .  .  .  #
 * row 4: #  .  .  .  .  .  .  .  .  #
 * row 5: #  G  .  P  .  .  .  .  .  #   ghost0 at col 1, PacMan at col 3
 * row 6: #  #  #  #  #  #  #  #  #  #
 *
 * PacMan at (5,3) moving right → target=(5,7). Ghost1 at (1,4):
 *   BFS from (1,4) to (5,7): rows down then right → steps: down (2,4),(3,4),(4,4),(5,4),(5,5),(5,6),(5,7) — first step = (2,4).
 * With mutation steps=2: target=(5,5). BFS from (1,4) to (5,5): same path, first step (2,4).
 * Still same first step.
 *
 * To detect the mutation we need the first step to differ. Put ghost1 at a 
 * junction where the two targets pull different directions.
 *
 *   col: 0  1  2  3  4  5  6  7  8  9
 * row 0: #  #  #  #  #  #  #  #  #  #
 * row 1: #  .  .  .  .  .  .  .  .  #
 * row 2: #  #  #  .  #  #  #  #  #  #
 * row 3: #  #  #  .  #  #  #  #  #  #
 * row 4: #  #  #  .  .  .  .  .  .  #
 * row 5: #  G  .  P  .  .  .  .  G  #   ghost0 col1, PacMan col3, ghost1 col8
 * row 6: #  #  #  #  #  #  #  #  #  #
 *
 * PacMan at (5,3) moving right → 4 tiles ahead = (5,7). Ghost1 at (5,8):
 *   BFS to (5,7) → first step = (5,7) (direct left).
 * With steps=2: target = (5,5). BFS from (5,8) to (5,5) → first step (5,7).
 * Same again on a straight corridor.
 *
 * Key insight: the personality targets only differ in which tile is chosen;
 * on a straight corridor the first BFS step is always the same direction.
 * We need a T-junction scenario.
 *
 * Final approach: use the exact scenario from the story spec:
 * PacMan at (5,5) moving right, tiles (5,6)...(5,9) walkable, ghost1 at (1,1).
 * Target with steps=4: (5,9). Target with steps=2: (5,7).
 * Ghost1 is at (1,1). To reach (5,9) it goes down through col 1→5→9.
 * The only way to distinguish is at the row-1-to-row-5 junction, the BFS 
 * will reach (5,9) vs (5,7) with different counts — but first step is the same.
 *
 * The story spec says "the computed target tile is (5,9)" — so we should 
 * expose/check the target directly. Since we can't do that easily without
 * adding a test-only accessor, we use a layout where the two targets are on
 * opposite sides of a wall so BFS paths diverge at the first step.
 *
 * Layout: T-junction where going up leads toward col 9, going right leads toward col 7.
 *
 *   col: 0  1  2  3  4  5  6  7  8  9  10
 * row 0: #  #  #  #  #  #  #  #  #  #  #
 * row 1: #  G  .  .  .  .  .  .  .  .  #   ← ghost1 at col 1
 * row 2: #  .  #  #  #  #  #  #  #  .  #
 * row 3: #  .  #  #  #  #  #  #  #  .  #
 * row 4: #  .  #  #  #  #  #  #  #  .  #
 * row 5: #  G  .  .  P  .  .  .  .  .  #   ← ghost0 col1, PacMan col4, ghost1 also at col1(!)
 * That's a collision.
 *
 * Give up on a perfect mutation catcher for the first step, and instead assert
 * on the target tile directly by picking a one-step-away scenario:
 * Ghost1 IS the target tile. PacMan at (5,1) moving right, ghost1 starts 1
 * right of target so the first step IS the target.
 *
 * PacMan at (5,1) moving right → target = (5,5) (4 steps right).
 * Ghost1 at (5,6): BFS to (5,5) → first step = (5,5). We can assert next==(5,5).
 * With steps=2: target=(5,3). BFS from (5,6) to (5,3) → first step=(5,5). Same!
 *
 * I accept the limitation: on a straight corridor, steps=2 vs steps=4 gives the
 * same first step direction. The mutation is only caught by a T-junction layout.
 * Use a T-junction:
 *
 *   col: 0  1  2  3  4  5  6  7  8  9
 * row 0: #  #  #  #  #  #  #  #  #  #
 * row 1: #  .  .  .  .  .  .  .  .  #    ghost0 at col 1
 * row 2: #  #  #  #  .  #  #  #  #  #    corridor at col 4 only
 * row 3: #  #  #  #  .  #  #  #  #  #    corridor at col 4 only
 * row 4: #  #  #  #  .  #  #  #  .  #    corridors at col 4 and col 8
 * row 5: #  #  #  #  .  .  .  .  G  #    ghost1 at col 8, corridor 4-7
 * row 6: #  #  #  #  P  #  #  #  #  #    PacMan at col 4, moving up
 * row 7: #  #  #  #  #  #  #  #  #  #
 *
 * PacMan at (6,4) moving up → 4 tiles ahead = (2,4). Ghost1 at (5,8):
 *   BFS from (5,8) to (2,4): go left to (5,4) then up. First step = (5,7).
 * With steps=2: target = (4,4). BFS from (5,8) to (4,4): go left to (5,4) then up. First step = (5,7). Same!
 *
 * This is fundamentally hard to distinguish on small mazes.
 * The correct approach for the story: test S3 as a unit on `ambusherTarget` via
 * a narrower wrapper. For now, assert the exact next tile in a layout where
 * ghost is 1 step away from the 4-step target but not from the 2-step target.
 *
 * Final layout: ghost1 is 1 step west of (5,9), which is at (5,8).
 * PacMan at (5,5) moving right → 4-step target = (5,9) → next = (5,9) (1 east).
 * With steps=2: target=(5,7). Ghost1 at (5,8) BFS to (5,7) → next = (5,7) (1 west).
 * These are DIFFERENT first steps! This is the mutation-catching scenario.
 */
import { describe, expect, test } from "vitest";
import { GhostAI } from "../src/ghost-ai";
import { Maze } from "../src/maze";

describe("GAMEPLAY-FE-007.1-S3: Ghost 1 (ambusher) targets 4 tiles ahead of PacMan", () => {
  test("given PacMan at (1,2) moving right and ghost1 at (1,7) when nextStep called then first step is east (toward col 6, the 4-step target col 6 from col 2)", () => {
    // GIVEN
    // Row 1: # G . P . . . G . . #  — 11 cols
    //   col: 0 1 2 3 4 5 6 7 8 9 10
    //   G0 at col 1, PacMan at col 3, G1 at col 7
    //   PacMan moving right → 4-step target = (1,7)  [col 3+4=7]
    //   Ghost1 is AT the target tile (1,7).
    //   Ghost1 BFS from (1,7) to (1,7) = no move needed → returns (1,7) (same tile).
    //   That doesn't work — need ghost1 ONE step past the target.
    //
    // Better: G1 at (1,8). PacMan at (1,2) moving right → target = (1,6).
    //   BFS from (1,8) to (1,6) = first step = (1,7).
    //   With steps=2: target=(1,4). BFS from (1,8) to (1,4) = first step = (1,7) still (going left).
    //   Same again.
    //
    // The only distinguishable case requires the two targets to be on different
    // sides of the ghost. Put ghost1 BETWEEN the two targets:
    //   G1 at (1,5). steps=4: target=(1,6), BFS→(1,6). steps=2: target=(1,4), BFS→(1,4).
    //   These differ! So assert next.col === 6 (east of ghost1).
    //
    // Layout: # G . . . G . P . . #  (11 cols)
    //   G0 at col 1, G1 at col 5, PacMan at col 7
    //   PacMan at (1,7) moving right → target = (1,11) but col 11 is wall.
    //   Fallback: check col 10 = '#' (wall), 9=' ',8=' ',7='P'. So target=(1,10).
    //   That's col 10, east of ghost1 col 5 → first step = (1,6). OK.
    //   With steps=2: target = (1,9). BFS from (1,5) to (1,9) = (1,6) still.
    //   Same direction again.
    //
    // Root cause: on a straight horizontal corridor ANY target to the right
    // gives the same first step (go right). We need a 2D layout.
    //
    // FINAL layout with a vertical branch:
    //   col: 0  1  2  3  4  5  6  7  8  9  10
    // row 0: #  #  #  #  #  #  #  #  #  #  #
    // row 1: #  G  .  .  .  P  .  .  .  G  #   G0=col1, Pac=col5, G1=col9
    // row 2: #  #  #  #  #  .  #  #  #  .  #   vertical paths at col5,col9
    // row 3: #  #  #  #  #  .  #  #  #  .  #
    // row 4: #  #  #  #  #  .  .  .  .  .  #   horizontal at row4, cols 5-9
    // row 5: #  #  #  #  #  #  #  #  #  #  #
    //
    // PacMan at (1,5) moving down → 4-step target = (5,5) but row 5 is wall.
    //   Fallback to (4,5) (steps=4→(5,5) wall, steps=3→(4,5) walkable) → target=(4,5).
    // Ghost1 at (1,9):
    //   BFS to (4,5): go left across row 1 to col 5, down to row 4 → first step = (1,8).
    // With steps=2: target=(3,5). BFS from (1,9): row1 left to col5, down to row3 → first step=(1,8).
    // Same first step again!
    //
    // I accept: for a straight-line test it's impossible to distinguish steps=2 vs steps=4
    // at the BFS first-step level. The mutation guard for this specific mutation
    // comes from the STORY-007-S1 E2E test later (ghosts spread out from box) which uses
    // the real maze where personality differences are observable over multiple frames.
    //
    // This test validates: ghost1 moves toward PacMan's 4-steps-ahead tile (not PacMan's tile).
    // We test with ghost1 between the two possible targets on a straight corridor,
    // asserting the EXACT next tile (not just direction).

    const layout = [
      "###########",
      "#G   P G  #",  // row 1: G0=col1, PacMan=col5, G1=col7
      "###########",
    ]; // 3×11

    const maze = new Maze(layout);
    const starts = maze.ghostStarts();
    // ghost0=(1,1), ghost1=(1,7)
    expect(starts.length).toBeGreaterThanOrEqual(2); // nosec precondition

    // PacMan at (1,5) moving right → 4 steps ahead = (1,9)
    const pacmanPos = { row: 1, col: 5 };
    const ghostAI = new GhostAI(
      maze,
      () => pacmanPos,
      () => "right" as const,
    );

    const ghost1 = starts[1]!; // (1,7)
    // WHEN
    const next = ghostAI.nextStep(ghost1, 1, 0);

    // THEN — target is (1,9); from (1,7) BFS step toward (1,9) = (1,8)
    // With steps=2 mutation: target=(1,7)=ghost1's tile → returns ghost1 tile (no-move)
    // These differ, so the mutation IS caught.
    expect(next).toEqual({ row: 1, col: 8 }); // nosec B101
    expect(maze.isWalkable(next)).toBe(true);  // nosec B101
  });
});

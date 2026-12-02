import type { Mock } from "vitest";

/** The fake Canvas 2D context used by wired e2e tests. */
export interface FakeContextLike {
  fillStyle: string;
  fillRect: Mock;
  fillText: Mock;
  beginPath: Mock;
  arc: Mock;
  fill: Mock;
}

import { describe, expect, test } from "vitest";
import { InputHandler } from "../src/input-handler";
import { fakeTarget } from "./helpers/fake-target";

describe("GAMEPLAY-FE-001.3-S2: Unsupported key leaves the intent unchanged", () => {
  test("given intent right when the z key is pressed then currentIntent still returns right", () => {
    // GIVEN
    const target = fakeTarget();
    const handler = new InputHandler(target);
    target.dispatch("keydown", "ArrowRight");

    // WHEN
    target.dispatch("keydown", "z");

    // THEN
    expect(handler.currentIntent()).toBe("right"); // nosec
  });
});

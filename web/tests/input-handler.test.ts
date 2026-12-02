import { describe, expect, test } from "vitest";
import { InputHandler } from "../src/input-handler";
import { fakeTarget } from "./helpers/fake-target";

describe("GAMEPLAY-FE-001.3-S1: Arrow key maps to a movement intent", () => {
  test("given an initialised input handler when ArrowRight is pressed then currentIntent returns right", () => {
    // GIVEN
    const target = fakeTarget();
    const handler = new InputHandler(target);

    // WHEN
    target.dispatch("keydown", "ArrowRight");

    // THEN
    expect(handler.currentIntent()).toBe("right"); // nosec
  });
});

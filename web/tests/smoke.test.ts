import { expect, test } from "vitest";

import { VERSION } from "../src/version";

test("web package imports", () => {
  expect(VERSION).toBe("0.1.0");
});

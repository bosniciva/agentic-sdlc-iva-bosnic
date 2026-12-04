import { expect, test } from "vitest";

import { VERSION } from "../src/version";

test("GAMEPLAY-INFRA-001.2: web package imports", () => {
  // GIVEN
  const expectedVersion = "0.1.0";

  // WHEN
  const actualVersion = VERSION;

  // THEN
  expect(actualVersion).toBe(expectedVersion); // nosec
});

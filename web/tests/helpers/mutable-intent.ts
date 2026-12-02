/** A mutable intent store for tests that switch intent mid-game. */
export function mutableIntentSource(
  initial: "up" | "down" | "left" | "right" | null,
) {
  let intent = initial;
  return {
    source: { currentIntent: (): typeof intent => intent },
    set(i: typeof initial) {
      intent = i;
    },
  };
}

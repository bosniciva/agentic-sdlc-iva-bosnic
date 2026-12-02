type Listener = (event: { key: string }) => void;

/** A fake keyboard event target for Input Handler tests. */
export function fakeTarget() {
  const listeners: Record<string, Listener[]> = {};
  return {
    addEventListener(type: string, listener: Listener) {
      (listeners[type] ??= []).push(listener);
    },
    dispatch(type: string, key: string) {
      for (const listener of listeners[type] ?? []) {
        listener({ key });
      }
    },
  };
}

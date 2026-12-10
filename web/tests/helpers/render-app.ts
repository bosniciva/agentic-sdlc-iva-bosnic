/**
 * Render production `App` (real wiring) inside mini-DOM with a FAKE fetch
 * and FAKE sign-in provider; returns container + act + apiClient.
 * Used by GAMEPLAY-STORY-008 real-App-wiring tests.
 */
import { installMiniDom } from "./minidom";
import { APIClient, type FetchLike, type LeaderboardEntry } from "../../src/api-client";
import type { PersonalBestStorage } from "../../src/personal-best";
import type { GameOverPayload } from "../../src/submission-flow";
import type { ReactElement } from "react";

export interface RenderAppOptions {
  fetchImpl: FetchLike;
  signedIn?: boolean;
  initialGameOver?: GameOverPayload | null;
  /** Pre-built production APIClient (e.g. with a fake sign-in provider); overrides fetchImpl/signedIn. */
  apiClient?: APIClient;
  /** Injectable personal-best storage (GAMEPLAY-STORY-012); defaults to window.localStorage. */
  storage?: PersonalBestStorage;
}

export interface RenderedApp {
  container: ReturnType<ReturnType<typeof installMiniDom>["createElement"]>;
  apiClient: APIClient;
  act: (fn: () => Promise<void> | void) => Promise<void>;
  document: ReturnType<typeof installMiniDom>;
}

/** Two-entry leaderboard payload (production LeaderboardEntry shape). */
export const TWO_ENTRIES: LeaderboardEntry[] = [
  { rank: 1, display_name: "Alice", score: 1200, play_time_seconds: 60 },
  { rank: 2, display_name: "Bob", score: 900, play_time_seconds: 45 },
];

export async function renderApp(opts: RenderAppOptions): Promise<RenderedApp> {
  const document = installMiniDom();
  const React = (await import("react")).default;
  const { createRoot } = await import("react-dom/client");
  const { act } = await import("react");
  const { App } = await import("../../src/App");
  const ReactApp = App as unknown as import("react").ComponentType<
    import("../../src/App").AppProps
  >;

  const apiClient =
    opts.apiClient ??
    new APIClient(
      { signIn: async () => "fake-id-token-abc123" }, // fake sign-in provider
      opts.fetchImpl, // fake fetch
      "/api",
    );
  if (!opts.apiClient && opts.signedIn) await apiClient.signIn();

  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container as unknown as Element);
  await act(async () => {
    root.render(
      React.createElement(ReactApp, {
        apiClient,
        initialGameOver: opts.initialGameOver ?? null,
        storage: opts.storage,
      } as Record<string, unknown>) as ReactElement,
    );
  });
  return {
    container: container as never,
    apiClient,
    act: act as unknown as RenderedApp["act"],
    document,
  };
}

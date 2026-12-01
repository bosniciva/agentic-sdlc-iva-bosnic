import { APIClient } from "../../src/api-client";
import type { SignInProvider } from "../../src/api-client";

/** The raw token minted by the fake sign-in provider. */
export const RAW_TOKEN = "fake-id-token-abc123";

/** One recorded call made to the injected fake fetch. */
export interface FetchCall {
  input: string;
  init: RequestInit | undefined;
}

/**
 * Builds an APIClient that is already signed in (in-memory token held) and
 * whose injected fetch answers every request with the given status and
 * JSON body. When a calls array is passed, every request is recorded in it
 * so the test can assert on URL, method, headers and body.
 */
export async function signedInClientWith(
  status: number,
  body: unknown,
  calls?: FetchCall[],
): Promise<APIClient> {
  const provider: SignInProvider = {
    signIn: async () => RAW_TOKEN,
  };
  const fakeFetch = async (input: string, init?: RequestInit) => {
    calls?.push({ input, init });
    return { status, json: async () => body } as Response;
  };
  const client = new APIClient(provider, fakeFetch);
  await client.signIn();
  return client;
}

/**
 * Builds an APIClient that is already signed in and whose injected fetch
 * rejects with a network error (no response at all).
 */
export async function signedInClientWithNetworkError(): Promise<APIClient> {
  const provider: SignInProvider = {
    signIn: async () => RAW_TOKEN,
  };
  const fakeFetch = async () => {
    throw new Error("Failed to fetch");
  };
  const client = new APIClient(provider, fakeFetch);
  await client.signIn();
  return client;
}

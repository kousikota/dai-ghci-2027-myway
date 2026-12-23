import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import axe from "axe-core";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";

/** Render with the same providers as the app, on a given route, with no query retries. */
export function renderWithProviders(ui: ReactElement, { route = "/" } = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

/** Run axe on a rendered container and return the rule ids of any violations. */
export async function axeViolations(container: Element): Promise<string[]> {
  // jsdom cannot compute colours, so the contrast rule is checked by hand in the browser instead.
  const results = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  return results.violations.map((violation) => violation.id);
}

type Reply = [status: number, body?: unknown];
type Handler = Reply | ((body: unknown) => Reply);

/**
 * A fake backend: maps "METHOD /api/path" to a reply. Unlisted requests get 404, so a test fails
 * loudly if the app calls something unexpected. Returns the mock to inspect calls.
 */
export function mockApi(routes: Record<string, Handler>) {
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const key = `${init?.method ?? "GET"} ${String(input)}`;
    const handler = routes[key];
    const body: unknown = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    const [status, payload] = handler === undefined ? [404, { detail: `No mock for ${key}` }] : typeof handler === "function" ? handler(body) : handler;
    const response =
      status === 204
        ? new Response(null, { status })
        : new Response(JSON.stringify(payload ?? null), {
            status,
            headers: { "Content-Type": "application/json" },
          });
    return Promise.resolve(response);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

export const HEALTHY: Record<string, Handler> = {
  "GET /api/health": [200, { status: "ok", version: "0.1.0", environment: "test" }],
};

export const SIGNED_OUT: Record<string, Handler> = {
  ...HEALTHY,
  "GET /api/auth/me": [401, { detail: "Please sign in." }],
};

export function mockFetchJson(status: number, body: unknown) {
  return () =>
    Promise.resolve(
      new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
      }),
    );
}

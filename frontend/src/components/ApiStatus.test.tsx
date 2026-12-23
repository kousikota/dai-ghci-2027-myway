import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { mockFetchJson, renderWithProviders } from "../test/render";
import { ApiStatus } from "./ApiStatus";

describe("ApiStatus", () => {
  it("shows a loading message, then the connected version", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(mockFetchJson(200, { status: "ok", version: "0.1.0", environment: "test" })),
    );
    renderWithProviders(<ApiStatus />);

    expect(screen.getByRole("status")).toHaveTextContent("Checking connection");
    expect(await screen.findByText("Connected · version 0.1.0")).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith("/api/health", expect.anything());
  });

  it("shows an error when the server answers with a failure", async () => {
    vi.stubGlobal("fetch", vi.fn(mockFetchJson(500, { detail: "boom" })));
    renderWithProviders(<ApiStatus />);

    expect(await screen.findByText("Cannot reach the MyWay server.")).toBeInTheDocument();
  });

  it("shows an error when the server is unreachable, and recovers on retry", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockImplementation(
        mockFetchJson(200, { status: "ok", version: "0.1.0", environment: "test" }),
      );
    vi.stubGlobal("fetch", fetchMock);
    renderWithProviders(<ApiStatus />);

    await userEvent.click(await screen.findByRole("button", { name: "Try again" }));

    await waitFor(() => expect(screen.getByText(/Connected/)).toBeInTheDocument());
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

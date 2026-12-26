import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../../App";
import { lessonDetail } from "../../test/lessons";
import { SIGNED_OUT, mockApi, renderWithProviders } from "../../test/render";

const TEACHER = { role: "teacher", id: 1, email: "teacher@myway.demo", display_name: "Demo Teacher" };

function open(version: string) {
  mockApi({
    ...SIGNED_OUT,
    "GET /api/auth/me": [200, TEACHER],
    "GET /api/teacher/lessons/7": [200, lessonDetail()],
  });
  renderWithProviders(<App />, {
    route: `/teacher/lessons/7?version=${version}&view=worksheet`,
  });
}

function pages() {
  return Array.from(document.querySelectorAll(".print-root .print-page"));
}

describe("Printing", () => {
  let print: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    print = vi.fn();
    vi.stubGlobal("print", print);
  });

  it("prints the open worksheet on its own, named without its pathway", async () => {
    const user = userEvent.setup();
    open("curiosity");
    const title = document.title;

    await user.click(await screen.findByRole("button", { name: "Print or save as PDF" }));
    await vi.waitFor(() => expect(print).toHaveBeenCalledTimes(1));

    expect(pages()).toHaveLength(1);
    expect(pages()[0]).toHaveTextContent("Curious: equal groups");
    expect(pages()[0]).not.toHaveTextContent(/Curiosity|Booster/);
    expect(pages()[0]!.querySelector(".handout-head .shape-mark")).not.toBeNull();
    expect(document.title).toBe("Equal Groups - worksheet CB");

    act(() => window.dispatchEvent(new Event("afterprint")));
    expect(document.querySelector(".print-root")).toBeNull();
    expect(document.title).toBe(title);
  });

  it("prints the exit slips as one page per worksheet, each with its shape", async () => {
    const user = userEvent.setup();
    open("exit");

    await user.click(await screen.findByRole("button", { name: "Print or save as PDF" }));
    await vi.waitFor(() => expect(print).toHaveBeenCalled());

    expect(pages()).toHaveLength(3);
    for (const page of pages()) {
      expect(page).toHaveTextContent("Slip A question?");
      expect(page).toHaveTextContent("Slip B question?");
      expect(page.querySelectorAll(".shape-mark")).toHaveLength(2);
    }
    expect(document.title).toBe("Equal Groups - exit tickets");
  });

  it("prints everything: three worksheets, three slip pages and the teacher key", async () => {
    const user = userEvent.setup();
    open("key");

    await user.click(await screen.findByRole("button", { name: "Print everything" }));
    await vi.waitFor(() => expect(print).toHaveBeenCalled());

    expect(pages()).toHaveLength(7);
    const key = pages()[6]!;
    expect(within(key as HTMLElement).getByRole("heading", { name: "Equal Groups: teacher key" })).toBeInTheDocument();
    expect(key).toHaveTextContent("Curious answer one");
    expect(document.title).toBe("Equal Groups - all sheets");
  });
});

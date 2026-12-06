import { describe, expect, it } from "vitest";
import { clientColor } from "@/lib/palette";
import { safeNextPath } from "@/lib/safe-next";

describe("safeNextPath (where to go after sign-in)", () => {
  it("allows pages inside the app", () => {
    expect(safeNextPath("/board")).toBe("/board");
    expect(safeNextPath("/timeline?all=1")).toBe("/timeline?all=1");
  });
  it("refuses other websites and falls back to the Board", () => {
    expect(safeNextPath("https://evil.example")).toBe("/board");
    expect(safeNextPath("//evil.example")).toBe("/board");
    expect(safeNextPath("/\\evil.example")).toBe("/board");
    expect(safeNextPath(null)).toBe("/board");
  });
});

describe("clientColor", () => {
  it("maps 0-7 to the palette and wraps anything else", () => {
    expect(clientColor(0)).toBe("var(--client-0)");
    expect(clientColor(7)).toBe("var(--client-7)");
    expect(clientColor(8)).toBe("var(--client-0)");
    expect(clientColor(-1)).toBe("var(--client-7)");
  });
});

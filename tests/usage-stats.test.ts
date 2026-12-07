import { describe, expect, it } from "vitest";
import { asksNotToBeTracked, cleanStatsUrl } from "@/lib/rules/usage-stats";

const ID = "3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b";

describe("cleanStatsUrl", () => {
  it("hides which project, client or date was opened", () => {
    expect(cleanStatsUrl(`https://s.app/projects/${ID}`)).toBe("https://s.app/projects/:id");
    expect(cleanStatsUrl(`https://s.app/projects/${ID}/edit`)).toBe("https://s.app/projects/:id/edit");
    expect(cleanStatsUrl(`https://s.app/clients/${ID}/edit`)).toBe("https://s.app/clients/:id/edit");
    expect(cleanStatsUrl(`https://s.app/dates/${ID}/edit`)).toBe("https://s.app/dates/:id/edit");
  });

  it("drops search words, sign-in codes and anything after #", () => {
    expect(cleanStatsUrl("https://s.app/search?q=Esplanade+invoice")).toBe("https://s.app/search");
    expect(cleanStatsUrl("https://s.app/auth/callback?code=abc123&next=/board")).toBe("https://s.app/auth/callback");
    expect(cleanStatsUrl(`https://s.app/dates/new?project=${ID}&kind=question`)).toBe("https://s.app/dates/new");
    expect(cleanStatsUrl("https://s.app/board#today")).toBe("https://s.app/board");
  });

  it("leaves ordinary pages alone", () => {
    for (const path of ["/board", "/clients", "/clients/new", "/projects/new", "/timeline", "/settings", "/privacy", "/sign-in"]) {
      expect(cleanStatsUrl(`https://s.app${path}`)).toBe(`https://s.app${path}`);
    }
  });
});

describe("asksNotToBeTracked", () => {
  it("respects Do Not Track and Global Privacy Control", () => {
    expect(asksNotToBeTracked({ doNotTrack: "1" })).toBe(true);
    expect(asksNotToBeTracked({ globalPrivacyControl: true })).toBe(true);
    expect(asksNotToBeTracked({ doNotTrack: null, globalPrivacyControl: false })).toBe(false);
    expect(asksNotToBeTracked({})).toBe(false);
  });
});

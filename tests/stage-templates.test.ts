import { describe, expect, it } from "vitest";
import { DEFAULT_STAGES } from "@/lib/data/types";
import {
  DEFAULT_TEMPLATE_ID,
  STAGE_TEMPLATES,
  TEMPLATE_GROUPS,
  matchTemplate,
  templateById,
} from "@/lib/rules/stage-templates";

describe("stage templates", () => {
  it("each has a unique id, a known group and at least two stages", () => {
    const ids = STAGE_TEMPLATES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of STAGE_TEMPLATES) {
      expect(TEMPLATE_GROUPS).toContain(t.group);
      expect(t.stages.length).toBeGreaterThanOrEqual(2);
      expect(t.stages.every((s) => s.trim() === s && s.length > 0)).toBe(true);
    }
  });

  it("covers live and studio roles", () => {
    const names = STAGE_TEMPLATES.map((t) => t.name);
    for (const name of ["Performing musician", "Live sound engineer", "Stage crew & production", "Mix engineer"]) {
      expect(names).toContain(name);
    }
  });

  it("the default template matches the default stages in the database", () => {
    expect(templateById(DEFAULT_TEMPLATE_ID)?.stages).toEqual(DEFAULT_STAGES);
  });

  it("recognises a template from its stages, and customised stages as none", () => {
    const sound = templateById("live-sound")!;
    expect(matchTemplate([...sound.stages])?.id).toBe("live-sound");
    expect(matchTemplate([...sound.stages, "Extra"])).toBeUndefined();
    expect(templateById("nope")).toBeUndefined();
    expect(templateById(null)).toBeUndefined();
  });
});

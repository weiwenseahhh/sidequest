/**
 * Built-in stage templates for live performance and music studio work.
 * People pick one when creating a project, and can save their own in
 * Settings (stored in the stage_templates table).
 */

import type { StageTemplateRow } from "../data/types";

export type StageTemplate = {
  id: string;
  name: string;
  group: "General" | "Live" | "Studio" | "Your own";
  stages: string[];
};

export const STAGE_TEMPLATES: StageTemplate[] = [
  {
    id: "general",
    name: "General",
    group: "General",
    stages: ["Brief", "In progress", "Client review", "Revisions", "Delivered"],
  },

  // Live
  {
    id: "performing-musician",
    name: "Performing musician",
    group: "Live",
    stages: ["Confirmed", "Charts & prep", "Rehearsals", "Show", "Wrapped"],
  },
  {
    id: "musical-director",
    name: "Musical director",
    group: "Live",
    stages: ["Brief", "Arrangements", "Band rehearsals", "Tech rehearsal", "Show", "Wrapped"],
  },
  {
    id: "live-sound",
    name: "Live sound engineer",
    group: "Live",
    stages: ["Advance", "Input list & plot", "Load-in & line check", "Soundcheck", "Show", "Load-out"],
  },
  {
    id: "lighting",
    name: "Lighting designer / operator",
    group: "Live",
    stages: ["Brief", "Plot & cues", "Programming", "Tech rehearsal", "Show", "Load-out"],
  },
  {
    id: "stage-crew",
    name: "Stage crew & production",
    group: "Live",
    stages: ["Advance", "Plans & paperwork", "Load-in", "Tech & rehearsals", "Show", "Load-out"],
  },
  {
    id: "stage-manager",
    name: "Stage manager",
    group: "Live",
    stages: ["Advance", "Running order", "Tech rehearsal", "Dress rehearsal", "Show", "Wrap report"],
  },

  // Studio
  {
    id: "producer",
    name: "Producer",
    group: "Studio",
    stages: ["Brief", "Pre-production", "Recording", "Mixing", "Mastering", "Delivered"],
  },
  {
    id: "session-musician",
    name: "Session musician",
    group: "Studio",
    stages: ["Booked", "Charts & demos", "Session", "Fixes & overdubs", "Files delivered"],
  },
  {
    id: "recording-engineer",
    name: "Recording engineer",
    group: "Studio",
    stages: ["Pre-production", "Setup", "Tracking", "Overdubs & edits", "Files delivered"],
  },
  {
    id: "mix-engineer",
    name: "Mix engineer",
    group: "Studio",
    stages: ["Files received", "First mix", "Client notes", "Revisions", "Final mix delivered"],
  },
  {
    id: "mastering-engineer",
    name: "Mastering engineer",
    group: "Studio",
    stages: ["Files received", "Master", "Client review", "Revisions", "Masters delivered"],
  },
  {
    id: "composer-arranger",
    name: "Composer / arranger",
    group: "Studio",
    stages: ["Brief", "Sketches", "Client review", "Revisions", "Scores & parts delivered"],
  },
];

export const DEFAULT_TEMPLATE_ID = "general";

/** The person's saved templates, ready to sit next to the built-in ones. */
export function ownTemplates(rows: StageTemplateRow[] | undefined): StageTemplate[] {
  return (rows ?? [])
    .filter((r) => !r.deleted_at && r.stages.length > 0)
    .map((r) => ({ id: r.id, name: r.name, group: "Your own", stages: r.stages }));
}

/** A template by id: the person's own first, then the built-in ones. */
export function templateById(id: string | null | undefined, own: StageTemplate[] = []) {
  if (!id) return undefined;
  return own.find((t) => t.id === id) ?? STAGE_TEMPLATES.find((t) => t.id === id);
}

/** Which template a list of stages came from, or undefined if it's been customised. */
export function matchTemplate(stages: string[], own: StageTemplate[] = []) {
  const same = (t: StageTemplate) =>
    t.stages.length === stages.length && t.stages.every((s, i) => s === stages[i]);
  return own.find(same) ?? STAGE_TEMPLATES.find(same);
}

export const TEMPLATE_GROUPS = ["General", "Live", "Studio"] as const;

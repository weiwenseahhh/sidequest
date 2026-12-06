/**
 * Built-in stage templates for live performance and music studio work.
 * People pick one when creating a project; their own saved templates come
 * in a later step (stored in the stage_templates table).
 */

export type StageTemplate = {
  id: string;
  name: string;
  group: "General" | "Live" | "Studio";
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

export function templateById(id: string | null | undefined) {
  return STAGE_TEMPLATES.find((t) => t.id === id);
}

/** Which template a list of stages came from, or undefined if it's been customised. */
export function matchTemplate(stages: string[]) {
  return STAGE_TEMPLATES.find(
    (t) => t.stages.length === stages.length && t.stages.every((s, i) => s === stages[i]),
  );
}

export const TEMPLATE_GROUPS = ["General", "Live", "Studio"] as const;

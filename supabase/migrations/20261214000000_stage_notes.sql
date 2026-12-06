-- Sidequest step 6: a note for each stage of a project.
--
-- stage_notes lines up with stages: stage_notes[1] is the note for the first
-- stage, and so on ('' or missing means no note). The existing privacy rules
-- already cover it, because it's a column on the projects table.
--
-- Run this once in the Supabase SQL editor.

alter table public.projects
  add column if not exists stage_notes text[] not null default '{}';

import { projects } from "@/data/projects";
import type { RepoLink } from "@/types/content";

// Derived from the projects, so each repo URL is written once. A project
// without `repo` is left out; with none at all, the Repos tab shows its empty
// state.
export const repoLinks: RepoLink[] = projects.flatMap((p) =>
  p.repo
    ? [
        {
          id: p.id,
          name: p.title,
          description: p.description,
          url: p.repo,
          language: p.tech[0],
        },
      ]
    : [],
);

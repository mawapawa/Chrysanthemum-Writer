import React, { createContext, useContext } from "react";
import type { VNProject } from "../types";

interface ProjectContextValue {
  project: VNProject;
  updateProject: (project: VNProject | ((prev: VNProject) => VNProject)) => void;
}

const ProjectContext = createContext<ProjectContextValue | null>(null);

export function ProjectProvider({
  children,
  project,
  updateProject,
}: {
  children: React.ReactNode;
  project: VNProject;
  updateProject: (project: VNProject | ((prev: VNProject) => VNProject)) => void;
}) {
  return (
    <ProjectContext.Provider value={{ project, updateProject }}>
      {children}
    </ProjectContext.Provider>
  );
}

export function useProject(): ProjectContextValue {
  const ctx = useContext(ProjectContext);
  if (!ctx) throw new Error("useProject must be used within a ProjectProvider");
  return ctx;
}

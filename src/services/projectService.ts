import type { VNProject } from "../types";
import type { ProjectRepository, ProjectSummary, CreateProjectInput } from "./projectRepository";
import { SupabaseProjectRepository } from "./supabaseProjectRepository";

let _repository: ProjectRepository | null = null;

function getRepository(): ProjectRepository {
  if (!_repository) {
    _repository = new SupabaseProjectRepository();
  }
  return _repository;
}

export async function createProject(input: CreateProjectInput): Promise<VNProject> {
  return getRepository().createProject(input);
}

export async function listProjects(): Promise<ProjectSummary[]> {
  return getRepository().listProjects();
}

export async function getProject(projectId: string): Promise<VNProject> {
  return getRepository().getProject(projectId);
}

export async function saveProject(project: VNProject, ownerId?: string): Promise<void> {
  return getRepository().saveProject(project, ownerId);
}

export function subscribeToProject(
  projectId: string,
  onUpdate: (project: VNProject) => void,
): () => void {
  return getRepository().subscribeToProject(projectId, onUpdate);
}

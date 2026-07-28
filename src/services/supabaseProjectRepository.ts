import { supabase } from "./supabase";
import type { VNProject, StoryNode } from "../types";
import type { ProjectRepository, ProjectSummary, CreateProjectInput } from "./projectRepository";

type ProjectRow = {
  id: string;
  owner_id: string;
  name: string;
  description: string;
  start_node_id: string | null;
  schema_version: number | null;
  created_at: string;
  updated_at: string;
};

type StoryNodeRow = {
  id: string;
  project_id: string;
  data: Record<string, unknown>;
  position_x: number;
  position_y: number;
  updated_at: string;
  updated_by: string | null;
};

function projectToSummary(row: ProjectRow): ProjectSummary {
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? "",
    updatedAt: row.updated_at ?? row.created_at,
  };
}

function rowToStoryNode(row: StoryNodeRow): StoryNode {
  const data = (row.data ?? {}) as Record<string, unknown>;
  const { title, description, speaker, dialogueLines, choices, statChanges, isEnding, endingType, endingName, nodeType, continueToNodeId, sceneId, displayId, order, locationNodeData, locationData, encounterData, trigger, interceptFlag, blocks } = data;
  return {
    id: row.id,
    title: (title as string) ?? "",
    description: (description as string) ?? "",
    speaker: (speaker as string) ?? "",
    dialogueLines: (dialogueLines ?? []) as StoryNode["dialogueLines"],
    choices: (choices ?? []) as StoryNode["choices"],
    statChanges: (statChanges ?? []) as StoryNode["statChanges"],
    position: { x: row.position_x ?? 0, y: row.position_y ?? 0 },
    isEnding: (isEnding as boolean) ?? false,
    endingType: endingType as StoryNode["endingType"],
    endingName: endingName as string | undefined,
    nodeType: (nodeType as StoryNode["nodeType"]) ?? "story",
    continueToNodeId: continueToNodeId as string | undefined,
    sceneId: sceneId as string | undefined,
    displayId: displayId as string | undefined,
    order: order as number | undefined,
    locationNodeData: locationNodeData as StoryNode["locationNodeData"],
    locationData: locationData as StoryNode["locationData"],
    encounterData: encounterData as StoryNode["encounterData"],
    trigger: trigger as StoryNode["trigger"],
    interceptFlag: interceptFlag as StoryNode["interceptFlag"],
    blocks: blocks as StoryNode["blocks"],
  };
}

function storyNodeToRow(projectId: string, node: StoryNode) {
  const { id, position, ...rest } = node;
  return {
    id,
    project_id: projectId,
    position_x: position?.x ?? 0,
    position_y: position?.y ?? 0,
    data: rest,
  };
}

function rowToProject(row: ProjectRow, nodes: Record<string, StoryNode>): VNProject {
  return {
    id: row.id,
    schemaVersion: row.schema_version ?? 2,
    name: row.name,
    description: row.description ?? "",
    startNodeId: row.start_node_id ?? "",
    lastModified: new Date(row.updated_at ?? row.created_at).getTime(),
    nodes,
    entities: [],
    trackers: [],
    flags: [],
    inventory: [],
    scenes: [],
    assets: [],
    uiLayouts: { screens: {}, activeScreen: "dialogue" },
  };
}

export class SupabaseProjectRepository implements ProjectRepository {
  async createProject(input: CreateProjectInput): Promise<VNProject> {
    const { data: { user }, error: userError } = await supabase!.auth.getUser();
    if (userError || !user) throw new Error("Not authenticated");
    if (!supabase) throw new Error("Supabase not configured");

    const { error: profileError } = await supabase.from("profiles").upsert(
      { id: user.id, display_name: user.user_metadata?.full_name ?? user.email ?? "User", email: user.email },
      { onConflict: "id" }
    );
    if (profileError) console.warn("[PROJECT REPO] Profile upsert failed:", profileError.message);

    const { data, error } = await supabase
      .from("projects")
      .insert({ owner_id: user.id, name: input.name, description: input.description ?? "" })
      .select()
      .single();

    if (error) throw new Error(`Failed to create project: ${error.message}`);
    return rowToProject(data as ProjectRow, {});
  }

  async listProjects(): Promise<ProjectSummary[]> {
    const { data: { user }, error: userError } = await supabase!.auth.getUser();
    if (userError || !user) throw new Error("Not authenticated");
    if (!supabase) throw new Error("Supabase not configured");

    const { data, error } = await supabase
      .from("projects")
      .select("id, name, description, updated_at, created_at")
      .eq("owner_id", user.id)
      .order("updated_at", { ascending: false });

    if (error) throw new Error(`Failed to list projects: ${error.message}`);
    return (data ?? []).map((r) => projectToSummary(r as ProjectRow));
  }

  async getProject(projectId: string): Promise<VNProject> {
    if (!supabase) throw new Error("Supabase not configured");

    const { data: proj, error: projError } = await supabase
      .from("projects")
      .select("*")
      .eq("id", projectId)
      .single();

    if (projError) throw new Error(`Failed to load project: ${projError.message}`);

    const { data: nodeRows, error: nodeError } = await supabase
      .from("story_nodes")
      .select("*")
      .eq("project_id", projectId);

    if (nodeError) throw new Error(`Failed to load nodes: ${nodeError.message}`);

    const nodes: Record<string, StoryNode> = {};
    for (const row of nodeRows as StoryNodeRow[]) {
      nodes[row.id] = rowToStoryNode(row);
    }

    return rowToProject(proj as ProjectRow, nodes);
  }

  async saveProject(project: VNProject): Promise<void> {
    if (!supabase) throw new Error("Supabase not configured");

    // Use raw fetch with explicit token to avoid Supabase client header issues
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) throw new Error("Not authenticated");

    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
    const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${session.access_token}`,
      Prefer: "resolution=merge-duplicates",
    };

    // Ensure profile exists (FK constraint requires it) — uses SECURITY DEFINER RPC to bypass RLS
    await fetch(`${supabaseUrl}/rest/v1/rpc/upsert_profile`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        user_id: session.user.id,
        display_name: session.user.user_metadata?.full_name ?? session.user.email ?? "User",
        email: session.user.email,
      }),
    });

    // Upsert project metadata
    const projBody = {
      id: project.id,
      name: project.name,
      description: project.description,
      start_node_id: project.startNodeId,
      schema_version: project.schemaVersion,
      owner_id: session.user.id,
    };

    const projRes = await fetch(
      `${supabaseUrl}/rest/v1/projects?on_conflict=id`,
      { method: "POST", headers, body: JSON.stringify(projBody) }
    );

    if (!projRes.ok) {
      const errText = await projRes.text().catch(() => "(no body)");
      throw new Error(`Failed to save project (${projRes.status}): ${errText}`);
    }

    // Upsert story nodes
    const nodeRows = Object.values(project.nodes).map((n) => storyNodeToRow(project.id, n));
    if (nodeRows.length > 0) {
      const nodeRes = await fetch(
        `${supabaseUrl}/rest/v1/story_nodes?on_conflict=id`,
        { method: "POST", headers, body: JSON.stringify(nodeRows) }
      );

      if (!nodeRes.ok) {
        const errText = await nodeRes.text().catch(() => "(no body)");
        console.warn("[PROJECT REPO] Node upsert failed:", nodeRes.status, errText);
      }
    }
  }

  subscribeToProject(
    projectId: string,
    onUpdate: (project: VNProject) => void,
  ): () => void {
    if (!supabase) return () => {};

    const channel = supabase
      .channel(`project-${projectId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "projects",
          filter: `id=eq.${projectId}`,
        },
        async () => {
          try {
            const refreshed = await this.getProject(projectId);
            onUpdate(refreshed);
          } catch (e) {
            console.warn("[PROJECT REPO] Realtime refresh failed:", e);
          }
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "story_nodes",
          filter: `project_id=eq.${projectId}`,
        },
        async () => {
          try {
            const refreshed = await this.getProject(projectId);
            onUpdate(refreshed);
          } catch (e) {
            console.warn("[PROJECT REPO] Realtime node refresh failed:", e);
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }
}

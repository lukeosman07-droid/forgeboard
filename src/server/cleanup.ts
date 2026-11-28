// Daily cleanup from the cron job. It uses the service-role client because no
// user is signed in: it removes uploads that were started but never finished
// (the browser closed mid-upload), so they stop counting toward the quota.

import "server-only";
import { BUCKET } from "@/lib/files";
import { createAdminClient } from "@/lib/supabase/admin";

export async function removeStaleUploads(now: Date): Promise<number> {
  const admin = createAdminClient();
  if (!admin) return 0;
  const before = new Date(now.getTime() - 24 * 3600_000).toISOString();
  const { data, error } = await admin.rpc("stale_attachments", { p_before: before, p_limit: 500 });
  if (error) {
    console.error("stale_attachments failed:", error.message);
    return 0;
  }
  const rows = (data ?? []) as { id: string; storage_path: string }[];
  if (rows.length === 0) return 0;
  // A missing object is fine: the upload may never have started.
  await admin.storage.from(BUCKET).remove(rows.map((r) => r.storage_path));
  const { error: deleteError } = await admin.from("attachments").delete().in("id", rows.map((r) => r.id));
  if (deleteError) console.error("Removing stale uploads failed:", deleteError.message);
  return deleteError ? 0 : rows.length;
}

// Uploaded files live at <workspace id>/<project id>/<file>. Deleting a
// workspace or project removes its database rows (attachments included) but
// not the stored files, so those are removed here: straight after the
// deletion, and by the daily sweep for anything that was missed.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PAGE = 1000;
/** The most folders the daily sweep removes in one run, as a brake. */
const SWEEP_LIMIT = 200;

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

/** The names of the entries directly inside a folder: sub-folders and files. */
async function listFolder(admin: Admin, folder: string) {
  const folders: string[] = [];
  const files: string[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await admin.storage.from(BUCKET).list(folder, { limit: PAGE, offset, sortBy: { column: "name", order: "asc" } });
    if (error) throw new Error(`Couldn't list "${folder}": ${error.message}`);
    for (const entry of data ?? []) {
      // Storage reports folders as entries without an id.
      if (entry.id === null) folders.push(entry.name);
      else files.push(entry.name);
    }
    if ((data ?? []).length < PAGE) break;
  }
  return { folders, files };
}

/** Removes every file under a folder, at any depth. Returns how many. */
async function removeFolder(admin: Admin, folder: string): Promise<number> {
  const paths: string[] = [];
  const pending = [folder];
  while (pending.length) {
    const dir = pending.pop()!;
    const { folders, files } = await listFolder(admin, dir);
    for (const f of files) paths.push(`${dir}/${f}`);
    for (const f of folders) pending.push(`${dir}/${f}`);
  }
  for (let i = 0; i < paths.length; i += 500) {
    const { error } = await admin.storage.from(BUCKET).remove(paths.slice(i, i + 500));
    if (error) throw new Error(`Couldn't remove files in "${folder}": ${error.message}`);
  }
  return paths.length;
}

/** Ids from `ids` that still exist in `table` (optionally within one workspace). */
async function existing(admin: Admin, table: "workspaces" | "projects", ids: string[], workspaceId?: string) {
  let query = admin.from(table).select("id").in("id", ids);
  if (workspaceId) query = query.eq("workspace_id", workspaceId);
  const { data, error } = await query;
  // On any doubt, treat everything as existing so nothing is removed.
  if (error) throw new Error(`Couldn't check ${table}: ${error.message}`);
  return new Set((data ?? []).map((r) => r.id as string));
}

/** After a workspace is deleted: removes its stored files. Never throws. */
export async function removeWorkspaceFiles(workspaceId: string): Promise<void> {
  const admin = createAdminClient();
  if (!admin || !UUID.test(workspaceId)) return;
  try {
    // Only once the workspace is really gone.
    if ((await existing(admin, "workspaces", [workspaceId])).size) return;
    await removeFolder(admin, workspaceId);
  } catch (err) {
    // The daily sweep tries again.
    console.error("Removing a deleted workspace's files failed:", err);
  }
}

/** After a project is deleted: removes its stored files. Never throws. */
export async function removeProjectFiles(workspaceId: string, projectId: string): Promise<void> {
  const admin = createAdminClient();
  if (!admin || !UUID.test(workspaceId) || !UUID.test(projectId)) return;
  try {
    if ((await existing(admin, "projects", [projectId])).size) return;
    await removeFolder(admin, `${workspaceId}/${projectId}`);
  } catch (err) {
    console.error("Removing a deleted project's files failed:", err);
  }
}

/**
 * Daily: removes the stored files of workspaces and projects that no longer
 * exist. Only folders named by an id that the database confirms is gone are
 * touched. Returns how many files were removed.
 */
export async function removeOrphanedFiles(): Promise<number> {
  const admin = createAdminClient();
  if (!admin) return 0;
  let removed = 0;
  let folders = 0;
  try {
    const workspaceIds = (await listFolder(admin, "")).folders.filter((f) => UUID.test(f));
    for (let i = 0; i < workspaceIds.length && folders < SWEEP_LIMIT; i += 100) {
      const batch = workspaceIds.slice(i, i + 100);
      const live = await existing(admin, "workspaces", batch);
      for (const workspaceId of batch) {
        if (folders >= SWEEP_LIMIT) break;
        if (!live.has(workspaceId)) {
          removed += await removeFolder(admin, workspaceId);
          folders++;
          continue;
        }
        const projectIds = (await listFolder(admin, workspaceId)).folders.filter((f) => UUID.test(f));
        for (let j = 0; j < projectIds.length && folders < SWEEP_LIMIT; j += 100) {
          const projects = projectIds.slice(j, j + 100);
          const liveProjects = await existing(admin, "projects", projects, workspaceId);
          for (const projectId of projects) {
            if (folders >= SWEEP_LIMIT) break;
            if (liveProjects.has(projectId)) continue;
            removed += await removeFolder(admin, `${workspaceId}/${projectId}`);
            folders++;
          }
        }
      }
    }
  } catch (err) {
    console.error("Removing orphaned files failed:", err);
  }
  return removed;
}

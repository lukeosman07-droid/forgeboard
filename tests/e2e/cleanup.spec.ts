import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { logIn, markOnboarded } from "./helpers";

// Deleted workspaces and projects take their uploaded files with them:
//   * deleting a project removes its files straight away, and leaves the
//     workspace's other projects alone;
//   * the daily job removes files left behind by workspaces and projects that
//     no longer exist, and nothing else.
// Needs a LOCAL Supabase (with Storage). The daily-job part also needs
// CRON_SECRET set for the app under test, like CI does.

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const cronSecret = process.env.CRON_SECRET ?? "";
const isLocal = /^https?:\/\/(127\.0\.0\.1|localhost)[:/]/.test(url);

test.skip(!isLocal || !serviceKey, "Needs a local Supabase: this test creates users and files.");

const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
const bucket = () => admin.storage.from("attachments");
const PASSWORD = "cleanup-password-123";
const user = { email: `e2e-cleanup-${Date.now()}@example.test`, id: "" };
let slug = "";
let workspaceId = "";
let doomed = "";
let kept = "";
const PDF = Buffer.from("%PDF-1.4\n%test\n");

async function put(path: string) {
  const { error } = await bucket().upload(path, PDF, { contentType: "application/pdf", upsert: true });
  if (error) throw new Error(`Couldn't upload ${path}: ${error.message}`);
}

async function exists(path: string) {
  const slash = path.lastIndexOf("/");
  const { data, error } = await bucket().list(path.slice(0, slash), { search: path.slice(slash + 1) });
  if (error) throw new Error(error.message);
  return (data ?? []).some((f) => f.name === path.slice(slash + 1));
}

test.beforeAll(async () => {
  const { data, error } = await admin.auth.admin.createUser({ email: user.email, password: PASSWORD, email_confirm: true, user_metadata: { full_name: "Cleo Cleanup" } });
  if (error || !data.user) throw new Error(`Couldn't create the test user: ${error?.message}`);
  user.id = data.user.id;
  await markOnboarded(admin, [user.id]);
  const { data: membership } = await admin.from("workspace_members").select("workspace_id, workspaces(slug)").eq("user_id", user.id).eq("role", "owner").single();
  workspaceId = membership!.workspace_id as string;
  slug = (membership!.workspaces as unknown as { slug: string }).slug;
  const projects = await admin
    .from("projects")
    .insert([
      { workspace_id: workspaceId, created_by: user.id, name: "Old Culvert" },
      { workspace_id: workspaceId, created_by: user.id, name: "New Culvert" },
    ])
    .select("id, name");
  if (projects.error) throw new Error(projects.error.message);
  doomed = projects.data.find((p) => p.name === "Old Culvert")!.id as string;
  kept = projects.data.find((p) => p.name === "New Culvert")!.id as string;
});

test.afterAll(async () => {
  if (!user.id) return;
  await admin.from("workspaces").delete().eq("id", workspaceId);
  await admin.auth.admin.deleteUser(user.id).catch(() => {});
  const { data } = await bucket().list(`${workspaceId}/${kept}`);
  if (data?.length) await bucket().remove(data.map((f) => `${workspaceId}/${kept}/${f.name}`));
});

test("deleting a project removes its files and keeps the others", async ({ page }) => {
  const doomedFile = `${workspaceId}/${doomed}/${randomUUID()}-drawing.pdf`;
  const keptFile = `${workspaceId}/${kept}/${randomUUID()}-drawing.pdf`;
  await put(doomedFile);
  await put(keptFile);

  await logIn(page, user.email, PASSWORD);
  await page.goto(`/w/${slug}/projects/${doomed}`);
  page.on("dialog", (dialog) => dialog.accept());
  await expect(async () => {
    await page.getByRole("button", { name: "Project options" }).click();
    await page.getByRole("button", { name: "Delete project" }).click({ timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
  await expect(page).toHaveURL(new RegExp(`/w/${slug}$`), { timeout: 20_000 });

  await expect.poll(() => exists(doomedFile), { timeout: 10_000 }).toBe(false);
  expect(await exists(keptFile)).toBe(true);
});

test("the daily job removes files of workspaces and projects that are gone", async ({ request }) => {
  test.skip(!cronSecret, "Set CRON_SECRET for the app under test to run the daily job.");
  const goneWorkspaceFile = `${randomUUID()}/${randomUUID()}/${randomUUID()}-memo.pdf`;
  const goneProjectFile = `${workspaceId}/${randomUUID()}/${randomUUID()}-memo.pdf`;
  const keptFile = `${workspaceId}/${kept}/${randomUUID()}-memo.pdf`;
  // Not named by an id, so the sweep must leave it alone.
  const otherFile = `not-a-workspace/${randomUUID()}-memo.pdf`;
  for (const path of [goneWorkspaceFile, goneProjectFile, keptFile, otherFile]) await put(path);

  const response = await request.get("/api/cron/daily", { headers: { authorization: `Bearer ${cronSecret}` } });
  expect(response.status()).toBe(200);
  expect((await response.json()).orphanedFiles).toBeGreaterThanOrEqual(2);

  expect(await exists(goneWorkspaceFile)).toBe(false);
  expect(await exists(goneProjectFile)).toBe(false);
  expect(await exists(keptFile)).toBe(true);
  expect(await exists(otherFile)).toBe(true);
  await bucket().remove([otherFile]);
});

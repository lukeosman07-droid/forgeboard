import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import { logIn, markOnboarded } from "./helpers";

// Phase 6 performance target (SPEC section 7): a project with 500 tasks is
// interactive in under 2 seconds. "Interactive" here means the view has drawn
// its tasks and a click on one opens its panel. Times are written to the test
// report, so CI shows them even when they pass.
// Needs a LOCAL Supabase: it creates a user and 500 tasks.

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const isLocal = /^https?:\/\/(127\.0\.0\.1|localhost)[:/]/.test(url);

test.skip(!isLocal || !serviceKey, "Needs a local Supabase: this test creates a user and 500 tasks.");

const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
const PASSWORD = "performance-password-123";
const user = { email: `e2e-perf-${Date.now()}@example.test`, id: "" };
let slug = "";
let projectId = "";
const TASKS = 500;
const TARGET_MS = 2000;

function day(offset: number) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
}

test.beforeAll(async () => {
  const { data, error } = await admin.auth.admin.createUser({ email: user.email, password: PASSWORD, email_confirm: true, user_metadata: { full_name: "Pat Performance" } });
  if (error || !data.user) throw new Error(`Couldn't create the test user: ${error?.message}`);
  user.id = data.user.id;
  await markOnboarded(admin, [user.id]);
  const { data: membership } = await admin.from("workspace_members").select("workspace_id, workspaces(slug)").eq("user_id", user.id).eq("role", "owner").single();
  const workspaceId = membership!.workspace_id as string;
  slug = (membership!.workspaces as unknown as { slug: string }).slug;

  const project = await admin.from("projects").insert({ workspace_id: workspaceId, created_by: user.id, name: "Big Interchange" }).select("id").single();
  if (project.error) throw new Error(project.error.message);
  projectId = project.data.id as string;

  const sections = await admin
    .from("sections")
    .insert(["Survey", "Design", "Permits", "Procurement", "Construction"].map((name, i) => ({ project_id: projectId, created_by: user.id, name, position: i + 1 })))
    .select("id");
  if (sections.error) throw new Error(sections.error.message);

  const statuses = ["open", "in_progress", "stuck", "done"];
  const priorities = ["low", "medium", "high", "urgent"];
  const rows = Array.from({ length: TASKS }, (_, i) => ({
    project_id: projectId,
    created_by: user.id,
    section_id: sections.data[i % 5].id as string,
    type: "action_item",
    title: `Task ${String(i + 1).padStart(3, "0")}: check drawing sheet C-${100 + i}`,
    assignee: ["Kim", "Lee", "Sam", "Ana", null][i % 5],
    priority: priorities[i % 4],
    status: statuses[i % 4],
    start_date: day((i % 60) - 20),
    due_date: day((i % 60) - 10 + (i % 7)),
    position: i + 1,
  }));
  const items = await admin.from("items").insert(rows);
  if (items.error) throw new Error(items.error.message);
});

test.afterAll(async () => {
  if (!user.id) return;
  const { data } = await admin.from("workspace_members").select("workspace_id").eq("user_id", user.id).eq("role", "owner");
  await admin.from("workspaces").delete().in("id", (data ?? []).map((w) => w.workspace_id));
  await admin.auth.admin.deleteUser(user.id).catch(() => {});
});

/** Opens a view and returns ms until its first task can be clicked open. */
async function timeToInteractive(page: Page, view: string, firstTask: () => ReturnType<Page["locator"]>) {
  const start = Date.now();
  await page.goto(`/w/${slug}/projects/${projectId}?view=${view}`);
  const drawer = page.getByRole("dialog", { name: "Task details" });
  // Click until the panel opens: a click before the page is interactive does
  // nothing. Once a click has landed, don't click again (the panel covers the list).
  const deadline = start + 20_000;
  while (!(await drawer.isVisible())) {
    if (Date.now() > deadline) throw new Error(`${view}: the task panel never opened`);
    await firstTask()
      .click({ timeout: 1_000 })
      .catch(() => {});
    await drawer.waitFor({ state: "visible", timeout: 300 }).catch(() => {});
  }
  const ms = Date.now() - start;
  await page.keyboard.press("Escape");
  return ms;
}

test(`a ${TASKS}-task project is interactive in under 2 seconds`, async ({ page }) => {
  await logIn(page, user.email, PASSWORD);
  // One visit first, so the server has compiled and cached what it can, as it would have in production.
  await page.goto(`/w/${slug}/projects/${projectId}?view=table`);
  await expect(page.getByRole("button", { name: /^Task 001/ })).toBeVisible({ timeout: 20_000 });

  const times: Record<string, number> = {};
  times.table = await timeToInteractive(page, "table", () => page.getByRole("button", { name: /^Task 001/ }));
  times.board = await timeToInteractive(page, "board", () => page.getByRole("button", { name: /^Task 001/ }).first());
  times.timeline = await timeToInteractive(page, "timeline", () => page.getByRole("button", { name: /^Task 001/ }).first());

  // Every task is on the page, none dropped.
  await page.goto(`/w/${slug}/projects/${projectId}?view=table`);
  await expect(page.getByRole("button", { name: /^Task 500/ })).toBeAttached({ timeout: 20_000 });

  for (const [view, ms] of Object.entries(times)) test.info().annotations.push({ type: "time to interactive", description: `${view}: ${ms} ms` });
  console.log("Time to interactive, 500 tasks:", JSON.stringify(times));
  for (const [view, ms] of Object.entries(times)) expect(ms, `${view} view`).toBeLessThan(TARGET_MS);
});

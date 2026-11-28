import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { hasDemoLogin, logIn, workspaceBase } from "./helpers";

// Phase 6 accessibility and small-screen pass. Every page here must have no
// serious or critical axe violations (WCAG 2.1 A and AA rules), and at 360 px
// wide the page itself must not scroll sideways. Wide tables may scroll inside
// their own box; the page must not.

async function expectAccessible(page: Page, name: string) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const bad = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  const report = bad.map((v) => `${v.id} (${v.impact}): ${v.help}\n${v.nodes.slice(0, 5).map((n) => `    ${n.target.join(" ")}`).join("\n")}`);
  // Soft, so one run lists every page's problems instead of stopping at the first.
  expect.soft(report, `${name}: axe violations`).toEqual([]);
}

async function expectNoSidewaysScroll(page: Page, name: string) {
  const { overflow, culprits } = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    // The deepest elements that stick out past the screen, outside any box that scrolls on its own.
    const scrolls = (el: Element | null): boolean => {
      for (let p = el?.parentElement; p; p = p.parentElement) {
        const o = getComputedStyle(p).overflowX;
        if (o === "auto" || o === "scroll" || o === "hidden" || o === "clip") return true;
      }
      return false;
    };
    // A positioned element can escape a scroll box that isn't its containing block, so list those too.
    const escapes = (el: Element) => ["absolute", "fixed"].includes(getComputedStyle(el).position);
    const wide = [...document.body.querySelectorAll("*")].filter((el) => el.getBoundingClientRect().right > width + 1 && (!scrolls(el) || escapes(el)));
    const leaves = wide.filter((el) => !wide.some((other) => other !== el && el.contains(other)));
    const describe = (el: Element) =>
      `<${el.tagName.toLowerCase()} class="${(el.getAttribute("class") ?? "").slice(0, 90)}"> right=${Math.round(el.getBoundingClientRect().right)} "${(el.textContent ?? "").trim().slice(0, 40)}"`;
    return { overflow: document.documentElement.scrollWidth - width, culprits: leaves.slice(0, 6).map(describe) };
  });
  expect.soft(overflow, `${name}: page is ${overflow}px wider than a 360px screen. Sticking out:\n${culprits.join("\n")}`).toBeLessThanOrEqual(0);
}

/** Scrolls through the page so on-scroll animations finish before axe checks contrast. */
async function revealEverything(page: Page) {
  // The landing page arms its scroll animations once the page is interactive.
  await page.waitForLoadState("networkidle");
  await page.evaluate(async () => {
    document.documentElement.style.scrollBehavior = "auto";
    for (let y = 0; y < document.body.scrollHeight; y += 400) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 40));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"), null, { timeout: 5000 });
  await page.waitForTimeout(1800);
}

const PUBLIC = ["/", "/pricing", "/help", "/help/rfi-log", "/security", "/contact", "/terms", "/login", "/signup", "/forgot-password"];

test.describe("public pages", () => {
  for (const path of PUBLIC) {
    test(`${path} passes axe`, async ({ page }) => {
      await page.goto(path);
      await revealEverything(page);
      await expectAccessible(page, path);
    });

    test(`${path} fits a 360px screen`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 740 });
      await page.goto(path);
      await revealEverything(page);
      await expectNoSidewaysScroll(page, path);
    });
  }
});

test.describe("app pages", () => {
  test.skip(!hasDemoLogin, "Set DEMO_PASSWORD (and run `npm run seed:demo`) to run the signed-in tests.");

  const VIEWS = ["overview", "table", "board", "calendar", "timeline", "log", "rfis", "submittals", "reviews", "notes"];
  const PAGES = ["", "/my-work", "/inbox", "/workload", "/ask", "/members", "/billing", "/settings"];

  async function projectUrl(page: Page) {
    const href = await page.getByRole("link", { name: "Pump Station Retrofit" }).first().getAttribute("href");
    if (!href) throw new Error("No link to the demo project");
    return href;
  }

  for (const width of [1280, 360]) {
    test(`workspace pages pass axe at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 360 ? 740 : 800 });
      await logIn(page);
      const base = workspaceBase(page);
      for (const path of PAGES) {
        await page.goto(`${base}${path}`);
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
        await expectAccessible(page, `${path || "/"} at ${width}px`);
        if (width === 360) await expectNoSidewaysScroll(page, path || "/");
      }
    });

    test(`every project view passes axe at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 360 ? 740 : 800 });
      await logIn(page);
      const project = await projectUrl(page);
      for (const view of VIEWS) {
        await page.goto(`${project}?view=${view}`);
        await expect(page.getByRole("tabpanel")).not.toBeEmpty();
        await expectAccessible(page, `project ${view} at ${width}px`);
        if (width === 360) await expectNoSidewaysScroll(page, `project ${view}`);
      }
    });
  }

  test("the help menu lists the help articles", async ({ page }) => {
    await logIn(page);
    await page.getByRole("button", { name: "Help" }).click();
    const menu = page.getByRole("navigation", { name: "Help articles" });
    await expect(menu.getByRole("link")).toHaveCount(12);
    await expectAccessible(page, "help menu");
    await expect(menu.getByRole("link", { name: "Keep an RFI log" })).toHaveAttribute("href", "/help/rfi-log");
  });
});

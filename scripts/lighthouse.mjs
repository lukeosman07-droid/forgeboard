#!/usr/bin/env node
// Lighthouse scores, using Playwright's Chromium (Lighthouse's own Chrome
// launcher doesn't start on some Windows setups).
//
//   npm run build && npm run start -- --port 3100
//   node scripts/lighthouse.mjs http://localhost:3100 / /pricing /help
//
// Add --project to also score the demo project's page, signed in as
// DEMO_EMAIL / DEMO_PASSWORD. CI does this against its own local database;
// don't point it at the live site.
//
// Prints performance, accessibility, best practices and SEO for each page, on
// Lighthouse's mobile setting (slow 4G and a mid-range phone) and on desktop.
// Exits 1 if performance or accessibility is under 90.

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import lighthouse from "lighthouse";
import desktopConfig from "lighthouse/core/config/desktop-config.js";

const args = process.argv.slice(2);
const withProject = args.includes("--project");
const [base = "http://localhost:3100", ...paths] = args.filter((a) => a !== "--project");
const pages = paths.length ? paths : ["/", "/pricing", "/help"];
const PORT = 9333;
const MIN = 90;

const profile = mkdtempSync(join(tmpdir(), "lighthouse-"));
const context = await chromium.launchPersistentContext(profile, { headless: true, args: [`--remote-debugging-port=${PORT}`] });

let failed = false;
try {
  if (withProject) pages.push(await signInAndFindProject());
  for (const path of pages) {
    for (const [mode, config] of [["mobile", undefined], ["desktop", desktopConfig]]) {
      const result = await lighthouse(
        `${base.replace(/\/+$/, "")}${path}`,
        // Keep cookies, so a signed-in page stays signed in.
        { port: PORT, output: "json", logLevel: "error", disableStorageReset: true, onlyCategories: ["performance", "accessibility", "best-practices", "seo"] },
        config,
      );
      const scores = Object.fromEntries(Object.values(result.lhr.categories).map((c) => [c.id, Math.round((c.score ?? 0) * 100)]));
      const ok = scores.performance >= MIN && scores.accessibility >= MIN;
      if (!ok) failed = true;
      const audits = result.lhr.audits;
      console.log(
        `${ok ? "PASS" : "FAIL"}  ${path.padEnd(12)} ${mode.padEnd(8)} performance ${scores.performance}  accessibility ${scores.accessibility}  best practices ${scores["best-practices"]}  SEO ${scores.seo}` +
          `   (LCP ${audits["largest-contentful-paint"].displayValue}, TBT ${audits["total-blocking-time"].displayValue}, CLS ${audits["cumulative-layout-shift"].displayValue})`,
      );
      if (!ok) {
        const weak = Object.values(audits)
          .filter((a) => a.score !== null && a.score < 0.9 && a.scoreDisplayMode !== "informative" && a.scoreDisplayMode !== "notApplicable")
          .slice(0, 8)
          .map((a) => `      - ${a.title}${a.displayValue ? `: ${a.displayValue}` : ""}`);
        console.log(weak.join("\n"));
      }
    }
  }
} finally {
  await context.close().catch(() => {});
  rmSync(profile, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);

/** Logs in as the demo account and returns the path of its Pump Station project. */
async function signInAndFindProject() {
  const { DEMO_EMAIL: email = "demo@demo.com", DEMO_PASSWORD: password } = process.env;
  if (!password) throw new Error("--project needs DEMO_PASSWORD");
  const page = await context.newPage();
  await page.goto(`${base}/login`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL(/\/w\/[a-z0-9-]+$/);
  const href = await page.getByRole("link", { name: "Pump Station Retrofit" }).first().getAttribute("href");
  await page.close();
  if (!href) throw new Error("No link to the demo project");
  return href;
}

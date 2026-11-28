#!/usr/bin/env node
// Saves a copy of every table in the database (and the list of sign-in
// accounts, without passwords) to one JSON file in backups/, which git
// ignores. Read-only: it changes nothing in the database.
//
//   node scripts/backup.mjs [label]
//
// Uses NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from .env.local.
// Run it before every migration. The file holds customer data: keep it off
// GitHub, out of chat and off shared drives. Uploaded files (Storage) are not
// included; see docs/RUNBOOK.md.

import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";

try {
  process.loadEnvFile(".env.local");
} catch {
  // Use the variables already set.
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (in .env.local).");
  process.exit(1);
}
const label = (process.argv[2] ?? "manual").replace(/[^a-z0-9-]/gi, "-");
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

// The API describes every table and view it serves; keep the tables.
const spec = await fetch(`${url}/rest/v1/`, { headers: { apikey: key, authorization: `Bearer ${key}`, accept: "application/openapi+json" } }).then((r) => r.json());
const names = Object.keys(spec.definitions ?? {}).sort();
if (names.length === 0) {
  console.error("Couldn't list the tables. Is the service role key right?");
  process.exit(1);
}

const out = { taken_at: new Date().toISOString(), source: new URL(url).host, tables: {}, auth_users: [] };
for (const name of names) {
  const rows = [];
  let failed = null;
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from(name).select("*").range(from, from + 999);
    if (error) {
      failed = error.message;
      break;
    }
    rows.push(...data);
    if (data.length < 1000) break;
  }
  // Views that can't be read without a signed-in user are skipped, not fatal.
  if (failed) {
    console.log(`skipped ${name}: ${failed}`);
    continue;
  }
  out.tables[name] = rows;
  console.log(`${name}: ${rows.length}`);
}

for (let page = 1; ; page++) {
  const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
  if (error) throw error;
  out.auth_users.push(
    ...data.users.map((u) => ({ id: u.id, email: u.email, created_at: u.created_at, email_confirmed_at: u.email_confirmed_at, user_metadata: u.user_metadata })),
  );
  if (data.users.length < 1000) break;
}
console.log(`auth users: ${out.auth_users.length}`);

fs.mkdirSync("backups", { recursive: true });
const file = `backups/${label}-${out.taken_at.replace(/[:.]/g, "-")}.json`;
fs.writeFileSync(file, JSON.stringify(out, null, 1));
console.log(`saved ${file}`);

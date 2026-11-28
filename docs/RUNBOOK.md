# Runbook

What to do when something has to be done to the live site. Each section is a checklist: follow it top to bottom.

**Where things live**

| What | Where |
| --- | --- |
| Code | GitHub, `main` branch. Every push to `main` deploys. |
| Hosting | Vercel project `forgeboard` → https://forgeboard-two.vercel.app |
| Database, sign-in, files | Supabase (Postgres, Auth, the private `attachments` Storage bucket) |
| Payments | Stripe (test mode until launch) |
| AI | Anthropic API |
| Email | Resend |
| Errors | Sentry, once `NEXT_PUBLIC_SENTRY_DSN` is set |
| Daily job | `/api/cron/daily`, run by Vercel at 13:00 UTC (`vercel.json`) |

Secrets are only in Vercel → Settings → Environment Variables and in your local `.env.local`. Never in git, chat, tickets or screenshots.

---

## 1. Deploy

**Code only (no database change)**

1. Work on a branch named `phase-*` or open a pull request. CI runs lint, types, unit tests, database tests, the build, browser tests, the load test and Lighthouse.
2. When CI is green, merge into `main` and push. Vercel builds and deploys in about two minutes.
3. Open the live site, sign in and click through the part you changed. Check the browser console for errors.

**With a database migration** (a new file in `supabase/migrations/`)

The old code can break once the migration runs, so the migration and the deploy go back to back.

1. Wait for CI to pass on the branch. CI applies every migration to a fresh database, so the SQL is tested.
2. Back up the live database: `node scripts/backup.mjs pre-<change>`. It writes `backups/<label>-<time>.json` (git-ignored; it holds customer data).
3. Check that the migration you'll run is byte for byte the one CI tested: compare its SHA-256 (`certutil -hashfile <file> SHA256` on Windows, `shasum -a 256 <file>` elsewhere) with the same file on GitHub.
4. Supabase → SQL Editor → new query. Paste the migration between `begin;` and `commit;` and run it. If it errors, nothing is applied; fix it on the branch and start again.
5. Straight away, merge the branch into `main` and push.
6. Check the live site as above, plus whatever the migration changed.

---

## 2. Roll back

**A bad deploy (code)**

1. Vercel → Project → Deployments. Find the last deployment that worked, open its menu and choose **Instant Rollback** (or **Promote to Production**). The site switches in seconds; nothing rebuilds.
2. Then fix forward: `git revert <bad commit>` on `main` and push, so the next deploy doesn't bring the problem back. Until you push a fix, new pushes to `main` will replace the rollback.

**A bad migration**

There are no automatic "down" migrations.

1. If the app is broken, first roll back the code (above) only if the old code still works with the new schema. If it doesn't, leave the new code live and fix forward.
2. Write the reverse SQL by hand (drop what was added, restore what was changed), test it on a local Supabase (`npx supabase start`, which needs Docker), then run it in the SQL Editor inside `begin; … commit;`.
3. If data was lost, restore it from the backup taken before the migration (section 3).

---

## 3. Restore from a backup

**Kinds of backup**

- **Supabase's own backups.** On the free plan there are none you can restore yourself. A paid plan adds daily backups, and point-in-time recovery as an add-on. Moving to a paid plan with point-in-time recovery is on the launch checklist (SPEC section 10). With it: Supabase → Database → Backups → pick a time → Restore. This replaces the whole database.
- **`scripts/backup.mjs` files.** A JSON copy of every table and the account list, taken before each migration. Use it to recover particular rows, such as a workspace someone deleted by mistake.

**Restoring rows from a JSON backup**

1. Find the rows: open the file and look under `tables.<table name>`. A workspace's data is every row with its `workspace_id`.
2. Re-insert parents before children: `workspaces`, `workspace_members`, `projects`, `sections`, `documents`, `items`, `subtasks`, `item_comments`, then the rest. Use the SQL Editor (`insert … select * from json_populate_recordset(null::public.<table>, '<json array>')`) inside `begin; … commit;`, so a failure undoes everything.
3. Triggers run on insert: some fields (such as `workspace_id` and RFI numbers) are set by the database, and new activity rows and notifications may be created. Check the restored workspace in the app before telling the customer it's back.
4. Sign-in accounts can't be restored from the file (passwords aren't in it). A deleted person signs up again with the same email and is re-added to the workspace.

**Uploaded files are not in any of these backups.** They're in the Storage bucket `attachments`. Supabase doesn't back up Storage. Until there's a separate copy, a deleted file is gone, and so are the files of a deleted workspace or project: restoring its rows brings back the file list, but the files themselves won't open.

Practise a restore once on a local database before the first paying customer, and time it (launch checklist).

---

## 4. Rotate keys

Rotate a key straight away if it may have leaked (pasted somewhere, committed, on a lost laptop), when someone with access leaves, and once before launch.

General steps for each key:

1. Create the new key in the provider's dashboard.
2. Vercel → Settings → Environment Variables: replace the value (Production and Preview). Also update `.env.local`.
3. Redeploy: Vercel → Deployments → latest → Redeploy. Environment changes don't apply to a running deployment.
4. Check the feature that uses it on the live site.
5. Revoke the old key in the provider's dashboard.

| Variable | Where to make a new one | Notes |
| --- | --- | --- |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API (API keys) | Full database access; the most sensitive key. If it leaked, also check `activity` and the Auth logs for anything unusual. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Same page | Public by design (it's in the browser). Row Level Security is what protects data. |
| Database password | Supabase → Project Settings → Database | Only used for direct connections, not by the app. |
| `STRIPE_SECRET_KEY` | Stripe → Developers → API keys → Roll key | Stripe lets the old key keep working for a set time while you switch. |
| `STRIPE_WEBHOOK_SECRET` | Stripe → Developers → Webhooks → the endpoint → Roll secret | Webhooks fail until Vercel has the new value; Stripe retries them for up to 3 days. |
| `ANTHROPIC_API_KEY` | Anthropic Console → API keys | Also check the console's usage page and spending limit. |
| `RESEND_API_KEY` | Resend → API keys | |
| `CRON_SECRET` | Make one: `openssl rand -hex 32` | Vercel sends it to the daily job automatically. |
| `INBOUND_EMAIL_SECRET` | Make one the same way | Update the email worker at the same time (docs/INBOUND_EMAIL.md). |
| `DEMO_PASSWORD` | Supabase → Authentication → Users → demo account → reset password | Then update Vercel and `.env.local` (CI uses its own throwaway demo password). The current demo password is in old git history and the class submission, so rotate it before launch. |

---

## 5. Handle a Stripe dispute

A dispute (chargeback) is a customer's bank reversing a payment. Stripe takes the amount plus a dispute fee straight away and emails you.

1. Stripe → Payments → Disputes. Note the reason and the **respond by** date. Missing it loses the dispute automatically.
2. Find the workspace: the dispute's customer has a Stripe customer ID. In Supabase, `select id, name, slug from workspaces where stripe_customer_id = '<cus_…>';`
3. Decide:
   - **Real mistake or unhappy customer:** contact the owner first. You can accept the dispute in Stripe, or refund and ask them to withdraw it.
   - **Fraud (a stolen card):** accept the dispute. In Stripe, cancel the subscription right away. The workspace becomes read-only on its own when Stripe reports the subscription canceled.
   - **You believe the charge was fair:** submit evidence in Stripe: the invoice, the Terms of Service they accepted, when they signed up, and signs they used the product (from `activity`: logins, tasks created). Keep it factual and under the page limit.
4. Forgeboard doesn't react to dispute events. Nothing in the workspace changes until the subscription itself changes. A won dispute needs no action; a lost one leaves the subscription as it is unless you cancel it.
5. Write down what happened and the outcome.

---

## 6. Delete a customer's data on request

Customers can delete their own data: the owner deletes the workspace (Settings → delete, typing its name), and each person deletes their account (Settings → Delete account). Use this section when someone asks you to do it, for example by email under a privacy law.

1. **Check it's really them.** Reply only to the email address on the account, and ask them to confirm from it. Don't act on a request from a different address.
2. **Agree what to delete:** their account only, or the whole workspace. A workspace belongs to its owner, so only the owner can ask for a whole workspace to be deleted.
3. **Offer them a copy first.** Settings → Export workspace (ZIP of CSV files), or send them the ZIP yourself.
4. **Cancel billing.** If the workspace has a live subscription, cancel it in Stripe (Customers → the customer → Cancel subscription, immediately). The database refuses to delete a workspace with a live subscription.
5. **Delete the workspace** (when that's the request), in the Supabase SQL Editor:
   ```sql
   begin;
   select id, name, slug from public.workspaces where slug = '<slug>';  -- check it's the right one
   delete from public.workspaces where id = '<workspace id>';
   commit;
   ```
   This removes its projects, tasks, comments, documents, registers, members and activity.
6. **Check its files are gone.** Deleting a workspace or project through the app removes its uploaded files straight away. Deleting it in the SQL Editor doesn't, but the daily job removes them within a day. To do it now: Supabase → Storage → `attachments` → the folder named with the workspace ID (a project is a folder named with its ID inside that) → select all → Delete.
7. **Delete the account** (when asked): Supabase → Authentication → Users → find the email → Delete user. Their past actions in other workspaces stay, showing as "Former member".
8. **Elsewhere:**
   - Stripe: Customers → the customer → Delete customer. Stripe keeps payment records it's legally required to keep.
   - Resend: emails sent to them stay in Resend's logs for its retention period.
   - Sentry: errors are tagged with the user ID only, not their name or email.
   - Backups: older `backups/*.json` files still hold their data. Delete those files, or record that they'll be deleted on your backup schedule.
9. **Reply** to confirm what was deleted and when, and keep a note of the request (date, who, what, when done). Don't keep a copy of their data.

---

## 7. Other routine checks

- **The daily job.** Vercel → Project → Logs, filtered to `/api/cron/daily`, once a week. It returns counts of emails sent, digests, trial warnings, weekly reports, stale uploads removed and `orphanedFiles` (files of deleted workspaces and projects removed). It only removes a folder whose workspace or project the database confirms is gone, and at most 200 folders a run.
- **AI spend.** Anthropic Console → Usage. Keep the monthly spending limit set (launch checklist).
- **Load test and Lighthouse** run in CI on every push. To run them yourself against a local production build, see the top of `scripts/load-test.mjs` and `scripts/lighthouse.mjs`. Don't load test the live site.

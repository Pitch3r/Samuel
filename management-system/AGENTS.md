<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Primeresearch Management System rules

- All database (MySQL/MariaDB on Hostinger) and file access goes through `src/lib/data/*` and `src/lib/storage.ts` on the server, which enforce permissions with the viewer. Browsers never reach the database or the file folder directly.
- Pages call `requireUser()` or `requireAdmin()` first; server actions call them before any `try`, then validate with `parseForm` and return `actionError(error)` on failure.
- Office access checks live in `src/lib/auth/session.ts` (every request) and `src/lib/auth/sign-in.ts` (sign-in). The administrator is never restricted.
- Records are JSON documents in a `doc` column with lookup fields copied into indexed columns (`src/lib/data/db.ts`, `src/lib/data/core.ts`). Tables are created on first use. Note the website's root `.gitignore` ignores `data/` folders; `management-system/.gitignore` re-includes `src/lib/data/`, so keep that rule.
- Hosting is Hostinger Node.js (Business plan): build with webpack (`npm run build`), keep uploads in `STORAGE_DIR` outside the app folder, keep `src/instrumentation.ts` (private socket fix), and never import `next.config.ts` from other files.
- House style: British English, sentence case, no em or en dashes (`npm run check:copy`). Brand: navy leads, blue and slate support, at most one gold accent, teal only in data.
- Run `npm run verify` before committing; `npm run test:e2e` (needs a local MySQL or MariaDB, see README) for the browser suite.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

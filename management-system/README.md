# Primeresearch Management System

A private, cloud-based system for **Primeresearch Consultants** to run and track its corporate and academic research work. It runs on the firm's Hostinger Business plan at **https://staff.primeresearchconsultants.co.zm**, beside the website at https://www.primeresearchconsultants.co.zm, and keeps its records in a MySQL database on the same account. Use it to record assignments, track progress, measure performance, report, and keep an attendance record, with an administrator dashboard and office-only sign-in for employees.

*Every decision deserves evidence.* This app uses the same brand colours, fonts and logo as the Primeresearch website.

## Contents

1. [What it does](#1-what-it-does)
2. [How it is hosted](#2-how-it-is-hosted)
3. [Put it online on Hostinger](#3-put-it-online-on-hostinger)
4. [First day: create your account, your staff and the office computers](#4-first-day-accounts-and-office-computers)
5. [How office-only sign-in works](#5-how-office-only-sign-in-works)
6. [Everyday use](#6-everyday-use)
7. [Run it on your own computer (with test data)](#7-run-it-on-your-own-computer)
8. [Security, privacy and limits](#8-security-privacy-and-limits)
9. [Settings reference](#9-settings-reference)
10. [For developers](#10-for-developers)

---

## 1. What it does

**Two kinds of account**

| | Administrator (you) | Employee |
| --- | --- | --- |
| Sign in from | Anywhere | Only from the office (see section 5) |
| Assignments | Create, edit, assign, approve, rate, set fees and payments, delete | See and work on their own: start, update progress, tick milestones, comment, upload files, submit for review |
| Time and reports | See everyone's, review and rate work reports | Log their own hours, submit daily, weekly or monthly reports |
| Performance | Scorecards and comparison for the whole team | Their own scorecard |
| Attendance | Register for the whole team | Their own record |
| Clients, team, reports and analytics, office access, settings | Full control | No access |

**Features**

- **Dashboard.** For the administrator: key figures with trends (active, due soon, overdue, completed, on-time delivery, hours, revenue, unpaid fees), delivery and workload charts, work by category, team hours, a card per employee with their performance score and today's attendance, the review queue, upcoming deadlines, security alerts, announcements and recent activity. Employees get their own version: their work, deadlines, hours against target, score, feedback and reminders.
- **Assignments.** Every piece of work has a reference (for example `PR-2026-0042`) and is categorised by **track** (corporate research or academic research), **service category** (seeded from the Primeresearch service lines, such as market research, monitoring and evaluation, statistical analysis, or proposal and ethics support), academic level, client, priority and tags. It also holds milestones, a progress meter, a full activity timeline, comments, files stored privately on the server, logged hours, fees and payment status. Each assignment moves through a clear workflow: *Not started, In progress, Under review, Needs revision, On hold, Completed, Cancelled*. View assignments as a filterable table or a board.
- **Progress tracking.** Progress follows milestones automatically. Employees post progress notes. Every change is recorded with who and when.
- **Review and quality.** Employees submit work for review. The administrator approves it with a 1 to 5 quality rating or sends it back with notes.
- **Timesheet.** Employees log hours by day against their assignments, with weekly totals measured against their target.
- **Work reports.** Daily, weekly or monthly reports (summary, accomplishments, challenges, next steps). The administrator replies with feedback and a rating.
- **Performance.** A score from 0 to 100 for each employee over any period. It combines on-time delivery (35%), quality ratings (30%), output against their monthly target (20%) and work-report coverage (15%). Any part with no data yet is left out and the rest are re-weighted.
- **Attendance.** Recorded automatically when employees sign in at the office and while they work: first sign-in, last seen, sign-out, computer used.
- **Reports and analytics.** A printable management report for any period (also saves as PDF), plus CSV exports of assignments, time, reports, attendance and performance.
- **Clients.** Records of corporate and academic clients with their assignments, fees and balances.
- **Team.** You create every login and set every password. Each employee has a full profile: job title, staff number, contact details, qualifications, specialisations, emergency contact and targets. You can also reset passwords, suspend accounts and sign people out.
- **Notifications and calendar.** In-app notifications (new assignment, review decisions, comments, feedback, new computer requests) and a deadline calendar.
- **Audit trail.** Every important action is logged with who did it and when.

## 2. How it is hosted

Everything runs on the firm's own Hostinger Business plan, so there is no extra bill:

- **The app** is a Node.js website, `staff.primeresearchconsultants.co.zm`, built from the `management-system` folder of this repository (Next.js, Node.js 22, webpack build).
- **Records** live in a MySQL database on the same Hostinger account. The app creates its tables by itself the first time it starts. Hostinger's daily backups include the database.
- **Files** (assignment files and profile photos) live in a private folder on the account, outside the app's folder, set by `STORAGE_DIR`. They are only ever served through the app, after its permission checks.
- **Passwords** are stored as salted scrypt hashes in the database, never in plain text.
- The website at www.primeresearchconsultants.co.zm links to the system ("Staff login" in its footer), and the system links back to the website.

**This installation** went live on 31 December 2026 on hosting account `u327167341`. Its database is `u327167341_prms` (user `u327167341_prms`, 3 GB limit), its files are kept in `/home/u327167341/domains/staff.primeresearchconsultants.co.zm/storage`, and the settings in section 3 are already set. Each build runs from `domains/staff.primeresearchconsultants.co.zm/hbuilds/versions/`, which Hostinger replaces on every deployment, so never point `STORAGE_DIR` there.

## 3. Put it online on Hostinger

1. **Database.** In hPanel open *Websites > staff.primeresearchconsultants.co.zm > Databases > Management* and create a MySQL database and user (for example `u327167341_prms`). Keep the password.
2. **Settings.** Under *Advanced > Node.js*, set the environment variables (see section 9):
   - `DATABASE_URL` = `mysql://<user>:<password>@127.0.0.1:3306/<database>` (use `127.0.0.1`, not `localhost`)
   - `STORAGE_DIR` = `/home/<account>/domains/staff.primeresearchconsultants.co.zm/storage`
   - `SESSION_SECRET` = a random value of 32+ characters (`node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`)
   - `SETUP_KEY` = a 12+ character phrase you will type once at `/setup`
   - `CLIENT_IP_SOURCE` = `x-forwarded-for:1`

   Hostinger's settings API replaces the whole set at once, so once passwords have been typed in hPanel, change single settings there.
3. **Deploy.** GitHub is not connected in Hostinger, so updates are uploaded: package the pushed commit's `management-system` folder (`git archive HEAD:management-system`), upload the zip to the site, and build it as a Node.js app with *app type* Next.js, Node.js 22, build script `build` and output directory `.next`. Put the commit in the build message. Connect GitHub under *Advanced > Git* instead if you want every push to go live by itself (root directory `management-system`).
4. **HTTPS** is switched on by Hostinger for the subdomain; the DNS is already managed in Hostinger.

> **Other hosting.** Any Node.js 22 host with MySQL 8 or MariaDB 10.6+ works. Set the same variables, and set `CLIENT_IP_SOURCE` to match your proxy (section 9).

## 4. First day: accounts and office computers

1. **Create your administrator account.** Open `https://staff.primeresearchconsultants.co.zm/setup`, enter the setup key from section 3, your name, email and a strong password. This page only works while no administrator exists. (Developers can use `npm run create-admin -- --email you@example.com --name "Your Name"` instead.)
2. **Add your two employees.** Sign in, open **Team > Add employee**, and enter each person's name, email, a starting password (the *Generate* button makes a strong one), job title, staff number and other details. Give each person their email and password.
3. **Choose how office computers are recognised** under **Office access**:
   - *Lock each employee to the computer they first sign in on* (default). Sit with each employee at their office computer and sign in with their details once. From then on, that account only works on that computer. If you sign in for them, enter the details yourself on the office computer.
   - *Only computers the administrator has approved.* On each office computer, sign in as the administrator, open **Office access** and click **Register this computer** (for example "Office PC 1", optionally limited to one employee). If an employee tries another computer, you get a notification to approve or block it.
4. **Lock it to the office network (recommended).** While at the office, open **Office access**. The page shows the *detected address of this computer*. Click **Add this address**, switch on **Office network** and save. Employees can then only sign in, and stay signed in, while connected to the office internet.
5. **Test it.** On a phone using mobile data, try an employee login. It should be refused with "You can only sign in from the Primeresearch office network."

Optional extra checks on the same page: **office hours** (for example Monday to Friday, 07:30 to 18:00) and **office location** (the browser shares its location at sign-in). Use location only if your office computers report an accurate position; desktop computers often do not.

## 5. How office-only sign-in works

When an employee signs in, the system checks, in order:

1. **Password**, checked against its salted hash in the database.
2. **Account status.** Suspended accounts are refused.
3. **Office network** (if on). The visitor's internet address must match one you listed.
4. **Office hours** (if on).
5. **Office location** (if on). The browser must share a position inside the office radius.
6. **Computer** (if on). Every browser gets a private, signed computer ID the first time it opens the system. The ID must belong to an approved office computer that this employee may use. The system records the computer's details (browser, operating system, screen, time zone, last address and last user), which you see under **Office access > Computers**.

The network, hours and computer checks run again **on every page** the employee opens, not just at sign-in. Leaving the office network, or copying the session to another computer, ends the session. Every attempt, successful or refused, is listed with its reason under **Office access > Sign-in attempts**, and refused computers raise a notification.

The administrator account is never restricted, so you can manage the system from anywhere.

**If something changes**

- *New or replaced office computer, or a browser that was reset:* in *Team > (employee) > Security* click **Unlock computer binding** (first-sign-in mode), or approve the new computer under *Office access* (registered mode).
- *The office internet address changes* (some providers change it occasionally): employees will be refused with the network message. At the office, open *Office access* and add the new detected address.
- *Someone leaves:* suspend their account (they are signed out at once). If you later delete it, their name stays on past work, time and reports, and they are taken off any open assignments (you are told if one is left with nobody assigned). A suspended or deleted login is answered like a wrong password, so nobody can use the sign-in page to find out which accounts exist.
- *Computer blocked by mistake:* unblock it under *Office access > Computers*. Blocking never frees an employee's computer slot; use **Unlock computer binding** for that.

## 6. Everyday use

**Employees**: sign in at the office; the dashboard shows what is due. Open an assignment to start work, update progress, tick milestones, upload drafts and deliverables, and **Submit for review** when done. Log hours in **Timesheet** daily and send a **Work report** at the end of each week.

**Administrator**: create assignments (choose the track and category, assign people, set the due date, fee and milestones), keep an eye on the dashboard, approve or return work under review with a quality rating, give feedback on work reports, and use **Reports and analytics** for the monthly management report (print or save as PDF, or export CSV).

## 7. Run it on your own computer

You need Node.js 22 and MySQL 8 or MariaDB 10.6+ on your computer (or a database you can reach).

```bash
cd management-system
npm install
# Create a database and user, then put its address in .env.local:
#   DATABASE_URL=mysql://prms:password@127.0.0.1:3306/prms
#   SETUP_KEY=local-setup-key-123
npm run seed:demo -- --wipe prms   # demo data; WIPES the named local database first
npm run dev                  # the app at http://localhost:3000
```

Demo logins (password `Prime2026!demo`): `admin@primeresearch.test`, `chanda@primeresearch.test`, `mutale@primeresearch.test`. The seed script wipes the database first, so it refuses to run unless `DATABASE_URL` points at your own computer, you repeat the database name after `--wipe`, and every existing account is a demo account.

## 8. Security, privacy and limits

- All reads and writes go through the app's server after the session and office checks. Browsers never reach the database or the file folder.
- Passwords are stored only as salted scrypt hashes. Sessions are server records, so you can end them (on suspension, password reset or from Office access). Session cookies are signed, `HttpOnly`, and expire after the configured hours.
- Hostinger runs the app on a private socket. After a form action Next.js would otherwise ask itself for the next page on a local port that, on a shared server, could belong to someone else, passing the session cookie along. `src/instrumentation.ts` stops that, and `tests/e2e/private-socket.spec.ts` checks it (the website uses the same fix).
- Sign-in attempts are rate limited per email and address, so someone elsewhere cannot lock your account out. Every action is written to the audit log.
- Completed and cancelled work is read-only for employees (no file changes or time entries) until you reopen it, and files cannot be swapped while work is under review.
- Files are only served to the administrator and the people assigned to that assignment.
- **Limits, plainly stated.** The computer check relies on a signed browser cookie. A determined person with access to an office computer could copy its browser profile to another machine. The office network check stops that copy working outside the office. Turn on both checks for the strongest protection. The network check depends on the hosting platform reporting the visitor's real address: confirm under *Office access* that the detected address matches your office's public address (search "what is my IP" on an office computer). Location checks depend on the browser and can be imprecise on desktops.
- Personal data stays in the firm's own Hostinger account. Handle it in line with Zambia's Data Protection Act No. 3 of 2021 (for example: tell staff what is recorded, including attendance, and keep it only as long as needed).

## 9. Settings reference

| Variable | Purpose |
| --- | --- |
| `SESSION_SECRET` | Required in production. Random, 32+ characters. Signs session and computer cookies. Changing it signs everyone out and resets every computer ID. |
| `SETUP_KEY` | 12+ characters. Needed only to create the first administrator at `/setup`. |
| `DATABASE_URL` | `mysql://user:password@127.0.0.1:3306/database`. Alternatively `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`. |
| `STORAGE_DIR` | Folder for uploaded files, outside the app folder (every deployment replaces that folder). |
| `CLIENT_IP_SOURCE` | How to read the visitor's address. `x-forwarded-for:1` (default) takes the last address in `X-Forwarded-For`, which is right on Hostinger (its proxy adds the visitor last) and behind nginx or Caddy. On Vercel use `auto`. Behind Cloudflare, use `cf-connecting-ip`. Never point it at a header visitors can set themselves. When the address cannot be read it shows as "unknown" and the office network rule refuses everyone. |

## 10. For developers

Next.js 16 (App Router, server actions, `proxy.ts`), React 19, TypeScript, Tailwind CSS 4, MySQL/MariaDB through `mysql2`, zod.

```bash
npm run verify       # dash check, lint, typecheck, unit tests
npm run build        # production build
npm run test:e2e     # browser tests: seeds a local test database (E2E_DATABASE_URL, default prms_test), builds and serves on port 3100
```

```
src/
  app/
    login/, setup/           Sign-in and first-run setup (public)
    (app)/                   Signed-in pages: dashboard, assignments, calendar, timesheet, work-reports,
                             performance, attendance, reports, clients, team, profile, notifications, settings
    api/                     Files, avatars and CSV exports (each checks the session)
  components/                UI kit, charts, layout and feature components
  lib/
    auth/                    Sessions, sign-in, office checks on every request
    access/policy.ts         IP ranges, geofence and office hours (unit tested)
    data/                    All database access, with the permission rules (db.ts: pool, tables, helpers)
    metrics.ts               Performance and dashboard figures (unit tested)
  proxy.ts                   Quick redirect to /login when there is no session cookie
  storage.ts                 Private file storage on disk
  instrumentation.ts         Private socket fix for shared hosting
scripts/                     Database setup, demo seed, create-admin, copy check
tests/unit, tests/e2e
```

House style matches the website: British English, sentence case, no em or en dashes (`npm run check:copy`).

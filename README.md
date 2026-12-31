# Primeresearch Consultants website

The website for **Primeresearch Consultants**, a Zambian research and advisory firm. *Every decision deserves evidence.*

It is a full-stack Next.js application: a fast, accessible marketing site built on the Primeresearch brand kit, with working forms, a database, email notifications and a private admin dashboard for managing enquiries, subscribers and articles.

## What is included

**Public website**

- Home page with an animated "insight engine", services explorer, study finder, research-levels explorer, scroll-linked process timeline, interactive map of Zambia's ten provinces and a sample size calculator teaser
- Eight service pages, sectors, approach (method, quality protocol, ethics and data protection), about, training catalogue, careers and field network, contact
- The Primeresearch group: a page for PulseResearch, the group's academic company (`/pulseresearch`, also `/academic`), with academic and student enquiries routed to it from the academic service, study finder, proposal planner and contact form
- Insights hub with search, topic filters, article pages with reading progress, contents list and share links
- Free sample size and margin of error calculator with shareable links and a live chart
- "Request a proposal" wizard: five steps, saves a draft on the visitor's device, pre-filled from the study finder or a service page
- Printable capability statement for procurement teams (`/capability-statement`, "Download as PDF")
- Privacy notice written around Zambia's Data Protection Act No. 3 of 2021, and terms of use
- SEO: per-page metadata, generated social images, sitemap, robots, structured data (organisation, services, articles, FAQs, breadcrumbs)

**Backend**

- Database (SQLite file by default, Turso/libSQL supported) with automatic, lock-safe migrations and seeded articles
- Form APIs for enquiries, proposals, training, field network applications and the newsletter, all validated with the same rules in the browser and on the server
- Spam protection: hidden honeypot field, minimum fill time and per-IP rate limiting
- Branded email notifications to your team and acknowledgements to visitors (when SMTP is configured); academic enquiries are tagged `[PulseResearch]` and go to PulseResearch's own inbox
- Health check at `/api/health`: whether the database answers and the email settings are filled in, and how visitors' addresses are worked out behind your host's proxies

**Admin dashboard** (`/admin`)

- Secure sign-in with a signed, expiring session cookie and login rate limiting
- Overview with key figures and charts, submissions inbox with search, filters, status workflow and internal notes, CSV export
- Newsletter subscriber management and export
- Insights editor: write in Markdown, preview exactly as published, save drafts, publish, feature or delete articles

## Run it on your computer

You need **Node.js 20.9 or newer**. If you do not have it, install the LTS version (22 is recommended) from https://nodejs.org, then open a new terminal window.

1. Unzip the project (or clone it) and open a terminal in its folder:
   - **Windows:** open the folder in File Explorer, click the address bar, type `cmd` and press Enter.
   - **Mac:** open Terminal, type `cd ` (with a space after it), drag the folder onto the window and press Return.
2. Install the dependencies. This is needed once and takes about a minute:
   ```bash
   npm install
   ```
3. Start the website:
   ```bash
   npm run dev
   ```
4. Open http://localhost:3000 in your browser. To stop the website, press `Ctrl` + `C` in the terminal.

The admin dashboard is at http://localhost:3000/admin. Until you set your own admin details, sign in with `admin@primeresearch.local` and the password `change-me-now`. These defaults only work in development.

The database file is created automatically in `./data` on first use, with the six launch articles already published. Without email settings, form submissions are still saved and listed in the dashboard; the emails are skipped and a note is printed in the terminal.

### Full-speed preview

`npm run dev` prepares each page the first time you open it, so first visits are slow. To run the site the way it will run in production:

```bash
npm run setup     # once: creates .env.local with your own admin password
npm run preview   # builds the site, then serves it at http://localhost:3000
```

`npm run setup` prints the admin email and password it created. It never overwrites an existing `.env.local`; edit that file to change any setting (see [Environment variables](#environment-variables)). Once `.env.local` contains an admin password, use that password in development too.

### If something goes wrong

- **"npm is not recognized" or "command not found":** Node.js is not installed yet, or the terminal was opened before installing it. Install Node.js, then open a new terminal.
- **Port 3000 is busy:** `npm run dev` moves to the next free port by itself and prints the address to open. For the preview, choose a port yourself with `npm run preview -- -p 3001` and open http://localhost:3001.
- **"Admin login is not configured":** in a production build the development defaults are switched off. Run `npm run setup`, then start the site again.
- **Start again with an empty database:** stop the site and delete the `data` folder. It is recreated with the launch articles on the next start.

## Editing the content

| What | Where |
| --- | --- |
| Contact details, address, social links, PACRA and TPIN numbers | `src/config/site.ts` |
| Taglines, aim, mission and vision | `src/config/site.ts` |
| Services, sectors, method, quality and ethics content | `src/content/*.ts` |
| Training courses and careers content | `src/content/training.ts`, `src/content/careers.ts` |
| Privacy notice and terms of use | `src/content/legal.ts` |
| Insights articles | Admin dashboard, Insights section |
| Logos, favicons and fonts | `public/brand`, `src/app/icon.svg`, `src/app/fonts`, `assets/` |

House style: British English, sentence case headings, and **no em dashes or en dashes** anywhere in the copy. `npm run check:copy` checks the source and fails if a dash slips in.

### Brand rules applied

The site follows the Primeresearch brand guidelines: the supplied logo files are placed, never redrawn; Prime Navy leads, Research Blue and Slate support, Prime Gold is a single accent per layout, and Insight Teal appears only in data. The "Prime arc" (a faint ring with a gold segment, cropped by the layout edge) is the only decorative device, and content never sits on the gold. Headings use Plus Jakarta Sans and body text uses Inter, both self-hosted.

## Environment variables

See `.env.example` for a ready-to-copy template.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Public address used in links, emails, the sitemap and social cards |
| `DATABASE_URL` | `file:./data/primeresearch.db` (default) or a `libsql://` Turso address. On Hostinger, use a full path outside the app's folder (see Deployment) |
| `DATABASE_AUTH_TOKEN` | Turso token, if you use Turso |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Dashboard sign-in. The password must be 12 or more characters in production |
| `SESSION_SECRET` | Optional. Signs admin sessions and salts stored IP hashes. Leave it empty and the site makes its own, kept in a `session-secret` file beside the database. With a remote database, set a random string of 32 or more characters |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` | Outgoing email. For Hostinger mail: `smtp.hostinger.com`, `465`, `true`. `SMTP_PASS` can stay empty: see Mailbox password below |
| `MAIL_FROM` | Sender, for example `Primeresearch Consultants <info@primeresearchconsultants.co.zm>` |
| `MAIL_TO` | Inbox that receives new submission notifications |
| `MAIL_TO_ACADEMIC` | Inbox for academic enquiries, which belong to PulseResearch. Empty sends them to PulseResearch's email in `src/config/site.ts` (research@pulseprodigy.com), tagged `[PulseResearch]` |
| `TRUSTED_PROXY_HOPS` | Which address in `X-Forwarded-For` is the visitor's, counted from the right (default `1`). Rate limits use it, so it must be one a visitor cannot fake: see Trusted proxies below. Run the app behind a proxy rather than exposed directly |

### Mailbox password

Whenever the mailbox's password is missing or refused, the dashboard's Overview page asks for it. The site tries what you paste with the mail server at once, keeps it only if it works, and sends a test message to the team's inbox. It is stored in a `mail-password` file beside the database and wins over `SMTP_PASS`; delete the file to go back to that setting. An app password made for the website is best, because the mailbox's own password can then change without stopping the website's emails. The mailbox's own password works too. With a remote database there is no folder for the file, so set `SMTP_PASS`.

## Deployment

The site needs a Node.js server. Choose one of these options.

### Option 1: Hostinger Node.js hosting or any VPS

On Hostinger, primeresearchconsultants.co.zm is already set up as a website on the owner's Business plan. The domain uses Hostinger's nameservers, so its DNS records are managed in Hostinger (Zamnet only holds the registration), and HTTPS is on. Updates are uploaded as a zip of the pushed commit (`git archive`) and built there as a Node.js app (Next.js, Node.js 22). To have every push go live by itself instead, connect GitHub under Advanced, Git, and then push only tested work.

1. Upload the project (or connect the Git repository) and set the environment variables above.
2. Build and start:

   ```bash
   npm ci
   npm run build
   npm start          # listens on port 3000, or $PORT
   ```

   The build uses webpack (`next build --webpack`) because Hostinger's build servers cannot run Turbopack, the newer default.

3. Keep the database outside the app's folder. Hostinger replaces that folder on every deployment, and the default location inside it would lose every enquiry. Set `DATABASE_URL` to a full path elsewhere in the account, for example `file:/home/<account>/domains/primeresearchconsultants.co.zm/data/primeresearch.db`. The folder is created on first use. Back up the whole folder, because the newest entries sit in the `-wal` file beside the database, and keep the copy private: the site's session secret and mailbox password are in there too. On the server, the site makes these files readable only by its own account.
4. Point your domain at the app and enable HTTPS, unless your host has already done both.
5. Check that the app works out visitors' addresses correctly: see Trusted proxies below.

Hostinger runs the app on a private socket and ignores the port it asks for. Next.js does not know that: after a sign-in it would call its own port to fetch the next page, admin cookie included, and on a shared server that port can belong to another customer. `src/instrumentation.ts` stops the call, and `tests/e2e/private-socket.spec.ts` checks that it stays stopped.

### Option 2: Docker

```bash
docker build -t primeresearch-website .
docker run -d --name primeresearch -p 3000:3000 \
  -v primeresearch-data:/app/data \
  --env-file .env.production \
  primeresearch-website
```

The image uses Next.js standalone output, runs as a non-root user, keeps the database on the `/app/data` volume and includes a health check.

### Option 3: Vercel with Turso

Serverless platforms have no persistent disk, so use a hosted libSQL database:

1. Create a database at turso.tech and copy its URL and token.
2. Set `DATABASE_URL=libsql://...` and `DATABASE_AUTH_TOKEN=...` with the other variables.
3. Deploy. Migrations and seed articles run automatically on first use.

Note that rate limiting is held in memory per server instance, which is strongest on a single server.

### Trusted proxies

Rate limits need each visitor's real address, which reaches the app in the `X-Forwarded-For` header. `/api/health` shows that list as letters, one for each address and the same letter for the same address, and `visitor` is the one the app uses. To check the setting, ask for it with a made-up address:

```bash
curl -s -H 'X-Forwarded-For: 203.0.113.7' https://www.primeresearchconsultants.co.zm/api/health
```

`A` is then the made-up address and `B` is yours, so `visitor` must be `B`. If it is not, set `TRUSTED_PROXY_HOPS` to the position of the last `B`, counted from the right. On Hostinger the default is right: the answer is `ABABB`, which ends with the visitor (checked on 29 December 2026).

## Quality checks

```bash
npm run verify       # copy check, lint, typecheck and unit tests
npm run build        # production build
npm run test:e2e     # end-to-end tests in a real browser (builds and starts the app)
```

The end-to-end suite covers every page, the forms and wizard, the calculator, the admin sign-in and workflow, and checks that no rendered page contains an em or en dash. Pages are checked on desktop, on a standard phone and on a 320px small phone, where nothing may scroll sideways. It uses Playwright: run `npx playwright install chromium` once, or set `PW_CHROMIUM_PATH` to an existing Chromium binary.

## Launch checklist

The site went live at https://www.primeresearchconsultants.co.zm on 29 December 2026. Still to do:

- [x] Create the info@primeresearchconsultants.co.zm mailbox, because the site shows that address and sends enquiries to it (created on 29 December 2026). The phone number is confirmed, and the address shows as Lusaka, Zambia. To add a street, set `contact.address.street` and `contact.mapUrl` in `src/config/site.ts`
- [ ] Add your PACRA registration, TPIN and data protection registration numbers in `src/config/site.ts`
- [ ] Register with the Office of the Data Protection Commissioner if you have not already, and ask a legal adviser to review `src/content/legal.ts`
- [x] Set a strong `ADMIN_PASSWORD` in Hostinger (done on 30 December 2026). `ADMIN_EMAIL` is info@primeresearchconsultants.co.zm
- [x] Connect email: done and tested on 30 December 2026. The website signs in to info@primeresearchconsultants.co.zm with the mailbox's own password, so after changing that password in Hostinger, enter the new one on the dashboard's Overview page, which asks for it by itself
- [x] Deploy a second time and check that the database is kept, which proves it sits outside the app's folder. The test enquiry sent before that update is PRC-2612-69KLA: look for it in the dashboard, then close or delete it
- [ ] Add your LinkedIn and Facebook page addresses
- [ ] Add PulseResearch's website address to `site.group.pulse.url` (`src/config/site.ts`) once it is live. Its email, phone and WhatsApp are confirmed, and academic enquiries already go to its inbox
- [ ] Review the course durations, typical timelines and commitments so they match how you work
- [ ] Optionally add real photographs of your team and fieldwork, following the brand photography guidance
- [ ] Submit `https://www.primeresearchconsultants.co.zm/sitemap.xml` to Google Search Console

## Primeresearch Management System

The `management-system/` folder holds a separate, private app for running the firm's work: corporate and academic assignments, progress tracking, performance scores, timesheets, work reports, attendance, reporting and office-only sign-in for employees. It runs on the same Hostinger account at staff.primeresearchconsultants.co.zm, with its own MySQL database, and is deployed on its own. See [management-system/README.md](management-system/README.md) for setup and use. The website's checks and Docker image ignore that folder.

## Project structure

```
src/
  app/
    (site)/          Public pages (shared header and footer)
    admin/           Dashboard, sign-in, server actions, CSV export
    api/             Form, newsletter and health endpoints
    capability-statement/  Printable A4 capability statement
  components/        Brand, layout, sections, forms, charts and admin UI
  config/site.ts     Contact details and site-wide settings
  content/           All website copy and structured content
  lib/               Database, validation, email, auth, statistics and helpers
  proxy.ts           Optimistic redirect for the admin area
assets/              Fonts and logo used to generate social images
public/brand/        Logo files from the brand kit
tests/               Unit and end-to-end tests
```

---

Primeresearch Consultants is registered in Zambia. Principal activity: ISIC 7320, Market research and public opinion polling.

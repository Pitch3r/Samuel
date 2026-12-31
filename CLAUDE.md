@AGENTS.md

## Business context

- This repository is the website of **Primeresearch Consultants**, a research and advisory firm in Lusaka, Zambia (ISIC 7320, market research and public opinion polling). It serves organisations: businesses, government and public agencies, NGOs and development partners, and universities as institutions.
- Primeresearch Consultants is the **parent company of PulseResearch**, which is purely academic: dissertation and thesis support, proposal writing, SPSS, Stata and NVivo data analysis, questionnaire design, institutional surveys and research training for students and academics.
- On this site, academic and student work is routed to PulseResearch (the `/pulseresearch` page, the academic service, the study finder and the contact form). Keep Primeresearch positioned for organisations.
- PulseResearch details live in `src/config/site.ts` under `site.group.pulse`; its logo is `public/brand/pulseresearch-logo.svg` (teal #0D7A6B circle with a pulse line, "Pulse" in navy #0F1F3D, "Research" in teal). Its email research@pulseprodigy.com and phone and WhatsApp +260 970 304 143 were confirmed by the owner in December 2026; academic enquiries are emailed there unless `MAIL_TO_ACADEMIC` says otherwise. Its public web address is not known yet: set `site.group.pulse.url` and the site links to it automatically.
- Primeresearch's own details are in `site.contact`. The website and email both use primeresearchconsultants.co.zm, which the owner registered through Zamnet (confirmed December 2026). They do not own the shorter primeresearch.co.zm, so never use it for links or email. The email is info@primeresearchconsultants.co.zm, a Hostinger mailbox created on 29 December 2026. The owner confirmed the phone +260 970 304 143 and chose to show the address as Lusaka, Zambia with no street. Print it with `fullAddress`, which leaves an empty street out.

## Hosting

- Live since 29 December 2026 at https://www.primeresearchconsultants.co.zm, on the owner's Hostinger Business plan. The address without www redirects there. The domain uses Hostinger's nameservers, so DNS is managed in Hostinger and nothing needs changing at Zamnet. HTTPS and Hostinger's CDN are on.
- https://staff.primeresearchconsultants.co.zm is the firm's separate management system (the `management-system/` folder, its own README), a second Node.js website on the same Hostinger account with its own MySQL database `u327167341_prms` and an uploads folder outside its app folder. The website's footer links to it ("Staff login", `site.staffPortalUrl`). Deploy it from `git archive HEAD:management-system`, never with the website's package.
- Updates are uploaded, because GitHub is not connected in Hostinger. Package the pushed commit with `git archive`, send the zip to the site's `public_html` with the Hostinger connector's `hosting_files_start-upload`, then run `hosting_nodejs_start-build` with `source_type` archive, `app_type` next, `output_directory` .next, `build_script` build and Node 22. Put the commit in the build's message, so the live version can be told from Hostinger. If GitHub is ever connected, every push to the branch goes live by itself.
- Anyone can download an uploaded package until its build starts, so start the build straight after uploading.
- During its build, Hostinger swaps `next.config.ts` for a wrapper of its own that has no default export, so no other file (tests included) may import it.
- The build uses webpack: Turbopack fails on Hostinger's build servers. Run `npm audit` before every deployment.
- Keep SSH off on the Hostinger account unless the owner asks for it. The same account holds five other live websites.
- Hostinger replaces the app's folder on every deployment. `DATABASE_URL` must be a full path outside it, or enquiries are lost (see Deployment in README.md).
- Hostinger runs the app on a private socket and ignores the port. After form actions Next.js would call `localhost:3000` with the admin cookie, and on a shared server that port can be a stranger's. `src/instrumentation.ts` stops this and `tests/e2e/private-socket.spec.ts` guards it: keep both.
- To see whether email works, `/api/health` is not enough: it only says the settings are filled in. `mail_logs_list-access` lists every sign-in to the mailbox and why it failed, the runtime log shows `[mail] failed to send` a few seconds late, and Hostinger's mail logs (`mail_logs_list-outbound` and `mail_logs_list-inbound`) show what was delivered.
- Email works since 30 December 2026. The site keeps the mailbox's password in a `mail-password` file beside the database (`src/lib/mail-password.ts`), where it wins over `SMTP_PASS`. Never open or print that file. When the mail server refuses the password, the dashboard's Overview page asks for a new one and tries it at once.
- When a mailbox password is refused, look at `mail_logs_list-action` first: it lists every password change. On 30 December 2026 it showed that the mailbox still had its first password, so everything entered since had been refused. A new one was set through the connector, with the owner's yes.
- Hostinger's mail logs run a few minutes behind. `mail_logs_list-mailbox-action` shows each message that reaches the inbox.
- Because of the private socket fix, a redirect after a form action loads the next page afresh. Its buttons show before its script runs, so forms handled by script use `SubmitButton`, which waits for it.
- `TRUSTED_PROXY_HOPS` stays at its default on Hostinger, whose forwarded address list ends with the visitor.
- Hostinger's settings API replaces the whole set of environment variables and hides current values. Once the owner has typed passwords in Hostinger, change single settings there, never through that API.

## House rules

- British English, sentence case headings, and no em dashes or en dashes anywhere in copy, code comments or docs. `npm run check:copy` enforces this.
- Brand rules are in README.md ("Brand rules applied"): Prime Navy leads, Prime Gold is a single accent and never text on white, Insight Teal only for data.
- Before pushing, run `npm run verify` and `npm run test:e2e`.

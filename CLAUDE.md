@AGENTS.md

## Business context

- This repository is the website of **Primeresearch Consultants**, a research and advisory firm in Lusaka, Zambia (ISIC 7320, market research and public opinion polling). It serves organisations: businesses, government and public agencies, NGOs and development partners, and universities as institutions.
- Primeresearch Consultants is the **parent company of PulseResearch**, which is purely academic: dissertation and thesis support, proposal writing, SPSS, Stata and NVivo data analysis, questionnaire design, institutional surveys and research training for students and academics.
- On this site, academic and student work is routed to PulseResearch (the `/pulseresearch` page, the academic service, the study finder and the contact form). Keep Primeresearch positioned for organisations.
- PulseResearch details live in `src/config/site.ts` under `site.group.pulse`; its logo is `public/brand/pulseresearch-logo.svg` (teal #0D7A6B circle with a pulse line, "Pulse" in navy #0F1F3D, "Research" in teal). Its email research@pulseprodigy.com and phone and WhatsApp +260 970 304 143 were confirmed by the owner in December 2026; academic enquiries are emailed there unless `MAIL_TO_ACADEMIC` says otherwise. Its public web address is not known yet: set `site.group.pulse.url` and the site links to it automatically.
- Primeresearch's own details are in `site.contact`. The website and email both use primeresearchconsultants.co.zm, which the owner holds through Zamnet (confirmed December 2026). They do not own the shorter primeresearch.co.zm, so never use it for links or email. The email is info@primeresearchconsultants.co.zm: check that the mailbox exists before launch. The owner confirmed the phone +260 970 304 143 and chose to show the address as Lusaka, Zambia with no street. Print it with `fullAddress`, which leaves an empty street out.

## House rules

- British English, sentence case headings, and no em dashes or en dashes anywhere in copy, code comments or docs. `npm run check:copy` enforces this.
- Brand rules are in README.md ("Brand rules applied"): Prime Navy leads, Prime Gold is a single accent and never text on white, Insight Teal only for data.
- Before pushing, run `npm run verify` and `npm run test:e2e`.

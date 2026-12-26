# Real-estate website with a self-service admin

A Hebrew (RTL) website for a real-estate agent, with an admin panel the owner runs alone from a phone. It is in production at **[winnett.co.il](https://winnett.co.il)**.

This repository holds the real code with **demo content**: sample listings, generated images, a fictional agent, and no client data or account identifiers. It is published with the client's approval.

![Home page](docs/home.png)

| Admin: reviews waiting for approval | Phone |
| --- | --- |
| ![Admin](docs/admin.png) | ![Phone](docs/mobile.png) |

## What it does

- **Listings** for sale, sold, for rent and rented, each with its own URL and a proper WhatsApp and Google preview.
- **Search form** that prepares a WhatsApp message to the agent, without storing the visitor's details.
- **Customer reviews** that wait in a queue until the owner approves them. The customer's wording cannot be edited.
- **Admin panel** for listings, photos, videos, page texts, press and contact details, with drafts and one-click publishing.
- **Cookieless statistics:** daily counters only, with no visitor identifiers.
- **Accessibility:** keyboard use, contrast and text-size controls, and automated axe checks on key screens.

## How it is built

Plain JavaScript, HTML and CSS with no framework, served by two Cloudflare Workers that share one database.

```mermaid
flowchart LR
  V[Visitor] --> S[Public Worker]
  O[Owner] --> A[Cloudflare Access<br/>one-time code by email] --> M[Admin Worker]
  S -->|read content| D[(D1 database)]
  S -->|add counts and pending reviews| D
  M -->|publish versions| D
  M -->|upload media| K[(KV storage)]
  S -->|serve media| K
```

| Path | Role |
| --- | --- |
| `source/app.js` | All screens of the site and the admin |
| `cloudflare/src/site.js` | Public Worker: pages, metadata, counters, review intake, redirects |
| `cloudflare/src/admin.js` | Admin Worker: token checks, publishing, uploads, statistics |
| `cloudflare/schema.sql` | Database tables |
| `tests` | End-to-end tests in a real browser |

### Decisions worth a look

- **Split Workers.** The public one has no route that changes published content.
- **Tokens are checked twice.** The admin Worker verifies the Access JWT signature, issuer, audience and expiry itself, so a misconfigured proxy does not open it.
- **Every publish is a new version.** Two people editing at once get a conflict message instead of overwriting each other.
- **Video in KV.** Files are stored in 2 MB parts and streamed with HTTP range support, which iPhones need for playback.
- **Spam limits on reviews:** consent, length checks, a honeypot field, a per-visitor rate limit and a cap on the queue.

## Run it locally

You need Node.js 22 or later. The tests also need Microsoft Edge.

```bash
npm install
npm run build
npm test
```

The tests start both Workers locally with a temporary database and run 106 checks. Deployment steps are in [cloudflare/README.md](cloudflare/README.md) (Hebrew).

## Credits

Built by [chaim9039](https://github.com/chaim9039) with AI assistance from Claude Code. The font is Open Sans, under the SIL Open Font License. No license is granted for reuse of the code.

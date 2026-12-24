# Velmia

Medical and dental clinic: schedule by professional and room with conflict locking and fit-ins, patients and professionals with photos, clinical records with notes and attachments, insurers with procedure price tables, claim forms, denials with appeals, receivables, email reminders and period reports.

**[English](README.md) · [Português](README.pt-BR.md) · [Español](README.es.md)**

![Landing](capturas/landing-1440.png)

![Interactive fit-in proof](capturas/landing-prova-1440.png)

![Schedule](capturas/agenda-1440.png)

![Patients](capturas/pacientes-1440.png)

![Clinical records](capturas/prontuario-1440.png)

![Billing](capturas/faturamento-1440.png)

![Report](capturas/relatorio-1440.png)

| Schedule on mobile | Patients on mobile | Landing on mobile |
|---|---|---|
| ![Schedule 390](capturas/agenda-390.png) | ![Patients 390](capturas/pacientes-390.png) | ![Landing 390](capturas/landing-390.png) |

## Identity

Serene editorial clinic look: Fraunces (serif, only in large titles, with one italic word) and Outfit for the interface, deep sage green as action and field color (app rail and landing access band) on warm white. The landing draws the day while scrolling: a line that fills, visits entering in sequence, counting numbers and an interactive fit-in proof with a truly locked conflict. Lucide icons; `prefers-reduced-motion` respected.

## Features

- **Schedule** — day grid positioned by time, one column per professional (or per room), week strip, search and filter by professional, status legend with icon, now marker, click on a free slot to book, detail in a modal, marked fit-in and conflict lock for professional or room; chronological list on mobile.
- **Patient file and records upkeep** — history of visits, notes and claims in one place; search by name, tax ID, phone or card; filters and sorting; archive or delete (only when unused) for patients, rooms, insurers and procedures; insurer filled in from the patient when booking.
- **Payments** — payment date and method, reversal with history, printable receipt, filters on claims and report by insurer and by date received.
- **My account** — edit your name and clinic name and change the password while logged in.
- **Patients / Team and rooms** — registration with photo (upload, preview, replace and remove), specialty and professional council registration.
- **Clinical records** — progress notes, procedures performed and PDF or image attachment.
- **Insurers** — insurer with ANS registration and payment term, procedures with code and price table per insurer.
- **Billing** — claim generated from the visit at the table price, partial receipt, denial with reason, appeal and decision, receivables.
- **Report** — attendance by professional with period average and fraction, completed visits, amount received, no-shows and billing.
- **Navigation** — narrow sage rail with icons, short label and sliding active-item indicator, account menu (language and log out); bottom bar on mobile.
- **Plan** — limits per plan and Pix, Mercado Pago or Stripe billing in 1 to 12 installments, with partial payment. Without a configured provider, the system states what is missing.
- **Data export** — under Report, the export buttons download the clinic data as JSON (full) or CSV (patients, visits, claims); passwords and sessions are never included.

Interface in Portuguese, English and Spanish. Real session account and password recovery by SMTP email.

## Plans

| Plan | Price per month | Active professionals | Patients |
|---|---|---|---|
| Essencial | R$ 149.00 | 3 | 500 |
| Clínica | R$ 299.00 | 10 | 3,000 |
| Rede | R$ 599.00 | 40 | 20,000 |

## What it is not

- Does not issue tax documents or bank slips, and does not integrate with insurer portals or TISS: claims, denials and appeals are recorded in the system.
- Does not schedule reminders automatically: the reminder email is sent per visit, on demand, and requires SMTP configured and a patient email.
- Does not offer a patient portal or online booking: access is restricted to clinic accounts.
- Does not have multiple users, invitations or roles per clinic: each account owns one clinic.
- Does not move Pix money: a Pix charge is confirmed manually by the clinic; Stripe and Mercado Pago confirm through signed webhooks.

## Stack

SolidJS + Vite on the front end, Hono + `node:sqlite` on the back end, TypeScript, Zod validation, Nodemailer for SMTP, Vitest and Playwright. Node 24. A single process serves the API and the built front end; SQLite database in a file with WAL.

## Run locally

Node.js 24 (the package requires `>=22.5`).

```bash
npm ci
npm run build
SEED_DEMO=1 npm start   # fictional demo data, labeled as example
```

Without `SEED_DEMO`, the system starts empty and the first account is created on the initial screen. The seed also runs with `npm run seed`. The application responds at `http://localhost:4173` by default (`PORT`).

## Configuration

Copy `.env.example` to `.env` and fill in what is used:

| Variable | Purpose |
|---|---|
| `PORT`, `DATABASE_PATH`, `APP_URL` | server (default `4173`), SQLite database (default `./velmia.db`) and public URL |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | password recovery and appointment reminder |
| `PIX_KEY`, `PIX_CITY` | plan Pix charge |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Stripe checkout and signed webhook |
| `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET` | Mercado Pago checkout and signed webhook |
| `NODE_ENV=production` | blocks `SEED_DEMO` and `npm run seed`; `ALLOW_DEMO_IN_PRODUCTION=1` releases the demo on purpose. The session cookie becomes `Secure` when `APP_URL` is https |

## API and webhooks

JSON API under `/api`, with session in the `velmia_session` cookie (HttpOnly, SameSite=Lax, 30 days; `Secure` when `APP_URL` is https). Health check: `GET /api/health`.

Webhooks: `POST /api/webhooks/stripe` and `POST /api/webhooks/mercadopago`, always with signature verification; a repeated event id is ignored.

## Tests

```bash
npm run check     # typecheck + eslint + prettier
npm test          # Vitest
npm run test:e2e  # Playwright, full flow at 1440 and 390
npm run screenshots
```

## Production

`npm run build` generates `dist/` (server) and `dist-web/` (front end). Run `node dist/main.js` behind an HTTPS proxy, with `DATABASE_PATH` on a persistent volume and the variables above. Back up the SQLite file. Under Report, the export buttons download the clinic data as JSON (full) or CSV (patients, visits, claims); passwords and sessions are never included.

## Ecosystem

Works fully on its own. Declared integration, where a real flow exists: an acquisition lead enters through the conversation hub (Ostiva) and becomes a patient/appointment here (`lead.criado` → schedule); confirmation, reminder and billing leave as a signed event through the webhook bus (Nuncia), for example `cobranca.paga`. Today the product is connectable through the HTTP API and signed payment webhooks; the connector between products is not implemented yet and no screen depends on it.

## Documentation

- [CHANGELOG.md](CHANGELOG.md)
- [CONTRIBUTING.md](CONTRIBUTING.md)
- [SECURITY.md](SECURITY.md)
- [docs/decisions.md](docs/decisions.md)
- [projeto.json](projeto.json)
- [LICENSE](LICENSE) — MIT

## License

[MIT](LICENSE) © Edson Cantuaria A. Neto

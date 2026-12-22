# Velmia

**[English](README.md) · [Português](README.pt-BR.md) · [Español](README.es.md)**

Medical and dental clinic: schedule by professional and room with conflict locking and fit-ins, patients and professionals with photos, clinical records with notes and attachments, insurers with procedure price tables, claim forms, denials with appeals, receivables, email reminders and period reports.

![Landing](capturas/landing-1440.png)

![Schedule](capturas/agenda-1440.png)

## Identity

Serene editorial clinic look: Fraunces (serif, only in large titles, one italic word) and Outfit for the interface, deep sage green as action and field color (app rail and landing access band) on warm white. The landing draws the day while scrolling: a filling line, visits entering in sequence, counting numbers and an interactive fit-in proof with a truly locked conflict. Lucide icons; `prefers-reduced-motion` respected.

## Stack

SolidJS + Vite front end, Hono + `node:sqlite` back end, TypeScript, Vitest and Playwright. Node 24.

## Run locally

```bash
npm ci
npm run build
SEED_DEMO=1 npm start   # fictional demo data, labeled as example
```

Copy `.env.example` to `.env`: SMTP variables enable password recovery and appointment reminders; `PIX_KEY`, Stripe and Mercado Pago variables enable plan billing (1–12 installments, partial payment allowed, signed webhooks at `/api/webhooks/stripe` and `/api/webhooks/mercadopago`). Without a provider configured, billing fails with a clear message.

## Tests

```bash
npm run check
npm test
npm run test:e2e
npm run screenshots
```

Production: run `node dist/main.js` behind your HTTPS proxy with `DATABASE_PATH` on persistent storage and back up the SQLite file. Set `NODE_ENV=production` (blocks `SEED_DEMO` and `npm run seed`; `ALLOW_DEMO_IN_PRODUCTION=1` overrides on purpose). The session cookie is `Secure` when `APP_URL` is https. Under Report, the export buttons download the clinic data as JSON (full) or CSV (patients, visits, claims); passwords and sessions are never included.

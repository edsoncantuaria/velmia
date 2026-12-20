# Velmia

Clínica médica y odontológica: agenda por profesional y sala con bloqueo de conflictos y encajes, pacientes y profesionales con foto, historia clínica con evolución y adjuntos, convenios con tabla de procedimientos, guías, glosas con recurso, cuentas por cobrar, recordatorio por correo e informe por período.

![Landing](capturas/landing-1440.png)

![Agenda](capturas/agenda-1440.png)

## Identidad

Editorial clínica serena: Fraunces (serifa, solo en títulos grandes, con una palabra en cursiva) y Outfit en la interfaz, verde salvia profundo como color de acción y de campo (rail de la app y franja de acceso de la landing) sobre blanco cálido. La landing dibuja el día al desplazarse: una línea que se llena, consultas que entran en secuencia, números que cuentan y una prueba interactiva de encaje con conflicto bloqueado de verdad. Iconos lucide; `prefers-reduced-motion` respetado.

## Stack

SolidJS + Vite en el front, Hono + `node:sqlite` en el back, TypeScript, Vitest y Playwright. Node 24.

## Ejecutar local

```bash
npm ci
npm run build
SEED_DEMO=1 npm start   # datos ficticios de demostración, identificados como ejemplo
```

Copie `.env.example` a `.env`: las variables SMTP habilitan la recuperación de contraseña y los recordatorios; Pix, Stripe y Mercado Pago habilitan el cobro del plan (1 a 12 cuotas, pago parcial, webhooks firmados). Sin proveedor configurado, el cobro falla con un mensaje claro.

## Pruebas

```bash
npm run check
npm test
npm run test:e2e
npm run screenshots
```

Producción: ejecute `node dist/main.js` tras su proxy HTTPS con `DATABASE_PATH` en almacenamiento persistente y respalde el archivo SQLite. Con `NODE_ENV=production` se bloquean `SEED_DEMO` y `npm run seed` (`ALLOW_DEMO_IN_PRODUCTION=1` lo permite a propósito); la cookie de sesión es `Secure` si `APP_URL` es https. En Informe, los botones de exportación descargan los datos de la clínica en JSON (completo) o CSV (pacientes, consultas, guías); contraseñas y sesiones nunca se incluyen.

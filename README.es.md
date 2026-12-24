# Velmia

Clínica médica y odontológica: agenda por profesional y sala con bloqueo de conflictos y encajes, pacientes y profesionales con foto, historia clínica con evolución y adjunto, convenios con tabla de procedimientos, guías, glosas con recurso, cuentas por cobrar, recordatorio por correo e informe por período.

[English](README.md) · [Português](README.pt-BR.md) · **[Español](README.es.md)**

![Landing](capturas/landing-1440.png)

![Prueba interactiva de encaje](capturas/landing-prova-1440.png)

![Agenda](capturas/agenda-1440.png)

![Pacientes](capturas/pacientes-1440.png)

![Historia clínica](capturas/prontuario-1440.png)

![Facturación](capturas/faturamento-1440.png)

![Informe](capturas/relatorio-1440.png)

| Agenda en el celular | Pacientes en el celular | Landing en el celular |
|---|---|---|
| ![Agenda 390](capturas/agenda-390.png) | ![Pacientes 390](capturas/pacientes-390.png) | ![Landing 390](capturas/landing-390.png) |

## Identidad

Editorial clínica serena: Fraunces (serifa, solo en títulos grandes, con una palabra en cursiva) y Outfit en la interfaz, verde salvia profundo como color de acción y de campo (rail de la app y franja de acceso de la landing) sobre blanco cálido. La landing dibuja el día al desplazarse: una línea que se llena, consultas que entran en secuencia, números que cuentan y una prueba interactiva de encaje con conflicto bloqueado de verdad. Iconos lucide; `prefers-reduced-motion` respetado.

## Funcionalidades

- **Agenda** — cuadrícula del día posicionada por horario, una columna por profesional (o por sala), franja de la semana, búsqueda y filtro por profesional, leyenda de estados con icono, marcador de ahora, clic en el hueco libre para agendar, detalle en modal, encaje marcado y bloqueo de conflicto de profesional o sala; lista cronológica en el celular.
- **Ficha del paciente y mantenimiento de registros** — historial de consultas, evoluciones y guías en un solo lugar; búsqueda por nombre, CPF, teléfono o carné; filtros y orden; archivar o eliminar (solo sin uso) pacientes, salas, convenios y procedimientos; convenio completado desde el paciente al agendar.
- **Cobros** — fecha y forma de pago, anulación con historial, recibo para imprimir, filtros de guías e informe por convenio y por fecha de cobro.
- **Mi cuenta** — editar su nombre y el de la clínica y cambiar la contraseña con la sesión abierta.
- **Pacientes / Equipo y salas** — registro con foto (carga, vista previa, cambio y eliminación), especialidad y registro del profesional.
- **Historias clínicas** — evolución, procedimientos realizados y adjunto en PDF o imagen.
- **Convenios** — convenio con registro ANS y plazo, procedimientos con código y tabla de precios por convenio.
- **Facturación** — guía generada de la atención por el precio de la tabla, cobro parcial, glosa con motivo, recurso y decisión, cuentas por cobrar.
- **Informe** — asistencia por profesional con promedio del período y fracción, consultas realizadas, cobrado, inasistencias y facturación.
- **Navegación** — rail estrecho en verde salvia con iconos, etiqueta corta e indicador deslizante del ítem activo, menú de la cuenta (idioma y salir); barra inferior en el celular.
- **Plan** — límites por plan y cobro Pix, Mercado Pago o Stripe de 1 a 12 cuotas, con pago parcial. Sin proveedor configurado, el sistema avisa qué falta.
- **Exportación de datos** — en Informe, el botón de exportación descarga los datos de la clínica en JSON (completo) o CSV (pacientes, consultas, guías); contraseñas y sesiones nunca se incluyen.

Interfaz en portugués, inglés y español. Cuenta con sesión real y recuperación de contraseña por correo SMTP.

## Planes

| Plan | Precio por mes | Profesionales activos | Pacientes |
|---|---|---|---|
| Essencial | R$ 149,00 | 3 | 500 |
| Clínica | R$ 299,00 | 10 | 3.000 |
| Rede | R$ 599,00 | 40 | 20.000 |

## Qué no es

- No emite documento fiscal ni boleto y no se integra con portales de convenios ni con TISS: las guías, glosas y recursos se registran en el sistema.
- No programa recordatorios automáticamente: el correo de recordatorio se envía por consulta, a pedido, y requiere SMTP configurado y correo del paciente.
- No ofrece portal del paciente ni reserva en línea: el acceso está restringido a cuentas de la clínica.
- No tiene varios usuarios, invitaciones ni roles por clínica: cada cuenta posee una clínica.
- No mueve dinero por Pix: el cobro Pix se confirma manualmente por la clínica; Stripe y Mercado Pago confirman mediante webhooks firmados.

## Stack

SolidJS + Vite en el front, Hono + `node:sqlite` en el back, TypeScript, validación con Zod, Nodemailer para SMTP, Vitest y Playwright. Node 24. Un solo proceso sirve la API y el front compilado; base SQLite en archivo con WAL.

## Ejecutar local

Node.js 24 (el paquete exige `>=22.5`).

```bash
npm ci
npm run build
SEED_DEMO=1 npm start   # datos ficticios de demostración, identificados como ejemplo
```

Sin `SEED_DEMO`, el sistema arranca vacío y la primera cuenta se crea en la pantalla inicial. El seed también corre con `npm run seed`. La aplicación responde en `http://localhost:4173` por defecto (`PORT`).

## Configuración

Copie `.env.example` a `.env` y complete lo que se vaya a usar:

| Variable | Para qué |
|---|---|
| `PORT`, `DATABASE_PATH`, `APP_URL` | servidor (por defecto `4173`), base SQLite (por defecto `./velmia.db`) y URL pública |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | recuperación de contraseña y recordatorio de consulta |
| `PIX_KEY`, `PIX_CITY` | cobro Pix del plan |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | checkout y webhook firmado de Stripe |
| `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET` | checkout y webhook firmado de Mercado Pago |
| `NODE_ENV=production` | bloquea `SEED_DEMO` y `npm run seed`; `ALLOW_DEMO_IN_PRODUCTION=1` libera la demo a propósito. La cookie de sesión pasa a `Secure` cuando `APP_URL` es https |

## API y webhooks

API JSON en `/api`, con sesión en la cookie `velmia_session` (HttpOnly, SameSite=Lax, 30 días; `Secure` cuando `APP_URL` es https). Health check: `GET /api/health`.

Webhooks: `POST /api/webhooks/stripe` y `POST /api/webhooks/mercadopago`, siempre con verificación de firma; un identificador de evento repetido se ignora.

## Pruebas

```bash
npm run check     # typecheck + eslint + prettier
npm test          # Vitest
npm run test:e2e  # Playwright, recorrido completo a 1440 y 390
npm run screenshots
```

## Producción

`npm run build` genera `dist/` (servidor) y `dist-web/` (front). Ejecute `node dist/main.js` detrás de su proxy HTTPS, con `DATABASE_PATH` en volumen persistente y las variables de arriba. Haga respaldo del archivo SQLite. En Informe, el botón de exportación descarga los datos de la clínica en JSON (completo) o CSV (pacientes, consultas, guías); contraseñas y sesiones nunca se incluyen.

## Ecosistema

Funciona completo por sí solo. Integración declarada, donde existe flujo real: lead de captación entra por el hub de conversación (Ostiva) y se convierte en paciente/agendamiento aquí (`lead.criado` → agenda); confirmación, recordatorio y cobro salen como evento firmado por el bus de webhooks (Nuncia), por ejemplo `cobranca.paga`. Hoy el producto es conectable por la API HTTP y por los webhooks firmados de pago; el conector entre productos aún no está implementado y ninguna pantalla depende de él.

## Documentación

- [CHANGELOG.md](CHANGELOG.md)
- [CONTRIBUTING.md](CONTRIBUTING.md)
- [SECURITY.md](SECURITY.md)
- [docs/decisions.md](docs/decisions.md)
- [projeto.json](projeto.json)
- [LICENSE](LICENSE) — MIT

## Licencia

[MIT](LICENSE) © Edson Cantuaria A. Neto

# Velmia

Clínica médica e odontológica: agenda por profissional e sala com trava de conflito e encaixe, pacientes e profissionais com foto, prontuário com evolução e anexo, convênios com tabela de procedimentos, guias, glosas com recurso, contas a receber, lembrete por e-mail e relatório por período.

![Landing](capturas/landing-1440.png)

![Agenda](capturas/agenda-1440.png)

![Relatório](capturas/relatorio-1440.png)

| Agenda no celular | Landing no celular |
|---|---|
| ![Agenda 390](capturas/agenda-390.png) | ![Landing 390](capturas/landing-390.png) |

## Funcionalidades

- **Agenda** — grade do dia por profissional só com horas ocupadas, busca e chips por profissional, lista cronológica no celular, marcador de agora, detalhe no modal, status agendado/confirmado/atendido/faltou/cancelado, encaixe marcado e trava de conflito de profissional ou sala.
- **Pacientes / Equipe e salas** — cadastro com foto (upload, prévia, troca e remoção), especialidade e registro do profissional.
- **Prontuários** — evolução, procedimentos feitos e anexo em PDF ou imagem.
- **Convênios** — convênio com registro ANS e prazo, procedimentos com código e tabela de preços por convênio.
- **Faturamento** — guia gerada do atendimento pelo preço da tabela, recebimento parcial, glosa com motivo, recurso e decisão, contas a receber.
- **Relatório** — comparecimento por profissional com média do período e fração, consultas realizadas, recebido, faltas e faturamento.
- **Navegação** — sidebar branca agrupada com busca de paciente, ação principal de agendamento, contadores de fila e widget de agenda do dia com mini-calendário; barra inferior no celular.
- **Plano** — limites por plano e cobrança Pix, Mercado Pago ou Stripe de 1 a 12 vezes, com pagamento parcial. Sem provedor configurado, o sistema avisa o que falta.

Interface em português, inglês e espanhol. Conta com sessão real e recuperação de senha por e-mail SMTP.

## Stack

SolidJS + Vite no front, Hono + `node:sqlite` no back, TypeScript, Vitest e Playwright. Node 24.

## Rodar local

```bash
npm ci
npm run build
SEED_DEMO=1 npm start   # dados fictícios de demonstração, identificados como exemplo
```

Sem `SEED_DEMO`, o sistema começa vazio e a primeira conta é criada na tela inicial. O seed também roda com `npm run seed`.

## Configuração

Copie `.env.example` para `.env` e preencha o que for usar:

| Variável | Para quê |
|---|---|
| `PORT`, `DATABASE_PATH`, `APP_URL` | servidor, banco SQLite e URL pública |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | recuperação de senha e lembrete de consulta |
| `PIX_KEY`, `PIX_CITY` | cobrança Pix do plano |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | checkout e webhook assinado da Stripe |
| `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET` | checkout e webhook assinado do Mercado Pago |

Webhooks: `POST /api/webhooks/stripe` e `POST /api/webhooks/mercadopago`, sempre com verificação de assinatura.

## Testes

```bash
npm run check     # typecheck + eslint + prettier
npm test          # Vitest
npm run test:e2e  # Playwright, fluxo completo em 1440 e 390
npm run screenshots
```

## Produção

`npm run build` gera `dist/` (servidor) e `dist-web/` (front). Rode `node dist/main.js` atrás do seu proxy HTTPS, com `DATABASE_PATH` em volume persistente e as variáveis acima. Faça backup do arquivo SQLite.

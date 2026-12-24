# Velmia

Clínica médica e odontológica: agenda por profissional e sala com trava de conflito e encaixe, pacientes e profissionais com foto, prontuário com evolução e anexo, convênios com tabela de procedimentos, guias, glosas com recurso, contas a receber, lembrete por e-mail e relatório por período.

[English](README.md) · **[Português](README.pt-BR.md)** · [Español](README.es.md)

![Landing](capturas/landing-1440.png)

![Prova interativa de encaixe](capturas/landing-prova-1440.png)

![Agenda](capturas/agenda-1440.png)

![Pacientes](capturas/pacientes-1440.png)

![Prontuário](capturas/prontuario-1440.png)

![Faturamento](capturas/faturamento-1440.png)

![Relatório](capturas/relatorio-1440.png)

| Agenda no celular | Pacientes no celular | Landing no celular |
|---|---|---|
| ![Agenda 390](capturas/agenda-390.png) | ![Pacientes 390](capturas/pacientes-390.png) | ![Landing 390](capturas/landing-390.png) |

## Identidade

Editorial clínica serena: Fraunces (serifa, só em títulos grandes, com uma palavra em itálico) e Outfit na interface, verde-sálvia profundo como cor de ação e de campo (rail do app e faixa de acesso da landing) sobre branco quente. A landing desenha o dia na rolagem: um fio que se preenche, consultas que entram em sequência, números que contam e uma prova interativa de encaixe com conflito travado de verdade. Ícones lucide; `prefers-reduced-motion` respeitado.

## Funcionalidades

- **Agenda** — grade do dia posicionada pelo horário, uma coluna por profissional (ou por sala), faixa da semana, busca e filtro por profissional, legenda de estados com ícone, marcador de agora, clique no vão livre para agendar, detalhe no modal, encaixe marcado e trava de conflito de profissional ou sala; lista cronológica no celular.
- **Ficha do paciente e manutenção dos cadastros** — histórico de consultas, evoluções e guias num lugar só; busca por nome, CPF, telefone ou carteirinha; filtros e ordenação; arquivar ou excluir (só sem uso) pacientes, salas, convênios e procedimentos; convênio preenchido pelo cadastro do paciente ao agendar.
- **Recebimentos** — data e forma de pagamento, estorno com histórico, recibo para impressão, filtros de guias e relatório por convênio e pela data do recebimento.
- **Minha conta** — editar nome e nome da clínica e trocar a senha estando logado.
- **Pacientes / Equipe e salas** — cadastro com foto (upload, prévia, troca e remoção), especialidade e registro do profissional.
- **Prontuários** — evolução, procedimentos feitos e anexo em PDF ou imagem.
- **Convênios** — convênio com registro ANS e prazo, procedimentos com código e tabela de preços por convênio.
- **Faturamento** — guia gerada do atendimento pelo preço da tabela, recebimento parcial, glosa com motivo, recurso e decisão, contas a receber.
- **Relatório** — comparecimento por profissional com média do período e fração, consultas realizadas, recebido, faltas e faturamento.
- **Navegação** — rail estreito em verde-sálvia com ícones, rótulo curto e indicador deslizante do item ativo, menu da conta (idioma e sair); barra inferior no celular.
- **Plano** — limites por plano e cobrança Pix, Mercado Pago ou Stripe de 1 a 12 vezes, com pagamento parcial. Sem provedor configurado, o sistema avisa o que falta.
- **Exportação de dados** — em Relatório, o botão de exportação baixa os dados da clínica em JSON (completo) ou CSV (pacientes, consultas, guias); senhas e sessões nunca entram.

Interface em português, inglês e espanhol. Conta com sessão real e recuperação de senha por e-mail SMTP.

## Planos

| Plano | Preço por mês | Profissionais ativos | Pacientes |
|---|---|---|---|
| Essencial | R$ 149,00 | 3 | 500 |
| Clínica | R$ 299,00 | 10 | 3.000 |
| Rede | R$ 599,00 | 40 | 20.000 |

## O que não é

- Não emite documento fiscal nem boleto e não se integra a portais de convênio ou ao TISS: guias, glosas e recursos são registrados no sistema.
- Não agenda lembretes automaticamente: o e-mail de lembrete é enviado por consulta, sob demanda, e exige SMTP configurado e e-mail do paciente.
- Não oferece portal do paciente nem agendamento on-line: o acesso é restrito a contas da clínica.
- Não tem vários usuários, convites ou papéis por clínica: cada conta possui uma clínica.
- Não movimenta dinheiro por Pix: a cobrança Pix é confirmada manualmente pela clínica; Stripe e Mercado Pago confirmam por webhooks assinados.

## Stack

SolidJS + Vite no front, Hono + `node:sqlite` no back, TypeScript, validação com Zod, Nodemailer para SMTP, Vitest e Playwright. Node 24. Um único processo serve a API e o front compilado; banco SQLite em arquivo com WAL.

## Rodar local

Node.js 24 (o pacote exige `>=22.5`).

```bash
npm ci
npm run build
SEED_DEMO=1 npm start   # dados fictícios de demonstração, identificados como exemplo
```

Sem `SEED_DEMO`, o sistema começa vazio e a primeira conta é criada na tela inicial. O seed também roda com `npm run seed`. A aplicação responde em `http://localhost:4173` por padrão (`PORT`).

## Configuração

Copie `.env.example` para `.env` e preencha o que for usar:

| Variável | Para quê |
|---|---|
| `PORT`, `DATABASE_PATH`, `APP_URL` | servidor (padrão `4173`), banco SQLite (padrão `./velmia.db`) e URL pública |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | recuperação de senha e lembrete de consulta |
| `PIX_KEY`, `PIX_CITY` | cobrança Pix do plano |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | checkout e webhook assinado da Stripe |
| `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET` | checkout e webhook assinado do Mercado Pago |
| `NODE_ENV=production` | bloqueia `SEED_DEMO` e `npm run seed`; `ALLOW_DEMO_IN_PRODUCTION=1` libera a demo de propósito. O cookie de sessão vira `Secure` quando `APP_URL` é https |

## API e webhooks

API JSON em `/api`, com sessão no cookie `velmia_session` (HttpOnly, SameSite=Lax, 30 dias; `Secure` quando `APP_URL` é https). Health check: `GET /api/health`.

Webhooks: `POST /api/webhooks/stripe` e `POST /api/webhooks/mercadopago`, sempre com verificação de assinatura; id de evento repetido é ignorado.

## Testes

```bash
npm run check     # typecheck + eslint + prettier
npm test          # Vitest
npm run test:e2e  # Playwright, fluxo completo em 1440 e 390
npm run screenshots
```

## Produção

`npm run build` gera `dist/` (servidor) e `dist-web/` (front). Rode `node dist/main.js` atrás do seu proxy HTTPS, com `DATABASE_PATH` em volume persistente e as variáveis acima. Faça backup do arquivo SQLite. Em Relatório, o botão de exportação baixa os dados da clínica em JSON (completo) ou CSV (pacientes, consultas, guias); senhas e sessões nunca entram.

## Ecossistema

Funciona completo sozinho. Integração declarada, onde há fluxo real: lead de captação entra pelo hub de conversa (Ostiva) e vira paciente/agendamento aqui (`lead.criado` → agenda); confirmação, lembrete e cobrança saem como evento assinado pelo barramento de webhooks (Nuncia), por exemplo `cobranca.paga`. Hoje o produto é conectável pela API HTTP e pelos webhooks assinados de pagamento; o conector entre produtos ainda não está implementado e nenhuma tela depende dele.

## Documentação

- [CHANGELOG.md](CHANGELOG.md)
- [CONTRIBUTING.md](CONTRIBUTING.md)
- [SECURITY.md](SECURITY.md)
- [docs/decisions.md](docs/decisions.md)
- [projeto.json](projeto.json)
- [LICENSE](LICENSE) — MIT

## Licença

[MIT](LICENSE) © Edson Cantuaria A. Neto

# Refação visual — Velmia (20/12/2026)

Nome mantido. Funcionalidades, regras e preços intactos (servidor e API sem alteração).

## Decisões

- **Identidade:** verde-sálvia profundo (`#2F5443` ação, `#1F3A30` campo) sobre branco quente `#FBFAF7`. Fraunces só em títulos grandes (landing e título de página, uma palavra em itálico), Outfit na interface (peso máx. 600, `tnum` nativo). Raio 12 em painéis, 8 em botões e campos. Sem creme, pastel ou laranja.
- **Fingerprint:** registrado em `projeto.json` antes da implementação; difere de Vekaro em 6/6 e de Habora em 5/6 (layout, tipografia, cor, navegação, movimento).
- **Ícones:** só `lucide-solid` (importados por arquivo). `morphicons` removido; o chevron de estado agora é lucide + rotação por CSS.
- **Ícone próprio do Velmia:** `HeartPulse` do lucide-solid em disco sálvia profundo (marfim no rail, sálvia na landing), favicon com o mesmo desenho do pacote. Vekaro e Habora não devem repetir HeartPulse nem o disco sálvia.
- **Landing nova:** manchete serifada com BlurText por palavra; fio do dia que se preenche na rolagem (`--p` escrito direto no CSS, sem re-render) com nós por horário; lista de consultas entrando em sequência; prova interativa que reutiliza a grade real do app (conflito travado de verdade, encaixe às 09:20 ou em qualquer vão, faturamento que ganha uma guia nova); CountUp nos contadores; faixa de acesso em campo sálvia com a folha de login. Dados de exemplo rotulados. Sem primeira pessoa em pt/EN/ES; bandeiras flag-icons mantidas.
- **App:** agenda é uma grade posicionada pelo horário (`agenda-layout.ts`, com testes), colunas por profissional ou sala, encaixes sobrepostos em faixas, marcador de agora, clique no vão livre abre o agendamento com profissional e hora preenchidos, faixa da semana no lugar do mini-calendário, legenda de estados com ícone (forma, não só cor), lista cronológica no celular. Horários do formulário agora de 10 em 10 min (08:40 do seed não aparecia como opção).
- **Referências novas:** Refero Styles (Alden, clínica editorial) para registro sereno, serifa só em título e sálvia como ação; React Bits (AnimatedList, BlurText, CountUp) reescritos em CSS/JS próprio; Scrolltide (Fluxora/SELENE) para a palavra em itálico e a linha que desenha; Navbar Gallery (Health/Ease Health) para a decisão de navegação. Nenhum código ou conteúdo copiado.

## Navbar vs sidebar

Saí da sidebar Tempo de 248 px. Topbar com navegação horizontal ocuparia altura (a grade do dia já é alta) e esconderia 8 destinos em dropdowns; Vekaro já usa navbar branca de 52 px. Escolhi **rail de 76 px em sálvia profundo à esquerda**, ícone + rótulo curto (não só ícone, para não perder descoberta), grupos separados por fio, item ativo em marfim invertido, conta/idioma/sair num popover no rodapé, barra inferior no mesmo campo no celular. Ganha ~170 px de largura para as colunas de profissionais/salas e difere de Vekaro (topo branco) e Habora (sidebar branca de contexto).

## Arquivos

Novos: `web/src/{agenda,agenda-grid,agenda-form,agenda-layout,nav,status,landing,landing-auth,landing-billing,landing-motion,landing-parts,landing-proof,landing-sample}.ts(x)`, `web/src/{base,shell,views,agenda,landing}.css`, `web/public/favicon.svg`, `test/agenda-layout.test.ts`, `capturas/landing-prova-1440.png`.
Alterados: `App.tsx`, `ui.tsx`, `i18n.ts`, `main.tsx`, `views3.tsx` (import), `e2e/velmia.spec.ts`, `playwright.config.ts` (remove o banco do e2e antes de subir), `scripts/screenshots.mjs`, READMEs (4), `CHANGELOG.md`, `docs/decisions.md`, `projeto.json`, `package.json`.
Removidos: `web/src/styles.css`, `web/src/views1.tsx`.

## Resultados

- `npm run check`: verde (tsc servidor e web, eslint, prettier).
- `npm test`: 17/17 (11 existentes + 6 de layout da agenda).
- `npm run test:e2e`: 1/1, rodado repetidas vezes. Locators ajustados porque a landing mudou (título, prova de encaixe, `heading` exato "Agenda"); nenhuma asserção afrouxada, e foram adicionadas: conflito travado, encaixe, guia nova e desfazer.
- `npm run build`: verde.
- Capturas regeneradas em 1440 e 390.

## Ressalvas

- As views de pacientes, convênios, prontuário, faturamento e relatório herdaram a nova identidade só por tokens e componentes compartilhados (marcação intacta); vale uma passada visual do Edson.
- Rótulos internos das views continuam só em português (já era assim antes).
- Dependências: adicionados `lucide-solid`, `@fontsource-variable/outfit`, `@fontsource-variable/fraunces`; removidos `morphicons` e `@fontsource-variable/inter`.
- Sem push, deploy nem gasto.

## Auditoria de design 21/12/2026

- **Numeração removida da navegação.** O badge `.rail-count` do rail (contagem de consultas e contas vencidas), a prop `count` de `NavProps` e o `navCount` do `App.tsx` saíram; os números vivem na tela do domínio (a Agenda mostra Agendado/Confirmado/etc. na própria tela). Sem substituto por ponto de status. O e2e agora afirma que o rail não tem contador e que `aria-current` acompanha a navegação.
- **Colapsar/expandir: decisão de não fazer.** O rail de 76px já é a forma colapsada (ícone + rótulo curto) e a grade da agenda ganha a largura; expandir tomaria espaço da grade. No celular existem a barra inferior e a folha "Mais". Sem toggle.
- **UI nativa:** sem `alert/confirm/prompt`, `select`, `date`/`time`; os dois `input type=file` ficam `hidden` atrás de botão próprio.
- **Animação nova (uma):** a pílula do item ativo do rail desliza entre destinos (`transform: translateY`, 250 ms, `--ease`), posicionada por medição do item ativo (reposiciona em resize e no carregamento das fontes; sem transição no primeiro posicionamento). `prefers-reduced-motion: reduce` troca instantânea. Referência de padrão: microinteração de indicador de navegação deslizante catalogada no designspells.com (padrão extraído, sem código nem interface copiados).

### Passada 2 — todos os controles na identidade do produto

- **Inventário conferido (hover / foco / desabilitado / erro):** `.btn` (primary, ghost, outline, danger), `.icon-btn`, `.link`, `input` e `textarea` de `.field`, busca da agenda e busca global, `Picker` (combobox) e itens, `DateField` com calendário (dia hover, selecionado, fora do mês, foco, desabilitado, navegação de mês), `Modal` e `ConfirmModal`, toast e `toast-action`, `RowMenu`, menu "Mais ações" da consulta, `user-pop`, `more-sheet`, seletor de idioma (`lang-btn`, `lang-opt`), `segmented` (Profissionais/Salas), chips-filtro e `kpi-badge`, rail e barra inferior, `PhotoField` e anexo (botão próprio; `input type=file` fica `hidden`), tooltip.
- **Ausentes por não haver uso (nada inventado):** checkbox, radio, switch, `select` nativo, `input` de data/hora, `datalist`. O que o domínio pede (status, horário, convênio, "é encaixe?", ativo) já é `Picker`; datas são `DateField`.
- **Tooltip próprio (`tooltip.tsx`):** substitui todo `title=`; qualquer elemento com `data-tip` ganha a dica em hover (350 ms) e em foco por teclado (imediata), fecha com Esc, clique, rolagem ou saída. Fundo `--sage-deep`, texto `--on-field`, raio `--r-tag`, sombra discreta. `position: fixed` e centralizada no alvo (ou no ponteiro na coluna da agenda), então nenhum `overflow` da grade a corta; vira para baixo perto do topo e é mantida dentro da janela. `aria-label` preservado onde o `title` era a única explicação (barras do relatório ganharam `role="img"` + `aria-label`; botão de idioma já tinha). `data-tip=""` neutraliza a dica herdada (blocos amplos da agenda já mostram o status por extenso). Nenhum `title=` em `web/src` e e2e garante zero `[title]` nas telas logadas.
- **Desabilitado:** estilo para `.btn` (todas as variantes), `.link`, `.icon-btn`, `.row-menu-btn`, `.picker-btn`, `segmented`, itens de menu/picker/idioma, dia do calendário, inputs e textarea: opacidade reduzida, `cursor: not-allowed`, sem hover nem press. Envio duplo: `useBusy()` (ui.tsx) trava e desabilita o botão de salvar de consulta, paciente, profissional, sala, prontuário, faturamento/glosa e do formulário de acesso enquanto a requisição corre.
- **Erro:** `[aria-invalid="true"]` em input, textarea e `.picker-btn` com borda e anel de foco em `--err`; `.field-error` (componente `FieldError`, `role="alert"`) em 12,5 px. `Picker` e `DateField` aceitam `error`. Ligado sem regra nova: depois de uma falha ao salvar a consulta, paciente/profissional/sala vazios mostram o erro no campo; no acesso, e-mail/senha vazios após falha ficam `aria-invalid`. A mensagem do servidor continua no toast.
- **Decoração nativa:** `appearance: none` em button/input/textarea; sem botão limpar/lupa do `type=search`; sem `::-ms-reveal`/`::-ms-clear`; autofill sem amarelo/azul do navegador (fundo `--surface`, texto `--text`); placeholder em `--muted`.
- **Foco/hover corrigidos:** anel de foco dentro de painéis com overflow (itens de picker, menus, calendário, segmented) passou a ficar por dentro (antes era cortado); `segmented` ganhou hover; press nos itens de menu e ícones; `toast-action` com hover e anel visível sobre o toast de erro; dia selecionado do calendário mantém hover/foco; `aria-pressed` no dia selecionado.

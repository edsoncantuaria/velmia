import { expect, test } from "@playwright/test";

test("fluxo completo da clínica em 1440 e 390", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /horário certo/ })).toBeVisible();
  const landingMobileOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(landingMobileOverflow).toBeLessThanOrEqual(0);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /horário certo/ })).toBeVisible();
  await expect(page.getByText("GUIA-00001", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /Ana Beatriz Costa/ }).click();
  await expect(page.getByRole("status").getByText(/Conflito travado: Dra\. Marina/)).toBeVisible();
  await page.getByRole("button", { name: "Encaixar 09:20 com a Dra. Marina" }).click();
  await expect(page.getByRole("status").getByText(/Encaixe autorizado 09:20/)).toBeVisible();
  await expect(page.getByText("GUIA-00002", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Desfazer encaixe" }).click();
  await expect(page.getByText("GUIA-00002", { exact: true })).toHaveCount(0);
  await page.getByLabel("E-mail").fill("capturas@velmia.example.com");
  await page.getByLabel("Senha").fill("velmia-exemplo-2026");
  await page.getByRole("button", { name: "Entrar na clínica", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Agenda", exact: true })).toBeVisible();
  await expect(page.getByText("Ana Beatriz Costa").first()).toBeVisible();
  await expect(page.getByLabel("Buscar paciente")).toBeVisible();
  await expect(page.getByRole("button", { name: /Todos ·/ })).toBeVisible();

  // Rail sem contador numérico; pílula ativa acompanha a navegação.
  const rail = page.getByRole("navigation", { name: "Principal" }).first();
  await expect(rail.locator(".rail-count")).toHaveCount(0);
  for (const item of await rail.locator(".rail-item").all()) {
    expect(((await item.innerText()) ?? "").replace(/[^\d]/g, "")).toBe("");
  }
  await expect(rail.getByRole("button", { name: /Agenda/ })).toHaveAttribute("aria-current", "page");
  await rail.getByRole("button", { name: /Pacientes/ }).click();
  await expect(rail.getByRole("button", { name: /Pacientes/ })).toHaveAttribute("aria-current", "page");
  await expect(rail.getByRole("button", { name: /Agenda/ })).not.toHaveAttribute("aria-current", "page");
  await rail.getByRole("button", { name: /Agenda/ }).click();
  await expect(page.getByRole("heading", { name: "Agenda", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Agendar consulta" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Cancelar" }).click();

  await page.getByRole("button", { name: /Pacientes/ }).click();
  await expect(page.getByText("Carlos Eduardo Melo").first()).toBeVisible();
  await page.getByRole("button", { name: "Ações de Carlos Eduardo Melo" }).click();
  await page.getByRole("menuitem", { name: "Editar" }).click();
  await expect(page.getByRole("dialog", { name: "Paciente" })).toBeVisible();
  await page.getByRole("button", { name: "Cancelar" }).click();
  await page.getByLabel("Buscar paciente").fill("Paciente Inexistente XYZ");
  await expect(page.locator(".empty").getByRole("button", { name: "Cadastrar paciente" })).toBeVisible();
  await page.getByLabel("Buscar paciente").fill("");
  await page.getByRole("button", { name: "Cadastrar paciente" }).click();
  await page.getByLabel("Nome completo").fill("Paciente E2E");
  await page.getByLabel("E-mail para lembrete").fill("e2e@velmia.example.com");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Paciente E2E").first()).toBeVisible();

  await page.getByRole("button", { name: /Prontuários/ }).click();
  await expect(page.getByText(/dispneia/)).toBeVisible();
  await page.getByRole("button", { name: "Registrar evolução" }).click();
  await page.getByLabel("Evolução", { exact: true }).fill("Evolução registrada no teste de ponta a ponta.");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText(/ponta a ponta/)).toBeVisible();

  await page.getByRole("button", { name: /Convênios/ }).click();
  await expect(page.getByText("Saúde Exemplo").first()).toBeVisible();
  await page.getByRole("tab", { name: "Procedimentos" }).click();
  await expect(page.getByText("Consulta médica")).toBeVisible();

  await page.getByRole("button", { name: /Faturamento/ }).click();
  await expect(page.getByText("GUIA-00001", { exact: true })).toBeVisible();
  const aReceberBadge = page.getByRole("button", { name: /A receber/ });
  await expect(aReceberBadge).toHaveAttribute("aria-pressed", "false");
  await aReceberBadge.click();
  await expect(aReceberBadge).toHaveAttribute("aria-pressed", "true");
  await aReceberBadge.click();
  await page.getByRole("button", { name: /Glosado/ }).click();
  await expect(page.getByRole("tab", { name: "Glosas" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText(/Código do procedimento divergente/)).toBeVisible();
  await page.getByRole("tab", { name: "Guias" }).click();
  await page
    .getByRole("button", { name: /Ações da guia/ })
    .first()
    .click();
  await expect(page.getByRole("menuitem", { name: "Glosa" })).toBeVisible();
  await page.getByRole("menuitem", { name: "Receber" }).click();
  await expect(page.getByRole("dialog", { name: "Registrar recebimento" })).toBeVisible();
  await page.getByRole("button", { name: "Cancelar" }).click();

  await page.getByRole("button", { name: /Relatório/ }).click();
  await expect(page.getByText("Faturado").first()).toBeVisible();
  const faltasBadge = page.getByRole("button", { name: /Faltas/ });
  await expect(faltasBadge).toHaveAttribute("aria-pressed", "false");
  await faltasBadge.click();
  await expect(faltasBadge).toHaveAttribute("aria-pressed", "true");
  await faltasBadge.click();

  // Plano e cobrança: fora da navegação, abre pelo menu da conta; Esc e clique fora fecham.
  await expect(rail.getByRole("button", { name: /Plano/ })).toHaveCount(0);
  const account = page.getByRole("button", { name: /^Menu da conta/ });
  await account.press("Enter");
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(account).toBeFocused();
  await account.click();
  await page.mouse.click(700, 500);
  await expect(page.getByRole("menu")).toHaveCount(0);
  await account.click();
  await page.getByRole("menuitem", { name: /Plano e cobrança/ }).click();
  await expect(page.getByRole("heading", { name: "Plano e cobrança" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Trocar para este" }).first()).toBeVisible();
  await page.getByRole("tab", { name: "Cobranças" }).click();
  await page.getByRole("button", { name: "Nova cobrança" }).click();
  await page.getByRole("button", { name: "Gerar cobrança", exact: true }).click();
  await expect(page.getByRole("status").getByText(/não configurado/)).toBeVisible();
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();

  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .getByRole("button", { name: /agenda/i })
    .last()
    .click();
  await expect(page.getByRole("heading", { name: "Agenda", exact: true })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  // 401 do /api/me sem sessão e 503 do provedor não configurado são respostas esperadas.
  expect(errors.filter((e) => !/401|503/.test(e))).toEqual([]);
});

test("conta nova no celular: primeiro uso, fluxo entre telas, idioma interno e exportação", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  // Nenhuma janela nativa (alert/confirm/prompt) pode abrir em nenhum momento.
  page.on("dialog", (dialog) => {
    errors.push(`dialog nativo: ${dialog.message()}`);
    void dialog.dismiss();
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Ainda sem conta" }).click();
  await page.getByLabel("Nome da clínica").fill("Clínica Sistêmica");
  await page.getByLabel("Nome", { exact: true }).fill("Dona Sistêmica");
  await page.getByLabel("E-mail").fill(`sistemico-${Date.now()}@velmia.example.com`);
  await page.getByLabel("Senha").fill("senha-forte-123");
  await page.getByRole("button", { name: "Criar conta", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Agenda", exact: true })).toBeVisible();
  // Primeiro uso: sem profissional, a agenda explica o que fazer.
  await expect(page.getByText(/Cadastre um profissional para montar a agenda/)).toBeVisible();

  const go = async (name: RegExp) => {
    await page.getByRole("button", { name: "Mais", exact: true }).click();
    await page.getByRole("button", { name }).click();
  };
  const bottom = (name: RegExp) => page.locator(".bottom-bar").getByRole("button", { name });

  await bottom(/Equipe e salas/).click();
  await page.getByRole("button", { name: "Cadastrar profissional" }).click();
  await page.getByLabel("Nome completo").fill("Dr. Novo Fluxo");
  await page.getByLabel("Especialidade").fill("Clínica geral");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Dr. Novo Fluxo").first()).toBeVisible();
  await page.getByRole("tab", { name: "Salas" }).click();
  await page.getByRole("button", { name: "Nova sala" }).click();
  await page.getByLabel("Nome da sala").fill("Sala Nova");
  await page.getByLabel("Uso", { exact: true }).fill("Consultório");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("cell", { name: "Sala Nova" })).toBeVisible();

  await bottom(/Pacientes/).click();
  await page.getByRole("button", { name: "Cadastrar paciente" }).first().click();
  await page.getByLabel("Nome completo").fill("Paciente Fluxo");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Paciente Fluxo").first()).toBeVisible();

  await bottom(/Agenda/).click();
  await page.getByRole("button", { name: "Agendar consulta" }).first().click();
  await expect(page.getByRole("dialog", { name: "Agendar consulta" })).toBeVisible();
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Consulta salva na agenda.")).toBeVisible();
  await expect(page.locator(".agenda-list").getByText("Paciente Fluxo")).toBeVisible();

  // Faturamento: lançar conta avulsa, receber parcial, ver recibo e cancelar outra guia pelo modal do sistema.
  await go(/Faturamento/);
  await page.getByRole("button", { name: "Lançar conta" }).click();
  await page.getByLabel("Valor (R$)").fill("100,00");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Faturamento atualizado.")).toBeVisible();
  await page.getByRole("button", { name: /Ações da guia/ }).click();
  await page.getByRole("menuitem", { name: "Receber" }).click();
  await page.getByLabel("Valor (R$)").fill("40,00");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Faturamento atualizado.")).toBeVisible();
  await page.getByRole("button", { name: /Ações da guia/ }).click();
  await page.getByRole("menuitem", { name: "Recibo" }).click();
  await expect(page.getByRole("dialog", { name: "Recibo da guia" })).toBeVisible();
  await expect(page.getByRole("dialog").getByText("R$ 40,00").first()).toBeVisible();
  await page.getByRole("button", { name: "Fechar" }).click();
  await page.getByRole("button", { name: "Lançar conta" }).click();
  await page.getByLabel("Valor (R$)").fill("55,00");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Faturamento atualizado.")).toBeVisible();
  await page
    .getByRole("button", { name: /Ações da guia/ })
    .last()
    .click();
  await page.getByRole("menuitem", { name: "Cancelar guia" }).click();
  await expect(page.getByRole("alertdialog", { name: "Cancelar guia" })).toBeVisible();
  await page.getByRole("alertdialog").getByRole("button", { name: "Cancelar guia" }).click();
  await expect(page.getByText("Guia cancelada.")).toBeVisible();

  // Relatório: exportação acessível; idioma interno trocado para inglês.
  await go(/Relatório/);
  await page.getByRole("tab", { name: "Exportar dados" }).click();
  await expect(page.getByRole("link", { name: "Tudo (JSON)" })).toHaveAttribute("href", "/api/export");
  await page.getByRole("button", { name: /^Menu da conta/ }).click();
  await page.getByRole("button", { name: /Idioma|Language/ }).click();
  await page.getByRole("option", { name: "English (United States)" }).click();
  await expect(page.getByRole("heading", { name: "Export clinic data" })).toBeVisible();
  // Plano no celular: pelo avatar do topo, nunca pela barra.
  if (!(await page.getByRole("menu").isVisible()))
    await page.getByRole("button", { name: /^Account menu/ }).click();
  await page.getByRole("menuitem", { name: /Plan and billing/ }).click();
  await expect(page.getByRole("heading", { name: "Plan and billing" })).toBeVisible();
  await page.getByRole("button", { name: "More", exact: true }).click();
  await page.getByRole("button", { name: "Billing" }).click();
  await expect(page.getByRole("button", { name: "Add bill" })).toBeVisible();
  await expect(page.getByText("Canceled").first()).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  expect(errors.filter((e) => !/401|503/.test(e))).toEqual([]);
});

test("controles próprios: sem tooltip nativo, dica própria em hover e foco, Esc fecha, estados de erro e bloqueio", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /horário certo/ })).toBeVisible();

  // Hover: a dica própria aparece depois do atraso curto e some ao sair.
  const lang = page.locator(".lang-btn").first();
  await lang.hover();
  const tip = page.getByRole("tooltip");
  await expect(tip).toHaveText("Português (Brasil)");
  await page.mouse.move(700, 600);
  await expect(tip).toHaveCount(0);

  // Foco por teclado: aparece sem atraso e Esc fecha.
  await lang.focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(tip).toHaveText("Português (Brasil)");
  await page.keyboard.press("Escape");
  await expect(tip).toHaveCount(0);

  // Login com campos vazios: campos marcados como inválidos e botão volta a ficar disponível.
  await page.getByLabel("E-mail").fill("");
  await page.getByLabel("Senha").fill("");
  await page.getByRole("button", { name: "Entrar na clínica", exact: true }).click();
  await expect(page.getByLabel("E-mail")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByLabel("Senha")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByRole("button", { name: "Entrar na clínica", exact: true })).toBeEnabled();

  await page.getByLabel("E-mail").fill("capturas@velmia.example.com");
  await page.getByLabel("Senha").fill("velmia-exemplo-2026");
  await page.getByRole("button", { name: "Entrar na clínica", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Agenda", exact: true })).toBeVisible();

  // Sistema logado: nenhum title= nativo em nenhuma tela principal.
  const rail = page.getByRole("navigation", { name: "Principal" }).first();
  for (const name of [
    /Agenda/,
    /Pacientes/,
    /Profissionais|Equipe/,
    /Prontuário/,
    /Faturamento/,
    /Relatório/,
  ]) {
    const item = rail.getByRole("button", { name });
    if (await item.count()) await item.first().click();
    await expect(page.locator("[title]")).toHaveCount(0);
  }

  // Busca sem decoração nativa e controles sem aparência do sistema.
  await rail.getByRole("button", { name: /Agenda/ }).click();
  await expect(page.getByLabel("Buscar paciente")).toHaveCSS("appearance", "none");

  // Botão salvar bloqueado ganha o estilo da casa (cursor not-allowed, opacidade reduzida).
  await page.getByRole("button", { name: "Agendar consulta" }).click();
  const save = page.getByRole("button", { name: "Salvar", exact: true });
  await save.evaluate((el) => ((el as HTMLButtonElement).disabled = true));
  await expect(save).toHaveCSS("cursor", "not-allowed");
  await expect(save).toHaveCSS("opacity", "0.5");
});

test("cadastros completos: convênio do paciente, ficha, arquivo, estorno e conta", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByLabel("E-mail").fill("capturas@velmia.example.com");
  await page.getByLabel("Senha").fill("velmia-exemplo-2026");
  await page.getByRole("button", { name: "Entrar na clínica", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Agenda", exact: true })).toBeVisible();
  const rail = page.getByRole("navigation", { name: "Principal" }).first();
  const dialog = page.getByRole("dialog").last();

  // Consulta nova: o convênio e o preço acompanham o paciente escolhido.
  await page.getByRole("button", { name: "Agendar consulta" }).first().click();
  await dialog.getByRole("button", { name: /^Paciente/ }).click();
  await page.getByRole("option", { name: "Carlos Eduardo Melo" }).click();
  await expect(dialog.getByRole("button", { name: /^Convênio/ })).toContainText("Odonto Exemplo");
  await dialog.getByRole("button", { name: /^Paciente/ }).click();
  await page.getByRole("option", { name: "João Pedro Almeida" }).click();
  await expect(dialog.getByRole("button", { name: /^Convênio/ })).toContainText("Particular");
  await expect(dialog.getByText(/Valor previsto da guia/)).toBeVisible();
  await dialog.getByRole("button", { name: "Cancelar" }).click();

  // Busca do topo abre a ficha; da ficha sai a consulta já com o paciente.
  await rail.getByRole("button", { name: "Convênios" }).click();
  await page.getByLabel("Busca global de paciente").fill("Fernanda");
  await page
    .locator(".head-search-results")
    .getByRole("button", { name: /Fernanda/ })
    .click();
  const file = page.getByRole("dialog", { name: "Ficha do paciente" });
  await file.getByRole("tab", { name: /Evoluções/ }).click();
  await expect(file.getByText(/cefaleia/)).toBeVisible();
  await file.getByRole("button", { name: "Agendar consulta" }).click();
  await expect(dialog.getByRole("button", { name: /^Paciente/ })).toContainText("Fernanda Rocha");
  await expect(dialog.getByRole("button", { name: /^Convênio/ })).toContainText("Saúde Exemplo");
  await dialog.getByRole("button", { name: "Cancelar" }).click();

  // Sala sem uso: cria, arquiva e exclui com o modal do sistema.
  await rail.getByRole("button", { name: "Equipe e salas" }).click();
  await page.getByRole("tab", { name: "Salas" }).click();
  await page.getByRole("button", { name: "Nova sala" }).click();
  await page.getByLabel("Nome da sala").fill("Sala Temporária");
  await page.getByRole("button", { name: "Salvar" }).click();
  const row = page.getByRole("row", { name: /Sala Temporária/ });
  await row.getByRole("button", { name: "Arquivar" }).click();
  await expect(row.getByText("Arquivado")).toBeVisible();
  await row.getByRole("button", { name: "Excluir" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Excluir" }).click();
  await expect(row).toHaveCount(0);

  // Recebimento estornado volta ao saldo.
  await rail.getByRole("button", { name: "Faturamento" }).click();
  await page.getByLabel("Buscar guia").fill("GUIA-00002");
  await page.getByRole("button", { name: /Ações da guia/ }).click();
  await page.getByRole("menuitem", { name: "Receber" }).click();
  await page.getByLabel("Valor (R$)").fill("40,00");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Faturamento atualizado.")).toBeVisible();
  await page.getByRole("button", { name: /Ações da guia/ }).click();
  await page.getByRole("menuitem", { name: "Recibo" }).click();
  await page.getByRole("button", { name: "Estornar", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Estornar" }).click();
  await expect(page.getByText("Estornado", { exact: true })).toBeVisible();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Fechar" }).click();

  // Prontuário liga consulta de outro dia; conta muda o nome da clínica.
  await rail.getByRole("button", { name: "Prontuários" }).click();
  await page.getByRole("button", { name: "Registrar evolução" }).click();
  await dialog.getByRole("button", { name: /^Consulta ligada/ }).click();
  await expect(page.getByRole("option")).not.toHaveCount(1);
  await page.keyboard.press("Escape");
  await dialog.getByRole("button", { name: "Cancelar" }).click();
  await page.getByRole("button", { name: /^Menu da conta/ }).click();
  await page.getByRole("menuitem", { name: "Minha conta" }).click();
  await page.getByLabel("Nome da clínica").fill("Clínica Exemplo Renomeada");
  await page.getByRole("button", { name: "Salvar dados" }).click();
  await expect(page.getByText("Conta atualizada.")).toBeVisible();
  await expect(page.locator(".content-head p")).toHaveText("Clínica Exemplo Renomeada");
  expect(errors.filter((e) => !/401|503/.test(e))).toEqual([]);
});

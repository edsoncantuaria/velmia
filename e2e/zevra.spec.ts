import { expect, test } from "@playwright/test";

test("fluxo completo da clínica em 1440 e 390", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /agenda, o prontuário/ })).toBeVisible();
  await page.getByLabel("E-mail").fill("capturas@zevra.example.com");
  await page.getByLabel("Senha").fill("zevra-exemplo-2026");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Agenda" })).toBeVisible();
  await expect(page.getByText("Ana Beatriz Costa").first()).toBeVisible();
  await expect(page.getByLabel("Buscar paciente")).toBeVisible();
  await expect(page.getByRole("button", { name: /Todos ·/ })).toBeVisible();

  await page.getByRole("button", { name: "Agendar consulta" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Cancelar" }).click();

  await page.getByRole("button", { name: /Pacientes/ }).click();
  await expect(page.getByText("Carlos Eduardo Melo")).toBeVisible();
  await page.getByRole("button", { name: "Cadastrar paciente" }).click();
  await page.getByLabel("Nome completo").fill("Paciente E2E");
  await page.getByLabel("E-mail para lembrete").fill("e2e@zevra.example.com");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Paciente E2E")).toBeVisible();

  await page.getByRole("button", { name: /Prontuários/ }).click();
  await expect(page.getByText(/dispneia/)).toBeVisible();
  await page.getByRole("button", { name: "Registrar evolução" }).click();
  await page.getByLabel("Evolução").fill("Evolução registrada no teste de ponta a ponta.");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText(/ponta a ponta/)).toBeVisible();

  await page.getByRole("button", { name: /Convênios/ }).click();
  await expect(page.getByText("Saúde Exemplo").first()).toBeVisible();
  await expect(page.getByText("Consulta médica")).toBeVisible();

  await page.getByRole("button", { name: /Faturamento/ }).click();
  await expect(page.getByText("GUIA-00001")).toBeVisible();
  await expect(page.getByText(/Código do procedimento divergente/)).toBeVisible();

  await page.getByRole("button", { name: /Relatório/ }).click();
  await expect(page.getByText("Atendimentos")).toBeVisible();

  await page.getByRole("button", { name: /Plano/ }).click();
  await expect(page.getByText("Plano atual")).toBeVisible();
  await page.getByRole("button", { name: "Gerar cobrança" }).click();
  await expect(page.getByText(/não está configurado/)).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .getByRole("button", { name: /agenda/ })
    .last()
    .click();
  await expect(page.getByRole("heading", { name: "Agenda" })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  // 401 do /api/me sem sessão e 503 do provedor não configurado são respostas esperadas.
  expect(errors.filter((e) => !/401|503/.test(e))).toEqual([]);
});

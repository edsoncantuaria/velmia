import { expect, test } from "@playwright/test";

test("fluxo completo da clínica em 1440 e 390", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /agenda, o prontuário/ })).toBeVisible();
  await page.getByLabel("Meu e-mail").fill("capturas@zevra.example.com");
  await page.getByLabel("Minha senha").fill("zevra-exemplo-2026");
  await page.getByRole("button", { name: "Eu entro", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Minha agenda" })).toBeVisible();
  await expect(page.getByText("Ana Beatriz Costa").first()).toBeVisible();
  await expect(page.getByLabel("Buscar paciente")).toBeVisible();
  await expect(page.getByRole("button", { name: /Todos ·/ })).toBeVisible();

  await page.getByRole("button", { name: "Eu agendo uma consulta" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Cancelar" }).click();

  await page.getByRole("button", { name: /Meus pacientes/ }).click();
  await expect(page.getByText("Carlos Eduardo Melo")).toBeVisible();
  await page.getByRole("button", { name: "Eu cadastro um paciente" }).click();
  await page.getByLabel("Nome completo").fill("Paciente E2E");
  await page.getByLabel("E-mail para lembrete").fill("e2e@zevra.example.com");
  await page.getByRole("button", { name: "Eu salvo" }).click();
  await expect(page.getByText("Paciente E2E")).toBeVisible();

  await page.getByRole("button", { name: /Meus prontuários/ }).click();
  await expect(page.getByText(/dispneia/)).toBeVisible();
  await page.getByRole("button", { name: "Eu registro uma evolução" }).click();
  await page.getByLabel("Minha evolução").fill("Evolução registrada no teste de ponta a ponta.");
  await page.getByRole("button", { name: "Eu salvo" }).click();
  await expect(page.getByText(/ponta a ponta/)).toBeVisible();

  await page.getByRole("button", { name: /Meus convênios/ }).click();
  await expect(page.getByText("Saúde Exemplo").first()).toBeVisible();
  await expect(page.getByText("Consulta médica")).toBeVisible();

  await page.getByRole("button", { name: /Meu faturamento/ }).click();
  await expect(page.getByText("GUIA-00001")).toBeVisible();
  await expect(page.getByText(/Código do procedimento divergente/)).toBeVisible();

  await page.getByRole("button", { name: /Meu relatório/ }).click();
  await expect(page.getByText("Atendimentos")).toBeVisible();

  await page.getByRole("button", { name: /Meu plano/ }).click();
  await expect(page.getByText("Meu plano atual")).toBeVisible();
  await page.getByRole("button", { name: "Eu gero a cobrança" }).click();
  await expect(page.getByText(/não está configurado/)).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .getByRole("button", { name: /agenda/ })
    .last()
    .click();
  await expect(page.getByRole("heading", { name: "Minha agenda" })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  // 401 do /api/me sem sessão e 503 do provedor não configurado são respostas esperadas.
  expect(errors.filter((e) => !/401|503/.test(e))).toEqual([]);
});

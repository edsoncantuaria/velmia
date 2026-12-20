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
  await expect(page.getByText("Consulta médica")).toBeVisible();

  await page.getByRole("button", { name: /Faturamento/ }).click();
  await expect(page.getByText("GUIA-00001", { exact: true })).toBeVisible();
  await expect(page.getByText(/Código do procedimento divergente/)).toBeVisible();
  const aReceberBadge = page.getByRole("button", { name: /A receber/ });
  await expect(aReceberBadge).toHaveAttribute("aria-pressed", "false");
  await aReceberBadge.click();
  await expect(aReceberBadge).toHaveAttribute("aria-pressed", "true");
  await aReceberBadge.click();
  await page.getByRole("button", { name: /Glosado/ }).click();
  await expect(page.getByRole("heading", { name: "Glosas" })).toBeInViewport();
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

  await page.getByRole("button", { name: /Plano/ }).click();
  await expect(page.getByText("Plano atual")).toBeVisible();
  await page.getByRole("button", { name: "Gerar cobrança" }).click();
  await expect(page.getByRole("status").getByText(/não configurado/)).toBeVisible();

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

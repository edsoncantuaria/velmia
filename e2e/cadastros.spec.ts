import { expect, test, type Page } from "@playwright/test";

/** Conta nova e vazia: nenhum cadastro, para os CTAs aparecerem. */
async function newClinic(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Ainda sem conta" }).click();
  await page.getByLabel("Nome da clínica").fill("Clínica Vazia");
  await page.getByLabel("Nome", { exact: true }).fill("Dona Vazia");
  await page.getByLabel("E-mail").fill(`vazia-${Date.now()}-${Math.random()}@velmia.example.com`);
  await page.getByLabel("Senha").fill("senha-forte-123");
  await page.getByRole("button", { name: "Criar conta", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Agenda", exact: true })).toBeVisible();
}

const rail = (page: Page, name: string) => page.locator(".rail").getByRole("button", { name }).click();
/** O modal de cima: o último aberto. */
const top = (page: Page) => page.getByRole("dialog").last();
const save = (page: Page) => top(page).getByRole("button", { name: "Salvar", exact: true }).click();

test("tabela de preços: CTA cria o que falta, seleciona e o preço aparece na grade", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await newClinic(page);
  await rail(page, "Convênios");
  await page.getByRole("tab", { name: "Tabela de preços" }).click();
  await page.getByRole("button", { name: "Novo preço" }).click();

  const insurer = top(page).getByRole("button", { name: /^Convênio do preço/ });
  await top(page).getByRole("button", { name: "Novo convênio" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(2);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Novo preço" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await top(page).getByRole("button", { name: "Novo convênio" }).click();
  await top(page).getByLabel("Nome do convênio").fill("Vida Plena");
  await save(page);
  await expect(insurer).toContainText("Vida Plena");

  await top(page).getByRole("button", { name: "Novo procedimento" }).click();
  await top(page).getByLabel("Nome do procedimento").fill("Avaliação");
  await save(page);
  await expect(top(page).getByRole("button", { name: /^Procedimento do preço/ })).toContainText("Avaliação");

  // Escolha pela lista, com o menu inteiro dentro da janela.
  await insurer.click();
  await expect(page.getByRole("option", { name: "Vida Plena" })).toBeInViewport({ ratio: 1 });
  await page.getByRole("option", { name: "Vida Plena" }).click();
  await top(page)
    .getByRole("button", { name: /^Procedimento do preço/ })
    .click();
  await page.getByRole("option", { name: "Avaliação" }).click();
  await top(page).getByLabel("Preço do convênio (R$)").fill("99,00");
  await top(page).getByRole("button", { name: "Salvar preço" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Preço de Avaliação · Vida Plena" })).toHaveText(/99,00/);
});

test("consulta em conta vazia: cada CTA abre o cadastro por cima e já seleciona o item", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await newClinic(page);
  await page.locator(".agenda-cta").click();
  const booking = page.getByRole("dialog", { name: "Agendar consulta" });
  const picker = (name: RegExp) => booking.getByRole("button", { name });
  const create = async (cta: string, field: string, value: string) => {
    await booking.getByRole("button", { name: cta }).click();
    await top(page).getByLabel(field).fill(value);
    await save(page);
    await expect(page.getByRole("dialog")).toHaveCount(1);
  };
  await create("Novo paciente", "Nome completo", "Paciente Um");
  await create("Novo profissional", "Nome completo", "Dra. Um");
  await create("Nova sala", "Nome da sala", "Sala Um");
  await create("Novo procedimento", "Nome do procedimento", "Avaliação");
  await create("Novo convênio", "Nome do convênio", "Vida Plena");
  await expect(picker(/^Paciente/)).toContainText("Paciente Um");
  await expect(picker(/^Profissional/)).toContainText("Dra. Um");
  await expect(picker(/^Sala/)).toContainText("Sala Um");
  await expect(picker(/^Procedimento/)).toContainText("Avaliação");
  await expect(picker(/^Convênio/)).toContainText("Vida Plena");
  await booking.getByRole("button", { name: "Definir preço do convênio" }).click();
  await top(page).getByLabel("Preço do convênio (R$)").fill("80,00");
  await top(page).getByRole("button", { name: "Salvar preço" }).click();
  await expect(booking.getByText(/Valor previsto da guia: R\$\s80,00/)).toBeVisible();
  await save(page);
  await expect(page.getByText("Consulta salva na agenda.")).toBeVisible();
});

test("cadastro pelo botão do topo, em modal, sem formulário no rodapé", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await newClinic(page);
  const sections: [string, string | null, string][] = [
    ["Convênios", "Convênios", "Novo convênio"],
    ["Convênios", "Procedimentos", "Novo procedimento"],
    ["Convênios", "Tabela de preços", "Novo preço"],
    ["Equipe e salas", "Profissionais", "Cadastrar profissional"],
    ["Equipe e salas", "Salas", "Nova sala"],
    ["Pacientes", null, "Cadastrar paciente"],
    ["Faturamento", "Guias", "Lançar conta"],
    ["Plano e cobrança", "Cobranças", "Nova cobrança"],
    ["Prontuários", null, "Registrar evolução"],
  ];
  for (const [view, tab, action] of sections) {
    if (view === "Plano e cobrança") {
      await page.getByRole("button", { name: /^Menu da conta/ }).click();
      await page.getByRole("menuitem", { name: view }).click();
    } else await rail(page, view);
    if (tab) await page.getByRole("tab", { name: tab, exact: true }).click();
    // Fora de modal, a tela não tem campo de cadastro: só busca e filtros.
    await expect(page.locator("main textarea, main input:not([type=search])")).toHaveCount(
      view === "Pacientes" ? 1 : 0,
    );
    const button = page.getByRole("button", { name: action, exact: true }).first();
    const box = (await button.boundingBox())!;
    expect(box.y).toBeLessThan(360);
    await button.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  // Abas pelo teclado.
  await rail(page, "Convênios");
  await page.getByRole("tab", { name: "Convênios" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Procedimentos" })).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("End");
  await expect(page.getByRole("tab", { name: "Tabela de preços" })).toBeFocused();
});

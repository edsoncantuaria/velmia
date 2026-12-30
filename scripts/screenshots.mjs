import { spawn } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { chromium } from "@playwright/test";

const port = 4319;
const dbPath = "/tmp/velmia-screenshots.db";
rmSync(dbPath, { force: true });
mkdirSync("capturas", { recursive: true });
const server = spawn("node", ["dist/main.js"], {
  env: { ...process.env, PORT: String(port), DATABASE_PATH: dbPath, SEED_DEMO: "1" },
  stdio: "inherit",
});
const wait = async () => {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/health`);
      if (res.ok) return;
    } catch {
      /* sobe ainda */
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("servidor não subiu");
};
try {
  await wait();
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.waitForTimeout(600);
  await page.screenshot({ path: "capturas/landing-1440.png" });
  await page.locator("#prova").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: /Encaixar 09:20/ }).click();
  await page.locator("#prova").evaluate((el) => el.scrollIntoView({ block: "start" }));
  await page.waitForTimeout(400);
  await page.screenshot({ path: "capturas/landing-prova-1440.png" });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: "capturas/landing-390.png" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByLabel("E-mail").fill("capturas@velmia.example.com");
  await page.getByLabel("Senha").fill("velmia-exemplo-2026");
  await page.getByRole("button", { name: "Entrar na clínica", exact: true }).click();
  await page.getByRole("heading", { name: "Agenda", exact: true }).waitFor();
  // O ponteiro fica onde estava o botão de entrar; fora da grade, nenhuma dica cobre a captura.
  await page.mouse.move(0, 0);
  await page.waitForTimeout(400);
  await page.screenshot({ path: "capturas/agenda-1440.png" });
  for (const [nav, file] of [
    ["Pacientes", "pacientes"],
    ["Prontuários", "prontuario"],
    ["Faturamento", "faturamento"],
    ["Relatório", "relatorio"],
  ]) {
    await page.getByRole("button", { name: new RegExp(nav) }).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `capturas/${file}-1440.png` });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .getByRole("button", { name: /agenda/i })
    .last()
    .click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: "capturas/agenda-390.png" });
  await page
    .getByRole("button", { name: /pacientes/i })
    .last()
    .click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: "capturas/pacientes-390.png" });
  await browser.close();
  console.log("capturas gravadas em capturas/");
} finally {
  server.kill("SIGTERM");
}

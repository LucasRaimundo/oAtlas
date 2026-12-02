import { expect, test } from "@playwright/test";

test("entidade inexistente mostra o aviso e fica fora dos buscadores", async ({ page }) => {
  await page.goto("/entidade/nao-existe");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Entidade não encontrada");
  // O Next repete a meta no streaming; basta que nenhuma permita indexar e que ao menos uma proíba.
  const robots = page.locator('meta[name="robots"]');
  await expect(robots.and(page.locator('[content*="noindex"]'))).not.toHaveCount(0);
  await expect(robots.and(page.locator(':not([content*="noindex"])'))).toHaveCount(0);
});

test("com a API fora, a página avisa e oferece tentar de novo, sem detalhes técnicos", async ({ page }) => {
  await page.goto("/entidade/indisponivel");

  // O Next mantém outro role="alert" vazio na página, o anunciador de rotas.
  const alert = page.getByRole("alert").filter({ hasText: "Não foi possível" });
  await expect(alert.getByRole("heading", { level: 1 })).toHaveText("Não foi possível carregar esta entidade");
  await expect(alert.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
  await expect(page.locator("body")).not.toContainText("503");
});

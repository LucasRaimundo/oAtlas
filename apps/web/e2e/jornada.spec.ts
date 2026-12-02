import { expect, test, type Page } from "@playwright/test";

/** Segue o cartão de uma relação em "Continue a viagem" e confere que chegou à página certa. */
async function travelTo(page: Page, name: string, slug: string) {
  const journey = page.getByRole("region", { name: "Continue a viagem" });
  await journey.getByRole("link", { name: new RegExp(name) }).click();

  await expect(page).toHaveURL(`/entidade/${slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
}

test("jornada 3: Império Romano → Júlio César → Guerras Gálicas pelas relações", async ({ page }) => {
  await page.goto("/entidade/imperio-romano");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Império Romano");

  await travelTo(page, "Júlio César", "julio-cesar");
  await travelTo(page, "Guerras Gálicas", "guerras-galicas");
});

test.describe("salto pelo sumário", () => {
  test("no desktop, a lista lateral leva à seção e passa a destacá-la", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "a lista lateral só existe a partir de 1280 px");
    await page.goto("/entidade/imperio-romano");
    const nav = page.getByRole("navigation", { name: "Seções" });
    const target = nav.getByRole("link", { name: /Legado/ });
    await expect(target).not.toHaveAttribute("aria-current");

    await target.click();

    await expect(page.getByRole("heading", { level: 2, name: "Legado" })).toBeInViewport();
    await expect(target).toHaveAttribute("aria-current", "location");
    await expect(nav.locator('[aria-current="location"]')).toHaveCount(1);
  });

  test("no celular, o menu recolhível leva à seção, fecha e mostra a seção atual", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "celular", "o menu recolhível só aparece abaixo de 1280 px");
    await page.goto("/entidade/imperio-romano");
    // Fechado, o menu esconde a navegação dos papéis acessíveis; o seletor CSS a encontra mesmo assim.
    const menu = page.locator('details:has(nav[aria-label="Seções"])');
    const summary = menu.locator("summary");

    await summary.click();
    await menu.getByRole("link", { name: /Expansão/ }).click();

    await expect(page.getByRole("heading", { level: 2, name: "Expansão" })).toBeInViewport();
    await expect(menu).not.toHaveAttribute("open");
    await expect(summary).toContainText("Expansão");
  });
});

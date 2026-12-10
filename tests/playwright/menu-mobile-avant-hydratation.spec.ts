import { test, expect } from "@playwright/test";

// Sur un réseau mobile, l'application met plusieurs secondes à s'hydrater :
// le ☰ (bouton Vue) restait inerte pendant ce temps et « on n'arrivait pas à
// ouvrir le menu au début ». Le script de tête (nuxt.config.ts) prend le relais
// jusqu'au montage de SiteHeader.vue.
test.describe("Menu mobile avant l'hydratation", () => {
  test("le ☰ ouvre le menu avant le chargement du JavaScript, et l'état est repris ensuite", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    let liberer: () => void = () => {};
    const bloque = new Promise<void>((r) => { liberer = r; });
    await page.route("**/_nuxt/**/*.js", async (route) => {
      await bloque;
      await route.continue();
    });
    // Les scripts module retardent DOMContentLoaded : on attend seulement le HTML.
    await page.goto("/", { waitUntil: "commit" });
    await page.locator("button.burger").waitFor();

    const entete = page.locator(".site-header");
    await page.locator("button.burger").click();
    await expect(entete).toHaveClass(/menu-open/);
    await expect(page.locator(".nav-mobile")).toBeVisible();
    await expect(page.locator("button.burger")).toHaveAttribute("aria-expanded", "true");

    liberer();
    await page.waitForFunction(() => (window as any).__menuAvantHydratation === null, null, { timeout: 20000 });
    await expect(entete).toHaveClass(/menu-open/);
    // Après hydratation, c'est Vue qui pilote : un nouveau toucher ferme le menu.
    await page.locator("button.burger").click();
    await expect(entete).not.toHaveClass(/menu-open/);
  });

  test("ouvert puis refermé avant l'hydratation : le menu reste fermé ensuite", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    let liberer: () => void = () => {};
    const bloque = new Promise<void>((r) => { liberer = r; });
    await page.route("**/_nuxt/**/*.js", async (route) => {
      await bloque;
      await route.continue();
    });
    // Les scripts module retardent DOMContentLoaded : on attend seulement le HTML.
    await page.goto("/", { waitUntil: "commit" });
    await page.locator("button.burger").waitFor();
    const burger = page.locator("button.burger");
    await burger.click();
    await burger.click();
    liberer();
    await page.waitForFunction(() => (window as any).__menuAvantHydratation === null, null, { timeout: 20000 });
    await expect(page.locator(".site-header")).not.toHaveClass(/menu-open/);
    await burger.click();
    await expect(page.locator(".site-header")).toHaveClass(/menu-open/);
  });
});

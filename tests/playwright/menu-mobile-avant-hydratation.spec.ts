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

  test("touchers répétés pendant le chargement : l'état final reste cohérent", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route("**/_nuxt/**/*.js", async (route) => {
      await new Promise((r) => setTimeout(r, 1500));
      await route.continue();
    });
    await page.goto("/", { waitUntil: "commit" });
    const burger = page.locator("button.burger");
    await burger.waitFor();
    const debut = Date.now();
    while (Date.now() - debut < 4000) {
      await burger.click({ timeout: 2000 }).catch(() => {});
      await page.waitForTimeout(170);
    }
    await page.waitForFunction(() => (window as any).__menuAvantHydratation === null, null, { timeout: 20000 });
    const etat = () => page.evaluate(() => ({
      classe: document.querySelector(".site-header")!.classList.contains("menu-open"),
      aria: document.querySelector("button.burger")!.getAttribute("aria-expanded"),
    }));
    const avant = await etat();
    expect(avant.aria).toBe(avant.classe ? "true" : "false");
    await burger.click();
    const apres = await etat();
    expect(apres.classe).toBe(!avant.classe);
    expect(apres.aria).toBe(apres.classe ? "true" : "false");
  });

  test("pas de zoom au double toucher sur iPhone (touch-action: manipulation)", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).touchAction)).toBe("manipulation");
    expect(await page.locator("button.burger").evaluate((el) => getComputedStyle(el).touchAction)).toBe("manipulation");
  });
});

import { test, expect } from "@playwright/test";

// Menu ☰ ouvert sur téléphone, 14/12/2026 : « la barre supérieure affichée alors
// que le reste du menu ne l'est pas encore » et « du texte qu'on devine sur la
// bande blanche, qui s'est déplacé en fermant / rouvrant le menu ».
// - La barre faisait 48 px, le panneau commençait à 52 px : une bande de 4 px
//   montrait la page (qui bougeait avec le défilement).
// - Tant que la photo du panneau n'était pas arrivée, son voile à 90 % laissait
//   voir la page derrière (le grand logo de l'accueil notamment).
test.describe("Menu mobile : rien de la page ne transparaît", () => {
  test("le panneau commence exactement sous la barre", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.evaluate(() => window.scrollTo(0, 900));
    await page.locator("button.burger").click();
    await expect(page.locator(".site-header")).toHaveClass(/menu-open/);
    const { barre, panneau } = await page.evaluate(() => ({
      barre: document.querySelector(".site-header .header-inner")!.getBoundingClientRect().bottom,
      panneau: document.querySelector("#mobile-navigation")!.getBoundingClientRect().top,
    }));
    expect(panneau).toBeLessThanOrEqual(barre);
  });

  test("le panneau est opaque même sans sa photo de fond", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    // La photo n'arrive jamais : le panneau doit cacher la page quand même.
    await page.route(/foule-croix\.(webp|png)/, (route) => route.abort());
    await page.goto("/");
    await page.locator("button.burger").click();
    await expect(page.locator(".site-header")).toHaveClass(/menu-open/);
    const fond = await page.locator("#mobile-navigation").evaluate((el) => getComputedStyle(el).backgroundColor);
    const alpha = fond.startsWith("rgba") ? Number(fond.split(",")[3].replace(")", "")) : 1;
    expect(fond).not.toBe("transparent");
    expect(alpha).toBe(1);
  });
});

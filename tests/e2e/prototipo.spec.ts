import { expect, test } from "@playwright/test";
import { installOfflineGuard, takeConsoleFailures } from "./helpers";

// Visual port: los tokens de styles.css (sistema «expediente») viven en los estilos computados.
// Base 18px + interlineado 1.55 + foco del mock (offset 2px).
test.afterEach(() => {
  const failures = takeConsoleFailures();
  expect(failures.consoleErrors, "console.error calls").toEqual([]);
  expect(failures.pageErrors, "page errors").toEqual([]);
});

test("prototype tokens are live in computed styles", async ({ page }) => {
  await installOfflineGuard(page);
  await page.goto("/");
  const body = page.locator("body");
  await expect(body).toHaveCSS("background-color", "rgb(236, 239, 243)");
  await expect(body).toHaveCSS("color", "rgb(20, 33, 61)");
  await expect(body).toHaveCSS("font-size", "18px");
  await expect(body).toHaveCSS("line-height", "27.9px");
  await expect(page.locator("p.muted").first()).toHaveCSS("color", "rgb(61, 74, 92)");

  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Saltar al contenido" });
  await expect(skip).toBeFocused();
  await expect(skip).toHaveCSS("outline-offset", "2px");
  await expect(skip).toHaveCSS("outline-width", "3px");
});

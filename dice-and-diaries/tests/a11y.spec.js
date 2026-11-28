// RNF-04: revisión automatizada WCAG 2.2 AA (axe) de 3 pantallas. Esperado: 0 incumplimientos.
// La revisión manual con teclado y lector de pantalla se documenta aparte.
import AxeBuilder from "@axe-core/playwright";
import { test, expect, signInAsGm } from "./fixtures.js";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

const scan = async (page, testInfo) => {
  const r = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  await testInfo.attach("axe.json", { body: JSON.stringify(r.violations, null, 2), contentType: "application/json" });
  return r.violations.map(v => `${v.id} (${v.impact}, ${v.nodes.length} nodos)`);
};

test("[A11Y-01] login sin incumplimientos WCAG 2.2 AA", async ({ page }, testInfo) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Dice and Diaries" })).toBeVisible();
  expect(await scan(page, testInfo)).toEqual([]);
});

test("[A11Y-02] campañas sin incumplimientos WCAG 2.2 AA", async ({ page }, testInfo) => {
  await signInAsGm(page);
  await page.goto("/campaigns");
  await page.waitForLoadState("networkidle");
  expect(await scan(page, testInfo)).toEqual([]);
});

test("[A11Y-03] personajes sin incumplimientos WCAG 2.2 AA", async ({ page }, testInfo) => {
  await signInAsGm(page);
  await page.goto("/characters");
  await page.waitForLoadState("networkidle");
  expect(await scan(page, testInfo)).toEqual([]);
});

import { chromium } from "playwright";

const APP_URL = "http://localhost:3000/";
const OUT_DIR = new URL("../screenshots/", import.meta.url);

function outPath(name) {
  return new URL(name, OUT_DIR).pathname;
}

async function run() {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
  });

  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  const page = await context.newPage();

  let initialNavError = null;
  try {
    await page.goto(APP_URL, { waitUntil: "domcontentloaded", timeout: 30000 });
  } catch (e) {
    initialNavError = e;
  }

  await page.waitForTimeout(500);
  const initialShot = outPath("01-initial.png");
  await page.screenshot({ path: initialShot, fullPage: true });

  const sampleA =
    "Partner A: I feel like you interrupt me and dismiss my ideas in meetings. I need space to finish my thoughts.";
  const sampleB =
    "Partner B: I feel like you criticize me in front of others. I need feedback privately and more appreciation.";

  // Try to fill the two textareas (Partner A / Partner B).
  const textareas = page.locator("textarea");
  const count = await textareas.count();
  if (count >= 2) {
    await textareas.nth(0).fill(sampleA);
    await textareas.nth(1).fill(sampleB);
  } else {
    // Fallback: try contenteditable or inputs if UI changed.
    const inputs = page.locator('textarea, [contenteditable="true"], input[type="text"]');
    const inputCount = await inputs.count();
    if (inputCount >= 2) {
      await inputs.nth(0).fill(sampleA);
      await inputs.nth(1).fill(sampleB);
    }
  }

  const analyzeButton = page.getByRole("button", { name: /analyze/i });
  if (await analyzeButton.count()) {
    await analyzeButton.click();
  }

  // Wait a bit for either error UI or dashboard/results to render.
  await page.waitForTimeout(2500);

  const postShot = outPath("02-after-analyze.png");
  await page.screenshot({ path: postShot, fullPage: true });

  // Print quick hints for the human report.
  const title = await page.title().catch(() => "");
  const h1 = await page.locator("h1").first().textContent().catch(() => "");
  const bodyText = await page
    .locator("body")
    .innerText()
    .catch(() => "");

  const excerpt = bodyText
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 500);

  // eslint-disable-next-line no-console
  console.log(
    JSON.stringify(
      {
        url: APP_URL,
        initialNavError: initialNavError ? String(initialNavError) : null,
        title,
        h1: (h1 || "").trim(),
        bodyExcerpt: excerpt,
        screenshots: { initial: initialShot, afterAnalyze: postShot },
      },
      null,
      2
    )
  );

  await browser.close();
}

run().catch((e) => {
  // eslint-disable-next-line no-console
  console.error(e);
  process.exitCode = 1;
});

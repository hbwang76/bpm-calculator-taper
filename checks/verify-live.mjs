import { chromium, webkit } from "playwright";

const url = process.env.SHIPSITE_URL || "http://localhost:4173/";
const browserName = process.env.SHIPSITE_BROWSER || "chromium";
const origin = new URL(url).origin;

const controls = [];
const overflow = [];
const consoleErrors = [];
const failedRequests = [];

function rec(name, ok, detail) {
  controls.push({ name, ok: !!ok, detail: String(detail ?? "").slice(0, 160) });
}

function listen(page) {
  const noWorkerApis = /localhost|127\.0\.0\.1/.test(origin); // a static file server cannot answer /api/*; the deployed Worker does
  const skip = (u) => noWorkerApis && u.includes("/api/_site/");
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const t = m.text();
    if (t.includes("[Report Only]") || t.includes("delivered in report-only mode")) return;
    if (skip(t)) return;
    consoleErrors.push(t.slice(0, 200));
  });
  page.on("requestfailed", (r) => {
    try {
      if (skip(r.url())) return;
      if (new URL(r.url()).origin === origin)
        failedRequests.push(`${r.url()} ${r.failure()?.errorText || "failed"}`.slice(0, 200));
    } catch {}
  });
  page.on("response", (r) => {
    try {
      if (skip(r.url())) return;
      if (r.status() >= 400 && new URL(r.url()).origin === origin)
        failedRequests.push(`${r.url()} ${r.status}`.slice(0, 200));
    } catch {}
  });
}

const sel = {
  tool: "section.ss-tool",
  pad: "button.tap-pad",
  output: ".output[data-tool-output]",
  meta: ".output p.meta",
  live: ".output .live",
  stable: ".output .stable",
  prompt: ".output .prompt",
  ticks: ".output .tape .tick",
  reset: ".btnrow button.ss-secondary",
  more: "details.ss-tool-more summary",
  intervals: "textarea#intervals",
  alert: ".ss-input-alert[role=alert]",
  example: "button[data-shipsite-example]",
  exampleCredit: "p[data-shipsite-example-credit]",
};

const state = (page) => page.getAttribute(sel.tool, "data-state");
const txt = async (page, s) => ((await page.textContent(s)) ?? "").trim();
const count = (page, s) => page.locator(s).count();

async function expectIdle(page, label) {
  const st = await state(page);
  rec(`${label}: idle state`, st === "idle", `data-state=${st}`);
  const prompt = await txt(page, sel.prompt);
  const vis = await page.locator(sel.prompt).isVisible();
  rec(`${label}: idle prompt visible`, vis && prompt.length > 0, prompt || "(empty)");
  const stable = await txt(page, sel.stable);
  rec(`${label}: no result before input`, stable === "", stable || "(empty)");
  const ticks = await count(page, sel.ticks);
  rec(`${label}: no ticks before input`, ticks === 0, `ticks=${ticks}`);
}

async function waitStable(page) {
  await page
    .waitForFunction(
      (s) => /\d/.test((document.querySelector(s)?.textContent ?? "")),
      sel.stable,
      { timeout: 8000 }
    )
    .catch(() => {});
}

async function expectAnswered(page, label, lo = 100, hi = 130) {
  await waitStable(page);
  const stableTxt = await txt(page, sel.stable);
  const num = parseFloat(stableTxt);
  rec(`${label}: stable BPM in range`, num >= lo && num <= hi, `stable=${stableTxt}`);
  const meta = await txt(page, sel.meta);
  const m = meta.match(/(\d+)\s*taps\s*·\s*95% range\s*([\d.]+)\s*–\s*([\d.]+)\s*·\s*([A-Za-z]+)/);
  rec(`${label}: meta shows taps, CI, term`, !!m, meta || "(empty)");
  const ticks = await count(page, sel.ticks);
  rec(`${label}: tape ticks printed`, ticks >= 8, `ticks=${ticks}`);
  return { num, meta };
}

async function reset(page, label) {
  await page.click(sel.reset);
  await page.waitForTimeout(200);
  await expectIdle(page, `${label}: after reset`);
}

async function tapKeys(page, n, ms = 500) {
  for (let i = 0; i < n; i++) {
    await page.keyboard.press("k");
    if (i < n - 1) await page.waitForTimeout(ms);
  }
}

async function tapPadClicks(page, n, holdMs = 470) {
  for (let i = 0; i < n; i++) await page.click(sel.pad, { delay: holdMs });
}

async function containment(page, label, vh) {
  for (const s of [sel.pad, sel.output, sel.reset, sel.more, sel.example, sel.exampleCredit]) {
    if ((await count(page, s)) === 0) continue; // not rendered in this state (Reset hides while idle)
    const box = await page.locator(s).first().boundingBox();
    const ok = box && box.y >= 0 && box.y + box.height <= vh + 2;
    rec(`${label}: first screen holds ${s}`, !!ok, box ? `bottom=${Math.round(box.y + box.height)}/${vh}` : "not found");
  }
}

async function pasteCheck(page, label) {
  await page.click(sel.more);
  await page.fill(sel.intervals, "500 500 500 500 500");
  await waitStable(page);
  const stableTxt = await txt(page, sel.stable);
  const num = parseFloat(stableTxt);
  rec(`${label}: paste 5x500ms -> 120 BPM`, Math.abs(num - 120) <= 0.2, `stable=${stableTxt}`);
  const meta = await txt(page, sel.meta);
  rec(
    `${label}: paste meta 5 taps, CI, term`,
    meta.includes("5 taps") && /120\.0\s*–\s*120\.0/.test(meta) && /Moderato/.test(meta),
    meta || "(empty)"
  );

  await page.fill(sel.intervals, "500 abc");
  await page.waitForTimeout(250);
  const alertTxt = await txt(page, sel.alert);
  const alertVis = await page.locator(sel.alert).isVisible();
  rec(`${label}: bad paste shows alert`, alertVis && alertTxt.length > 0, alertTxt || "(no alert)");
  const st = await state(page);
  rec(`${label}: bad paste sets error state`, st === "error", `data-state=${st}`);

  await page.fill(sel.intervals, "");
  await page.waitForTimeout(250);
  await expectIdle(page, `${label}: after clear`);
  await page.click(sel.more); // fold the option away again
}

async function coreFlow(page, label) {
  await page.goto(url, { waitUntil: "load", timeout: 30000 });
  await page.waitForSelector(sel.tool, { timeout: 15000 });
  await page.waitForTimeout(300);

  await expectIdle(page, `${label}: initial`);

  await tapKeys(page, 3);
  await page.waitForTimeout(150);
  const liveMid = await txt(page, sel.live);
  rec(`${label}: live figure from taps`, /\d/.test(liveMid), `live=${liveMid}`);
  const metaMid = await txt(page, sel.meta);
  rec(`${label}: settling note while tapping`, metaMid.includes("settling"), metaMid || "(empty)");

  await tapKeys(page, 9);
  await expectAnswered(page, `${label}: keyboard run`);
  await containment(page, label, 900);

  await reset(page, label);

  await tapPadClicks(page, 4);
  await page.waitForTimeout(150);
  const livePad = await txt(page, sel.live);
  const metaPad = await txt(page, sel.meta);
  rec(`${label}: pad pointer taps live figure`, /\d/.test(livePad) && metaPad.includes("settling"), `live=${livePad}; ${metaPad}`);
  await reset(page, label);

  await pasteCheck(page, label);

  // the worked example: one control that fills the tool's every input
  await page.click(sel.example);
  await page.waitForTimeout(250);
  const filled = await page.inputValue(sel.intervals);
  rec(`${label}: example fills the intervals box`, /\d{3}/.test(filled), filled.slice(0, 44));
  const credit = await txt(page, sel.exampleCredit);
  const creditVis = await page.locator(sel.exampleCredit).isVisible();
  rec(`${label}: example credit shown`, creditVis && credit.length > 0, credit.slice(0, 90));
  const ex = await expectAnswered(page, `${label}: example run`);
  rec(`${label}: example reads ~120 BPM`, Math.abs(ex.num - 120) <= 2, `stable=${ex.num}`);
  await reset(page, label);
}

async function phoneRun(browser) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  await ctx.addInitScript(() => {
    delete Navigator.prototype.gpu;
  });
  const page = await ctx.newPage();
  listen(page);

  await page.goto(url, { waitUntil: "load", timeout: 30000 });
  await page.waitForSelector(sel.tool, { timeout: 15000 });
  await page.waitForTimeout(300);

  const padBox = await page.locator(sel.pad).boundingBox();
  rec(
    "phone: tool on first screen",
    !!padBox && padBox.y >= 0 && padBox.y + padBox.height <= 844 + 2,
    padBox ? `pad bottom=${Math.round(padBox.y + padBox.height)}/844` : "not found"
  );

  await tapKeys(page, 10);
  await expectAnswered(page, "phone: keyboard run");

  // a real touch run: reset, then eight touchscreen taps in rhythm on the pad
  await page.click(sel.reset);
  await page.waitForTimeout(300);
  await page.locator(sel.pad).scrollIntoViewIfNeeded();
  const touchBox = await page.locator(sel.pad).boundingBox();
  for (let i = 0; i < 8; i++) {
    await page.touchscreen.tap(
      touchBox.x + touchBox.width / 2,
      touchBox.y + touchBox.height / 2
    );
    if (i < 7) await page.waitForTimeout(500);
  }
  await expectAnswered(page, "phone: touch run");

  await page.click(sel.reset);
  await expectIdle(page, "phone: after reset");

  await pasteCheck(page, "phone");

  // overflow sweep across every published route at 390
  const routes = ["/", "/about/", "/contact/", "/privacy/", "/terms/", "/cookies/", "/pricing/", "/refund/"];
  for (const r of routes) {
    await page.goto(origin + r, { waitUntil: "load", timeout: 30000 });
    await page.waitForTimeout(250);
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    if (w > 390) overflow.push(`${r} scrollWidth=${w}`);
  }
  await ctx.close();
}

async function overflowDesktop(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  listen(page);
  const routes = ["/", "/about/", "/contact/", "/privacy/", "/terms/", "/cookies/", "/pricing/", "/refund/"];
  for (const r of routes) {
    await page.goto(origin + r, { waitUntil: "load", timeout: 30000 });
    await page.waitForTimeout(200);
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    if (w > 1440) overflow.push(`${r} @1440 scrollWidth=${w}`);
  }
  await ctx.close();
}

let browser;
try {
  browser = await (browserName === "webkit" ? webkit : chromium).launch();

  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  listen(page);

  await coreFlow(page, "desktop"); // containment runs inside, right after the answered state
  await ctx.close();

  await overflowDesktop(browser);

  if (browserName === "chromium") {
    await phoneRun(browser);
  }

  rec("console errors", consoleErrors.length === 0, consoleErrors.join(" | ") || "none");
  rec("failed same-origin requests", failedRequests.length === 0, failedRequests.join(" | ") || "none");
} catch (e) {
  rec("script completed", false, String(e).slice(0, 200));
} finally {
  if (browser) await browser.close().catch(() => {});
}

const ok =
  controls.every((c) => c.ok) && overflow.length === 0 && consoleErrors.length === 0 && failedRequests.length === 0;
console.log(
  "VERIFY_LIVE " +
    JSON.stringify({
      controls,
      overflow,
      consoleErrors: consoleErrors.slice(0, 10),
      failedRequests: failedRequests.slice(0, 10),
    })
);
process.exit(ok ? 0 : 1);

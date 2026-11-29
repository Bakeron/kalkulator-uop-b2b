// The look check (plan A17, assumption A7): opens the app in Chrome (Playwright), goes through
// every tab in the light and the dark theme with all assumption groups unfolded, one "?" hint
// the AI window and every part of the Settings window open, and checks the computed styles for:
//  - the "looks like AI" patterns from the ban list - a coloured stripe on the side of a block,
//    gradient text, gradients (the hatching of a section is a repeating gradient and allowed),
//    glass (backdrop-filter), soft shadows and glows, blur, tilted elements, violet-indigo colours,
//    the fonts every AI app uses (Inter, Geist, Roboto, ...) and mono in labels and buttons;
//  - legibility - text contrast at least 4.5:1 (3:1 for large text), no text under 12 px;
//  - movement ("nic zerojedynkowo", assumption A9) - every tab, switch, unfolding sentence, field
//    shown after a tick, table and window starts an animation instead of changing at once.
// Run: `npm run test:look` (needs Google Chrome; another browser: CHROME_PATH=...).

import { createServer } from "vite";
import { chromium } from "playwright-core";

const CHROME = process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const TABS = ["Porównanie", "Rok", "Co warto wiedzieć", "Źródła"];
/** The parts of "Porównanie" (plan A27); on a phone "Założenia" is one more tab, on the bar at the bottom. */
const PARTS = ["Wynik", "Skąd te kwoty", "Przy innej stawce", "Miesiąc po miesiącu"];
/** The parts of the window "Ustawienia" (A28). */
const SETTINGS = ["Wygląd", "Waluta", "Dane", "AI", "O aplikacji"];
const tabsAt = (width) => (width <= 900 ? ["Porównanie", "Założenia", ...TABS.slice(1)] : TABS);

/** An application window (plan A27): the window itself never scrolls, only areas inside it. */
async function windowStill(page, where) {
  const [h, inner, w, innerW] = await page.evaluate(() => [document.scrollingElement.scrollHeight, innerHeight, document.scrollingElement.scrollWidth, innerWidth]);
  return h > inner || w > innerW ? [`${where}: okno się przewija (${w}×${h} przy oknie ${innerW}×${inner}) - przewijać mają się tylko pola w środku`] : [];
}

/** Runs in the page: every rule above over every visible element. Returns the problems found. */
function inspect(where) {
  const BANNED_FONTS = /^(inter|geist|roboto|space grotesk|instrument serif|playfair display|poppins|manrope|dm sans)$/i;
  const MONO = /mono|courier|consolas|menlo/i;
  const problems = [];
  const name = (el) => {
    const cls = typeof el.className === "string" ? el.className : (el.className?.baseVal ?? "");
    const text = (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
    return `${el.tagName.toLowerCase()}${cls ? "." + cls.trim().split(/\s+/).join(".") : ""} "${text}"`;
  };
  const add = (el, what) => problems.push(`${where}: ${what} - ${name(el)}`);

  const rgba = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 };
  };
  const lum = ({ r, g, b }) => {
    const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const mix = (top, under) => ({
    r: top.r * top.a + under.r * (1 - top.a),
    g: top.g * top.a + under.g * (1 - top.a),
    b: top.b * top.a + under.b * (1 - top.a),
    a: 1,
  });
  const contrast = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  const hueSat = ({ r, g, b }) => {
    const [R, G, B] = [r / 255, g / 255, b / 255];
    const max = Math.max(R, G, B);
    const min = Math.min(R, G, B);
    const d = max - min;
    if (d === 0) return { h: 0, s: 0 };
    const l = (max + min) / 2;
    const s = d / (1 - Math.abs(2 * l - 1));
    let h = max === R ? ((G - B) / d) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
    h = (h * 60 + 360) % 360;
    return { h, s };
  };
  // The background a text is drawn on: the nearest opaque background up the tree (a top-layer
  // window or popover has its own). Translucent layers are mixed on the way.
  const pageBg = rgba(getComputedStyle(document.body).backgroundColor) ?? { r: 255, g: 255, b: 255, a: 1 };
  const backgroundOf = (el) => {
    const layers = [];
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const c = rgba(getComputedStyle(n).backgroundColor);
      if (c && c.a > 0) {
        layers.push(c);
        if (c.a >= 1) break;
      }
    }
    let bg = layers.length && layers[layers.length - 1].a >= 1 ? layers.pop() : pageBg;
    while (layers.length) bg = mix(layers.pop(), bg);
    return bg;
  };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return false;
    const s = getComputedStyle(el);
    return s.visibility !== "hidden" && s.display !== "none";
  };
  const hidden = (el) => el.closest(".sr-only, [aria-hidden='true'] .sr-only, [hidden]");

  for (const el of document.querySelectorAll("body *")) {
    if (!visible(el) || hidden(el)) continue;
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const isSvg = el instanceof SVGElement;

    if (s.backdropFilter && s.backdropFilter !== "none") add(el, "szkło (backdrop-filter)");
    if (s.backgroundClip === "text" || s.webkitBackgroundClip === "text") add(el, "tekst z gradientem");
    if (/(^|[^-])(linear|radial|conic)-gradient\(/.test(s.backgroundImage)) add(el, `gradient ${s.backgroundImage.slice(0, 50)}`);
    if (s.filter !== "none" && /blur|drop-shadow/.test(s.filter)) add(el, `rozmycie / poświata (filter ${s.filter})`);
    for (const sh of s.boxShadow === "none" ? [] : s.boxShadow.split(/,(?![^(]*\))/)) {
      const px = sh.replace(/rgba?\([^)]*\)/, "").match(/-?[\d.]+px/g)?.map(parseFloat) ?? [];
      if ((px[2] ?? 0) > 0) add(el, `miękki cień (${sh.trim()})`);
      if (/inset/.test(sh) && (px[0] ?? 0) !== 0 && r.height >= 24) add(el, `kolorowy pasek z boku (${sh.trim()})`);
    }
    if (s.textShadow !== "none") add(el, `poświata tekstu (${s.textShadow})`);
    const sides = ["Top", "Right", "Bottom", "Left"].map((k) => parseFloat(s[`border${k}Width`]) || 0);
    const [bt, br, bb, bl] = sides;
    if (bl >= 3 && bt === 0 && br === 0 && bb === 0 && r.height >= 24 && r.width >= 40) add(el, "pasek z lewej");
    // A thin line down the side of a tall block - the time line axis of every AI page (plan A37).
    else if ((bl > 0) !== (br > 0) && bt === 0 && bb === 0 && r.height >= 80 && r.width >= 120) add(el, "cienka kreska z boku bloku");
    if (bt >= 3 && bl === 0 && br === 0 && bb === 0 && r.height >= 40 && r.width >= 80) add(el, "pasek u góry");
    if (!isSvg && s.transform !== "none") {
      const m = s.transform.match(/matrix\(([^)]+)\)/);
      const b = m ? Math.abs(parseFloat(m[1].split(",")[1])) : 0;
      if (b > 0.001) add(el, `przekrzywienie (${s.transform})`);
    }
    for (const prop of ["color", "backgroundColor", "borderTopColor", "borderLeftColor", "fill", "stroke"]) {
      const c = rgba(s[prop] ?? "");
      if (!c || c.a < 0.1) continue;
      const { h, s: sat } = hueSat(c);
      if (h >= 230 && h <= 300 && sat > 0.35) add(el, `fiolet / indygo (${prop} ${s[prop]})`);
    }

    // Text: the element's own text nodes only (so each text is checked once).
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!own) continue;
    const family = s.fontFamily.split(",")[0].replace(/["']/g, "").trim();
    if (BANNED_FONTS.test(family)) add(el, `krój z szablonów AI (${family})`);
    if (MONO.test(family)) add(el, `czcionka maszynowa (${family})`);
    const size = parseFloat(s.fontSize);
    if (size < 12) add(el, `za mały tekst (${size}px)`);
    if (el.closest("[aria-hidden='true']") && !isSvg) continue;
    const ink = rgba(isSvg ? s.fill : s.color);
    if (!ink || ink.a === 0) continue;
    const bg = backgroundOf(isSvg ? el.ownerSVGElement ?? el : el);
    const large = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700);
    const need = large ? 3 : 4.5;
    const ratio = contrast(mix(ink, bg), bg);
    if (ratio < need - 0.01) add(el, `kontrast ${ratio.toFixed(2)}:1 (potrzeba ${need}:1)`);
  }
  return problems;
}

/**
 * Clicks every control that changes what is shown and requires some animation to start within
 * 400 ms (before each click it waits until the page is still). With motion allowed, unlike the
 * look pages above.
 */
async function motionCheck() {
  const found = [];
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 }, reducedMotion: "no-preference" });
  try {
    await page.goto(url);
    await page.locator(".answer").first().waitFor();
    const still = () =>
      page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"), null, { timeout: 3000 }).catch(() => {});
    const moves = async (what, act) => {
      await still();
      await act();
      const moved = await page
        .waitForFunction(() => document.getAnimations().some((a) => a.playState === "running"), null, { timeout: 400, polling: 10 })
        .then(() => true)
        .catch(() => false);
      if (!moved) found.push(`ruch: „${what}” zmienia się od razu, bez animacji`);
    };
    const skip = page.getByRole("button", { name: "Pomiń" });
    // The first steps open a moment after the page - on a slow machine (CI) later than the check.
    await skip.waitFor({ timeout: 5000 }).catch(() => {});
    if (await skip.isVisible()) await skip.click();
    await page.waitForFunction(() => !document.querySelector(".steps__note"), null, { timeout: 3000 }).catch(() => {});
    // A tab only fades (plan A32, A42, B8 a): for 400 ms after the click nothing may move -
    // no transform, translate or place changes, also not the line under the chosen tab.
    const onlyFades = async (what, act) => {
      await still();
      await act();
      const slid = await page.evaluate(
        () =>
          new Promise((done) => {
            const seen = new Set();
            const t0 = performance.now();
            const frame = () => {
              for (const a of document.getAnimations()) {
                const prop = a.transitionProperty ?? Object.keys(a.effect?.getKeyframes?.()[0] ?? {}).join(",");
                if (/(^|,)(transform|translate|left|top|margin[a-z-]*|inset)(,|$)/.test(prop)) {
                  const t = a.effect?.target;
                  seen.add(`${prop} ${t?.tagName?.toLowerCase() ?? ""}.${typeof t?.className === "string" ? t.className.split(" ")[0] : ""}`);
                }
              }
              if (performance.now() - t0 < 400) requestAnimationFrame(frame);
              else done([...seen]);
            };
            frame();
          }),
      );
      if (slid.length) found.push(`ruch: „${what}” coś przesuwa zamiast przenikać (${slid.join(", ")})`);
    };
    for (const tab of [...TABS.slice(1), TABS[0]]) await onlyFades(`zakładka ${tab} - bez przesuwania`, () => page.getByRole("tab", { name: tab, exact: true }).click());
    await onlyFades("część Skąd te kwoty - bez przesuwania", () => page.getByRole("tab", { name: "Skąd te kwoty", exact: true }).click());
    await onlyFades("część Wynik - bez przesuwania", () => page.getByRole("tab", { name: "Wynik", exact: true }).click());
    for (const tab of [...TABS.slice(1), TABS[0]]) await moves(`zakładka ${tab}`, () => page.getByRole("tab", { name: tab, exact: true }).click());
    await moves("części Porównania - z drugą zakładką", () => page.getByRole("tab", { name: "Rok", exact: true }).click());
    await moves("części Porównania - powrót", () => page.getByRole("tab", { name: "Porównanie", exact: true }).click());
    for (const p of [...PARTS.slice(1), PARTS[0]]) await moves(`część ${p}`, () => page.getByRole("tab", { name: p, exact: true }).click());
    // The window "Ustawienia" (A28): opening, every part, the switches in it, Esc and "Zamknij".
    const settings = page.locator("dialog.settings");
    await moves("Ustawienia - otwarcie", () => page.getByRole("button", { name: "Ustawienia" }).click());
    for (const theme of ["Ciemny", "Jasny"]) await moves(`motyw ${theme}`, () => settings.locator(".theme label", { hasText: theme }).click());
    for (const part of [...SETTINGS.slice(1), SETTINGS[0]]) await moves(`Ustawienia - ${part}`, () => settings.getByRole("tab", { name: part, exact: true }).click());
    await settings.getByRole("tab", { name: "Waluta", exact: true }).click();
    for (const sign of ["€", "zł"]) await moves(`waluta ${sign}`, () => settings.locator(".theme label", { hasText: sign }).click());
    await moves("Ustawienia - Esc", () => page.keyboard.press("Escape"));
    await still();
    if (await settings.isVisible()) found.push("Ustawienia: Esc nie zamyka okna");
    await moves("Sprawdź z AI bez klucza", () => page.getByRole("button", { name: "Sprawdź przepisy z AI" }).click());
    if (!(await settings.getByRole("tab", { name: "AI", exact: true }).getAttribute("aria-selected"))?.includes("true"))
      found.push("Sprawdź przepisy z AI bez klucza nie otwiera Ustawienia → AI");
    await moves("Ustawienia - Zamknij", () => settings.getByRole("button", { name: "Zamknij" }).click());
    const rules = page.locator(".rules__switch label");
    if ((await rules.count()) > 1) {
      await moves("przepisy od 1.01", () => rules.nth(1).click());
      await moves("przepisy na dziś", () => rules.nth(0).click());
    }
    const known = (text) => page.locator(".known label", { hasText: text });
    await moves("znam: tylko UoP", () => known("tylko UoP").click());
    await moves("wpisz kwotę", () => page.getByRole("button", { name: "Wpisz kwotę" }).click());
    await moves("znam: tylko B2B", () => known("tylko B2B").click());
    await moves("znam: obie kwoty", () => known("obie kwoty").click());
    const others = page.locator(".assume__sentence", { hasText: "Inne umowy" });
    await moves("zdanie założeń", () => others.click());
    const tick = page.locator("label", { hasText: "Umowa zlecenie" }).locator("input");
    await moves("pola po zaznaczeniu", () => tick.click());
    await moves("pola po odznaczeniu", () => tick.click());
    await page.getByRole("tab", { name: "Przy innej stawce", exact: true }).click();
    // The opening of <details> is a transition of ::details-content, which getAnimations() does
    // not list - its height must pass through values between closed and open instead.
    const grows = async (what, box) => {
      await still();
      const closed = await box.evaluate((el) => el.getBoundingClientRect().height);
      await box.locator("summary").first().click();
      const heights = await box.evaluate(
        (el) =>
          new Promise((done) => {
            const out = [];
            const t0 = performance.now();
            const frame = () => {
              out.push(el.getBoundingClientRect().height);
              if (performance.now() - t0 < 400) requestAnimationFrame(frame);
              else done(out);
            };
            requestAnimationFrame(frame);
          }),
      );
      const open = heights[heights.length - 1];
      if (!heights.some((h) => Math.abs(h - closed) > 1 && Math.abs(h - open) > 1)) found.push(`ruch: „${what}” zmienia się od razu, bez animacji`);
      // One movement to the end (plan A36): the last step is the slow end of the ease, not a cut
      // (a margin left outside the folding box jumped by 8 px in the last frame).
      const steps = heights.slice(1).map((h, i) => Math.abs(h - heights[i])).filter((d) => d > 0.01);
      const last = steps[steps.length - 1] ?? 0;
      if (last > 4) found.push(`ruch: „${what}” kończy się skokiem o ${Math.round(last)} px`);
    };
    await grows("tabela pod wykresem", page.locator(".profit__table"));
    // A flash card of "Co warto wiedzieć" unfolds its "Więcej" the same way (plan A31).
    await page.getByRole("tab", { name: "Co warto wiedzieć", exact: true }).click();
    await page.locator(".card").first().scrollIntoViewIfNeeded();
    await grows("fiszka - Więcej", page.locator(".card").first());
    // Open, "Więcej" says "Zwiń" (plan A36) - the word a sighted user sees, not only the state.
    const word = () =>
      page.locator(".card .more").first().evaluate((el) => [...el.querySelectorAll(".more__words > span")].find((s) => getComputedStyle(s).visibility === "visible")?.textContent);
    await still();
    if ((await word()) !== "Zwiń") found.push(`„Więcej” po rozwinięciu nie zmienia się na „Zwiń” (jest „${await word()}”)`);
    await grows("fiszka - Zwiń", page.locator(".card").first());
    await still();
    if ((await word()) !== "Więcej") found.push(`„Zwiń” po zwinięciu nie wraca do „Więcej” (jest „${await word()}”)`);
    // The time line of changes in "Źródła" (plan A31): a card unfolds its "Więcej" too, and the
    // link under the answer leads there with the same slide as a tab.
    await page.getByRole("tab", { name: "Źródła", exact: true }).click();
    await page.locator(".changes__card").first().scrollIntoViewIfNeeded();
    await grows("oś czasu zmian - Więcej", page.locator(".changes__card").first());
    await page.getByRole("tab", { name: "Porównanie", exact: true }).click();
    await page.getByRole("tab", { name: "Wynik", exact: true }).click();
    await moves("odnośnik „Co się zmieni i kiedy”", () => page.getByRole("button", { name: /Co się zmieni i kiedy/ }).click());
    await page.getByRole("tab", { name: "Porównanie", exact: true }).click();
    await page.getByRole("tab", { name: "Porównanie", exact: true }).click();
    await page.getByRole("tab", { name: "Wynik", exact: true }).click();
    // Without a key (the browser has none) the AI window opens only from the page itself.
    await moves("okno AI - otwarcie", () => page.evaluate(() => document.querySelector(".ai-dialog").showModal()));
    await moves("okno AI - zamknięcie", () => page.locator(".ai-dialog .ai__plain").first().click());
    await moves("dymek „?”", () => page.locator(".hint__btn").first().click());
    // "X" closes a pinned hint at once, and the focus back on the "?" does not open it again (A38).
    await moves("dymek „?” - X", () => page.locator(".hint__tip:popover-open .hint__close").click());
    await still();
    if (await page.locator(".hint__tip:popover-open").count()) found.push("dymek „?”: „X” nie zamyka dymku");
    // The "?" itself: a small circle, at least 24 px to hit (A38).
    const hit = await page.locator(".hint__btn").first().evaluate((el) => {
      const r = el.getBoundingClientRect();
      const a = getComputedStyle(el, "::after");
      const grow = -parseFloat(a.top || "0");
      return { size: r.width, hit: r.width + 2 * grow };
    });
    if (hit.size > 20) found.push(`dymek „?”: kółko ma ${Math.round(hit.size)} px - ma być małe (do 20 px)`);
    if (hit.hit < 24) found.push(`dymek „?”: pole do kliknięcia ${Math.round(hit.hit)} px - mniej niż 24 px`);
  } finally {
    await page.close();
  }
  return found;
}

/**
 * The phone (plan A27): the screens on the bar at the bottom, the parts of "Porównanie" and the
 * answer docked above the bar all move, and Back goes from any screen to "Porównanie" - "Wynik".
 */
async function phoneCheck() {
  const found = [];
  const page = await browser.newPage({ viewport: { width: 360, height: 760 }, reducedMotion: "no-preference" });
  try {
    await page.goto(url);
    await page.locator(".answer").first().waitFor();
    const still = () =>
      page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"), null, { timeout: 3000 }).catch(() => {});
    const moves = async (what, act) => {
      await still();
      await act();
      const moved = await page
        .waitForFunction(() => document.getAnimations().some((a) => a.playState === "running"), null, { timeout: 400, polling: 10 })
        .then(() => true)
        .catch(() => false);
      if (!moved) found.push(`telefon: „${what}” zmienia się od razu, bez animacji`);
    };
    const skip = page.getByRole("button", { name: "Pomiń" });
    // The first steps open a moment after the page - on a slow machine (CI) later than the check.
    await skip.waitFor({ timeout: 5000 }).catch(() => {});
    if (await skip.isVisible()) await skip.click();
    await page.waitForFunction(() => !document.querySelector(".steps__note"), null, { timeout: 3000 }).catch(() => {});
    for (const tab of tabsAt(360).slice(1)) await moves(`ekran ${tab}`, () => page.locator(".nav").getByRole("tab", { name: tab, exact: true }).click());
    // A tab changes its view halfway through the fade (ui/fade.ts) - the checks wait for its end.
    const faded = () => page.waitForFunction(() => !document.querySelector("[data-fade]"), null, { timeout: 3000 });
    await moves("Wstecz z ekranu", () => page.goBack());
    await faded();
    if (!(await page.locator("#panel-wynik").isVisible())) found.push("telefon: Wstecz nie wraca do „Porównanie” - „Wynik”");
    if (await page.locator(".dock").isVisible()) found.push("telefon: wynik na dole widać także nad samym wynikiem");
    await moves("część Skąd te kwoty", () => page.getByRole("tab", { name: "Skąd te kwoty", exact: true }).click());
    await faded();
    if (!(await page.locator(".dock").isVisible())) found.push("telefon: w części bez wyniku nie widać wyniku na dole");
    await moves("Wstecz z części", () => page.goBack());
    await faded();
    if (!(await page.locator("#panel-wynik").isVisible())) found.push("telefon: Wstecz z części nie wraca do „Wynik”");
    await moves("Ustawienia - otwarcie", () => page.getByRole("button", { name: "Ustawienia" }).click());
    found.push(...(await windowStill(page, "telefon z oknem Ustawień")));
    await moves("Ustawienia - Wstecz", () => page.goBack());
    await still();
    if (await page.locator("dialog.settings").isVisible()) found.push("telefon: Wstecz nie zamyka okna Ustawień");
    if (!(await page.locator("#panel-wynik").isVisible())) found.push("telefon: Wstecz z Ustawień zmienia ekran pod spodem");
    found.push(...(await windowStill(page, "telefon po Wstecz")));
  } finally {
    await page.close();
  }
  return found;
}

/**
 * The header (plan A29, B5 a): every button in it has its own icon and answers the pointer with
 * movement (background, line, icon); on a narrow window it shows the icon alone and its name
 * comes up in a label under the pointer. "Zapisz i udostępnij" brings that part into sight with
 * the focus on its first button (on a phone: on the screen "Założenia").
 */
async function headerCheck(width) {
  const found = [];
  const where = `nagłówek ${width}px`;
  const page = await browser.newPage({ viewport: { width, height: 760 }, reducedMotion: "no-preference" });
  try {
    await page.goto(url);
    await page.locator(".answer").first().waitFor();
    const skip = page.getByRole("button", { name: "Pomiń" });
    // The first steps open a moment after the page - on a slow machine (CI) later than the check.
    await skip.waitFor({ timeout: 5000 }).catch(() => {});
    if (await skip.isVisible()) await skip.click();
    await page.waitForFunction(() => !document.querySelector(".steps__note"), null, { timeout: 3000 }).catch(() => {});
    const still = () =>
      page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"), null, { timeout: 3000 }).catch(() => {});
    const buttons = page.locator(".top__actions > button, .top__actions > a");
    const count = await buttons.count();
    if (count < 4) found.push(`${where}: w nagłówku ${count} przycisków zamiast 4`);
    for (let i = 0; i < count; i++) {
      const btn = buttons.nth(i);
      const name = ((await btn.getAttribute("aria-label")) ?? (await btn.innerText())).trim() || `przycisk ${i + 1}`;
      if (!(await btn.locator("svg").count())) found.push(`${where}: „${name}” bez ikony`);
      await page.mouse.move(2, 400);
      await still();
      await btn.hover();
      const moved = await page
        .waitForFunction(() => document.getAnimations().some((a) => a.playState === "running"), null, { timeout: 400, polling: 10 })
        .then(() => true)
        .catch(() => false);
      if (!moved) found.push(`${where}: „${name}” nie reaguje płynnie na najechanie`);
      await still();
      const label = btn.locator(".top__label");
      if (width <= 900) {
        if ((await label.evaluate((el) => Number(getComputedStyle(el).opacity))) < 0.9) found.push(`${where}: najechanie na ikonę nie pokazuje nazwy`);
        const fits = await label.evaluate((el) => {
          const r = el.getBoundingClientRect();
          return r.left >= 0 && r.right <= innerWidth;
        });
        if (!fits) found.push(`${where}: nazwa „${name}” wychodzi poza okno`);
      } else if (!(await label.isVisible())) found.push(`${where}: „${name}” bez podpisu`);
    }
    if (width <= 900) {
      const tops = await buttons.evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
      if (new Set(tops).size > 1) found.push(`${where}: przyciski nagłówka w dwóch rzędach`);
    }
    await page.mouse.move(2, 400);
    await page.getByRole("button", { name: "Zapisz i udostępnij" }).click();
    await page.waitForTimeout(1500);
    const reached = await page.evaluate(() => {
      const box = document.querySelector(".scenarios");
      if (!box || box.closest("[hidden]")) return "nie widać części";
      const r = box.getBoundingClientRect();
      if (r.top < 0 || r.top > innerHeight - 60) return "część poza oknem";
      if (!box.contains(document.activeElement)) return "bez fokusu na jej przycisku";
      return "";
    });
    if (reached) found.push(`${where}: „Zapisz i udostępnij” nie prowadzi do zapisu - ${reached}`);
    found.push(...(await windowStill(page, `${where} po „Zapisz i udostępnij”`)));
  } finally {
    await page.close();
  }
  return found;
}

/**
 * The way to the link in a "?" hint (plan A25): the mouse goes over the "?", travels slowly to the
 * link inside the hint and clicks it - the hint must stay open all the way and the link must open.
 * Then the mouse leaves and the hint must close by itself.
 */
async function hintWayCheck() {
  const found = [];
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 }, reducedMotion: "no-preference" });
  // The link opens a new tab - it is stopped before going to the internet.
  await context.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  const page = await context.newPage();
  try {
    await page.goto(url);
    await page.locator(".answer").first().waitFor();
    const skip = page.getByRole("button", { name: "Pomiń" });
    // The first steps open a moment after the page - on a slow machine (CI) later than the check.
    await skip.waitFor({ timeout: 5000 }).catch(() => {});
    if (await skip.isVisible()) await skip.click();
    await page.waitForFunction(() => !document.querySelector(".steps__note"), null, { timeout: 3000 }).catch(() => {});
    const hint = page.locator(".hint", { has: page.locator(".hint__more") }).first();
    const btn = hint.locator(".hint__btn");
    const tip = hint.locator(".hint__tip");
    const link = hint.locator(".hint__more");
    await btn.scrollIntoViewIfNeeded();
    const b = await btn.boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 4 });
    await tip.waitFor({ state: "visible" });
    await page.waitForTimeout(300);
    const l = await link.boundingBox();
    // Slowly, in many small moves, also across the gap between the "?" and the hint.
    await page.mouse.move(l.x + Math.min(20, l.width / 2), l.y + l.height / 2, { steps: 40 });
    await page.waitForTimeout(600);
    if (!(await tip.evaluate((el) => el.matches(":popover-open")))) found.push("dymek „?”: zamknął się w drodze do linku");
    else {
      const opened = context.waitForEvent("page", { timeout: 2000 }).catch(() => null);
      await page.mouse.down();
      await page.mouse.up();
      const tab = await opened;
      if (!tab) found.push("dymek „?”: klik w link w dymku nic nie otworzył");
      else await tab.close();
    }
    await page.mouse.move(5, 5, { steps: 5 });
    await page.waitForTimeout(1000);
    if (await tip.evaluate((el) => el.matches(":popover-open"))) found.push("dymek „?”: nie zamyka się po zjechaniu myszą");
  } finally {
    await context.close();
  }
  return found;
}

/**
 * Every element to click or type in answers the pointer (plan A34, A40, A44; assumption A12 - "nic
 * zerojedynkowo"): runs in the page and lists every visible link, button, tab, "Więcej", switch
 * option, ticked box with its label, field, slider and list - each one of them, not one of each
 * look - marked with data-pc so the mouse can go over each. An element checked once in this page
 * (window.__pcDone) is not checked again in the next view. Chosen tabs and options are left out -
 * they do nothing.
 */
function clickables() {
  const SEL = "a[href], button, summary, [role=tab], [role=button], label, select, textarea, input";
  const TEXT = /^(text|number|password|email|search|url|tel|date)$/;
  const done = (window.__pcDone ??= new WeakSet());
  const out = [];
  const classes = (el) => (typeof el.className === "string" ? el.className.trim().split(/\s+/).filter(Boolean).sort().join(".") : "");
  document.querySelectorAll("[data-pc]").forEach((el) => el.removeAttribute("data-pc"));
  for (const el of document.querySelectorAll(SEL)) {
    if (done.has(el)) continue;
    if (el.closest("[hidden], .sr-only, [inert]") || el.matches(":disabled, [aria-disabled='true']")) continue;
    if (el.getAttribute("aria-selected") === "true" || el.getAttribute("aria-current") === "page") continue;
    if (el.tagName === "LABEL") {
      const c = el.control;
      if (!c || !/^(checkbox|radio)$/.test(c.type) || c.disabled) continue;
      if (c.type === "radio" && c.checked) continue;
    }
    // A box inside its label is checked through the label; a hidden one is the label's.
    if (el.tagName === "INPUT") {
      if (el.type === "hidden") continue;
      if (/^(checkbox|radio)$/.test(el.type) && (el.closest("label") || el.labels?.length || getComputedStyle(el).opacity === "0")) continue;
    }
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    const s = getComputedStyle(el);
    if (s.visibility === "hidden" || Number(s.opacity) === 0) continue;
    const ctx = [];
    for (let n = el.parentElement; n && ctx.length < 2; n = n.parentElement) if (classes(n)) ctx.push(classes(n).split(".")[0]);
    const sig = `${el.tagName}${el.type ? `[${el.type}]` : ""}.${classes(el)}<${ctx.join("<")}`;
    const i = out.length;
    el.dataset.pc = String(i);
    const field = el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && TEXT.test(el.type));
    const name = (el.getAttribute("aria-label") ?? el.labels?.[0]?.textContent ?? el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
    out.push({ i, sig, field, name: `${el.tagName.toLowerCase()}${el.type && el.tagName === "INPUT" ? `[${el.type}]` : ""} „${name}”` });
  }
  return out;
}

/**
 * Runs in the page: how the element marked data-pc=i looks - itself, everything inside it, its
 * ::before and ::after and the box of its label. Keys are "node|pseudo|property"; the nodes are
 * listed the same way in watchTransitions(), so the keys match.
 */
function looks(i) {
  const PROPS = ["color", "background-color", "background-image", "border-top-color", "border-right-color", "border-bottom-color", "border-left-color", "border-top-width", "border-bottom-width", "outline-color", "outline-width", "text-decoration-line", "text-decoration-color", "text-decoration-thickness", "opacity", "transform", "translate", "scale", "rotate", "box-shadow", "fill", "stroke", "filter", "width", "height", "visibility"];
  const e = document.querySelector(`[data-pc="${i}"]`);
  if (!e) return {};
  const nodes = [e, ...e.querySelectorAll("*")].slice(0, 80);
  if (e.control && !e.contains(e.control)) nodes.push(e.control);
  // A field drawn as a line or frame around it (.money__box, .field__box): that box answers too.
  if (e.matches("input, textarea") && /box/.test(e.parentElement?.className ?? "")) nodes.push(e.parentElement);
  const out = {};
  nodes.forEach((n, k) => {
    for (const pseudo of ["", "::before", "::after"]) {
      const s = getComputedStyle(n, pseudo || null);
      if (pseudo && s.content === "none") continue;
      for (const p of PROPS) out[`${k}|${pseudo}|${p}`] = s.getPropertyValue(p);
    }
  });
  return out;
}

/** Runs in the page: for every node of looks(i), the index of its parent among them (-1 outside). */
function lookParents(i) {
  const e = document.querySelector(`[data-pc="${i}"]`);
  const nodes = e ? [e, ...e.querySelectorAll("*")].slice(0, 80) : [];
  if (e?.control && !e.contains(e.control)) nodes.push(e.control);
  if (e?.matches("input, textarea") && /box/.test(e.parentElement?.className ?? "")) nodes.push(e.parentElement);
  return nodes.map((n) => nodes.indexOf(n.parentElement));
}

/** Runs in the page: from now on notes every transition that runs on the nodes of looks(i). */
function watchTransitions(i) {
  const e = document.querySelector(`[data-pc="${i}"]`);
  const nodes = e ? [e, ...e.querySelectorAll("*")].slice(0, 80) : [];
  if (e?.control && !e.contains(e.control)) nodes.push(e.control);
  if (e?.matches("input, textarea") && /box/.test(e.parentElement?.className ?? "")) nodes.push(e.parentElement);
  const seen = new Set();
  window.__pcSeen = seen;
  window.__pcOn = true;
  const tick = () => {
    for (const a of document.getAnimations()) {
      if (!(a instanceof CSSTransition)) continue;
      const k = nodes.indexOf(a.effect?.target);
      if (k >= 0) seen.add(`${k}|${a.effect.pseudoElement ?? ""}|${a.transitionProperty}`);
    }
    if (window.__pcOn) requestAnimationFrame(tick);
  };
  tick();
}

/**
 * Moves the mouse and says which looks of element i changed at once instead of gliding: every
 * property that changed must have had its own transition (one gliding line does not excuse a
 * colour that jumps). Returns the properties that jumped and whether anything changed at all.
 */
async function jumpsOn(page, i, move) {
  const before = await page.evaluate(looks, i);
  await page.evaluate(watchTransitions, i);
  await move();
  await page.waitForTimeout(80);
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"), null, { timeout: 3000 }).catch(() => {});
  const ran = await page.evaluate(() => {
    window.__pcOn = false;
    return [...window.__pcSeen];
  });
  const after = await page.evaluate(looks, i);
  const parents = await page.evaluate(lookParents, i);
  const changed = Object.keys(after).filter((k) => k in before && before[k] !== after[k]);
  // A change glides when it has its own transition, or follows one that glides: a colour that is
  // currentColor follows the colour of its node, an inherited one the same property of the parent.
  const FOLLOWS_COLOR = /^(border-\w+-color|outline-color|text-decoration-color|fill|stroke)$/;
  // text-decoration-* only where a node takes them over with "inherit" (the same values as its parent).
  const INHERITED = /^(color|fill|stroke|visibility|text-decoration-(color|thickness|line))$/;
  const memo = new Map();
  const glides = (k) => {
    if (!(k in before) || before[k] === after[k] || ran.includes(k)) return true;
    if (memo.has(k)) return memo.get(k);
    memo.set(k, false);
    const [node, pseudo, prop] = k.split("|");
    const same = (o) => o in before && before[k] === before[o] && after[k] === after[o] && glides(o);
    let ok = FOLLOWS_COLOR.test(prop) && same(`${node}|${pseudo}|color`);
    if (!ok && INHERITED.test(prop)) {
      const up = pseudo ? `${node}||${prop}` : parents[node] >= 0 ? `${parents[node]}||${prop}` : null;
      ok = !!up && same(up);
    }
    memo.set(k, ok);
    return ok;
  };
  const jumped = changed
    .filter((k) => !glides(k))
    .map((k) => {
      const [node, pseudo, prop] = k.split("|");
      return `${prop}${pseudo ? ` ${pseudo}` : ""}${node === "0" ? "" : " (w środku)"}`;
    });
  return { changed: changed.length > 0, jumped: [...new Set(jumped)] };
}

/** How many elements the mouse went over (printed at the end, so a quiet pass says what it covered). */
let pointerChecked = 0;

/**
 * Goes with the mouse over every element from clickables() in the current view. A field to type in
 * shows the text cursor, everything else the hand. With `pinned`, a pinned hint stays open meanwhile.
 */
async function pointerPass(page, where, { pinned = false } = {}) {
  const found = [];
  const list = await page.evaluate(clickables);
  for (const { i, sig, name, field } of list) {
    const el = page.locator(`[data-pc="${i}"]`);
    // A hint opened by the last element closes by itself after a moment.
    await page.mouse.move(0, 0);
    if (!pinned) await page.waitForFunction(() => !document.querySelector(":popover-open"), null, { timeout: 1500 }).catch(() => {});
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"), null, { timeout: 3000 }).catch(() => {});
    await el.scrollIntoViewIfNeeded().catch(() => {});
    const box = await el.boundingBox().catch(() => null);
    if (!box) continue;
    const x = box.x + Math.min(box.width / 2, 12);
    const y = box.y + box.height / 2;
    // Only where the element itself is under the pointer (not covered by another one); checked
    // once, it is not checked again in the next view.
    const onTop = await el.evaluate((e, [x, y]) => {
      const hit = document.elementFromPoint(x, y);
      const ok = !!hit && (e.contains(hit) || (e.tagName === "LABEL" && e.control === hit));
      if (ok) window.__pcDone.add(e);
      return ok;
    }, [x, y]);
    if (!onTop) continue;
    pointerChecked++;
    const on = await jumpsOn(page, i, () => page.mouse.move(x, y));
    const cursor = await page.evaluate(([x, y]) => getComputedStyle(document.elementFromPoint(x, y)).cursor, [x, y]);
    if (field ? !/^(auto|text)$/.test(cursor) : cursor !== "pointer") found.push(`${where}: ${name} - kursor „${cursor}” zamiast ${field ? "kreski do pisania" : "rączki"} [${sig}]`);
    if (!on.changed) found.push(`${where}: ${name} - nie reaguje na najechanie [${sig}]`);
    if (on.jumped.length) found.push(`${where}: ${name} - skokiem przy najechaniu: ${on.jumped.join(", ")} [${sig}]`);
    const off = await jumpsOn(page, i, () => page.mouse.move(0, 0));
    if (off.jumped.length) found.push(`${where}: ${name} - skokiem przy zjechaniu myszą: ${off.jumped.join(", ")} [${sig}]`);
  }
  await page.mouse.move(0, 0);
  return found;
}

/**
 * All views, windows and states of the window with the mouse (computer only, plan A44), in one
 * theme: the first steps, every part and tab with the assumption groups unfolded, "znam tylko UoP /
 * B2B", an added cost, a saved and a deleted scenario, every "?" hint opened, the AI window, every
 * part of the Settings window and at the end a narrow window with the bar of screens at the bottom.
 */
async function pointerCheck(theme) {
  const found = [];
  const T = theme === "dark" ? "ciemny" : "jasny";
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 }, colorScheme: theme, reducedMotion: "no-preference" });
  const pass = async (where, opts) => found.push(...(await pointerPass(page, `${T} / ${where}`, opts)));
  try {
    await page.goto(url);
    await page.locator(".answer").first().waitFor();
    // The first steps open by themselves on the first start: their buttons on the first and second note.
    const skip = page.locator(".steps__skip");
    if (await skip.waitFor({ timeout: 3000 }).then(() => true, () => false)) {
      await page.waitForTimeout(600);
      await pass("pierwsze kroki");
      await page.locator(".steps__btn--go").click();
      await page.waitForTimeout(600);
      await pass("pierwsze kroki - krok 2");
      await skip.click();
    } else found.push(`${T}: pierwsze kroki nie otworzyły się przy pierwszym uruchomieniu`);
    await page.waitForFunction(() => !document.querySelector(".steps__note"), null, { timeout: 3000 }).catch(() => {});
    // The check itself: a planted button whose colour jumps and whose underline glides must be
    // reported (one gliding property must not hide the jumping one), and one that glides must not.
    for (const [kind, css, expect] of [
      ["jumps", "background-color:#b01e28;text-decoration-color:red", true],
      ["glides", "color:#b01e28", false],
    ]) {
      await page.evaluate(
        ([kind, css]) => {
          const s = document.createElement("style");
          s.id = "planted-css";
          s.textContent = `#planted{position:fixed;left:300px;top:300px;z-index:99;padding:20px;text-decoration:underline;transition:text-decoration-color 200ms,color 200ms}#planted:hover{${css}}`;
          const b = document.createElement("button");
          b.id = "planted";
          b.dataset.pc = kind;
          b.textContent = kind;
          document.body.append(s, b);
        },
        [kind, css],
      );
      await page.mouse.move(0, 0);
      const r = await jumpsOn(page, kind, () => page.mouse.move(330, 320));
      await page.evaluate(() => document.querySelectorAll("#planted, #planted-css").forEach((n) => n.remove()));
      if (r.jumped.length > 0 !== expect) throw new Error(`Test najechania myszą źle ocenia przycisk „${kind}”: ${JSON.stringify(r)}`);
    }
    const tab = async (name, scope = page) => {
      await scope.getByRole("tab", { name, exact: true }).first().click();
      await page.waitForFunction(() => !document.querySelector("[data-fade]"), null, { timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(250);
    };
    // Every "?" in sight, opened one by one (each once): the "X" and the link inside it.
    const hints = async (where) => {
      const n = await page.locator(".hint__btn").count();
      for (let k = 0; k < n; k++) {
        const b = page.locator(".hint__btn").nth(k);
        if (!(await b.isVisible()) || (await b.evaluate((e) => e.hasAttribute("data-hint-done") || !!e.closest("[inert]")))) continue;
        await b.evaluate((e) => e.setAttribute("data-hint-done", ""));
        await b.scrollIntoViewIfNeeded();
        await b.click();
        await page.waitForTimeout(300);
        await pass(`${where} - dymek „?” nr ${k + 1}`, { pinned: true });
        // The pass above scrolls to every element - the "?" back in sight before its hint is measured.
        await b.scrollIntoViewIfNeeded();
        await page.waitForTimeout(100);
        // The open hint must fit in the window, or its text and "X" cannot be seen.
        const out = await page.evaluate(() => {
          const t = document.querySelector(".hint__tip:popover-open");
          if (!t) return "";
          const r = t.getBoundingClientRect();
          return r.top < 0 || r.left < 0 || r.bottom > innerHeight + 1 || r.right > innerWidth + 1 ? `${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}×${Math.round(r.height)} przy oknie ${innerWidth}×${innerHeight}` : "";
        });
        if (out) found.push(`${T} / ${where}: dymek „?” nr ${k + 1} wychodzi poza okno (${out})`);
        await page.evaluate(() => document.querySelector(".hint__tip:popover-open .hint__close")?.click());
        await page.waitForFunction(() => !document.querySelector(":popover-open"), null, { timeout: 1500 }).catch(() => {});
      }
    };
    const view = async (where) => {
      await pass(where);
      await hints(where);
    };
    const shut = page.locator(".assume__sentence[aria-expanded='false']");
    for (let i = 0; i < 20 && (await shut.count()) > 0; i++) await shut.first().click();
    await page.waitForTimeout(400);
    for (const p of PARTS) {
      await tab(p);
      await view(`Porównanie - ${p}`);
    }
    await tab("Wynik");
    for (const k of ["tylko UoP", "tylko B2B"]) {
      await page.locator(".known label", { hasText: k }).click();
      await page.waitForTimeout(400);
      await view(`znam ${k}`);
    }
    await page.locator(".known label", { hasText: "obie kwoty" }).click();
    // A cost added from the list: its row of fields and the button to remove it.
    await page.locator("label.field", { hasText: "Dodaj koszt" }).locator("select").selectOption({ index: 1 });
    await page.waitForTimeout(400);
    await view("dodany koszt");
    // A saved scenario: its "Wczytaj" and "Usuń"; then deleted: "Cofnij".
    await page.locator(".scenarios__row input").fill("Test myszy");
    await page.locator(".scenarios__row button").click();
    await page.waitForTimeout(400);
    await view("zapisany scenariusz");
    await page.getByRole("button", { name: "Usuń scenariusz Test myszy" }).click();
    await page.waitForTimeout(400);
    await view("usunięty scenariusz - Cofnij");
    for (const t of TABS.slice(1)) {
      await tab(t);
      await view(t);
    }
    await tab("Porównanie");
    await tab("Wynik");
    await page.evaluate(() => document.querySelector(".ai-dialog").showModal());
    await page.waitForTimeout(300);
    await pass("okno AI");
    await page.locator(".ai-dialog .ai__plain").first().click();
    await page.waitForTimeout(300);
    await page.getByRole("button", { name: "Ustawienia" }).click();
    const settings = page.locator("dialog.settings");
    for (const s of SETTINGS) {
      await tab(s, settings);
      await pass(`Ustawienia - ${s}`);
    }
    await settings.getByRole("button", { name: "Zamknij" }).click();
    await page.waitForFunction(() => !document.querySelector("dialog[open]"), null, { timeout: 3000 }).catch(() => {});
    // A narrow window (a computer, so still with a mouse): the bar of screens at the bottom, the
    // answer docked above it and the header with icons alone.
    await page.setViewportSize({ width: 800, height: 900 });
    await page.waitForTimeout(400);
    for (const t of tabsAt(800)) {
      await tab(t, page.locator(".nav"));
      await view(`wąskie okno - ${t}`);
    }
    await tab("Porównanie", page.locator(".nav"));
    await tab("Skąd te kwoty");
    await view("wąskie okno - Skąd te kwoty");
  } finally {
    await page.close();
  }
  return found;
}

const server = await createServer({ logLevel: "error", server: { port: 1431, strictPort: false } });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ executablePath: CHROME });
const problems = [];
// LOOK_ONLY=pointer runs one part alone (while fixing it); the full check runs every part.
const only = process.env.LOOK_ONLY;
try {
  for (const [theme, width] of only ? [] : [["light", 1366], ["dark", 1366], ["light", 360], ["dark", 360]]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: "reduce" });
    page.on("pageerror", (e) => problems.push(`${theme}: błąd strony - ${e.message}`));
    await page.goto(url);
    await page.locator(".answer").first().waitFor();
    // The check itself: each banned pattern planted once must be found, or a quiet pass means nothing.
    const planted = await page.evaluate((check) => {
      const box = document.createElement("div");
      box.id = "planted";
      box.innerHTML = [
        `<div style="border-left:4px solid #b01e28;height:60px;width:200px">pasek</div>`,
        `<div style="border-left:1px solid #555;height:100px;width:300px">oś</div>`,
        `<p style="background:linear-gradient(90deg,red,blue);-webkit-background-clip:text;background-clip:text">gradient</p>`,
        `<div style="backdrop-filter:blur(8px);height:30px">szkło</div>`,
        `<div style="box-shadow:0 4px 12px rgb(0 0 0 / 0.2);height:30px">cień</div>`,
        `<p style="font-family:Inter">Inter</p>`,
        `<p style="color:#6366f1">indygo</p>`,
        `<p style="color:#bbb">słaby kontrast</p>`,
        `<p style="font-size:10px">mały</p>`,
        `<div style="transform:rotate(-2deg);height:30px">krzywo</div>`,
      ].join("");
      document.body.append(box);
      const found = new Function(`return (${check})`)()("test");
      box.remove();
      return found;
    }, inspect.toString());
    const expected = ["kreska z boku", "pasek z lewej", "tekst z gradientem", "szkło", "miękki cień", "Inter", "indygo", "kontrast", "za mały", "przekrzywienie"];
    const missed = expected.filter((e) => !planted.some((p) => p.includes(e)));
    if (missed.length) throw new Error(`Test wyglądu nie wykrywa: ${missed.join(", ")}`);
    // Every assumption group unfolded, so their fields are checked too (on a phone: their screen).
    const tab = (name) => page.getByRole("tab", { name, exact: true }).click();
    if (width <= 900) await tab("Założenia");
    const shut = page.locator(".assume__sentence[aria-expanded='false']");
    for (let i = 0; i < 20 && (await shut.count()) > 0; i++) await shut.first().click();
    if (width <= 900) await tab("Porównanie");
    // One amount known: the computed field and the answer for it (plan A26).
    await page.locator(".known label", { hasText: "tylko UoP" }).click();
    await page.locator(".money__out").waitFor();
    await page.waitForTimeout(300);
    problems.push(...(await page.evaluate(inspect, `${theme} ${width}px / znam tylko UoP`)));
    await page.locator(".known label", { hasText: "obie kwoty" }).click();
    for (const name of PARTS) {
      await tab(name);
      await page.waitForTimeout(150);
      problems.push(...(await page.evaluate(inspect, `${theme} ${width}px / Porównanie - ${name}`)));
      problems.push(...(await windowStill(page, `${theme} ${width}px / Porównanie - ${name}`)));
    }
    await tab("Wynik");
    for (const name of tabsAt(width)) {
      await tab(name);
      await page.waitForTimeout(150);
      problems.push(...(await page.evaluate(inspect, `${theme} ${width}px / ${name}`)));
      problems.push(...(await windowStill(page, `${theme} ${width}px / ${name}`)));
    }
    await tab("Porównanie");
    await page.locator(".hint__btn").first().click();
    problems.push(...(await page.evaluate(inspect, `${theme} ${width}px / dymek „?”`)));
    await page.keyboard.press("Escape");
    await page.evaluate(() => document.querySelector(".ai-dialog").showModal());
    problems.push(...(await page.evaluate(inspect, `${theme} ${width}px / okno AI`)));
    await page.locator(".ai-dialog .ai__plain").first().click();
    // Settings (A28): opened by "Sprawdź przepisy z AI" without a key - on its part "AI" - then every part.
    await page.getByRole("button", { name: "Sprawdź przepisy z AI" }).click();
    const settings = page.locator("dialog.settings");
    await settings.locator(".set-ai").waitFor();
    for (const name of SETTINGS) {
      await settings.getByRole("tab", { name, exact: true }).click();
      await page.waitForTimeout(150);
      problems.push(...(await page.evaluate(inspect, `${theme} ${width}px / Ustawienia - ${name}`)));
    }
    await page.close();
  }
  const parts = {
    motion: motionCheck,
    phone: phoneCheck,
    hint: hintWayCheck,
    header: async () => [...(await headerCheck(1366)), ...(await headerCheck(360))],
    pointer: async () => [...(await pointerCheck("light")), ...(await pointerCheck("dark"))],
  };
  for (const [key, run] of Object.entries(parts)) if (!only || only === key) problems.push(...(await run()));
} finally {
  await browser.close();
  await server.close();
}

const unique = [...new Set(problems)];
if (unique.length) {
  console.error(`Wygląd: ${unique.length} ${unique.length === 1 ? "problem" : "problemów"} (mysz przeszła po ${pointerChecked} elementach):\n${unique.map((p) => ` - ${p}`).join("\n")}`);
  process.exit(1);
}
console.log(`Wygląd: bez zakazanych wzorów, kontrast i wielkość tekstu w porządku (jasny i ciemny, komputer i telefon); mysz przeszła po ${pointerChecked} elementach.`);

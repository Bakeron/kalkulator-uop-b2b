// Screenshots for the user guide (`public/instrukcja/index.html`, published with the demo): the
// website demo with its default, made-up amounts, opened in Chrome by Playwright, with numbered
// markers over the parts the guide talks about, plus two pictures for README.md in docs/ (no markers).
// Run after interface changes:
//   node scripts/instrukcja-zrzuty.mjs [part of a name]
// Needs Google Chrome (another browser: CHROME_PATH=...). Writes public/instrukcja/zrzuty/*.png and docs/readme-*.png.

import { mkdirSync } from "node:fs";
import { createServer } from "vite";
import { chromium } from "playwright-core";

const OUT = "public/instrukcja/zrzuty";
const CHROME = process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PHONE_AGENT =
  "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36";
const only = process.argv[2];

/** Numbered markers over the given parts: a dashed frame and a number in a red circle. */
async function mark(page, items) {
  const boxes = [];
  for (const [locator, n] of items) {
    const box = await locator.first().boundingBox();
    if (!box) throw new Error(`znacznik ${n}: tej części nie ma na ekranie`);
    boxes.push({ ...box, n });
  }
  await page.evaluate((list) => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    for (const b of list) {
      const frame = document.createElement("div");
      Object.assign(frame.style, {
        position: "fixed",
        left: `${b.x - 4}px`,
        top: `${b.y - 4}px`,
        width: `${b.width + 8}px`,
        height: `${b.height + 8}px`,
        border: "2px dashed #b01e28",
        zIndex: 2147483646,
        pointerEvents: "none",
      });
      const badge = document.createElement("div");
      badge.textContent = String(b.n);
      Object.assign(badge.style, {
        position: "fixed",
        left: `${Math.min(Math.max(b.x - 16, 2), vw - 32)}px`,
        top: `${Math.min(Math.max(b.y - 16, 2), vh - 32)}px`,
        width: "28px",
        height: "28px",
        display: "grid",
        placeItems: "center",
        borderRadius: "50%",
        background: "#b01e28",
        color: "#fff",
        border: "2px solid #fff",
        font: "700 15px/1 Arial, sans-serif",
        zIndex: 2147483647,
        pointerEvents: "none",
      });
      // An open window is in the top layer - the markers go inside it, else they would be under it.
      const windows = document.querySelectorAll("dialog[open]");
      (windows[windows.length - 1] ?? document.body).append(frame, badge);
    }
  }, boxes);
}

const wait = (page, ms = 350) => page.waitForTimeout(ms);
/** Brings the part to the top (or the middle) of the area that scrolls around it - the window itself never scrolls. */
const toTop = async (locator, block = "start") => {
  await locator.first().evaluate((el, b) => el.scrollIntoView({ block: b }), block);
  await locator.page().waitForTimeout(300);
};
/** The tabs of the screen ("Porównanie", "Rok", ...) and the parts of "Porównanie" ("Wynik", ...). */
const tab = (p, name) => p.getByRole("tab", { name, exact: true });
const part = async (p, name) => {
  await tab(p, name).click();
  await wait(p, 500);
};
/** The window "Ustawienia" opened on one of its parts. */
const settings = async (p, name) => {
  await p.getByRole("button", { name: "Ustawienia", exact: true }).click();
  await wait(p, 500);
  if (name) {
    await p.locator("dialog[open]").getByRole("tab", { name, exact: true }).click();
    await wait(p, 500);
  }
};

/** Each screenshot on a fresh demo (first steps closed unless `steps`). */
const SHOTS = [
  {
    name: "pc-pierwsze-kroki",
    steps: true,
    run: async () => {},
  },
  {
    name: "pc-ekran-glowny",
    run: async (p) =>
      mark(p, [
        [p.locator(".amounts > .hinted").first(), 1],
        [p.locator(".amounts > .hinted").nth(1), 2],
        [p.locator(".rules"), 3],
        [p.locator(".layout .tabs:not(.tabs--parts)"), 4],
        [p.locator(".tabs--parts"), 5],
        [p.locator("#answer"), 6],
        [p.locator(".plate"), 7],
        [p.locator(".top__actions"), 8],
      ]),
  },
  {
    name: "pc-dymek",
    run: async (p) => {
      await p.locator(".side .hint__btn").first().click();
      await wait(p);
      await mark(p, [
        [p.locator(".side .hint__btn").first(), 1],
        [p.locator(".hint__more").first(), 2],
      ]);
    },
  },
  {
    name: "pc-suwak",
    run: async (p) => {
      const rule = p.locator(".rule");
      await toTop(rule, "center");
      await mark(p, [
        [rule.locator(".rule__value").first(), 1],
        [rule.locator(".rule__hair"), 2],
        [rule.locator(".rule__value").last(), 3],
        [rule.locator(".rule__label"), 4],
        [rule.locator(".rule__gap-text"), 5],
      ]);
    },
  },
  {
    name: "pc-skad-te-kwoty",
    run: async (p) => {
      await part(p, "Skąd te kwoty");
      const dims = p.locator(".dims").first();
      const first = dims.locator("button").first();
      await first.click();
      await wait(p, 400);
      await mark(p, [
        [dims.locator(".dims__title"), 1],
        [first, 2],
        [dims.locator(".dims__detail").first(), 3],
      ]);
    },
  },
  {
    name: "pc-wykres-i-miesiace",
    run: async (p) => {
      await part(p, "Przy innej stawce");
      await mark(p, [
        [p.locator(".profit__read"), 1],
        [p.locator(".profit svg").first(), 2],
        [p.locator(".profit summary").first(), 3],
      ]);
    },
  },
  {
    name: "pc-miesiac-po-miesiacu",
    run: async (p) => {
      await part(p, "Miesiąc po miesiącu");
      await mark(p, [[p.locator(".months thead").first(), 1]]);
    },
  },
  {
    name: "pc-zalozenia",
    run: async (p) => {
      const sentence = p.locator(".assume__sentence").first();
      await toTop(p.locator(".assume__title"));
      await sentence.click();
      await wait(p, 500);
      await mark(p, [
        [p.locator(".assume__lead"), 1],
        [sentence, 2],
        [p.locator(".assume__sentence").nth(1), 3],
      ]);
    },
  },
  {
    name: "pc-zapisz-i-udostepnij",
    run: async (p) => {
      await p.getByRole("button", { name: "Zapisz i udostępnij" }).click();
      await wait(p, 600);
      await mark(p, [
        [p.getByRole("button", { name: "Zapisz i udostępnij" }), 1],
        [p.getByRole("button", { name: "Pobierz PDF" }), 2],
        [p.getByRole("button", { name: "Kopiuj link" }), 3],
        [p.getByRole("button", { name: "Zapisz", exact: true }), 4],
      ]);
    },
  },
  {
    name: "pc-rok",
    run: async (p) => {
      await part(p, "Rok");
      await mark(p, [
        [p.locator(".tape__legend"), 1],
        [p.getByRole("heading", { name: "Terminy płatności" }), 2],
      ]);
    },
  },
  {
    name: "pc-co-warto-wiedziec",
    run: async (p) => {
      await part(p, "Co warto wiedzieć");
      await mark(p, [[p.locator(".know__toc"), 1]]);
    },
  },
  {
    name: "pc-fiszki",
    run: async (p) => {
      await part(p, "Co warto wiedzieć");
      // A flash card with both contracts side by side.
      const card = p.locator(".card:has(.card__vs)").first();
      await toTop(card, "center");
      await mark(p, [
        [card.locator(".card__q"), 1],
        [card.locator(".card__a"), 2],
        [card.locator(".card__vs"), 3],
        [card.locator(".card__more"), 4],
      ]);
    },
  },
  {
    name: "pc-zrodla",
    run: async (p) => {
      await part(p, "Źródła");
      await mark(p, [
        [p.locator(".changes__key"), 1],
        [p.locator(".changes__card").first(), 2],
      ]);
    },
  },
  {
    name: "pc-ustawienia",
    run: async (p) => {
      await settings(p);
      await mark(p, [
        [p.locator("dialog[open] .settings__tabs"), 1],
        [p.locator("dialog[open] .theme").first(), 2],
        // "Animacje" - three choices like the theme (audit of functions 29.11.2026, point 8 a).
        [p.locator("dialog[open] .theme").nth(1), 3],
      ]);
    },
  },
  {
    name: "pc-odswiez",
    run: async (p) => {
      await settings(p, "Dane");
      await mark(p, [[p.locator("dialog[open]").getByRole("button", { name: "Odśwież" }), 1]]);
    },
  },
  {
    name: "pc-ai",
    run: async (p) => {
      await p.getByRole("button", { name: "Sprawdź przepisy z AI" }).click();
      await wait(p, 600);
      await mark(p, [
        [p.locator("dialog[open] .set-card").first(), 1],
        [p.locator("dialog[open] .set-demo").first(), 2],
      ]);
    },
  },
  {
    name: "pc-ciemny",
    dark: true,
    run: async (p) => mark(p, [[p.getByRole("button", { name: "Ustawienia", exact: true }), 1]]),
  },
  {
    name: "tel-ekran-glowny",
    phone: true,
    run: async (p) =>
      mark(p, [
        [p.locator(".amounts > .hinted").first(), 1],
        [p.locator(".amounts > .hinted").nth(1), 2],
        [p.locator(".top__actions"), 3],
        [p.locator(".nav"), 4],
      ]),
  },
  {
    name: "tel-pasek-wyniku",
    phone: true,
    run: async (p) => {
      await part(p, "Założenia");
      await mark(p, [
        [p.locator(".dock"), 1],
        [p.locator(".nav"), 2],
      ]);
    },
  },
  {
    name: "tel-pierwsze-kroki",
    phone: true,
    steps: true,
    run: async () => {},
  },
  // The two pictures at the top of README.md - no markers, they show the app, not the guide.
  {
    name: "readme-pc",
    dir: "docs",
    // Closing the first steps leaves the focus ring on "obie kwoty".
    run: async (p) => p.evaluate(() => document.activeElement?.blur()),
  },
  {
    name: "readme-telefon",
    dir: "docs",
    phone: true,
    dark: true,
    run: async (p) => p.evaluate(() => document.activeElement?.blur()),
  },
];

mkdirSync(OUT, { recursive: true });
mkdirSync("docs", { recursive: true });
const server = await createServer({ mode: "demo", logLevel: "error", server: { port: 5198, strictPort: false, open: false } });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ executablePath: CHROME });
let failed = 0;
try {
  for (const shot of SHOTS) {
    if (only && !shot.name.includes(only)) continue;
    const scheme = shot.dark ? "dark" : "light";
    const context = await browser.newContext(
      shot.phone
        ? { viewport: { width: 400, height: 860 }, userAgent: PHONE_AGENT, hasTouch: true, isMobile: true, colorScheme: scheme, reducedMotion: "reduce" }
        : { viewport: { width: 1280, height: 900 }, colorScheme: scheme, reducedMotion: "reduce" },
    );
    const page = await context.newPage();
    try {
      await page.goto(url);
      await page.locator(".steps__note.is-placed").waitFor();
      await wait(page, 500);
      if (!shot.steps) {
        await page.keyboard.press("Escape");
        await wait(page);
        // The first steps scrolled the areas to their parts - back to the top.
        await page.evaluate(() => document.querySelectorAll("*").forEach((el) => el.scrollTop && (el.scrollTop = 0)));
      }
      await shot.run(page);
      await wait(page, 150);
      await page.screenshot({ path: `${shot.dir ?? OUT}/${shot.name}.png` });
      console.log("ok", shot.name);
    } catch (e) {
      failed++;
      console.error("BŁĄD", shot.name, e.message.split("\n")[0]);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
  await server.close();
}
process.exit(failed ? 1 : 0);

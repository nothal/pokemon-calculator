// Builds public/og.png, the 1200×630 social preview.
// Usage: start `npm run dev` in another terminal, then `node scripts/og-image.cjs`.
// It types a calculation into the running app and screenshots the result. The Pokémon data
// for the two answers is supplied here so the script doesn't depend on PokéAPI being reachable,
// but the sprites and artwork are the real PokéAPI images.
const { chromium } = require("playwright");
const path = require("path");

const BASE = process.env.BASE_URL || "http://localhost:8787";
const EXPR = "(3-7^2)/7.36"; // = -6.25 → − Charizard . Pikachu
const SPRITES = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon";

const DATA = {
  6: {
    id: 6, name: "Charizard", genus: "Flame Pokémon", types: ["fire", "flying"], height: 1.7, weight: 90.5,
    flavor: "Spits fire that is hot enough to melt boulders. Known to cause forest fires unintentionally.",
  },
  25: {
    id: 25, name: "Pikachu", genus: "Mouse Pokémon", types: ["electric"], height: 0.4, weight: 6,
    flavor: "When several of these Pokémon gather, their electricity could build and cause lightning storms.",
  },
};
for (const d of Object.values(DATA)) {
  d.sprite = `${SPRITES}/${d.id}.png`;
  d.image = `${SPRITES}/other/official-artwork/${d.id}.png`;
  d.cry = null;
}

(async () => {
  const browser = await chromium.launch();

  // 1. Screenshot the calculator showing the answer.
  const app = await browser.newPage({ viewport: { width: 460, height: 1000 }, deviceScaleFactor: 2 });
  await app.route("**/api/pokemon/*", (route) => {
    const id = Number(route.request().url().split("/").pop());
    route.fulfill({ json: DATA[id] });
  });
  await app.goto(BASE);
  await app.keyboard.type(EXPR);
  await app.keyboard.press("Enter");
  await app.waitForFunction(() =>
    [...document.querySelectorAll(".answer img, #art")].every((img) => img.complete && img.naturalWidth > 0));
  await app.waitForTimeout(800); // let the pop-in animations finish
  await app.locator("button:focus").evaluateAll((els) => els.forEach((el) => el.blur()));
  const device = await app.locator(".device").boundingBox();
  const shot = await app.screenshot({
    clip: { x: device.x, y: device.y, width: device.width, height: 560 },
  });

  // 2. Lay it out on a 1200×630 card.
  const card = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  const img = `data:image/png;base64,${shot.toString("base64")}`;
  await card.setContent(`<!DOCTYPE html><html><head><style>
    * { box-sizing: border-box; margin: 0; }
    body {
      width: 1200px; height: 630px; overflow: hidden; position: relative;
      font-family: ui-rounded, "SF Pro Rounded", "Segoe UI", system-ui, sans-serif;
      background: radial-gradient(circle at 25% 30%, #fdf6e3, #cfd8dc 75%);
      color: #1d2a1d;
    }
    .text { position: absolute; left: 80px; top: 0; bottom: 0; width: 540px; display: flex; flex-direction: column; justify-content: center; }
    h1 { font-size: 92px; letter-spacing: -1px; color: #c62828; line-height: 1; }
    .tag { font-size: 36px; font-weight: 700; margin-top: 18px; line-height: 1.2; }
    .eq { margin-top: 34px; font-size: 27px; font-family: ui-monospace, Menlo, monospace; opacity: .75; }
    .eq b { color: #c62828; }
    .url { margin-top: 40px; font-size: 26px; font-weight: 700; opacity: .55; }
    .shot {
      position: absolute; right: 70px; top: 46px; width: 460px; transform: rotate(3deg);
      border-radius: 24px 24px 0 0; box-shadow: 0 30px 60px rgba(0,0,0,.35);
      -webkit-mask-image: linear-gradient(#000 85%, transparent);
    }
  </style></head><body>
    <div class="text">
      <h1>PokéCalc</h1>
      <div class="tag">A calculator where the answer is always a Pokémon.</div>
      <div class="eq">(3−7²)÷7.36 = <b>−Charizard.Pikachu</b></div>
      <div class="url">pokecalc.nonth.dev</div>
    </div>
    <img class="shot" src="${img}" />
  </body></html>`);
  await card.waitForFunction(() => document.querySelector(".shot").complete);
  const out = path.join(__dirname, "..", "public", "og.png");
  await card.screenshot({ path: out });
  console.log("wrote", out);
  await browser.close();
})();

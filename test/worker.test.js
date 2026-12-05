import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const store = new Map();
globalThis.caches = {
  default: {
    match: async (req) => store.get(req.url)?.clone(),
    put: async (req, res) => { store.set(req.url, res); },
  },
};

const pokemon = {
  name: "pikachu", height: 4, weight: 60,
  types: [{ type: { name: "electric" } }],
  sprites: { front_default: "s.png", other: { "official-artwork": { front_default: "art.png" } } },
  cries: { latest: "cry.ogg" },
};
const species = {
  names: [{ language: { name: "ja" }, name: "ピカチュウ" }, { language: { name: "en" }, name: "Pikachu" }],
  genera: [{ language: { name: "en" }, genus: "Mouse Pokémon" }],
  flavor_text_entries: [{ language: { name: "en" }, flavor_text: "When several of\nthese POKéMON\fgather" }],
};
let calls = 0;
globalThis.fetch = async (url) => {
  calls++;
  const body = String(url).includes("species") ? species : pokemon;
  return new Response(JSON.stringify(body));
};

const ctx = { waitUntil: (p) => p };
const env = { ASSETS: { fetch: async () => new Response("asset") } };

test("returns a compact Pokémon record", async () => {
  const res = await worker.fetch(new Request("https://x/api/pokemon/25"), env, ctx);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.deepEqual(data, {
    id: 25, name: "Pikachu", genus: "Mouse Pokémon", types: ["electric"],
    height: 0.4, weight: 6, flavor: "When several of these POKéMON gather",
    image: "art.png", sprite: "s.png", cry: "cry.ogg",
  });
});

test("serves from cache on repeat", async () => {
  const before = calls;
  await new Promise((r) => setTimeout(r, 0));
  const res = await worker.fetch(new Request("https://x/api/pokemon/25"), env, ctx);
  assert.equal(res.status, 200);
  assert.equal(calls, before);
});

test("rejects out-of-range numbers", async () => {
  for (const n of [0, 1026]) {
    const res = await worker.fetch(new Request(`https://x/api/pokemon/${n}`), env, ctx);
    assert.equal(res.status, 400);
  }
});

test("other paths go to static assets / 404", async () => {
  assert.equal(await (await worker.fetch(new Request("https://x/"), env, ctx)).text(), "asset");
  assert.equal((await worker.fetch(new Request("https://x/api/nope"), env, ctx)).status, 404);
});

import { MAX_DEX } from "../public/calc.js";

const POKEAPI = "https://pokeapi.co/api/v2";
const CACHE_SECONDS = 60 * 60 * 24 * 7;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const match = url.pathname.match(/^\/api\/pokemon\/(\d+)$/);
    if (!match) {
      if (url.pathname.startsWith("/api/")) return json({ error: "Not found" }, 404);
      return env.ASSETS.fetch(request);
    }

    const id = Number(match[1]);
    if (!Number.isInteger(id) || id < 1 || id > MAX_DEX) {
      return json({ error: `Pokédex number must be between 1 and ${MAX_DEX}` }, 400);
    }

    const cache = caches.default;
    const cacheKey = new Request(url.toString(), { method: "GET" });
    const cached = await cache.match(cacheKey);
    if (cached) return cached;

    try {
      const [pokemon, species] = await Promise.all([
        getJson(`${POKEAPI}/pokemon/${id}`),
        getJson(`${POKEAPI}/pokemon-species/${id}`),
      ]);
      const english = (list) => list?.find((x) => x.language?.name === "en");
      const flavor = english(species.flavor_text_entries)?.flavor_text?.replace(/[\f\n\r­]+/g, " ") ?? "";
      const body = {
        id,
        name: english(species.names)?.name ?? pokemon.name,
        genus: english(species.genera)?.genus ?? "",
        types: pokemon.types.map((t) => t.type.name),
        height: pokemon.height / 10, // metres
        weight: pokemon.weight / 10, // kilograms
        flavor,
        image:
          pokemon.sprites?.other?.["official-artwork"]?.front_default ??
          pokemon.sprites?.front_default ??
          null,
        sprite: pokemon.sprites?.front_default ?? null,
        cry: pokemon.cries?.latest ?? null,
      };
      const response = json(body, 200, { "Cache-Control": `public, max-age=${CACHE_SECONDS}` });
      ctx.waitUntil(cache.put(cacheKey, response.clone()));
      return response;
    } catch (err) {
      return json({ error: "Could not reach the Pokédex", detail: String(err.message ?? err) }, 502);
    }
  },
};

async function getJson(url) {
  const res = await fetch(url, { cf: { cacheTtl: CACHE_SECONDS, cacheEverything: true } });
  if (!res.ok) throw new Error(`${url} -> ${res.status}`);
  return res.json();
}

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
  });
}

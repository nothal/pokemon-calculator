import { evaluate, toPokemonChunks, toPlainString, MAX_DEX } from "./calc.js";

const $ = (id) => document.getElementById(id);
const exprEl = $("expr"), inputEl = $("input"), card = $("card"), placeholder = $("placeholder"), note = $("note"), chunksEl = $("chunks");

let input = "";
let justEvaluated = false;
let cryAudio = null;
const pokeCache = new Map();
let requestId = 0;

const OPS = "+-×÷^";

function render() {
  inputEl.textContent = input || "0";
  inputEl.classList.toggle("small", input.length > 14);
  inputEl.hidden = false;
  chunksEl.hidden = true;
}

function press(key) {
  if (key === "clear") { input = ""; exprEl.innerHTML = "&nbsp;"; justEvaluated = false; return render(); }
  if (key === "back") { input = input.slice(0, -1); justEvaluated = false; return render(); }
  if (key === "=") return calculate();
  if (key === "random") {
    const n = 1 + Math.floor(Math.random() * MAX_DEX);
    input = String(n);
    return calculate();
  }

  if (justEvaluated) {
    // After a result: an operator continues from it, a digit starts fresh.
    if (!OPS.includes(key)) input = "";
    justEvaluated = false;
  }
  // Replace a trailing operator rather than stacking them (allow a leading/after-op minus).
  if (OPS.includes(key) && key !== "-" && OPS.includes(input.slice(-1))) input = input.slice(0, -1);
  if (key === "-" && input.slice(-1) === "-") return;
  input += key;
  render();
}

async function calculate() {
  if (!input) return;
  let value;
  try {
    value = evaluate(input);
  } catch (e) {
    exprEl.textContent = input + " =";
    inputEl.textContent = e.message;
    justEvaluated = true;
    input = "";
    return;
  }
  exprEl.textContent = input + " =";
  input = (value < 0 ? "-" : "") + toPlainString(value); // kept so you can keep calculating from it
  justEvaluated = true;
  await showPokemon(value);
}

const MAX_CHUNKS = 24;

// Fallback for chunks of zeros that no real Pokémon fits.
const MISSINGNO = {
  name: "MissingNo.",
  genus: "??? Pokémon",
  types: ["bird", "normal"],
  height: 3.0,
  weight: 1590.8,
  flavor: "A scrambled record that turns up when a number resolves to nothing. Its data is corrupted, and nobody knows what it is.",
};

// A deterministic glitch-block sprite drawn from the chunk's digits.
const glitchCache = new Map();
function missingNoSprite(seedText) {
  if (glitchCache.has(seedText)) return glitchCache.get(seedText);
  let seed = 2166136261;
  for (const ch of seedText + ":" + seedText.length) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
  const rand = () => ((seed = Math.imul(seed ^ (seed >>> 15), 2246822507) ^ Math.imul(seed ^ (seed >>> 13), 3266489909)) >>> 0) / 4294967296;
  const N = 12, canvas = document.createElement("canvas");
  canvas.width = canvas.height = N;
  const g = canvas.getContext("2d");
  const palette = ["#1b1b1b", "#5a5a5a", "#a8a8a8", "#e8e8e8", "#3a2f6b", "#7a5ca8"];
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      // Leave a ragged gap in the top-left so it reads as a broken block, not a square.
      if (x + y < 5 + rand() * 3 && rand() < 0.85) continue;
      g.fillStyle = palette[Math.floor(rand() * palette.length)];
      g.fillRect(x, y, 1, 1);
    }
  }
  const url = canvas.toDataURL();
  glitchCache.set(seedText, url);
  return url;
}

// A short burst of noise for MissingNo.'s "cry".
function playGlitchCry() {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const len = Math.floor(ctx.sampleRate * 0.6);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let hold = 0, v = 0;
  for (let i = 0; i < len; i++) {
    if (hold-- <= 0) { v = Math.random() * 2 - 1; hold = Math.floor(Math.random() * 400); }
    data[i] = v * 0.25 * (1 - i / len);
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.connect(ctx.destination);
  src.onended = () => ctx.close();
  src.start();
}
let chunks = [];
let selected = 0;

async function getPokemon(dex) {
  if (!pokeCache.has(dex)) {
    // Store the promise so parallel requests for the same number share one fetch.
    pokeCache.set(dex, fetch(`/api/pokemon/${dex}`).then(async (res) => {
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");
      return data;
    }));
    pokeCache.get(dex).catch(() => pokeCache.delete(dex));
  }
  return pokeCache.get(dex);
}

async function showPokemon(value) {
  const myRequest = ++requestId;
  const all = toPokemonChunks(value);
  chunks = all.slice(0, MAX_CHUNKS);
  selected = Math.max(0, chunks.findIndex((c) => c.dex !== null));

  note.textContent = all.length > chunks.length ? `(first ${MAX_CHUNKS} of ${all.length} Pokémon shown)` : "";

  renderChunks(value < 0);
  await showDetail(myRequest);

  // Fill in the sprites as they arrive.
  chunks.forEach((c, i) => {
    if (c.dex === null) return;
    getPokemon(c.dex).then((data) => {
      if (myRequest !== requestId) return;
      const chip = chipEls[i];
      chip.title = data.name;
      chip.setAttribute("aria-label", data.name);
      const img = chip.querySelector("img");
      if (data.sprite) img.src = data.sprite;
      img.alt = data.name;
      chip.classList.remove("pending");
    }).catch(() => chipEls[i]?.classList.add("failed"));
  });
}

let chipEls = [];

// The answer as sprites: digits become Pokémon, while "-", "." and quotes (for a split answer) stay.
function renderChunks(negative) {
  chunksEl.innerHTML = "";
  chipEls = [];
  const symbol = (text, cls) => {
    const el = document.createElement("span");
    el.className = "sym " + cls;
    el.textContent = text;
    chunksEl.append(el);
  };
  const quoted = chunks.length > 1;
  if (quoted) symbol("\u201C", "quote");
  if (negative) symbol("\u2212", "minus");
  chunks.forEach((c, i) => {
    if (c.afterPoint) symbol(".", "point");
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "sprite" + (c.dex === null ? " missingno" : " pending");
    chip.innerHTML = `<img alt="" width="64" height="64" />`;
    if (c.dex === null) {
      chip.querySelector("img").src = missingNoSprite(c.digits);
      chip.querySelector("img").alt = chip.title = MISSINGNO.name;
      chip.setAttribute("aria-label", MISSINGNO.name);
    }
    chip.setAttribute("aria-pressed", String(i === selected));
    chip.addEventListener("click", () => {
      selected = i;
      chipEls.forEach((el, k) => el.setAttribute("aria-pressed", String(k === i)));
      showDetail(requestId);
    });
    chipEls.push(chip);
    chunksEl.append(chip);
  });
  if (quoted) symbol("\u201D", "quote");
  chunksEl.classList.toggle("many", chunks.length > 6);
  inputEl.hidden = true;
  chunksEl.hidden = false;
}

async function showDetail(myRequest) {
  const c = chunks[selected];
  if (!c) return;
  placeholder.hidden = true;
  card.hidden = false;
  card.classList.toggle("glitch", c.dex === null);
  if (c.dex === null) return showData(c, MISSINGNO, missingNoSprite(c.digits), "glitch");
  const dex = c.dex;

  card.classList.add("loading");
  $("dex").textContent = "#" + String(dex).padStart(4, "0");
  $("name").textContent = "???";
  $("genus").textContent = "";
  $("types").innerHTML = "";
  $("stats").textContent = "";
  $("flavor").textContent = "";
  $("cry").hidden = true;
  $("art").removeAttribute("src");

  try {
    const data = await getPokemon(dex);
    if (myRequest !== requestId || chunks[selected] !== c) return; // something newer is showing
    showData(c, data, data.image || data.sprite, data.cry);
  } catch (e) {
    if (myRequest !== requestId || chunks[selected] !== c) return;
    $("name").textContent = "It fled!";
    $("flavor").textContent = e.message;
  } finally {
    card.classList.remove("loading");
  }
}

function showData(c, data, src, cry) {
  card.classList.remove("loading");
  $("dex").textContent = "#" + String(c.dex ?? 0).padStart(4, "0");
  $("name").textContent = data.name;
  $("genus").textContent = data.genus;
  $("types").innerHTML = data.types.map((t) => `<span class="type t-${t}">${t}</span>`).join("");
  $("stats").textContent = `${data.height} m · ${data.weight} kg`;
  $("flavor").textContent = data.flavor;
  const art = $("art");
  art.hidden = !src;
  if (src) { art.src = src; art.alt = data.name; }
  cryAudio = cry || null;
  $("cry").hidden = !cryAudio;
}

$("cry").addEventListener("click", () => {
  if (!cryAudio) return;
  if (cryAudio === "glitch") return playGlitchCry();
  const a = new Audio(cryAudio);
  a.volume = 0.4;
  a.play().catch(() => {});
});

document.querySelector(".keys").addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-key]");
  if (btn) press(btn.dataset.key);
});

document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const map = { "*": "×", x: "×", "/": "÷", Enter: "=", "=": "=", Backspace: "back", Escape: "clear", Delete: "clear" };
  const k = map[e.key] ?? e.key;
  if (/^[0-9.+\-^()]$/.test(k) || ["×", "÷", "=", "back", "clear"].includes(k)) {
    e.preventDefault();
    const btn = document.querySelector(`.keys button[data-key="${CSS.escape(k)}"]`);
    btn?.classList.add("pressed");
    setTimeout(() => btn?.classList.remove("pressed"), 120);
    press(k);
  }
});

render();

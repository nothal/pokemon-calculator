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
  const shown = (value < 0 ? "-" : "") + toPlainString(value);
  exprEl.textContent = input + " =";
  input = shown;
  justEvaluated = true;
  render();
  await showPokemon(value);
}

const MAX_CHUNKS = 24;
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

  const reasons = [];
  if (value < 0) reasons.push("minus sign dropped");
  if (chunks.length > 1) reasons.push(`not a single Pokédex number, so read as digits`);
  if (all.length > chunks.length) reasons.push(`first ${MAX_CHUNKS} of ${all.length} chunks shown`);
  note.textContent = reasons.length ? `(${reasons.join("; ")})` : "";

  renderChunks();
  await showDetail(myRequest);

  // Fill in chip sprites and names as they arrive.
  chunks.forEach((c, i) => {
    if (c.dex === null) return;
    getPokemon(c.dex).then((data) => {
      if (myRequest !== requestId) return;
      const chip = chunksEl.children[i];
      chip.title = `#${c.dex} ${data.name}`;
      const img = chip.querySelector("img");
      if (data.sprite) img.src = data.sprite;
      img.alt = data.name;
      chip.querySelector(".chip-name").textContent = data.name;
    }).catch(() => {});
  });
}

function renderChunks() {
  chunksEl.innerHTML = "";
  chunksEl.hidden = chunks.length < 2;
  chunks.forEach((c, i) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "chip" + (c.dex === null ? " empty" : "") + (c.afterPoint ? " after-point" : "");
    chip.innerHTML = `<span class="quote"></span><img alt="" width="48" height="48" /><span class="chip-name"></span>`;
    chip.querySelector(".quote").textContent = `"${c.digits}"`;
    chip.querySelector(".chip-name").textContent = c.dex === null ? "grass" : "…";
    chip.setAttribute("aria-pressed", String(i === selected));
    chip.addEventListener("click", () => {
      selected = i;
      [...chunksEl.children].forEach((el, k) => el.setAttribute("aria-pressed", String(k === i)));
      showDetail(requestId);
    });
    chunksEl.append(chip);
  });
}

async function showDetail(myRequest) {
  const c = chunks[selected];
  if (!c || c.dex === null) {
    card.hidden = true;
    placeholder.hidden = false;
    placeholder.innerHTML = c && chunks.length > 1
      ? `<p>"${c.digits}" is no Pokémon.</p><p class='hint'>Just tall grass rustling.</p>`
      : "<p>Zero… no Pokémon here.</p><p class='hint'>Just tall grass rustling.</p>";
    return;
  }
  const dex = c.dex;

  placeholder.hidden = true;
  card.hidden = false;
  card.classList.add("loading");
  $("dex").textContent = (chunks.length > 1 ? `"${c.digits}" → ` : "") + "#" + String(dex).padStart(4, "0");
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
    $("name").textContent = data.name;
    $("genus").textContent = data.genus;
    $("types").innerHTML = data.types.map((t) => `<span class="type t-${t}">${t}</span>`).join("");
    $("stats").textContent = `${data.height} m · ${data.weight} kg`;
    $("flavor").textContent = data.flavor;
    const art = $("art");
    const src = data.image || data.sprite;
    art.hidden = !src;
    if (src) { art.src = src; art.alt = data.name; }
    if (data.cry) {
      $("cry").hidden = false;
      cryAudio = data.cry;
    }
  } catch (e) {
    if (myRequest !== requestId || chunks[selected] !== c) return;
    $("name").textContent = "It fled!";
    $("flavor").textContent = e.message;
  } finally {
    card.classList.remove("loading");
  }
}

$("cry").addEventListener("click", () => {
  if (!cryAudio) return;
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

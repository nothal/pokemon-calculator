import { evaluate, toDexNumber, MAX_DEX } from "./calc.js";

const $ = (id) => document.getElementById(id);
const exprEl = $("expr"), inputEl = $("input"), card = $("card"), placeholder = $("placeholder"), note = $("note");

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
  const shown = Number.isInteger(value) ? String(value) : String(+value.toPrecision(12));
  exprEl.textContent = input + " =";
  input = shown;
  justEvaluated = true;
  render();
  await showPokemon(value);
}

async function showPokemon(value) {
  const myRequest = ++requestId;
  const dex = toDexNumber(value);
  const reasons = [];
  if (!Number.isInteger(value)) reasons.push(`rounded ${+value.toPrecision(8)} → ${Math.round(value)}`);
  if (Math.round(value) < 0) reasons.push("negative flipped to positive");
  if (dex !== null && Math.abs(Math.round(value)) > MAX_DEX) reasons.push(`wrapped around the ${MAX_DEX}-entry Pokédex`);
  note.textContent = reasons.length ? `(${reasons.join("; ")})` : "";

  if (dex === null) {
    card.hidden = true;
    placeholder.hidden = false;
    placeholder.innerHTML = "<p>Zero… no Pokémon here.</p><p class='hint'>Just tall grass rustling.</p>";
    return;
  }

  placeholder.hidden = true;
  card.hidden = false;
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
    let data = pokeCache.get(dex);
    if (!data) {
      const res = await fetch(`/api/pokemon/${dex}`);
      data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");
      pokeCache.set(dex, data);
    }
    if (myRequest !== requestId) return; // a newer calculation replaced this one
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
    if (myRequest !== requestId) return;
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

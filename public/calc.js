// Pure calculator logic, shared by the browser and the tests.

export const MAX_DEX = 1025; // National Pokédex size (through Gen IX)

// Safe arithmetic evaluator (no eval). Supports + - × ÷ ^ %, parentheses, decimals, unary minus.
export function evaluate(expr) {
  const src = expr.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/\s+/g, "");
  let i = 0;
  const peek = () => src[i];
  const fail = (msg) => { throw new Error(msg); };

  function parseExpr() {
    let v = parseTerm();
    while (peek() === "+" || peek() === "-") {
      const op = src[i++];
      const r = parseTerm();
      v = op === "+" ? v + r : v - r;
    }
    return v;
  }
  function parseTerm() {
    let v = parseUnary();
    while (peek() === "*" || peek() === "/" || peek() === "%") {
      const op = src[i++];
      const r = parseUnary();
      if (op === "*") v *= r;
      else if (op === "/") { if (r === 0) fail("Divide by zero"); v /= r; }
      else { if (r === 0) fail("Divide by zero"); v %= r; }
    }
    return v;
  }
  function parseUnary() {
    if (peek() === "-") { i++; return -parseUnary(); }
    if (peek() === "+") { i++; return parseUnary(); }
    return parsePow();
  }
  function parsePow() {
    const base = parseAtom();
    if (peek() === "^") { i++; return base ** parseUnary(); } // right-associative
    return base;
  }
  function parseAtom() {
    if (peek() === "(") {
      i++;
      const v = parseExpr();
      if (peek() !== ")") fail("Missing )");
      i++;
      return v;
    }
    const m = /^\d*\.?\d+(?:e[+-]?\d+)?|^\d+\./i.exec(src.slice(i));
    if (!m) fail("Syntax error");
    i += m[0].length;
    return parseFloat(m[0]);
  }

  if (!src) fail("Empty");
  const result = parseExpr();
  if (i < src.length) fail("Syntax error");
  if (!Number.isFinite(result)) fail("Too wild!");
  return result;
}

// Write a number out in plain digits (no exponent), e.g. 1e21 -> "1000000000000000000000".
export function toPlainString(n) {
  const abs = Math.abs(n);
  if (Number.isInteger(abs)) return BigInt(abs).toString();
  const s = String(+abs.toPrecision(12));
  if (!/e/i.test(s)) return s;
  return abs.toFixed(20).replace(/0+$/, ""); // tiny decimals like 1e-7
}

// Split a run of digits into the best chunks: as few empty ("0") chunks as possible, then as few
// chunks needing leading zeros, then as few chunks overall. Ties keep the later chunks longest,
// so "5138" -> "5" "138". A run of zeros that fits nowhere becomes one empty chunk (dex: null),
// which the app shows as MissingNo.
export function chunkDigits(digits) {
  const n = digits.length;
  const best = [{ cost: [0, 0, 0], prev: -1 }];
  for (let j = 1; j <= n; j++) {
    best[j] = null;
    for (let i = 0; i < j; i++) {
      if (!best[i]) continue;
      const piece = digits.slice(i, j);
      if (piece.replace(/^0+/, "").length > 4) continue; // too big to ever be a Pokédex number
      const value = Number(piece);
      let step;
      if (value >= 1 && value <= MAX_DEX) step = [0, piece[0] === "0" ? 1 : 0, 1];
      else if (value === 0) step = [1, 0, 1]; // nothing fits: MissingNo.
      else continue;
      const cost = best[i].cost.map((c, k) => c + step[k]);
      if (!best[j] || less(cost, best[j].cost)) best[j] = { cost, prev: i };
    }
  }
  const chunks = [];
  for (let j = n; j > 0; j = best[j].prev) {
    const piece = digits.slice(best[j].prev, j);
    const value = Number(piece);
    chunks.unshift({ digits: piece, dex: value >= 1 ? value : null });
  }
  return chunks;
}

function less(a, b) {
  for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) return a[k] < b[k];
  return false;
}

// Turn any calculator result into Pokédex chunks.
// A whole number from 1 to MAX_DEX is one Pokémon. Anything else is read as a string of digits:
// the sign is dropped, and the parts before and after the decimal point are chunked separately
// (a lone leading "0." is skipped).
export function toPokemonChunks(n) {
  const plain = toPlainString(n);
  let [whole, frac = ""] = plain.split(".");
  const parts = [];
  if (whole !== "0" || !frac) parts.push(whole);
  if (frac) parts.push(frac);
  return parts.flatMap((p, idx) => chunkDigits(p).map((c, k) => ({ ...c, afterPoint: idx > 0 && k === 0 })));
}

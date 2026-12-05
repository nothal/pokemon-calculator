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

// Split a run of digits greedily from the left: each chunk is the largest number (up to 4
// significant digits, leading zeros allowed) that is a real Pokédex number, so
// "5138" -> "513" "8" and "2000" -> "200" "0". When only zeros are left, nothing fits: they become
// one empty chunk (dex: null), which the app shows as MissingNo.
export function chunkDigits(digits) {
  const chunks = [];
  let i = 0;
  while (i < digits.length) {
    let end = -1;
    for (let j = i + 1; j <= digits.length; j++) {
      const piece = digits.slice(i, j);
      if (piece.replace(/^0+/, "").length > 4) break; // too big to ever be a Pokédex number
      const value = Number(piece);
      if (value >= 1 && value <= MAX_DEX) end = j;
    }
    if (end === -1) {
      // Only zeros remain (any non-zero digit would have made a valid chunk).
      chunks.push({ digits: digits.slice(i), dex: null });
      break;
    }
    chunks.push({ digits: digits.slice(i, end), dex: Number(digits.slice(i, end)) });
    i = end;
  }
  return chunks;
}

// Turn any calculator result into Pokédex chunks.
// A whole number from 1 to MAX_DEX is one Pokémon. Anything else is read as a string of digits:
// the sign is left to the caller, and the parts before and after the decimal point are chunked
// separately (a lone leading "0." is skipped). The first chunk after the point has afterPoint set.
export function toPokemonChunks(n) {
  const plain = toPlainString(n);
  let [whole, frac = ""] = plain.split(".");
  const mark = (chunks, afterPoint) => chunks.map((c, k) => ({ ...c, afterPoint: afterPoint && k === 0 }));
  const out = whole !== "0" || !frac ? mark(chunkDigits(whole), false) : [];
  return frac ? out.concat(mark(chunkDigits(frac), true)) : out;
}

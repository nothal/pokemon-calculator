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

// Turn any number into a National Pokédex number (1..MAX_DEX), or null for 0.
// Non-integers are rounded; negatives use their absolute value; big numbers wrap around.
export function toDexNumber(n) {
  const k = Math.abs(Math.round(n));
  if (k === 0) return null;
  return ((k - 1) % MAX_DEX) + 1;
}

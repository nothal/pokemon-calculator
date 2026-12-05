import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluate, toPokemonChunks, chunkDigits, MAX_DEX } from "../public/calc.js";

test("evaluate basics", () => {
  assert.equal(evaluate("1+1"), 2);
  assert.equal(evaluate("2+3×4"), 14);
  assert.equal(evaluate("(2+3)×4"), 20);
  assert.equal(evaluate("10÷4"), 2.5);
  assert.equal(evaluate("2^3^2"), 512);
  assert.equal(evaluate("-2^2"), -4);
  assert.equal(evaluate("5-−3"), 8);
  assert.equal(evaluate(".5+.5"), 1);
});

test("evaluate errors", () => {
  assert.throws(() => evaluate("1÷0"), /Divide by zero/);
  assert.throws(() => evaluate("1+"), /Syntax/);
  assert.throws(() => evaluate("(1+2"), /Missing/);
  assert.throws(() => evaluate("10^999"), /wild/);
});

const split = (n) => toPokemonChunks(n).map((c) => c.digits);

test("whole numbers in range are a single Pokémon", () => {
  assert.deepEqual(toPokemonChunks(25), [{ digits: "25", dex: 25, afterPoint: false }]);
  assert.deepEqual(split(MAX_DEX), ["1025"]);
  assert.deepEqual(split(-6), ["6"]);
});

test("too-big numbers are split into Pokémon chunks", () => {
  assert.deepEqual(split(5138), ["513", "8"]);
  assert.deepEqual(split(MAX_DEX + 1), ["102", "6"]);
  assert.deepEqual(split(2000), ["200", "0"]);
  assert.deepEqual(split(2005), ["200", "5"]);
  assert.deepEqual(split(10050), ["1005", "0"]);
  assert.deepEqual(split(1000006), ["1000", "006"]);
  assert.deepEqual(split(10203), ["1020", "3"]);
  assert.deepEqual(split(1e21), ["1000", "000000000000000000"]);
  for (const n of [123456789, 98765, 4444, 2.718281828]) {
    for (const c of toPokemonChunks(n)) assert.ok(c.dex === null || (c.dex >= 1 && c.dex <= MAX_DEX));
  }
});

test("decimals split on the point", () => {
  assert.deepEqual(split(3.14), ["3", "14"]);
  assert.equal(toPokemonChunks(3.14)[1].afterPoint, true);
  assert.deepEqual(split(12.5), ["12", "5"]);
  assert.deepEqual(split(0.05), ["05"]);
  assert.deepEqual(toPokemonChunks(0.05)[0], { digits: "05", dex: 5, afterPoint: true });
  assert.deepEqual(split(1 / 3), ["333", "333", "333", "333"]);
  assert.deepEqual(split(1e-7), ["0000001"]);
});

test("zero is an empty chunk", () => {
  assert.deepEqual(toPokemonChunks(0), [{ digits: "0", dex: null, afterPoint: false }]);
  assert.deepEqual(chunkDigits("2000"), [{ digits: "200", dex: 200 }, { digits: "0", dex: null }]);
  assert.deepEqual(chunkDigits("30000").map((c) => c.digits), ["300", "00"]);
});

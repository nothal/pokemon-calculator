import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluate, toDexNumber, MAX_DEX } from "../public/calc.js";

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

test("toDexNumber", () => {
  assert.equal(toDexNumber(25), 25);
  assert.equal(toDexNumber(0), null);
  assert.equal(toDexNumber(-6), 6);
  assert.equal(toDexNumber(2.6), 3);
  assert.equal(toDexNumber(MAX_DEX), MAX_DEX);
  assert.equal(toDexNumber(MAX_DEX + 1), 1);
});

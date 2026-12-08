import assert from "node:assert/strict";
import test from "node:test";
import { formatWei, hexToWei, isAddress } from "../src/rpc.ts";

test("hex quantities convert to wei", () => {
  assert.equal(hexToWei("0x0"), 0n);
  assert.equal(hexToWei("0xde0b6b3a7640000"), 1_000_000_000_000_000_000n);
});

test("non-hex input is rejected", () => {
  assert.throws(() => hexToWei("1000"), /not a hex quantity/);
  assert.throws(() => hexToWei("0xzz"), /not a hex quantity/);
});

test("wei formatting trims trailing zeros", () => {
  assert.equal(formatWei(0n), "0");
  assert.equal(formatWei(1n), "0");
  assert.equal(formatWei(1_234_500_000_000_000_000n), "1.2345");
  assert.equal(formatWei(-2_000_000_000_000_000_000n), "-2");
});

test("addresses need twenty bytes", () => {
  assert.equal(isAddress("0x" + "a1".repeat(20)), true);
  assert.equal(isAddress("0xa1"), false);
  assert.equal(isAddress("0x" + "zz".repeat(20)), false);
});

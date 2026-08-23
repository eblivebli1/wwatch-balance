import assert from "node:assert/strict";
import test from "node:test";
import { buildSample, parseArgs, percentChange, runWatch } from "../src/watch.ts";
import { csvEscape, csvRow } from "../src/csv.ts";

const ADDRESS = "0x" + "ab".repeat(20);

test("defaults target a local stub node", () => {
  const options = parseArgs([ADDRESS]);
  assert.equal(options.rpc, "http://localhost:8545");
  assert.equal(options.intervalMs, 12000);
  assert.equal(options.count, 1);
  assert.equal(options.csvPath, null);
});

test("flags override defaults", () => {
  const options = parseArgs([
    ADDRESS,
    "--rpc",
    "http://127.0.0.1:9000",
    "--interval",
    "500",
    "--count",
    "4",
    "--csv",
    "out.csv",
  ]);
  assert.equal(options.rpc, "http://127.0.0.1:9000");
  assert.equal(options.intervalMs, 500);
  assert.equal(options.count, 4);
  assert.equal(options.csvPath, "out.csv");
});

test("bad addresses are rejected", () => {
  assert.throws(() => parseArgs(["0x1234"]), /invalid address/);
  assert.throws(() => parseArgs([]), /one address/);
});

test("count has to be a whole number", () => {
  assert.throws(() => parseArgs([ADDRESS, "--count", "2.5"]), /--count/);
  assert.throws(() => parseArgs([ADDRESS, "--interval", "-1"]), /--interval/);
});

test("percent change keeps four decimals", () => {
  assert.equal(percentChange(1_000n, 1_250n), "25.0000");
  assert.equal(percentChange(1_000n, 875n), "-12.5000");
  assert.equal(percentChange(0n, 5n), null);
});

test("sample carries balance, delta and stamp", () => {
  const sample = buildSample(
    ADDRESS,
    2_500_000_000_000_000_000n,
    2_000_000_000_000_000_000n,
    new Date("2024-01-01T00:00:00Z"),
  );
  assert.equal(sample.balanceEth, "2.5");
  assert.equal(sample.deltaEth, "0.5");
  assert.equal(sample.deltaPct, "25.0000");
  assert.equal(sample.timestamp, "2024-01-01T00:00:00.000Z");
});

test("csv fields are quoted when needed", () => {
  assert.equal(csvEscape("plain"), "plain");
  assert.equal(csvEscape('a,b"c'), '"a,b""c"');
  assert.equal(csvRow(["x", "y,z"]), 'x,"y,z"');
});

test("loop reads once per poll and sleeps between polls", async () => {
  const reads: string[] = [];
  const sleeps: number[] = [];
  const lines: string[] = [];
  const balances = [1_000_000_000_000_000_000n, 1_500_000_000_000_000_000n];
  await runWatch(
    {
      address: ADDRESS,
      rpc: "http://stub",
      intervalMs: 250,
      count: 2,
      csvPath: null,
      timeoutMs: 1000,
    },
    {
      read: async (rpc, address) => {
        reads.push(`${rpc} ${address}`);
        return balances[reads.length - 1];
      },
      log: (line) => lines.push(line),
      sleep: async (ms) => {
        sleeps.push(ms);
      },
      now: () => new Date("2024-01-01T00:00:00Z"),
    },
  );
  assert.equal(reads.length, 2);
  assert.deepEqual(sleeps, [250]);
  assert.match(lines[0], /open 0 \(n\/a%\)/);
  assert.match(lines[1], /up 0.5 \(50.0000%\)/);
});

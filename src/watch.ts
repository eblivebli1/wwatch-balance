import { access, appendFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { CSV_HEADER, sampleRow, type BalanceSample } from "./csv.ts";
import { fetchBalance, formatWei, isAddress } from "./rpc.ts";

export type WatchOptions = {
  address: string;
  rpc: string;
  intervalMs: number;
  count: number;
  csvPath: string | null;
  timeoutMs: number;
};

export type BalanceReader = (rpc: string, address: string, timeoutMs: number) => Promise<bigint>;

export type WatchDeps = {
  read: BalanceReader;
  log: (line: string) => void;
  sleep: (ms: number) => Promise<void>;
  now: () => Date;
};

export const USAGE = [
  "wwatch <address> [options]",
  "",
  "  --rpc <url>       json-rpc endpoint (default http://localhost:8545)",
  "  --interval <ms>   pause between polls (default 12000)",
  "  --count <n>       polls to run, 0 loops forever (default 1)",
  "  --csv <path>      append every sample to a csv file",
  "  --timeout <ms>    per-request timeout (default 5000)",
].join("\n");

export function percentChange(previousWei: bigint, nextWei: bigint): string | null {
  if (previousWei === 0n) return null;
  const scaled = ((nextWei - previousWei) * 1_000_000n) / previousWei;
  const negative = scaled < 0n;
  const abs = negative ? -scaled : scaled;
  const whole = abs / 10_000n;
  const fraction = (abs % 10_000n).toString().padStart(4, "0");
  return `${negative ? "-" : ""}${whole}.${fraction}`;
}

export function buildSample(
  address: string,
  wei: bigint,
  previousWei: bigint | null,
  at: Date,
): BalanceSample {
  const deltaWei = previousWei === null ? 0n : wei - previousWei;
  const percent = previousWei === null ? null : percentChange(previousWei, wei);
  return {
    timestamp: at.toISOString(),
    address,
    balanceEth: formatWei(wei),
    deltaEth: formatWei(deltaWei),
    deltaPct: percent ?? "",
  };
}

function readInteger(raw: string, flag: string, allowZero: boolean): number {
  const value = Number(raw);
  const floor = allowZero ? 0 : 1;
  if (!Number.isInteger(value) || value < floor) {
    throw new Error(`${flag} expects an integer >= ${floor}`);
  }
  return value;
}

export function parseArgs(argv: string[]): WatchOptions {
  const positional: string[] = [];
  const options: WatchOptions = {
    address: "",
    rpc: "http://localhost:8545",
    intervalMs: 12000,
    count: 1,
    csvPath: null,
    timeoutMs: 5000,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const next = (): string => {
      const value = argv[index + 1];
      if (value === undefined || value.startsWith("--")) {
        throw new Error(`${arg} needs a value`);
      }
      index += 1;
      return value;
    };
    if (arg === "--rpc") options.rpc = next();
    else if (arg === "--interval") options.intervalMs = readInteger(next(), arg, true);
    else if (arg === "--count") options.count = readInteger(next(), arg, true);
    else if (arg === "--csv") options.csvPath = next();
    else if (arg === "--timeout") options.timeoutMs = readInteger(next(), arg, true);
    else if (arg === "--help" || arg === "-h") throw new Error(USAGE);
    else if (arg.startsWith("--")) throw new Error(`unknown flag: ${arg}`);
    else positional.push(arg);
  }
  if (positional.length !== 1) throw new Error("exactly one address is required");
  if (!isAddress(positional[0])) throw new Error(`invalid address: ${positional[0]}`);
  options.address = positional[0];
  return options;
}

async function appendSample(file: string, sample: BalanceSample): Promise<void> {
  try {
    await access(file);
  } catch {
    await appendFile(file, `${CSV_HEADER}\n`, "utf8");
  }
  await appendFile(file, `${sampleRow(sample)}\n`, "utf8");
}

export async function runWatch(options: WatchOptions, deps: WatchDeps): Promise<void> {
  let previous: bigint | null = null;
  let poll = 0;
  while (options.count === 0 || poll < options.count) {
    if (poll > 0 && options.intervalMs > 0) await deps.sleep(options.intervalMs);
    const wei = await deps.read(options.rpc, options.address, options.timeoutMs);
    const sample = buildSample(options.address, wei, previous, deps.now());
    const marker =
      previous === null ? "open" : wei > previous ? "up" : wei < previous ? "down" : "flat";
    deps.log(
      `${sample.timestamp} ${sample.balanceEth} eth ${marker} ${sample.deltaEth} (${sample.deltaPct || "n/a"}%)`,
    );
    if (options.csvPath) await appendSample(options.csvPath, sample);
    previous = wei;
    poll += 1;
  }
}

async function main(argv: string[]): Promise<number> {
  let options: WatchOptions;
  try {
    options = parseArgs(argv);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(message);
    return 2;
  }
  await runWatch(options, {
    read: fetchBalance,
    log: (line) => console.log(line),
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    now: () => new Date(),
  });
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}

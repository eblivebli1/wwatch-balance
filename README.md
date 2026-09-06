# wwatch-balance

Poll one address against a stub JSON-RPC node and print every balance delta.

```sh
node --experimental-strip-types src/watch.ts 0x8f3c1f9d0d3f5c0f2b6a1e4d7c8b9a0f1e2d3c4b --rpc http://localhost:8545 --interval 12000 --count 3
```

```text
2024-05-06T09:14:02.118Z 1.2045 eth open 0 (n/a%)
2024-05-06T09:14:14.204Z 1.25 eth up 0.0455 (3.7775%)
2024-05-06T09:14:26.310Z 1.1875 eth down -0.0625 (-5.0000%)
```

## How it works

- `src/rpc.ts` posts `eth_getBalance` with `fetch`, then turns the hex wei string into a `BigInt`.
- `src/watch.ts` runs the loop: sleep, read, diff, log. It also parses the CLI.
- `src/csv.ts` escapes fields and shapes one sample row for `--csv`.
- Node 22 strips the types at load time, so there is no build step and no `node_modules`.

## Flags

| flag | default | meaning |
| --- | --- | --- |
| `--rpc <url>` | `http://localhost:8545` | json-rpc endpoint |
| `--interval <ms>` | `12000` | pause between polls |
| `--count <n>` | `1` | polls to run, `0` loops forever |
| `--csv <path>` | off | append samples, header written on first use |
| `--timeout <ms>` | `5000` | per-request abort timeout |

Exit code `0` after the last poll, `2` on bad arguments. A failed request throws and the process exits nonzero.

## CSV output

```sh
node --experimental-strip-types src/watch.ts 0x8f3c1f9d0d3f5c0f2b6a1e4d7c8b9a0f1e2d3c4b --count 2 --csv deltas.csv
```

```csv
timestamp,address,balance_eth,delta_eth,delta_pct
2024-05-06T09:14:02.118Z,0x8f3c...,1.2045,0,
2024-05-06T09:14:14.204Z,0x8f3c...,1.25,0.0455,3.7775
```

## Project layout

```text
src/rpc.ts      json-rpc client, hex and wei helpers
src/csv.ts      row escaping, sample shape
src/watch.ts    cli parsing, poll loop, entry point
tests/          node:test suites, no network calls
```

## Tests

```sh
node --experimental-strip-types --test tests/
```

The loop test injects a fake reader, a fake clock and a fake sleep, so nothing leaves the process.

## Limits

Stub nodes only: no websockets, no reconnect, one address per process. MIT licensed.

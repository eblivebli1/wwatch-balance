// Tiny JSON-RPC client for reading one balance off a stub node.
const HEX_QUANTITY = /^0x[0-9a-fA-F]+$/;
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;

export type RpcFault = { code: number; message: string };

export type RpcEnvelope = {
  jsonrpc?: string;
  id?: number;
  result?: unknown;
  error?: RpcFault;
};

let requestId = 0;

export function isAddress(value: string): boolean {
  return ADDRESS.test(value);
}

export function hexToWei(hex: string): bigint {
  if (!HEX_QUANTITY.test(hex)) {
    throw new Error(`not a hex quantity: ${hex}`);
  }
  return BigInt(hex);
}

export function formatWei(wei: bigint, decimals = 18, precision = 6): string {
  const negative = wei < 0n;
  const abs = negative ? -wei : wei;
  const base = 10n ** BigInt(decimals);
  const whole = abs / base;
  const fraction = (abs % base)
    .toString()
    .padStart(decimals, "0")
    .slice(0, precision)
    .replace(/0+$/, "");
  const sign = negative ? "-" : "";
  return fraction.length > 0 ? `${sign}${whole}.${fraction}` : `${sign}${whole}`;
}

export async function rpcCall(
  url: string,
  method: string,
  params: unknown[],
  timeoutMs = 5000,
): Promise<unknown> {
  requestId += 1;
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: requestId, method, params }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    throw new Error(`rpc http ${response.status} from ${url}`);
  }
  const envelope = (await response.json()) as RpcEnvelope;
  if (envelope.error) {
    throw new Error(`rpc ${envelope.error.code}: ${envelope.error.message}`);
  }
  if (envelope.result === undefined || envelope.result === null) {
    throw new Error(`rpc ${method} returned no result`);
  }
  return envelope.result;
}

export async function fetchBalance(
  url: string,
  address: string,
  timeoutMs = 5000,
): Promise<bigint> {
  if (!isAddress(address)) {
    throw new Error(`not a 20-byte address: ${address}`);
  }
  const result = await rpcCall(url, "eth_getBalance", [address, "latest"], timeoutMs);
  if (typeof result !== "string") {
    throw new Error("eth_getBalance did not return a hex string");
  }
  return hexToWei(result);
}

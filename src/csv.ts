export type BalanceSample = {
  timestamp: string;
  address: string;
  balanceEth: string;
  deltaEth: string;
  deltaPct: string;
};

export const CSV_HEADER = "timestamp,address,balance_eth,delta_eth,delta_pct";

export function csvEscape(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function csvRow(fields: string[]): string {
  return fields.map(csvEscape).join(",");
}

export function sampleRow(sample: BalanceSample): string {
  return csvRow([
    sample.timestamp,
    sample.address,
    sample.balanceEth,
    sample.deltaEth,
    sample.deltaPct,
  ]);
}

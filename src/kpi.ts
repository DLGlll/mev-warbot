export type KPISample = {
  ts: number;
  attempts: number;
  inclusions: number;
  grossUsd: number;
  gasEth: number;
  netUsd: number;
  p50IngestMs?: number;
};

export class KPI {
  attempts = 0;
  inclusions = 0;
  grossUsd = 0;
  gasEth = 0;

  snapshot(): KPISample {
    return {
      ts: Date.now(),
      attempts: this.attempts,
      inclusions: this.inclusions,
      grossUsd: this.grossUsd,
      gasEth: this.gasEth,
      netUsd: this.grossUsd
    }
  }
}

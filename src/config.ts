import 'dotenv/config';
import { z } from 'zod';

const Env = z.object({
  RPC_HTTP: z.string().url(),
  RPC_WS: z.string().url(),
  PRIVATE_KEY: z.string().regex(/^0x[0-9a-fA-F]{64}$/),
  BUILDER_URLS: z.string().min(1),
  BUILDER_METHOD: z.enum(['eth_sendBundle', 'mev_sendBundle']).default('eth_sendBundle'),
  // Token-agnostic; "like Jared" → target everything with guardrails
  BASE_ASSETS: z.string().default('WETH,USDC,USDT,DAI'),
  SANDWICH_FRAC: z.coerce.number().min(0.01).max(0.5).default(0.10), // fraction of victim size used for FR leg
  MIN_VICTIM_USD: z.coerce.number().default(2000),
  EV_FLOOR_USD: z.coerce.number().default(25),
  MAX_DAILY_GAS_ETH: z.coerce.number().default(0.2),
  MAX_TIP_GWEI: z.coerce.number().default(20),
  BASE_FEE_SAFETY_MULT: z.coerce.number().default(1.15),
  TOKEN_BLOCKLIST: z.string().default(''),
  LOG_LEVEL: z.string().default('info'),
  LOG_DIR: z.string().default('./logs'),
  KPI_PRINT_SECS: z.coerce.number().default(3600)
});

export type Config = z.infer<typeof Env> & {
  builders: string[];
  baseAssets: string[];
  tokenBlocklist: string[];
};

export function loadConfig(): Config {
  const base = Env.parse(process.env);
  const builders = base.BUILDER_URLS.split(',').map(s => s.trim()).filter(Boolean);
  const baseAssets = base.BASE_ASSETS.split(',').map(s => s.trim().toUpperCase());
  const tokenBlocklist = base.TOKEN_BLOCKLIST ? base.TOKEN_BLOCKLIST.split(',').map(s => s.trim().toLowerCase()) : [];
  return { ...base, builders, baseAssets, tokenBlocklist } as Config;
}

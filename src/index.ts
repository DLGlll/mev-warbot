import { WebSocketProvider, JsonRpcProvider, Wallet } from 'ethers';
import { loadConfig } from './config.js';
import { makeLogger } from './logger.js';
import { Mempool } from './mempool.js';
import { decodeSwap } from './decoders/uniswap.js';
import { tryBackrun } from './strategy/backrun.js';
import { trySandwich } from './strategy/sandwich.js';

async function main() {
  const cfg = loadConfig();
  const log = makeLogger(cfg.LOG_DIR, cfg.LOG_LEVEL);
  const ws = new WebSocketProvider(cfg.RPC_WS);
  const http = new JsonRpcProvider(cfg.RPC_HTTP);
  const wallet = new Wallet(cfg.PRIVATE_KEY, http);
  const mp = new Mempool(ws, http);

  const cmd = process.argv[2] || 'smoke';
  if (cmd === 'smoke') {
    log.info('Smoke: connecting to WS + HTTP, fetching head...');
    const bn = await http.getBlockNumber();
    log.info(`Head: ${bn}`);
    let c = 0;
    mp.start((tx) => {
      if (!tx.to) return;
      c++; if (c % 100 === 0) log.info(`seen pending: ${c}`);
      if (c > 500) process.exit(0);
    });
    return;
  }

  if (cmd.startsWith('backrun')) {
    log.info('Backrun mode: scanning for swaps');
    mp.start(async (tx) => {
      try {
        if (!tx.to || !tx.data) return;
        const intent = decodeSwap(tx);
        if (!intent) return;
        const block = await http.getBlock('latest');
        const targetBlock = (block.number! + 1n) as unknown as bigint;
        const res = await tryBackrun({ http, wallet, relayUrls: cfg.builders, method: cfg.BUILDER_METHOD as any, targetBlock });
        if (res.ok) log.info(`Backrun bundle sent: ${JSON.stringify(res)}`);
      } catch (e:any) {
        log.error(`backrun error: ${e.message}`);
      }
    });
    return;
  }

  if (cmd.startsWith('sandwich')) {
    log.info('Sandwich mode: token-agnostic (base-asset funded)');
    mp.start(async (tx) => {
      try {
        if (!tx.to || !tx.data) return;
        const intent = decodeSwap(tx);
        if (!intent) return;
        const victim = Object.assign({ hash: tx.hash! }, intent);
        const res = await trySandwich({ http, wallet, victim, cfg: {
          baseAssets: cfg.baseAssets,
          fraction: cfg.SANDWICH_FRAC,
          maxTipGwei: cfg.MAX_TIP_GWEI,
          method: cfg.BUILDER_METHOD as any,
          relayUrls: cfg.builders,
          tokenBlocklist: cfg.tokenBlocklist
        }});
        if (res.ok) log.info(`Sandwich bundle sent: ${JSON.stringify(res)}`);
      } catch (e:any) {
        log.error(`sandwich error: ${e.message}`);
      }
    });
    return;
  }
}

main().catch(e => { console.error(e); process.exit(1); });

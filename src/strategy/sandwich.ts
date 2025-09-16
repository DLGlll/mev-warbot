import { JsonRpcProvider, Wallet, Interface, TransactionLike } from 'ethers';
import { ADDR, ERC20_ABI, UNI_V2_ROUTER_02, UNI_V3_ROUTER } from '../utils/abi.js';
import { ladderTipsGwei } from '../bidding/bidder.js';
import { buildEIP1559 } from '../bundle/tx.js';
import { sendBundle } from '../bundle/builder.js';
import { SwapIntent } from '../decoders/uniswap.js';

const v2 = new Interface(UNI_V2_ROUTER_02);
const v3 = new Interface(UNI_V3_ROUTER);
const erc20 = new Interface(ERC20_ABI);

export type SandwichCfg = {
  baseAssets: string[]; // symbols uppercased
  fraction: number; // FR size fraction of victim amountIn
  maxTipGwei: number;
  method: 'eth_sendBundle'|'mev_sendBundle';
  relayUrls: string[];
  tokenBlocklist: string[]; // lowercase addresses
};

// Note: Builders generally accept only *your* signed txs in bundles.
// You cannot include a victim hash as a tx. This attempts FR+BR and relies
// on builder placement heuristics; real competitive sandwiching needs more.
export async function trySandwich({ http, wallet, victim, cfg }:{ http: JsonRpcProvider; wallet: Wallet; victim: SwapIntent & { hash: string }; cfg: SandwichCfg }) {
  const baseFee = (await http.getFeeData()).lastBaseFeePerGas ?? 0n;
  const owner = await wallet.getAddress();

  const symbolToAddr: Record<string,string> = {
    WETH: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2',
    USDC: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606e48',
    USDT: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
    DAI:  '0x6B175474E89094C44Da98b954EedeAC495271d0F'
  };
  const baseSet = new Set(cfg.baseAssets.map(s => symbolToAddr[s]!.toLowerCase()));

  const tokenIn = victim.tokenIn.toLowerCase();
  const tokenOut = victim.tokenOut.toLowerCase();
  if (cfg.tokenBlocklist.includes(tokenIn) || cfg.tokenBlocklist.includes(tokenOut)) return { ok:false, reason:'blocklisted' };

  if (!baseSet.has(tokenIn)) return { ok:false, reason:'not-base-asset-in' };
  const tokenBase = victim.tokenIn;
  const tokenTarget = victim.tokenOut;
  const amountInVictim = victim.amountIn ?? 0n;
  if (amountInVictim === 0n) return { ok:false, reason:'no-amountIn' };

  const frIn = (amountInVictim * BigInt(Math.floor(cfg.fraction * 1000))) // scale to avoid float
               // divide by 1000
               / 1000n;

  const approveAll = '0xffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff';

  if (victim.kind === 'v2') {
    const frData = v2.encodeFunctionData('swapExactTokensForTokens', [frIn, 0, [tokenBase, tokenTarget], owner, Math.floor(Date.now()/1000)+90]);
    const approveData = erc20.encodeFunctionData('approve', [ADDR.UNI_V2_ROUTER, approveAll]);
    const brData = v2.encodeFunctionData('swapExactTokensForTokens', [0n, 0, [tokenTarget, tokenBase], owner, Math.floor(Date.now()/1000)+180]);

    const nonce0 = await http.getTransactionCount(owner, 'pending');

    for (const tip of ladderTipsGwei(cfg.maxTipGwei)) {
      const gas = buildEIP1559(baseFee, tip);
      const tx1 = { to: ADDR.UNI_V2_ROUTER, data: frData, chainId: 1, type: 2, nonce: nonce0, ...gas } as any;
      const tx2 = { to: tokenTarget, data: approveData, chainId: 1, type: 2, nonce: nonce0+1, ...gas } as any;
      const tx3 = { to: ADDR.UNI_V2_ROUTER, data: brData, chainId: 1, type: 2, nonce: nonce0+2, ...gas } as any;
      const signed1 = await wallet.signTransaction(tx1 as TransactionLike);
      const signed2 = await wallet.signTransaction(tx2 as TransactionLike);
      const signed3 = await wallet.signTransaction(tx3 as TransactionLike);

      const latest = await http.getBlockNumber();
      const targetBlock = BigInt(latest + 1);

      for (const relayUrl of cfg.relayUrls) {
        try {
          const res = await sendBundle({ relayUrl, method: cfg.method, wallet, txs: [signed1, signed2, signed3], targetBlock });
          return { ok: true, relayUrl, tip, res };
        } catch (e:any) { /* try next relay/tip */ }
      }
    }
    return { ok:false, reason:'all-relays-failed' };
  }

  if (victim.kind === 'v3') {
    const fee = victim.fee ?? 3000;
    const paramsFR = {
      tokenIn: tokenBase,
      tokenOut: tokenTarget,
      fee,
      recipient: owner,
      deadline: Math.floor(Date.now()/1000)+90,
      amountIn: frIn,
      amountOutMinimum: 0,
      sqrtPriceLimitX96: 0
    };
    const paramsBR = {
      tokenIn: tokenTarget,
      tokenOut: tokenBase,
      fee,
      recipient: owner,
      deadline: Math.floor(Date.now()/1000)+180,
      amountIn: 0,
      amountOutMinimum: 0,
      sqrtPriceLimitX96: 0
    };
    const frData = v3.encodeFunctionData('exactInputSingle', [paramsFR]);
    const approveData = erc20.encodeFunctionData('approve', [ADDR.UNI_V3_ROUTER, approveAll]);
    const brData = v3.encodeFunctionData('exactInputSingle', [paramsBR]);

    const nonce0 = await http.getTransactionCount(owner, 'pending');

    for (const tip of ladderTipsGwei(cfg.maxTipGwei)) {
      const gas = buildEIP1559(baseFee, tip);
      const tx1 = { to: ADDR.UNI_V3_ROUTER, data: frData, chainId: 1, type: 2, nonce: nonce0, ...gas } as any;
      const tx2 = { to: tokenTarget, data: approveData, chainId: 1, type: 2, nonce: nonce0+1, ...gas } as any;
      const tx3 = { to: ADDR.UNI_V3_ROUTER, data: brData, chainId: 1, type: 2, nonce: nonce0+2, ...gas } as any;
      const signed1 = await wallet.signTransaction(tx1 as TransactionLike);
      const signed2 = await wallet.signTransaction(tx2 as TransactionLike);
      const signed3 = await wallet.signTransaction(tx3 as TransactionLike);

      const latest = await http.getBlockNumber();
      const targetBlock = BigInt(latest + 1);

      for (const relayUrl of cfg.relayUrls) {
        try {
          const res = await sendBundle({ relayUrl, method: cfg.method, wallet, txs: [signed1, signed2, signed3], targetBlock });
          return { ok: true, relayUrl, tip, res };
        } catch (e:any) { /* try next relay/tip */ }
      }
    }
    return { ok:false, reason:'all-relays-failed' };
  }

  return { ok:false, reason:'unsupported-kind' };
}

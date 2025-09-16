import { JsonRpcProvider, Wallet, TransactionLike, Interface, parseUnits } from 'ethers';
import { buildEIP1559 } from '../bundle/tx.js';
import { sendBundle } from '../bundle/builder.js';
import { ladderTipsGwei } from '../bidding/bidder.js';
import { TOKENS } from '../utils/tokens.js';

const V2_ROUTER = '0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D';
const V2_ABI = ['function swapExactTokensForTokens(uint amountIn,uint amountOutMin,address[] path,address to,uint deadline)'];
const v2 = new Interface(V2_ABI);

export async function tryBackrun({ http, wallet, relayUrls, method, targetBlock }:{ http: JsonRpcProvider; wallet: Wallet; relayUrls: string[]; method: 'eth_sendBundle'|'mev_sendBundle'; targetBlock: bigint }) {
  const amountIn = parseUnits('1000', 6); // 1k USDC test size
  const data = v2.encodeFunctionData('swapExactTokensForTokens', [amountIn, 0, [TOKENS.USDC, TOKENS.WETH], await wallet.getAddress(), Math.floor(Date.now()/1000)+60]);
  const baseFee = (await http.getFeeData()).lastBaseFeePerGas ?? 0n;
  for (const tip of ladderTipsGwei(5)) {
    const gas = buildEIP1559(baseFee, tip);
    const tx = { to: V2_ROUTER, data, chainId: 1, type: 2, ...gas } as any;
    const signed = await wallet.signTransaction(tx as TransactionLike);
    for (const relayUrl of relayUrls) {
      try {
        const res = await sendBundle({ relayUrl, method, wallet, txs: [signed], targetBlock });
        return { ok: true, relayUrl, tip, res };
      } catch (e:any) { /* try next relay/tip */ }
    }
  }
  return { ok: false };
}

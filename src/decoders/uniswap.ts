import { Interface, TransactionResponse } from 'ethers';
import { UNI_V2_ROUTER_02, UNI_V3_ROUTER } from '../utils/abi.js';

const v2 = new Interface(UNI_V2_ROUTER_02);
const v3 = new Interface(UNI_V3_ROUTER);

export type SwapIntent = {
  kind: 'v2' | 'v3';
  tokenIn: string; tokenOut: string; amountIn?: bigint; amountOut?: bigint; fee?: number;
  router: 'univ2' | 'univ3';
};

export function decodeSwap(tx: TransactionResponse): SwapIntent | null {
  if (!tx.data) return null;
  try {
    const parsed = v2.parseTransaction({ data: tx.data });
    const path = parsed.args.path as string[];
    if (!path || path.length < 2) return null;
    if (parsed.name.startsWith('swap')) {
      const amountIn = (parsed.args.amountIn ?? parsed.args.amountInMax ?? parsed.args.amountInMaximum) as bigint | undefined;
      const amountOut = (parsed.args.amountOut ?? parsed.args.amountOutMin ?? parsed.args.amountOutMinimum) as bigint | undefined;
      return { kind: 'v2', router: 'univ2', tokenIn: path[0], tokenOut: path[path.length - 1], amountIn, amountOut };
    }
  } catch {}
  try {
    const parsed = v3.parseTransaction({ data: tx.data });
    const tuple = parsed.args[0];
    const amountIn = tuple.amountIn as bigint | undefined;
    const amountOut = tuple.amountOut as bigint | undefined;
    const fee = Number(tuple.fee);
    return { kind: 'v3', router: 'univ3', tokenIn: tuple.tokenIn, tokenOut: tuple.tokenOut, amountIn, amountOut, fee };
  } catch {}
  return null;
}

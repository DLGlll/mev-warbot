import { JsonRpcProvider, Contract } from 'ethers';

const V3_POOL_ABI = [ 'function slot0() view returns (uint160 sqrtPriceX96,int24 tick,uint16, uint16, uint16, uint8, bool)' ];

export async function getV3Slot0(http: JsonRpcProvider, pool: string) {
  const c = new Contract(pool, V3_POOL_ABI, http);
  const s0 = await c.slot0();
  return { sqrtPriceX96: s0[0] as bigint, tick: s0[1] as number };
}

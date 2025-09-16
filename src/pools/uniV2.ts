import { JsonRpcProvider, Contract } from 'ethers';
import { UNI_V2_FACTORY } from '../utils/tokens.js';

const FACTORY_ABI = [ 'function getPair(address,address) view returns (address)' ];
const PAIR_ABI = [ 'function getReserves() view returns (uint112,uint112,uint32)', 'function token0() view returns (address)', 'function token1() view returns (address)' ];

export async function getV2Reserves(http: JsonRpcProvider, a: string, b: string) {
  const fac = new Contract(UNI_V2_FACTORY, FACTORY_ABI, http);
  const pair = await fac.getPair(a, b);
  if (pair === '0x0000000000000000000000000000000000000000') return null;
  const c = new Contract(pair, PAIR_ABI, http);
  const [r0, r1] = await c.getReserves();
  const t0 = await c.token0(); const t1 = await c.token1();
  return { pair, r0, r1, t0, t1 };
}

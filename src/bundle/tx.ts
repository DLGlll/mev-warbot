import { parseUnits } from 'ethers';

export function buildEIP1559(baseFeeWei: bigint, maxTipGwei: number) {
  const maxPriorityFeePerGas = parseUnits(String(maxTipGwei), 9);
  const maxFeePerGas = baseFeeWei + maxPriorityFeePerGas * 2n;
  return { maxPriorityFeePerGas, maxFeePerGas };
}

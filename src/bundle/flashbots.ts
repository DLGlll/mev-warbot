import { Wallet, keccak256, toUtf8Bytes, arrayify } from 'ethers';

export async function flashbotsSignatureHeader(wallet: Wallet, body: string) {
  const digest = keccak256(toUtf8Bytes(body));
  const sig = await wallet.signMessage(arrayify(digest));
  return `${wallet.address}:${sig}`;
}

import { Wallet } from 'ethers';
import { flashbotsSignatureHeader } from './flashbots.js';

export async function sendBundle({
  relayUrl, method, wallet, txs, targetBlock
}: { relayUrl: string; method: 'eth_sendBundle'|'mev_sendBundle'; wallet: Wallet; txs: string[]; targetBlock: bigint }) {
  const body = JSON.stringify({
    jsonrpc: '2.0', id: 1, method, params: [{
      txs,
      targetBlock: `0x${targetBlock.toString(16)}`
    }]
  });
  const signature = await flashbotsSignatureHeader(wallet, body);
  const res = await fetch(relayUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'X-Flashbots-Signature': signature },
    body
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Relay ${relayUrl} ${res.status} ${text}`);
  return text;
}

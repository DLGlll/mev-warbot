import { JsonRpcProvider, TransactionRequest } from 'ethers';

export async function simCall(http: JsonRpcProvider, tx: TransactionRequest) {
  const res = await http.call(tx, 'pending');
  return res; // success => non-revert
}

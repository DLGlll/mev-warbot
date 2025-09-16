import { WebSocketProvider, JsonRpcProvider, TransactionResponse } from 'ethers';

export class Mempool {
  private listeners: Set<(tx: TransactionResponse) => void> = new Set();

  constructor(private ws: WebSocketProvider, private http: JsonRpcProvider) {}

  start(onTx: (tx: TransactionResponse) => void) {
    this.listeners.add(onTx);
    this.ws.on('pending', async (hash: string) => {
      try {
        const tx = await this.http.getTransaction(hash);
        if (tx) onTx(tx);
      } catch {}
    });
  }

  stop() {
    for (const l of this.listeners) this.ws.off('pending', l as any);
    this.listeners.clear();
  }
}

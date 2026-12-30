// Dados do jogo num só ficheiro binário (30/12/2026; APK). Dentro do código, os ~20 MB de CSV e JSON ficavam presos na
// memória do motor (cerca de 80 MB) durante a carreira toda; assim lêem-se quando é preciso e largam-se a seguir.
// Formato: tamanho do índice (4 bytes, little-endian), índice em JSON (caminho → [início, tamanho] em bytes) e os textos em UTF-8.
export type FicheirosDados = Record<string, string>;

export function empacotarDados(fs: FicheirosDados): Uint8Array {
  const enc = new TextEncoder(), ind: Record<string, [number, number]> = {}, partes: Uint8Array[] = [];
  let n = 0;
  for (const k of Object.keys(fs).sort()) { const b = enc.encode(fs[k]); ind[k] = [n, b.length]; partes.push(b); n += b.length; }
  const cab = enc.encode(JSON.stringify(ind)), out = new Uint8Array(4 + cab.length + n);
  new DataView(out.buffer).setUint32(0, cab.length, true);
  out.set(cab, 4);
  let o = 4 + cab.length;
  for (const p of partes) { out.set(p, o); o += p.length; }
  return out;
}

export class LeitorDados {
  private ind: Record<string, [number, number]>;
  private o: number;
  private dec = new TextDecoder('utf-8', { ignoreBOM: true });
  constructor(private b: Uint8Array) {
    const n = new DataView(b.buffer, b.byteOffset, b.byteLength).getUint32(0, true);
    this.ind = JSON.parse(this.dec.decode(b.subarray(4, 4 + n)));
    this.o = 4 + n;
  }
  caminhos(): string[] { return Object.keys(this.ind); }
  texto(k: string): string | null { const x = this.ind[k]; return x ? this.dec.decode(this.b.subarray(this.o + x[0], this.o + x[0] + x[1])) : null; }
}

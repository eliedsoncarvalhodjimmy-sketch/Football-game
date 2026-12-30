// Gerador pseudo-aleatório determinístico (xoshiro128**), sem dependências.
// Streams independentes derivam-se por hash de (semente, etiquetas...), para
// que o resultado de um jogo não dependa da ordem de simulação.

/** Junta uma parte ao hash em curso (FNV-1a), com o separador. */
function juntar(h: number, p: string | number): number {
  // Inteiros: os mesmos algarismos, sem criar texto (29/12/2026; é a chamada mais frequente do mercado).
  if (typeof p === 'number' && p >= 0 && p < 1e9 && Number.isInteger(p)) {
    let d = 1;
    while (d * 10 <= p) d *= 10;
    for (let r = p | 0; d >= 1; d = (d / 10) | 0) { const q = (r / d) | 0; r -= q * d; h = Math.imul(h ^ (48 + q), 0x01000193); }
    return Math.imul(h ^ 0x7c, 0x01000193);
  }
  const s = String(p);
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return Math.imul(h ^ 0x7c, 0x01000193);
}
/** Mistura final (murmur3). */
function fechar(h: number): number {
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** Hash de 32 bits (FNV-1a seguido de mistura murmur3) de uma lista de partes. */
export function hash32(...parts: (string | number)[]): number {
  let h = 0x811c9dc5;
  for (const p of parts) h = juntar(h, p);
  return fechar(h);
}

/** `hash32(...inicio, ...resto)` com o início já feito: para muitos hashes que só mudam no fim. */
export function hashCom(...inicio: (string | number)[]): (...resto: (string | number)[]) => number {
  let h0 = 0x811c9dc5;
  for (const p of inicio) h0 = juntar(h0, p);
  return (...resto) => { let h = h0; for (const p of resto) h = juntar(h, p); return fechar(h); };
}

function splitmix32(a: number): () => number {
  return () => {
    a = (a + 0x9e3779b9) | 0;
    let t = a ^ (a >>> 16);
    t = Math.imul(t, 0x21f0aaad);
    t ^= t >>> 15;
    t = Math.imul(t, 0x735a2d97);
    t ^= t >>> 15;
    return t >>> 0;
  };
}

export class Rng {
  private s0: number;
  private s1: number;
  private s2: number;
  private s3: number;

  constructor(seed: number) {
    const sm = splitmix32(seed >>> 0);
    this.s0 = sm();
    this.s1 = sm();
    this.s2 = sm();
    this.s3 = sm();
    if ((this.s0 | this.s1 | this.s2 | this.s3) === 0) this.s0 = 1;
  }

  /** Stream derivado: Rng.de(semente, 'liga', 'eng_1', 2026). */
  static de(seed: number, ...etiquetas: (string | number)[]): Rng {
    return new Rng(hash32(seed, ...etiquetas));
  }

  /** Inteiro de 32 bits sem sinal. */
  u32(): number {
    const r = Math.imul(rotl(Math.imul(this.s1, 5), 7), 9);
    const t = this.s1 << 9;
    this.s2 ^= this.s0;
    this.s3 ^= this.s1;
    this.s1 ^= this.s2;
    this.s0 ^= this.s3;
    this.s2 ^= t;
    this.s3 = rotl(this.s3, 11);
    return r >>> 0;
  }

  /** Real em [0, 1). */
  next(): number {
    return this.u32() / 4294967296;
  }

  /** Inteiro em [min, max], inclusive. */
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }

  chance(p: number): boolean {
    return this.next() < p;
  }

  /** Normal (Box-Muller). */
  normal(media = 0, desvio = 1): number {
    let u = 0;
    while (u === 0) u = this.next();
    const v = this.next();
    return media + desvio * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  /** Poisson (método de Knuth; adequado para lambdas pequenos como golos). */
  poisson(lambda: number): number {
    const L = Math.exp(-lambda);
    let k = 0;
    let p = 1;
    do {
      k++;
      p *= this.next();
    } while (p > L);
    return k - 1;
  }

  shuffle<T>(arr: T[]): T[] {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }
}

function rotl(x: number, k: number): number {
  return (x << k) | (x >>> (32 - k));
}

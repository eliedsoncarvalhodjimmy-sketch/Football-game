// Aleatoriedade determinística do motor de decisão: mulberry32 com semente = hash do texto (FNV-1a).
// Nunca usa Math.random, Date.now ou crypto: o mesmo estado dá sempre o mesmo resultado.

/** Hash FNV-1a de 32 bits de um texto. */
export function hashTexto(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Gerador mulberry32 (devolve valores em [0, 1)). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Um número em [0, 1) para uma chave (ex.: id do jogador + tick + tipo de acção). */
export function aleatorio(chave: string): number {
  return mulberry32(hashTexto(chave))();
}

/** Um número em [−1, 1) para uma chave. */
export function aleatorioSimetrico(chave: string): number {
  return aleatorio(chave) * 2 - 1;
}

/**
 * Os quatro sorteios de um erro que desliza (x e y nos períodos k e k+1), guardados por objecto e etiqueta: o valor
 * só muda de período em período, por isso não se recalcula o hash a cada tick. Dá exactamente os mesmos números.
 */
const memoDeslize = new WeakMap<object, Map<string, { k: number; v: [number, number, number, number] }>>();
export function sorteiosDeslize(dono: object, etiqueta: string, base: string, k: number): [number, number, number, number] {
  let m = memoDeslize.get(dono);
  if (!m) memoDeslize.set(dono, (m = new Map()));
  const e = m.get(etiqueta);
  if (e && e.k === k) return e.v;
  const r = (n: number, eixo: string) => aleatorio(`${base}|${eixo}|${n}`) * 2 - 1;
  const v: [number, number, number, number] = e && e.k === k - 1 ? [e.v[1], r(k + 1, 'x'), e.v[3], r(k + 1, 'y')] : [r(k, 'x'), r(k + 1, 'x'), r(k, 'y'), r(k + 1, 'y')];
  m.set(etiqueta, { k, v });
  return v;
}

// Rostos ilustrados (avatares "v3"): os pacotes de caras do utilizador (África, Europa/latino, nórdico), recortados e
// medidos por scripts/rostos/recortar.py — 804 rostos em public/rostos/r<NNN>.webp e o índice em rostosIlustrados.json
// (tom de pele 0–7 na escala dos avatares, cor da pele e do cabelo medidas na imagem, veterano, pacote).
// Cada jogador recebe sempre o mesmo rosto: o tom de pele e a cor do cabelo saem dos traços que o gerador de avatares
// já escolhia pela nacionalidade (gerarTracos), e entre os rostos que batem escolhe-se pela semente do jogador.
import { haReservados, reservadoTreinador } from './rostosTreinadores.ts';
import dados from './rostosIlustrados.json';
import { hashSeed } from './faceParts/shared.ts';
import type { HairColorId } from './faceParts/contexto.ts';

type Linha = [number, string, string, number, number, number];
/** Tipos de cabelo (índice 5 do índice), marcados à vista nos 804 rostos (scripts/rostos/recortar.py). */
export const TIPOS_CABELO = ['careca', 'rapado', 'curto', 'volumoso', 'rastas', 'comprido', 'moicano'] as const;
export type TipoCabelo = (typeof TIPOS_CABELO)[number];
const ROSTOS = dados.rostos as Linha[];
export const N_ROSTOS = ROSTOS.length;

/** Claro / médio / escuro / ruivo pela cor medida do cabelo ('' = careca). */
export type Tom = 'escuro' | 'medio' | 'claro' | 'ruivo' | 'careca';
export function tomCabelo(hex: string): Tom {
  if (!hex) return 'careca';
  const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
  const l = 0.3 * r + 0.59 * g + 0.11 * b;
  if (r - b > 70 && r > 120 && l < 150) return 'ruivo';
  return l < 70 ? 'escuro' : l < 120 ? 'medio' : 'claro';
}
const TOM_TRACO: Record<HairColorId, Tom> = {
  preto: 'escuro', castanho_escuro: 'escuro', castanho_claro: 'medio', loiro: 'claro', loiro_platinado: 'claro', ruivo: 'ruivo', grisalho: 'claro',
};
const POR_PELE: number[][] = Array.from({ length: 8 }, (_, p) => ROSTOS.flatMap((r, i) => (r[0] === p ? [i] : [])));
const TOM: Tom[] = ROSTOS.map((r) => tomCabelo(r[2]));

/** Rostos que servem: do tom de pele e, se houver três ou mais, também da cor do cabelo. */
function candidatos(pele: number, cabelo: HairColorId, veterano: boolean): { lista: number[]; cands: number[] } {
  // Mesmo tom de pele (se faltar, o vizinho mais perto); rostos de veterano só para os mais velhos.
  let cands: number[] = [];
  for (const d of [0, 1, -1, 2, -2]) {
    const p = pele + d;
    if (p < 0 || p > 7) continue;
    cands = POR_PELE[p].filter((i) => veterano || !ROSTOS[i][3]);
    if (cands.length) break;
  }
  if (!cands.length) cands = ROSTOS.map((_, i) => i);
  // Prefere a mesma cor de cabelo (loiros para loiros, ruivos para ruivos); se não houver, qualquer um do tom de pele.
  const alvo = TOM_TRACO[cabelo];
  const mesmo = cands.filter((i) => TOM[i] === alvo || (alvo === 'escuro' && TOM[i] === 'careca'));
  const lista = mesmo.length >= 3 ? mesmo : cands;
  return { lista, cands };
}
/** Quantos rostos antigos servem a um tom de pele e a uma cor de cabelo. */
export const nCandidatos = (pele: number, cabelo: HairColorId) => candidatos(pele, cabelo, false).lista.length;

/** Índice do rosto de um jogador. `pele` e `cabelo`: os traços do avatar gerado (nacionalidade); `veterano`: 33+ anos.
 *  `evitar`: rostos já usados por colegas de plantel (passa ao seguinte da mesma lista e, esgotada, ao tom vizinho). */
export function escolherRosto(semente: string, pele: number, cabelo: HairColorId, veterano: boolean, evitar?: ReadonlySet<number>): number {
  const { lista, cands } = candidatos(pele, cabelo, veterano);
  const h = hashSeed(semente), id = (i: number) => `r${String(i).padStart(3, '0')}`;
  // Rostos reservados para treinadores conhecidos (01/01/2027): passa ao seguinte.
  if (haReservados() && reservadoTreinador(id(lista[h % lista.length]))) evitar = new Set([...(evitar ?? []), ...ROSTOS.flatMap((_, i) => (reservadoTreinador(id(i)) ? [i] : []))]);
  if (evitar?.size) for (const l of [lista, cands, ...[1, -1].map((d) => (POR_PELE[pele + d] ?? []).filter((i) => veterano || !ROSTOS[i][3]))]) for (let k = 0; k < l.length; k++) { const i = l[(h + k) % l.length]; if (!evitar.has(i)) return i; }
  return lista[h % lista.length];
}

/** Aparência do rosto para os jogadores no campo 3D: cor da pele, cor do cabelo (null = careca) e o tipo de cabelo. */
export function coresRosto(i: number): { pele: string; cabelo: string | null; tipoCabelo: TipoCabelo } {
  const r = ROSTOS[i];
  return { pele: r[1], cabelo: r[2] || null, tipoCabelo: TIPOS_CABELO[r[5]] ?? 'curto' };
}

/** Caminho da imagem do rosto (relativo à base do sítio). */
export const ficheiroRosto = (i: number) => `rostos/r${String(i).padStart(3, '0')}.webp`;

const BASE: string = ((import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL) ?? '/';

/** Avatar em SVG (o mesmo formato dos avatares gerados, viewBox 200×240), com a imagem do rosto e os cantos arredondados. */
export function svgRostoIlustrado(i: number, idClip: string, largura?: number): string {
  const tam = largura ? ` width="${largura}" height="${Math.round((largura * 240) / 200)}"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240"${tam} role="img"><defs><clipPath id="${idClip}"><rect width="200" height="240" rx="18"/></clipPath></defs>`
    + `<image href="${BASE}${ficheiroRosto(i)}" width="200" height="240" preserveAspectRatio="xMidYMid slice" clip-path="url(#${idClip})"/></svg>`;
}

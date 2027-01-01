// Caras fotográficas do pack "FM27 Photorealistic Faces" (uso pessoal, só no modo fm27; DECISIONS — rostos FM27).
// As imagens ficam em data/fm27/rostos-fm27/p/NNNN.webp (fora do repositório) e o índice em packs-fm27/_fm27/rostos.json,
// feito por scripts/rostos/pack-fm27.py + scripts/rostos/pack-fm27-indice.ts. No modo gerado o índice fica vazio e tudo
// continua com os rostos ilustrados.
// Só substituem as caras automáticas (cartoon) de quem não tem foto escolhida pelo utilizador: jogadores gerados (newgens,
// ids que não são fm<uid>) e staff/treinadores. A escolha é a dos rostos ilustrados: tom de pele e cor do cabelo dos traços
// que o gerador já tira da nacionalidade (gerarTracos), e entre os que batem escolhe-se pela semente da pessoa.
import { reservadoTreinador } from './rostosTreinadores.ts';
import { hashSeed } from './faceParts/shared.ts';
import type { HairColorId } from './faceParts/contexto.ts';
import { ROSTOS_FM27 } from '../config/rostosFm27.ts';

/** Uma cara: [tom de pele 0–7, cor do cabelo ('e' escuro, 'm' médio, 'c' claro, 'r' ruivo), conjunto ('j' jogadores, 's' staff,
 *  'x' fora: renderização 3D antiga)]. A posição na lista é o número do ficheiro. */
export type LinhaRostoFm27 = [number, 'e' | 'm' | 'c' | 'r', 'j' | 's' | 'x'];
export interface IndiceRostosFm27 { versao: 1; rostos: LinhaRostoFm27[] }
export type ConjuntoRosto = 'j' | 's';

let rostos: LinhaRostoFm27[] = [];
/** Por conjunto e tom de pele: os índices das caras. */
let porPele: Record<ConjuntoRosto, number[][]> = { j: [], s: [] };

export function definirRostosFm27(ind: IndiceRostosFm27 | null | undefined) {
  rostos = ind?.rostos ?? [];
  porPele = { j: Array.from({ length: 8 }, () => []), s: Array.from({ length: 8 }, () => []) };
  rostos.forEach((r, i) => { if (r[2] !== 'x') porPele[r[2]][r[0]]?.push(i); });
}
export const rostosFm27Activos = () => porPele.j.some((l) => l.length) || porPele.s.some((l) => l.length);
export const totalRostosFm27 = () => rostos.length;
export const linhaRostoFm27 = (i: number): LinhaRostoFm27 | undefined => rostos[i];

const TOM: Record<HairColorId, LinhaRostoFm27[1]> = {
  preto: 'e', castanho_escuro: 'e', castanho_claro: 'm', loiro: 'c', loiro_platinado: 'c', ruivo: 'r', grisalho: 'c',
};

/** Listas de candidatas por ordem de preferência: o mesmo tom de pele (senão o vizinho mais perto) com a mesma cor de
 *  cabelo, depois esse tom com qualquer cabelo, depois os tons vizinhos e, por fim, o conjunto inteiro. */
function candidatas(conj: ConjuntoRosto, pele: number, cabelo: HairColorId): number[][] {
  const tons = ROSTOS_FM27.vizinhos_pele.map((d) => pele + d).filter((p) => p >= 0 && p <= 7);
  const base = tons.find((p) => porPele[conj][p].length >= ROSTOS_FM27.minimo_por_tom) ?? tons.find((p) => porPele[conj][p].length);
  const listas: number[][] = [];
  if (base != null) {
    const alvo = TOM[cabelo];
    const mesmo = porPele[conj][base].filter((i) => rostos[i][1] === alvo);
    if (mesmo.length >= ROSTOS_FM27.minimo_por_tom) listas.push(mesmo);
    listas.push(porPele[conj][base]);
  }
  for (const p of tons) if (p !== base && porPele[conj][p].length) listas.push(porPele[conj][p]);
  listas.push(porPele[conj].flat());
  return listas;
}

/** Quantas caras do pack servem a um tom de pele e a uma cor de cabelo. */
export const nCandidatasFm27 = (conj: ConjuntoRosto, pele: number, cabelo: HairColorId) => candidatas(conj, pele, cabelo)[0]?.length ?? 0;

/** Cara de uma pessoa (índice) ou -1 se o pack não estiver carregado. `ocupadas`: caras já usadas no clube (nunca a mesma
 *  cara duas vezes no mesmo plantel ou staff); se as preferidas estiverem todas ocupadas, passa à lista seguinte. */
export function escolherRostoFm27(semente: string, conj: ConjuntoRosto, pele: number, cabelo: HairColorId, ocupadas?: ReadonlySet<number>): number {
  if (!rostosFm27Activos()) return -1;
  const h = hashSeed(semente), listas = candidatas(conj, pele, cabelo);
  for (const lista of listas) {
    for (let k = 0; k < lista.length; k++) {
      const i = lista[(h + k) % lista.length];
      if (!ocupadas?.has(i) && !reservadoTreinador(`p${String(i).padStart(4, '0')}`)) return i;
    }
  }
  const pref = listas.find((l) => l.length) ?? [];
  return pref.length ? pref[h % pref.length] : -1;
}

/** Caminho da imagem (relativo à base do sítio). */
export const ficheiroRostoFm27 = (i: number) => `rostos-fm27/p/${String(i).padStart(4, '0')}.webp`;

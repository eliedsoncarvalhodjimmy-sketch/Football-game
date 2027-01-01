// Pacote 2 de rostos (Prompt 34): 384 rostos ilustrados do utilizador em public/rostos2/<id>.webp, com as etiquetas dos novos e
// dos 804 antigos em rostosPacote2.json (feito por scripts/rostos/indice-pacote2.py; sem nomes de jogadores).
// Prioridade de uma cara: foto escolhida pelo utilizador > avatar próprio do jogador (packs-fm27/_fm27/avatares.json, privado) >
// rosto automático. As 141 caras reservadas nunca entram na reserva geral; o utilizador pode libertar uma no editor.
import { reservadoTreinador } from './rostosTreinadores.ts';
import dados from './rostosPacote2.json';
import { hashSeed } from './faceParts/shared.ts';
import type { HairColorId } from './faceParts/contexto.ts';
import { ROSTOS_PACOTE2 as P } from '../config/rostosPacote2.ts';
import { fotosGaleria } from '../editor/runtime.ts';

export interface EtiquetaRosto { id: string; papel: 'j' | 's'; perfil: string; tom: number; cabelo: string; cor: string; barba: string; idade: number; extras: string[]; reservado: boolean }
type LinhaNova = [string, 'j' | 's', string, number, string, string, string, number, string, number];
type LinhaAntiga = [number, string, string, string, number, number, number];
export const ROSTOS_NOVOS: EtiquetaRosto[] = (dados.novos as LinhaNova[]).map(([id, papel, perfil, tom, cabelo, cor, barba, idade, extras, r]) =>
  ({ id, papel, perfil, tom, cabelo, cor, barba, idade, extras: extras ? extras.split('|') : [], reservado: r === 1 }));
/** Rostos antigos (r000–r803) com as mesmas etiquetas (perfil só quando é do Leste asiático). */
export const ROSTOS_ANTIGOS: EtiquetaRosto[] = (dados.antigos as LinhaAntiga[]).map(([tom, cabelo, cor, barba, idade, oculos, asia], i) =>
  ({ id: `r${String(i).padStart(3, '0')}`, papel: 'j', perfil: asia ? 'asia_oriental' : '', tom, cabelo, cor, barba, idade, extras: oculos ? ['oculos'] : [], reservado: false }));
const FAMILIAS = dados.familias as Record<string, string>;
/** Família de um rosto (rostos quase iguais têm a mesma): duas caras da mesma família nunca ficam no mesmo plantel. */
export const familiaRosto = (id: string): string => FAMILIAS[id] ?? id;

const POR_ID = new Map([...ROSTOS_NOVOS, ...ROSTOS_ANTIGOS].map((r) => [r.id, r]));
export const etiquetaRosto = (id: string): EtiquetaRosto | undefined => POR_ID.get(id);
/** Caminho da imagem (relativo à base do sítio). */
export const ficheiroRosto2 = (id: string) => `${id[0] === 'r' ? 'rostos' : P.pasta}/${id}.webp`;
/** Rosto do jogo escolhido na galeria do editor (guardado na edição como caminho, não como imagem). */
const CAMINHO = /^(?:rostos|rostos2)\/(r\d{3}|cr_\d{2}_\d{2})\.webp$/;
export const rostoDoCaminho = (foto: unknown): string | null => { const m = typeof foto === 'string' ? CAMINHO.exec(foto) : null; return m && POR_ID.has(m[1]) ? m[1] : null; };
/** Uma foto aplica-se no modo fm27 (dados privados); um rosto do jogo aplica-se em qualquer modo. */
export const fotoAplicavel = (fonte: string, foto: string): boolean => fonte === 'fm27' || foto === '' || rostoDoCaminho(foto) !== null;

// ---------------------------------------------------------------- avatares próprios (privados, só no modo fm27)

/** fm_uid → rosto ('cr_…', 'rNNN' ou 'silhueta') e rosto reservado → fm_uid do dono. */
export interface IndiceAvatares { versao: 1; jogador: Record<string, string>; reservados: Record<string, string> }
export const SILHUETA = 'silhueta';
let avatares = new Map<string, string>();
let donos = new Map<string, string>();
export function definirAvatares(ind: IndiceAvatares | null | undefined) {
  avatares = new Map(Object.entries(ind?.jogador ?? {}).filter(([u, r]) => /^\d+$/.test(u) && (r === SILHUETA || POR_ID.has(r))).map(([u, r]) => [`fm${u}`, r]));
  donos = new Map(Object.entries(ind?.reservados ?? {}).map(([r, u]) => [r, `fm${u}`]));
}
/** Dono de cada rosto reservado (id do jogador). */
export const donosReservados = (): ReadonlyMap<string, string> => donos;
export const avataresDefinidos = (): ReadonlyMap<string, string> => avatares;
/** Libertado: o utilizador deu este rosto reservado a outra pessoa no editor. */
function libertado(rosto: string, dono: string): boolean {
  for (const [id, f] of fotosGaleria) if (id !== dono && rostoDoCaminho(f) === rosto) return true;
  return false;
}
/** Avatar próprio de um jogador (pelo id exacto), ou null. */
export function avatarFixo(id: string): string | null {
  const r = avatares.get(id);
  if (!r) return null;
  return donos.get(r) === id && libertado(r, id) ? null : r;
}

/** Caminho da imagem do avatar próprio (null sem avatar ou com a silhueta). */
export const caminhoAvatar = (id: string): string | null => { const r = avatarFixo(id); return r && r !== SILHUETA ? ficheiroRosto2(r) : null; };

// ---------------------------------------------------------------- reserva geral

export type ConjuntoRosto2 = 'j' | 's';
const LIVRES: Record<ConjuntoRosto2, EtiquetaRosto[]> = { j: ROSTOS_NOVOS.filter((r) => r.papel === 'j' && !r.reservado), s: ROSTOS_NOVOS.filter((r) => r.papel === 's' && !r.reservado) };
const PERFIS = new Map(P.perfis_por_pais.flatMap(([paises, perfis]) => paises.map((p) => [p, perfis] as const)));
export const perfisDoPais = (pais: string): readonly string[] => PERFIS.get((pais || '').toUpperCase()) ?? P.perfis_gerais;
const RARO = (r: EtiquetaRosto) => r.cor === 'cor_fantasia' || r.extras.includes('tatuagem_ou_marca_na_cara');

export interface PedidoRosto { semente: string; conj: ConjuntoRosto2; pele: number; cabelo: HairColorId; pais: string; /** Idade quando entrou no jogo (só jogadores). */ idade: number; cargo?: string }
/** Rostos novos que servem à pessoa (tom de pele, perfil, cor do cabelo, idade e cargo). */
export function candidatosNovos(p: PedidoRosto): EtiquetaRosto[] {
  const tons = P.tons[p.pele] ?? [], perfis = perfisDoPais(p.pais), cores = P.cores[p.cabelo] ?? [];
  const ref = Math.max(P.idade_min_ref, p.idade), [ra, rb] = P.raros.idade;
  const raro = p.idade >= ra && p.idade <= rb && hashSeed(`raro|${p.semente}`) / 2 ** 32 < P.raros.probabilidade;
  return LIVRES[p.conj].filter((r) => !reservadoTreinador(r.id) && tons.includes(r.tom) && perfis.includes(r.perfil)
    && (p.conj === 's'
      ? (cores.includes(r.cor) || r.cor === 'grisalho') && (!r.extras.includes('corpulento') || P.cargos_corpulento.includes(p.cargo ?? ''))
      : RARO(r) ? raro : cores.includes(r.cor) && Math.abs(r.idade - ref) <= P.idade_max));
}
/** Rosto novo para quem entra no jogo, ou null (fica com um dos antigos). A sorte é proporcional ao número de rostos de cada lado
 *  que servem à pessoa; `ocupadas`: famílias já usadas no clube. */
export function escolherNovo(p: PedidoRosto, nAntigos: number, ocupadas?: ReadonlySet<string>): string | null {
  const l = candidatosNovos(p);
  if (!l.length || hashSeed(`p2|${p.semente}`) / 2 ** 32 >= l.length / (l.length + P.peso_antigos[p.conj] * nAntigos)) return null;
  const h = hashSeed(`cara2|${p.semente}`);
  for (let k = 0; k < l.length; k++) { const r = l[(h + k) % l.length]; if (!ocupadas?.has(familiaRosto(r.id))) return r.id; }
  return null;
}

/** Silhueta neutra (sem rosto do tom certo): o mesmo formato dos avatares (viewBox 200×240). */
export function svgSilhueta(largura?: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240"${largura ? ` width="${largura}" height="${Math.round(largura * 1.2)}"` : ''} role="img"><rect width="200" height="240" rx="18" fill="#e7e9ec"/><path d="M100 44c-27 0-44 20-44 50 0 24 10 45 25 55v17c-32 5-59 20-66 74h170c-7-54-34-69-66-74v-17c15-10 25-31 25-55 0-30-17-50-44-50z" fill="#aab0b8"/></svg>`;
}

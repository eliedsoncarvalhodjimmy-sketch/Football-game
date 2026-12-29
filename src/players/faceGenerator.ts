// Gerador procedural de rostos de jogadores (estilo cartoon vectorial: contorno preto grosso, cores planas,
// sombreamento simples, cabeça e ombros de frente, fundo transparente). Sem imagens nem IA: tudo em path SVG.
//
// Determinismo absoluto: toda a aleatoriedade vem do PRNG mulberry32 com semente; nenhuma camada usa Math.random(),
// Date.now() nem crypto. A semente é imutável: hashSeed(playerId) + hashSeed(faceNationality) — o nome NÃO entra (mudar
// o nome não muda a cara). `faceNationality` é a nacionalidade de criação, guardada à parte da nacionalidade actual:
// uma mudança de nacionalidade (naturalização) não regenera o rosto. `faceVersion` fixa a versão do algoritmo.
// A idade muda a cara (rugas, grisalho; mais redonda e sem barba nos mais novos). A posição não muda o rosto.
import { escolherRosto, coresRosto, svgRostoIlustrado } from './rostosIlustrados.ts';
import type { Acessorios, ClubKit, Ctx, EyeColorId, FaceShapeId, FaceTraits, HairColorId } from './faceParts/contexto.ts';
import { clamp, entre, hashSeed, mulberry32, ponderado, type Rand } from './faceParts/shared.ts';
import { paletaPele, desenharPescoco } from './faceParts/Skin.tsx';
import { calcularGeo, desenharCabeca, desenharOrelhas, desenharRugas, desenharSombras, IDS_FORMATO } from './faceParts/FaceShape.tsx';
import { desenharOlhos, FORMAS_OLHOS } from './faceParts/Eyes.tsx';
import { desenharSobrancelhas } from './faceParts/Eyebrows.tsx';
import { desenharNariz } from './faceParts/Nose.tsx';
import { desenharBoca } from './faceParts/Mouth.tsx';
import { desenharBarba } from './faceParts/Beard.tsx';
import { desenharCabeloFrente, desenharCabeloOmbros, desenharCabeloTras, ESTILOS_CABELO, ESTILO_POR_ID, paletaCabelo } from './faceParts/Hair.tsx';
import { desenharBrincos, desenharCicatriz, desenharOculos, desenharSardas, desenharTatuagem } from './faceParts/Accessories.tsx';
import { desenharCamisola, desenharGola, GOLAS } from './faceParts/Jersey.tsx';
import { PRESET_GLOBAL, presetDe } from './nationalityPresets.ts';
import { generatePlayerFaceSemCache as rostoV1Congelado } from './rostosV1/faceGenerator.ts';

import { fotoJogador } from './fotosEditadas.ts';
import { ficheiroRostoFm27 } from './rostosFm27.ts';
import { avatarFixo, ficheiroRosto2, SILHUETA, svgSilhueta } from './rostosPacote2.ts';

const BASE_SITIO: string = ((import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL) ?? '/';
/** Foto num avatar SVG (viewBox 200×240, cantos arredondados). */
function svgImagem(href: string, k: string, largura?: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240"${largura ? ` width="${largura}" height="${Math.round(largura * 1.2)}"` : ''} role="img"><defs><clipPath id="${k}"><rect width="200" height="240" rx="18"/></clipPath></defs><image href="${href}" width="200" height="240" preserveAspectRatio="xMidYMid slice" clip-path="url(#${k})"/></svg>`;
}
export { hashSeed, mulberry32 };
export type { ClubKit, FaceTraits };

/** Jogador (o necessário para o rosto e o card). */
export interface Player {
  id: string;
  nome: string;
  /** Nacionalidade actual: código ISO alfa-2 (AO, BR, PT, ...) ou o código do jogo (POR, BRA, ...). */
  nacionalidade: string;
  /** Nacionalidade usada para gerar o rosto (fixada na criação; por omissão, a actual). */
  faceNationality?: string;
  /** Versão do algoritmo do rosto (fixada na criação; por omissão, a actual). */
  faceVersion?: FaceVersion;
  idade: number;
  posicao: string;
  clubeId: string;
  overall?: number;
}

/** Versões do algoritmo. Uma versão publicada nunca muda: um algoritmo novo entra como "v2" e os jogadores antigos
 *  continuam com a versão que têm guardada. */
export type FaceVersion = 'v1' | 'v2' | 'v3';
/** v3: rostos ilustrados dos pacotes do utilizador (src/players/rostosIlustrados.ts). */
export const FACE_VERSAO_ATUAL: FaceVersion = 'v3';
export const FACE_VERSOES: readonly FaceVersion[] = ['v1', 'v2', 'v3'];

/** Nacionalidade de criação do rosto (a guardada; senão a actual). */
export const nacionalidadeRosto = (p: Pick<Player, 'nacionalidade' | 'faceNationality'>) => (p.faceNationality || p.nacionalidade || '').toUpperCase();

/** Semente imutável: hashSeed(playerId) + hashSeed(nacionalidade de criação). O nome não entra. */
export const sementeJogador = (p: Pick<Player, 'id' | 'nacionalidade' | 'faceNationality'>) => (hashSeed(p.id) + hashSeed(nacionalidadeRosto(p))) >>> 0;

/** Campos a guardar no jogador quando é criado (rosto fixo para sempre). */
export function camposRosto(p: Pick<Player, 'nacionalidade' | 'faceNationality' | 'faceVersion'>): { faceNationality: string; faceVersion: FaceVersion } {
  return { faceNationality: nacionalidadeRosto(p), faceVersion: p.faceVersion ?? FACE_VERSAO_ATUAL };
}

// ---------------------------------------------------------------- escolha dos traços

const FORMAS_OMISSAO: [FaceShapeId, number][] = [['oval', 30], ['redondo', 15], ['quadrado', 20], ['comprido', 15], ['triangular', 10], ['diamante', 10]];
const CLARO: HairColorId[] = ['loiro', 'loiro_platinado', 'ruivo'];

/** Ajusta o peso de um estilo de cabelo pela pele (textura mais comum), pela idade e pelo preset. */
function pesoCabelo(id: string, base: number, pele: number, idade: number): number {
  const e = ESTILO_POR_ID[id];
  let w = base + 0.12; // piso: qualquer estilo pode aparecer (variedade)
  const tx = e.textura;
  if (pele >= 6) w *= tx === 'crespo' ? 1.6 : tx === 'liso' ? 0.35 : tx === 'ondulado' ? 0.5 : 1;
  else if (pele === 5) w *= tx === 'crespo' ? 1.3 : tx === 'liso' ? 0.6 : 1;
  else if (pele <= 2) w *= tx === 'crespo' ? 0.25 : 1;
  if (id === 'careca' || id === 'entradas') w *= idade >= 30 ? 2.5 : idade < 20 ? 0.3 : 1;
  if (id === 'entradas' && idade < 26) w = 0;
  if (id === 'grisalho') w = idade >= 33 ? w + 1.5 : 0;
  return w;
}

/** Escolhe os traços de um jogador (determinístico). */
export function gerarTracos(p: Player): FaceTraits {
  const seed = sementeJogador(p);
  const r: Rand = mulberry32(seed);
  const pr = presetDe(nacionalidadeRosto(p));
  const idade = clamp(Math.round(p.idade || 25), 15, 45);
  const jovem = idade < 18;

  // Pele (4% fora do padrão do país: variedade real).
  const pele = r() < 0.04 ? ponderado(r, PRESET_GLOBAL.skinTones) : ponderado(r, pr.skinTones);
  const escura = pele >= 5;

  // Formato e pequenas variações.
  const formas = (pr.faceShapes ?? FORMAS_OMISSAO).map(([f, w]) => [f, jovem ? (f === 'redondo' ? w * 3 + 10 : f === 'quadrado' ? w * 0.6 : w) : w] as [FaceShapeId, number]);
  const forma = ponderado(r, formas);
  const ajuste = {
    testa: entre(r, -1.5, 1.5), macas: entre(r, -1.5, 1.5), maxilar: entre(r, -1.8, 1.8), queixo: entre(r, -2, 2), altura: entre(r, -2.5, 2.5),
    topo: entre(r, -1.5, 1.5), pescoco: entre(r, -1, 2.5), olhos: entre(r, -1.2, 1.2), altOlhos: entre(r, -1.5, 1.5),
  };

  // Olhos.
  const formasOlhos = pr.eyeShapes ?? FORMAS_OLHOS.map((_, i) => [i, i === 6 || i === 7 ? 0.15 : 1] as [number, number]);
  const olhos = ponderado(r, formasOlhos);
  const coresOlhos = pr.eyeColors.map(([c, w]) => [c, escura && c !== 'castanho' && c !== 'preto' ? (c === 'mel' ? w * 0.6 : w * 0.08) : w] as [EyeColorId, number]);
  const corOlhos = ponderado(r, coresOlhos);
  const sobrancelhas = ponderado(r, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => [i, i === 8 || i === 9 ? 0.6 : 1] as [number, number]));

  // Nariz e boca com as tendências do preset.
  const nl = pr.narizLargo ?? 0.4, lg = pr.labiosGrossos ?? 0.4;
  const nariz = ponderado(r, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => [i, [0, 4, 7].includes(i) ? 1 + 3 * nl : [1, 5, 8].includes(i) ? 1 + 3 * (1 - nl) : 1.5] as [number, number]));
  const boca = ponderado(r, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => [i, [1, 6, 9].includes(i) ? 1 + 3 * lg : i === 0 ? 1 + 2 * (1 - lg) : i === 7 ? 0.7 : 1.5] as [number, number]));

  // Cabelo: estilo (pesos do preset ajustados pela pele e pela idade) e cor.
  const estilos = ESTILOS_CABELO.map((e) => [e.id, pesoCabelo(e.id, pr.hairStyles[e.id] ?? 0, pele, idade)] as [string, number]);
  const cabelo = ponderado(r, estilos);
  let corCabelo = ponderado(r, pr.hairColors.map(([c, w]) => [c, escura ? (CLARO.includes(c) ? w * 0.1 : c === 'castanho_claro' ? w * 0.4 : w) : w] as [HairColorId, number]));
  const grisalhoIdade = r() < (idade >= 36 ? 0.5 : idade > 30 ? 0.3 : 0);
  if (grisalhoIdade) corCabelo = 'grisalho';
  const forcada = ESTILO_POR_ID[cabelo].corForcada;
  if (forcada) corCabelo = forcada;

  // Barba (mais novos: quase sempre sem barba ou muito leve).
  const tem = r();
  let barba = 0;
  if (jovem) barba = tem < 0.2 ? 1 : 0;
  else if (tem < pr.beardProbability * (idade < 21 ? 0.6 : 1)) barba = ponderado(r, pr.beardStyles ?? [[1, 2], [2, 1], [3, 1.2], [4, 1.2], [5, 0.5], [6, 1.5], [7, 0.6], [8, 0.6], [9, 0.3], [10, 1], [11, 1]]);
  let corBarba: HairColorId = corCabelo === 'loiro_platinado' ? (escura ? 'preto' : 'loiro') : corCabelo;
  if (corCabelo === 'grisalho' && !grisalhoIdade && !forcada) corBarba = 'castanho_escuro';
  const barbaGrisalha = idade > 30 && r() < 0.2;
  if (corCabelo === 'grisalho') corBarba = 'grisalho';

  // Rugas.
  const rugas: 0 | 1 | 2 = idade > 34 ? 2 : idade > 30 ? 1 : 0;

  // Acessórios.
  const ap = pr.accessoryProbability;
  const brincos = (r() < ap * 0.7 ? (r() < 0.55 ? 1 : 2) : 0) as Acessorios['brincos'];
  const brincoTipo = ponderado(r, [['brilhante', 6], ['dourado', 2], ['argola', 2]] as const);
  const tatuagem = (!jovem && r() < ap * 0.4 ? (r() < 0.7 ? 1 : 2) : 0) as Acessorios['tatuagem'];
  const cicatriz = (r() < 0.05 ? (r() < 0.5 ? 1 : 2) : 0) as Acessorios['cicatriz'];
  const sardas = pele <= 2 && r() < (corCabelo === 'ruivo' ? 0.55 : corCabelo === 'loiro' || corCabelo === 'castanho_claro' ? 0.2 : 0.06);
  const oculos = (r() < 0.02 ? (r() < 0.5 ? 1 : 2) : 0) as Acessorios['oculos'];
  const aparelho = boca === 7 && idade < 23 && r() < 0.35;

  return {
    seed, nacionalidade: nacionalidadeRosto(p), idade, pele, forma, ajuste, olhos, corOlhos, sobrancelhas, nariz, boca, cabelo, corCabelo, barba, corBarba, barbaGrisalha, rugas,
    acessorios: { brincos, brincoTipo, tatuagem, cicatriz, sardas, oculos, aparelho },
  };
}

// ---------------------------------------------------------------- equipamento do clube

const PALETA_CLUBES: [string, string][] = [
  ['#c62828', '#ffffff'], ['#1565c0', '#ffffff'], ['#2e7d32', '#ffffff'], ['#f9c80e', '#1b5e20'], ['#111111', '#ffffff'], ['#6ec1ff', '#ffffff'],
  ['#7b1fa2', '#ffffff'], ['#ef6c00', '#111111'], ['#ffffff', '#0d47a1'], ['#b71c1c', '#111111'], ['#0d47a1', '#c62828'], ['#ffffff', '#c62828'],
];

/** Equipamento derivado do id do clube (para clubes sem cores definidas). */
export function kitDoClube(clubeId: string): ClubKit {
  const r = mulberry32(hashSeed('kit|' + clubeId));
  const [a, b] = PALETA_CLUBES[Math.floor(r() * PALETA_CLUBES.length)];
  return { primaryColor: a, secondaryColor: b, pattern: ponderado(r, [['lisa', 55], ['riscas', 25], ['metade', 10], ['xadrez', 10]] as const), collar: GOLAS[Math.floor(r() * GOLAS.length)] };
}

// ---------------------------------------------------------------- desenho

/** Contexto de desenho (geometria, paletas e prefixo dos ids). */
export function contextoRosto(t: FaceTraits, prefixo?: string): Ctx {
  return {
    t, g: calcularGeo(t), id: prefixo ?? `f${t.seed.toString(36)}`,
    pele: paletaPele(t.pele), cabelo: paletaCabelo(t.corCabelo), barba: paletaCabelo(t.corBarba),
  };
}

/** Todas as camadas, pela ordem: cabelo de trás, pescoço, camisola, gola, cabelo à frente dos ombros, orelhas, cabeça,
 *  sombras, marcas, rugas, olhos, sobrancelhas, nariz, barba, boca, cabelo, brincos e óculos. */
export function desenharCamadas(c: Ctx, kit: ClubKit): string {
  return desenharCabeloTras(c) + desenharPescoco(c) + desenharTatuagem(c) + desenharCamisola(c, kit) + desenharGola(c, kit) + desenharCabeloOmbros(c) +
    desenharOrelhas(c) + desenharCabeca(c) + desenharSombras(c) + desenharSardas(c) + desenharCicatriz(c) + desenharRugas(c) +
    desenharOlhos(c) + desenharSobrancelhas(c) + desenharNariz(c) + desenharBarba(c) + desenharBoca(c) + desenharCabeloFrente(c) +
    desenharBrincos(c) + desenharOculos(c);
}

export interface OpcoesRosto {
  /** Equipamento (por omissão, derivado do clubeId). */
  kit?: ClubKit;
  /** Tamanho em píxeis (largura; a altura segue 200:240). Sem tamanho, o SVG ocupa o contentor. */
  largura?: number;
  /** Cara fotográfica do pack FM27 (índice; src/players/rostosFm27.ts), escolhida pela vista com o clube à vista. Só
   *  substitui o rosto automático: uma foto escolhida pelo utilizador (edições, galeria) ganha sempre. */
  rostoFm27?: number;
  /** Rosto da reserva geral escolhido pela vista (id do pacote 2 ou 'rNNN'; Prompt 34): ganha ao automático. */
  rosto?: string;
  /** Rostos ilustrados (índices) já usados por colegas de plantel com avatar próprio: o automático passa ao seguinte. */
  evitar?: ReadonlySet<number>;
}

/** Algoritmo v2 (o actual): traços + camadas → SVG. */
/** Índice do rosto ilustrado (v3) do jogador: tom de pele e cor do cabelo dos traços gerados pela nacionalidade; os
 *  rostos de veterano só a partir dos 33 anos. */
export function rostoDoJogador(p: Player, evitar?: ReadonlySet<number>): number {
  const t = gerarTracos(p);
  return escolherRosto(`${sementeJogador(p)}`, t.pele, t.corCabelo, t.idade >= 33, evitar);
}

/** Cores da pele e do cabelo do jogador (as do rosto ilustrado), para os jogadores no campo 3D. */
export const aparenciaJogador = (p: Player) => coresRosto(rostoDoJogador(p));

function rostoV2(player: Player, kit: ClubKit, largura?: number): string {
  const t = gerarTracos(player);
  const c = contextoRosto(t, `f${t.seed.toString(36)}${hashSeed(kit.primaryColor + kit.secondaryColor + kit.pattern + (kit.collar ?? '')).toString(36).slice(0, 4)}`);
  const tam = largura ? ` width="${largura}" height="${Math.round((largura * 240) / 200)}"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240"${tam} role="img">${desenharCamadas(c, kit)}</svg>`;
}

const ALGORITMOS: Record<FaceVersion, (p: Player, kit: ClubKit, largura?: number) => string> = {
  // v1: cópia congelada em ./rostosV1 (não muda nunca).
  v1: (p, kit, largura) => rostoV1Congelado({ ...p, faceVersion: 'v1' }, { kit, largura }),
  v2: rostoV2,
  v3: (p, _kit, largura) => { const i = rostoDoJogador(p); return svgRostoIlustrado(i, `ri${i}`, largura); },
};

/** Memoização por jogador (id), com o que muda o desenho: versão, nacionalidade de criação, idade e equipamento.
 *  Limitada (LRU simples): os mais antigos saem quando passa do máximo. */
const CACHE_MAX = 4000;
const cache = new Map<string, string>();
export function limparCacheRostos() { cache.clear(); }
export const tamanhoCacheRostos = () => cache.size;

/** Rosto completo de um jogador em SVG (texto). Função pura: o mesmo jogador dá sempre o mesmo texto.
 *  viewBox 0 0 200 240, fundo transparente. */
export function generatePlayerFace(player: Player, opcoes: OpcoesRosto = {}): string {
  // Foto do Editor de base de dados (uso pessoal, só no fm27; DECISIONS 273).
  const foto = fotoJogador(player.id);
  if (foto) return svgImagem(foto, `fe${player.id.replace(/\W/g, '')}`, opcoes.largura);
  // Avatar próprio do jogador (Prompt 34; privado) e depois o rosto da reserva geral escolhido pela vista.
  const ref = avatarFixo(player.id) ?? opcoes.rosto;
  if (ref) return ref === SILHUETA ? svgSilhueta(opcoes.largura) : svgImagem(`${BASE_SITIO}${ficheiroRosto2(ref)}`, `rp${ref}`, opcoes.largura);
  if (opcoes.rostoFm27 != null && opcoes.rostoFm27 >= 0) return svgImagem(`${BASE_SITIO}${ficheiroRostoFm27(opcoes.rostoFm27)}`, `rf${opcoes.rostoFm27}`, opcoes.largura);
  const versao = player.faceVersion ?? FACE_VERSAO_ATUAL;
  const algoritmo = ALGORITMOS[versao];
  if (!algoritmo) throw new Error(`Versão de rosto desconhecida: ${versao}`);
  if (opcoes.evitar?.size && versao === 'v3') { const i = rostoDoJogador(player, opcoes.evitar); return svgRostoIlustrado(i, `ri${i}`, opcoes.largura); }
  const kit = opcoes.kit ?? kitDoClube(player.clubeId);
  const idade = clamp(Math.round(player.idade || 25), 15, 45);
  const chave = `${versao}|${player.id}|${nacionalidadeRosto(player)}|${idade}|${kit.primaryColor}|${kit.secondaryColor}|${kit.pattern}|${kit.collar ?? ''}|${opcoes.largura ?? ''}`;
  const em = cache.get(chave);
  if (em !== undefined) { cache.delete(chave); cache.set(chave, em); return em; }
  const svg = algoritmo(player, kit, opcoes.largura);
  cache.set(chave, svg);
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value!);
  return svg;
}

/** Sem memoização (para medir o custo real e para os testes). */
export function generatePlayerFaceSemCache(player: Player, opcoes: OpcoesRosto = {}): string {
  const versao = player.faceVersion ?? FACE_VERSAO_ATUAL;
  return ALGORITMOS[versao](player, opcoes.kit ?? kitDoClube(player.clubeId), opcoes.largura);
}

/** Ids dos formatos (reexportado para a página de teste). */
export { IDS_FORMATO };

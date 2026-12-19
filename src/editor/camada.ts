// Camada de edições do utilizador (Prompt 17): fica por cima dos dados base e nunca os altera. Pura (sem acesso ao mundo):
// serve a interface (guardada em IndexedDB) e o worker (guardada no registo da carreira).
import { EDITOR } from '../config/editor.ts';

/** Campos editáveis de um jogador. Só os campos presentes sobrepõem o valor da base. */
export interface EdicaoJogador {
  nome?: string;
  /** Código do país (o do jogo, por exemplo 'POR'). */
  nacionalidade?: string;
  /** aaaa-mm-dd; a idade sai daqui e avança com o tempo do jogo. */
  nascimento?: string;
  altura_cm?: number;
  peso_kg?: number;
  pe_esquerdo?: number;
  pe_direito?: number;
  /** Atributos visíveis por id (1–20). */
  atr?: Record<string, number>;
  /** Atributos ocultos por id (1–20). */
  ocu?: Record<string, number>;
  /** Potencial (tecto, escala do OVR). */
  potencial?: number;
  /** Posição natural e familiaridade (1–20) por posição. */
  posicao?: string;
  fam?: Record<string, number>;
  /** Foto em data URL WebP (256×256). Só vale no modo fm27. */
  foto?: string;
  /** Jogador gerado pelo motor: semente do mundo em que foi editado (noutra semente o id é outra pessoa; DECISIONS 277). */
  _semente?: number;
}

/** Treinador, staff e clube (Paragem 2): campos planos (chave → valor); ver src/editor/entidades.ts. */
export interface EdicaoPlana { campos: Record<string, string | number>; foto?: string; _semente?: number }
export type AlvoEntidade = 'treinador' | 'staff' | 'clube' | 'pais';

export interface CamadaEdicoes {
  versao: 1;
  tipo: 'futceo_edicoes_app';
  /** Por id do jogador (fm_uid com prefixo 'fm' nos jogadores do FM27). */
  jogador: Record<string, EdicaoJogador>;
  /** Por id (treinadores e staff) e por id do clube. Opcionais: as camadas da Paragem 1 não os têm. */
  treinador?: Record<string, EdicaoPlana>;
  staff?: Record<string, EdicaoPlana>;
  clube?: Record<string, EdicaoPlana>;
  /** Prompt 24: juventude por país (cultura, qualidade juvenil, coorte, pesos da diáspora), pelo código do país. */
  pais?: Record<string, EdicaoPlana>;
  /** Registo de alterações feitas antes da carreira (Paragem 3; src/editor/historico.ts). */
  registo?: import('./historico.ts').Alteracao[];
}

export const camadaVazia = (): CamadaEdicoes => ({ versao: 1, tipo: 'futceo_edicoes_app', jogador: {} });
/** A camada tem alguma edição? */
export const camadaComEdicoes = (c: CamadaEdicoes | null | undefined): boolean =>
  !!c && [c.jogador, c.treinador, c.staff, c.clube, c.pais].some((m) => m && Object.keys(m).length > 0);

/** Junta uma edição plana (treinador, staff ou clube) à camada. Devolve uma camada nova. */
export function fundirPlano(c: CamadaEdicoes, alvo: AlvoEntidade, id: string, e: EdicaoPlana): CamadaEdicoes {
  const mapa = c[alvo] ?? {}, antes = mapa[id];
  const junto: EdicaoPlana = { ...antes, ...e, campos: { ...antes?.campos, ...e.campos } };
  if (junto.foto === undefined) delete junto.foto;
  if (junto._semente === undefined) delete junto._semente;
  return { ...c, [alvo]: { ...mapa, [id]: junto } };
}

const fund = <T extends Record<string, number> | undefined>(a: T, b: T): T => (a || b ? ({ ...a, ...b } as T) : a);

/** Junta uma edição à camada (os campos novos ganham, os mapas de atributos juntam-se). Devolve uma camada nova. */
export function fundirJogador(c: CamadaEdicoes, id: string, e: EdicaoJogador): CamadaEdicoes {
  const antes = c.jogador[id] ?? {};
  const junto: EdicaoJogador = { ...antes, ...e, atr: fund(antes.atr, e.atr), ocu: fund(antes.ocu, e.ocu), fam: fund(antes.fam, e.fam) };
  for (const k of ['atr', 'ocu', 'fam'] as const) if (junto[k] === undefined) delete junto[k];
  return { ...c, jogador: { ...c.jogador, [id]: junto } };
}

const noIntervalo = (v: unknown, [a, b]: readonly [number, number] | readonly number[]) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b;

/** Valida uma edição; devolve os erros (vazio = válida). Os avisos de plausibilidade estão em `avisosJogador`. */
export function validarJogador(e: EdicaoJogador): string[] {
  const er: string[] = [], L = EDITOR.limites;
  if (e.nome !== undefined && !e.nome.trim()) er.push('O nome não pode ficar vazio.');
  if (e.nascimento !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(e.nascimento)) er.push('Data de nascimento inválida (aaaa-mm-dd).');
  if (e.altura_cm !== undefined && !noIntervalo(e.altura_cm, L.altura)) er.push(`Altura fora de ${L.altura[0]}–${L.altura[1]} cm.`);
  if (e.peso_kg !== undefined && !noIntervalo(e.peso_kg, L.peso)) er.push(`Peso fora de ${L.peso[0]}–${L.peso[1]} kg.`);
  for (const k of ['pe_esquerdo', 'pe_direito'] as const) if (e[k] !== undefined && !noIntervalo(e[k], L.pe)) er.push(`${k === 'pe_esquerdo' ? 'Pé esquerdo' : 'Pé direito'} fora de 1–20.`);
  if (e.potencial !== undefined && !noIntervalo(e.potencial, L.potencial)) er.push('Potencial fora de 1–100.');
  for (const [m, nome] of [[e.atr, 'atributo'], [e.ocu, 'atributo oculto'], [e.fam, 'familiaridade']] as const) for (const [k, v] of Object.entries(m ?? {})) if (!noIntervalo(v, L.atributo)) er.push(`${nome} ${k} fora de 1–20.`);
  return er;
}

/** Avisos (não bloqueiam): altura, peso (IMC) e idade fora do plausível. `idade` em anos no momento da edição. */
export function avisosJogador(e: { altura_cm: number; peso_kg: number; idade: number }): string[] {
  const A = EDITOR.avisos, av: string[] = [];
  if (e.altura_cm < A.altura[0] || e.altura_cm > A.altura[1]) av.push(`Altura invulgar (${e.altura_cm} cm; o normal é ${A.altura[0]}–${A.altura[1]}).`);
  const imc = e.peso_kg / (e.altura_cm / 100) ** 2;
  if (imc < A.imc[0] || imc > A.imc[1]) av.push(`Peso invulgar para a altura (IMC ${imc.toFixed(1).replace('.', ',')}; o normal é ${A.imc[0]}–${A.imc[1]}).`);
  if (e.idade < A.idade[0] || e.idade > A.idade[1]) av.push(`Idade invulgar (${Math.floor(e.idade)} anos; o normal é ${A.idade[0]}–${A.idade[1]}).`);
  return av;
}

/** SHA-256 em hexadecimal (a palavra-passe do editor guarda-se só como hash). */
export async function sha256(texto: string): Promise<string> {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

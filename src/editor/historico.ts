// Reversão e registo de alterações do editor (Prompt 17, Paragem 3; DECISIONS 279).
// Cada edição guarda, na primeira vez que toca um campo, o valor que ele tinha (o "original": o da base, ou o da carreira
// nesse momento). Repor um campo, uma pessoa ou tudo volta a esses valores. O mapa vive no worker e reconstrói-se ao
// carregar (a camada e os comandos voltam a correr pela mesma ordem), por isso a reposição também é determinística.
import { ATRIBUTOS, OCULTOS, IDX } from '../config/atributos.ts';
import { POSICOES } from '../config/papeis.ts';
import { EDITOR } from '../config/editor.ts';
import { corpoJogador } from '../academia/academia.ts';
import type { World } from '../engine/world.ts';
import { fotosGaleria } from './runtime.ts';
import { rostoDoCaminho } from '../players/rostosPacote2.ts';
import { aplicarJogador, valoresJogador } from './aplicar.ts';
import { aplicarEntidade, chaveFoto, fichaEntidade, existeEntidade, entidadeGerada } from './entidades.ts';
import { idReal } from '../players/fotosEditadas.ts';
import { camadaVazia, fundirJogador, fundirPlano, type AlvoEntidade, type CamadaEdicoes, type EdicaoJogador, type EdicaoPlana } from './camada.ts';

export type AlvoEditor = 'jogador' | AlvoEntidade;
/** Valores de uma pessoa ou clube em forma plana: campo → valor ('atr.fin', 'ocu.prof', 'fam.MC', 'foto', …). */
export type Plano = Record<string, string | number>;

/** Originais por `${alvo}:${id}`: só os campos já editados (vive em runtime.ts, que se limpa ao montar um mundo). */
import { originais } from './runtime.ts';
export { originais };
const chave = (alvo: AlvoEditor, id: string) => `${alvo}:${id}`;

/** Uma linha do registo de alterações (quem, o quê, antes, depois). */
export interface Alteracao {
  quando: string;
  quem: 'editor' | 'importação' | 'reposição';
  onde: 'base' | 'carreira';
  alvo: AlvoEditor; id: string; nome: string; campo: string;
  antes: string | number; depois: string | number;
}

// ------------------------------------------------------------------ planos

export function planoJogador(w: World, id: string, dia: number): Plano {
  const st = w.jogadores!, j = st.idx(id);
  if (j === undefined) throw new Error(`Jogador desconhecido: ${id}.`);
  const v = valoresJogador(w, j);
  const corpo = corpoJogador(id, POSICOES[st.posNat[j]], st.idade(j, dia), st.atr[j * ATRIBUTOS.length + IDX.imp]);
  const p: Plano = {
    nome: v.nome, nacionalidade: v.nacionalidade, nascimento: v.nascimento, altura_cm: corpo.altura, peso_kg: corpo.peso,
    pe_esquerdo: v.pe_esquerdo, pe_direito: v.pe_direito, potencial: v.potencial, posicao: v.posicao, foto: fotosGaleria.get(id) ?? '',
  };
  for (const [k, x] of Object.entries(v.atr)) p[`atr.${k}`] = x;
  for (const [k, x] of Object.entries(v.ocu)) p[`ocu.${k}`] = x;
  for (const [k, x] of Object.entries(v.fam)) p[`fam.${k}`] = x;
  return p;
}

export function planoEntidade(w: World, alvo: AlvoEntidade, id: string, dia: number): Plano {
  const f = fichaEntidade(w, alvo, id, dia);
  const p: Plano = { foto: fotosGaleria.get(chaveFoto(alvo, id)) ?? '' };
  for (const s of f.seccoes) for (const c of s.campos) p[c.k] = c.valor;
  return p;
}

export const plano = (w: World, alvo: AlvoEditor, id: string, dia: number) => (alvo === 'jogador' ? planoJogador(w, id, dia) : planoEntidade(w, alvo, id, dia));

/** Campos (planos) que uma edição toca. */
export function camposDe(alvo: AlvoEditor, e: EdicaoJogador | EdicaoPlana): string[] {
  if (alvo !== 'jogador') { const p = e as EdicaoPlana; return [...Object.keys(p.campos ?? {}), ...(p.foto !== undefined ? ['foto'] : [])]; }
  const j = e as EdicaoJogador, out: string[] = [];
  for (const [k, v] of Object.entries(j)) {
    if (k === '_semente' || v === undefined) continue;
    if (k === 'atr' || k === 'ocu' || k === 'fam') for (const s of Object.keys(v as object)) out.push(`${k}.${s}`);
    else out.push(k);
  }
  return out;
}

/** Edição (formato do jogo) que põe estes campos com os valores do plano. */
export function edicaoDePlano(alvo: AlvoEditor, p: Plano, campos: string[]): EdicaoJogador | EdicaoPlana {
  if (alvo !== 'jogador') {
    const e: EdicaoPlana = { campos: {} };
    for (const k of campos) if (k === 'foto') e.foto = String(p.foto ?? ''); else if (k in p) e.campos[k] = p[k];
    return e;
  }
  const e: EdicaoJogador = {};
  const r = e as Record<string, unknown>;
  for (const k of campos) {
    if (!(k in p)) continue;
    const [a, s] = k.split('.');
    if (s !== undefined) ((r[a] ??= {}) as Record<string, number>)[s] = Number(p[k]);
    else r[k] = p[k];
  }
  return e;
}

// ------------------------------------------------------------------ aplicar com histórico

function aplicarBruto(w: World, alvo: AlvoEditor, id: string, e: EdicaoJogador | EdicaoPlana, dia: number) {
  if (alvo === 'jogador') aplicarJogador(w, id, e as EdicaoJogador);
  else aplicarEntidade(w, alvo, id, e as EdicaoPlana, dia);
}

const nomeDe = (p: Plano) => String(p.nome ?? '');

/**
 * Aplica uma edição guardando os originais dos campos tocados pela primeira vez. Devolve as alterações (campo, antes, depois)
 * para o registo. Lança erro sem mudar nada se a edição for inválida.
 */
export function editarComHistorico(w: World, alvo: AlvoEditor, id: string, e: EdicaoJogador | EdicaoPlana, dia: number): { campo: string; antes: string | number; depois: string | number; nome: string }[] {
  const campos = camposDe(alvo, e);
  const antes = plano(w, alvo, id, dia);
  aplicarBruto(w, alvo, id, e, dia);
  const depois = plano(w, alvo, id, dia);
  const k = chave(alvo, id), orig = originais.get(k) ?? {};
  for (const c of campos) if (!(c in orig) && c in antes) orig[c] = antes[c];
  if (Object.keys(orig).length) originais.set(k, orig);
  return campos.filter((c) => antes[c] !== depois[c]).map((c) => ({ campo: c, antes: antes[c] ?? '', depois: depois[c] ?? '', nome: nomeDe(depois) }));
}

/**
 * Repõe os originais: de uns campos, de uma pessoa (campos omitidos) ou de todas (id omitido). Devolve as alterações feitas.
 * Os campos repostos deixam de contar como editados.
 */
export function reporOriginais(w: World, dia: number, alvo?: AlvoEditor, id?: string, campos?: string[]) {
  const feitas: { alvo: AlvoEditor; id: string; campo: string; antes: string | number; depois: string | number; nome: string }[] = [];
  const alvos = alvo && id ? [chave(alvo, id)] : [...originais.keys()].sort();
  for (const k of alvos) {
    const orig = originais.get(k);
    if (!orig) continue;
    const i = k.indexOf(':'), a = k.slice(0, i) as AlvoEditor, pid = k.slice(i + 1);
    const cs = (campos ?? Object.keys(orig)).filter((c) => c in orig);
    if (!cs.length) continue;
    const antes = plano(w, a, pid, dia);
    aplicarBruto(w, a, pid, edicaoDePlano(a, orig, cs), dia);
    const depois = plano(w, a, pid, dia);
    for (const c of cs) { if (antes[c] !== depois[c]) feitas.push({ alvo: a, id: pid, campo: c, antes: antes[c], depois: depois[c], nome: nomeDe(depois) }); delete orig[c]; }
    if (!Object.keys(orig).length) originais.delete(k);
  }
  return feitas;
}

/** Campos editados de uma pessoa ou clube, com o original ao lado (valor da base, para comparar). */
export function editadosDe(alvo: AlvoEditor, id: string): Plano {
  return { ...(originais.get(chave(alvo, id)) ?? {}) };
}

// ------------------------------------------------------------------ camada

/** Tira campos de uma pessoa da camada (repor antes da carreira). Sem campos: tira a pessoa toda. Devolve uma camada nova. */
export function retirarDaCamada(c: CamadaEdicoes, alvo: AlvoEditor, id: string, campos?: string[]): CamadaEdicoes {
  const mapa = { ...((alvo === 'jogador' ? c.jogador : c[alvo]) ?? {}) } as Record<string, EdicaoJogador | EdicaoPlana>;
  const e = mapa[id];
  if (!e) return c;
  if (!campos) delete mapa[id];
  else if (alvo === 'jogador') {
    const n = structuredClone(e) as Record<string, unknown>;
    for (const k of campos) {
      const [a, s] = k.split('.');
      if (s !== undefined) { const m = n[a] as Record<string, number> | undefined; if (m) { delete m[s]; if (!Object.keys(m).length) delete n[a]; } } else delete n[k];
    }
    if (Object.keys(n).filter((k) => k !== '_semente').length) mapa[id] = n as EdicaoJogador; else delete mapa[id];
  } else {
    const n = structuredClone(e) as EdicaoPlana;
    for (const k of campos) if (k === 'foto') delete n.foto; else delete n.campos[k];
    if (Object.keys(n.campos).length || n.foto !== undefined) mapa[id] = n; else delete mapa[id];
  }
  return { ...c, [alvo]: mapa };
}

/** Junta entradas ao registo de alterações (limitado às últimas N). */
export function juntarRegisto(reg: Alteracao[] | undefined, novas: Alteracao[]): Alteracao[] {
  return [...(reg ?? []), ...novas].slice(-EDITOR.registoMaximo);
}

/** Pesquisa no registo (nome, id, campo, valores); mais recentes primeiro. */
export function pesquisarRegisto(reg: Alteracao[], q: string, max = 300): Alteracao[] {
  const t = q.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const ok = (a: Alteracao) => !t || [a.nome, a.id, a.campo, a.alvo, a.quem, String(a.antes).slice(0, 80), String(a.depois).slice(0, 80)].some((x) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().includes(t));
  return [...reg].reverse().filter(ok).slice(0, max);
}

/** Nome legível de um campo plano. */
export function nomeCampo(campo: string): string {
  const [a, s] = campo.split('.');
  if (a === 'atr') return ATRIBUTOS.find((x) => x.id === s)?.nome ?? campo;
  if (a === 'ocu') return `${OCULTOS.find((x) => x.id === s)?.nome ?? s} (oculto)`;
  if (a === 'fam') return `Familiaridade ${s}`;
  return ({ nome: 'Nome', nacionalidade: 'Nacionalidade', nascimento: 'Nascimento', altura_cm: 'Altura (cm)', peso_kg: 'Peso (kg)', pe_esquerdo: 'Pé esquerdo', pe_direito: 'Pé direito', potencial: 'Potencial', posicao: 'Posição', foto: 'Foto' } as Record<string, string>)[campo] ?? campo;
}

// ------------------------------------------------------------------ camada ao montar o mundo e exportação

/** Como `aplicarCamada`, mas guarda os originais (para repor) e devolve os ids em quarentena. */
export function aplicarCamadaComHistorico(w: World, c: CamadaEdicoes | null | undefined, dia: number): string[] {
  const fora: string[] = [];
  for (const [id, e] of Object.entries(c?.jogador ?? {})) {
    if (w.jogadores!.idx(id) === undefined || (e._semente !== undefined && e._semente !== w.sementeDe(w.jogadores!.idx(id)))) { fora.push(id); continue; }
    const { _semente: _s, ...sem } = e;
    editarComHistorico(w, 'jogador', id, sem, dia);
  }
  for (const alvo of ['clube', 'treinador', 'staff'] as const) for (const [id, e] of Object.entries(c?.[alvo] ?? {})) {
    if (!existeEntidade(w, alvo, id, e)) { fora.push(`${alvo}:${id}`); continue; }
    editarComHistorico(w, alvo, id, { campos: e.campos, ...(e.foto !== undefined ? { foto: e.foto } : {}) }, dia);
  }
  return fora;
}

/**
 * Camada com o estado actual das edições (para exportar): os campos editados com o valor de agora, as entradas em quarentena
 * (não se perdem) e o registo de alterações. Pessoas geradas levam a semente. Sem fotos no modo gerado (nunca se aplicam).
 */
export function camadaActual(w: World, dia: number, r: { edicoes?: CamadaEdicoes; alteracoes?: Alteracao[]; quarentenaEdicoes?: CamadaEdicoes } | null): CamadaEdicoes {
  let c = camadaVazia();
  for (const [k, orig] of [...originais.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const i = k.indexOf(':'), alvo = k.slice(0, i) as AlvoEditor, id = k.slice(i + 1);
    const act = plano(w, alvo, id, dia), campos = Object.keys(orig);
    // Modo publicável: só saem rostos da galeria (o vazio só conta quando apaga um rosto da camada de base).
    if (w.fonte !== 'fm27' && !rostoDoCaminho(String(act.foto ?? '')) && !(c[alvo] as Record<string, { foto?: string }> | undefined)?.[id]?.foto) delete act.foto;
    const e = edicaoDePlano(alvo, act, campos.filter((x) => x in act));
    if (alvo === 'jogador') c = fundirJogador(c, id, { ...(e as EdicaoJogador), ...(idReal(id) ? {} : { _semente: w.sementeDe(w.jogadores!.idx(id)) }) });
    else c = fundirPlano(c, alvo, id, { ...(e as EdicaoPlana), ...(entidadeGerada(w, alvo, id) ? { _semente: w.sementeDe() } : {}) });
  }
  // Quarentena: entradas da camada inicial que não se aplicaram e as importadas em carreira.
  for (const fonte of [r?.edicoes, r?.quarentenaEdicoes]) {
    if (!fonte) continue;
    for (const [id, e] of Object.entries(fonte.jogador ?? {})) if (!c.jogador[id] && (w.jogadores!.idx(id) === undefined || (e._semente !== undefined && e._semente !== w.sementeDe(w.jogadores!.idx(id))))) c = fundirJogador(c, id, e);
    for (const alvo of ['treinador', 'staff', 'clube', 'pais'] as const) for (const [id, e] of Object.entries(fonte[alvo] ?? {})) if (!c[alvo]?.[id] && !existeEntidade(w, alvo, id, e)) c = fundirPlano(c, alvo, id, e);
  }
  const reg = [...(r?.edicoes?.registo ?? []), ...(r?.alteracoes ?? [])];
  if (reg.length) c.registo = reg.slice(-EDITOR.registoMaximo);
  return c;
}

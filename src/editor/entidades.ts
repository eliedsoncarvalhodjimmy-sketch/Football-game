// Editor de base de dados, Paragem 2 (Prompt 17; DECISIONS 277): treinador, staff e clube (com infraestruturas, finanças e
// direcção). As edições são planas (chave → valor) e ficam na mesma camada dos jogadores; aqui está a ficha (o que a
// interface desenha) e a aplicação ao mundo. Mudar um nível de infraestrutura define o estado: não cobra obra.
import { F, N_F } from '../economia/adeptos22.ts';
import { FASES_CT, NOME_FASE_CT } from '../config/match2d/ct.ts';
import { comMedia, ctDaFicha } from '../coaches/ct.ts';
import type { Fase } from '../engine/match2d/tipos.ts';
import { G as G23, N23, qualidadePara } from '../economia/infra23.ts';
import { sincronizarNiveis, actualizarNivelEstadio, calibrar23Renda } from '../economia/infra23Motor.ts';
import { BLOCOS, NOME_BLOCO } from '../config/infraestruturas/instalacoes.ts';
import { PROPRIEDADES, RELVADOS } from '../config/infraestruturas/estadio.ts';
import { ATRIBUTOS_FM, CARGOS_DO_GRUPO, DERIVA_DD, DERIVA_STAFF, DERIVA_TREINADOR, GRUPO_DO_CARGO, IFM, type AtributoFM } from '../config/staffOvr.ts';
import { sincDD, sincMembro, sincTreinador, somarAtributoDoJogo } from '../staff/ligacao.ts';
import { grupoDaFuncao, nomeFuncao } from '../staff/quadro.ts';
import type { World } from '../engine/world.ts';
import type { Treinador } from '../coaches/store.ts';
import type { MembroStaff } from '../staff/staff.ts';
import { ATRIBUTOS_TREINADOR, PERFIS } from '../config/treinadores.ts';
import { ESTILOS_IDS, ESTILO_POR_ID, type IdEstilo } from '../config/estilos.ts';
import { CARGOS, NOME_CARGO, type Cargo } from '../config/staff.ts';
import { CARGO_POR_ID, ATRIBUTOS_STAFF, type AtributoStaff } from '../config/cargos.ts';
import { TIPOS_INFRA, INFRA, type TipoInfra } from '../config/infraestruturas.ts';
import { ARQUETIPOS_PRESIDENTE, NOME_ARQ_PRESIDENTE, ATRIBUTOS_DD, type ArquetipoPresidente } from '../config/direccao.ts';
import { N_INFRA, SAUDES } from '../club/store.ts';
import { coresComEscudo } from '../data/escudos.ts';
import { DATA_SOURCE } from '../config/fm27.ts';
import { EDITOR } from '../config/editor.ts';
import { fotosGaleria } from './runtime.ts';
import { fotoAplicavel } from '../players/rostosPacote2.ts';

import type { AlvoEntidade, EdicaoPlana } from './camada.ts';
export type { AlvoEntidade, EdicaoPlana };
export type CamposPlanos = EdicaoPlana['campos'];

export interface CampoFicha {
  k: string; rot: string;
  tipo: 'texto' | 'num' | 'sel' | 'data' | 'cor' | 'dinheiro';
  valor: string | number;
  min?: number; max?: number;
  opcoes?: { v: string; t: string }[];
  /** Pessoa real sem este dado na importação: "a confirmar" até ser editado. */
  aConfirmar?: boolean;
  editado?: boolean;
}
export interface FichaEntidade {
  alvo: AlvoEntidade; id: string; titulo: string; subtitulo: string;
  foto: string | null; fotoRot: string; fonte: 'gerado' | 'fm27';
  seccoes: { titulo: string; nota?: string; campos: CampoFicha[] }[];
  leitura: [string, string][];
  real: boolean;
}

const DIA_MS = 86400000;
const isoDe = (dia: number) => new Date(dia * DIA_MS).toISOString().slice(0, 10);
const diaDe = (iso: string) => Math.round(new Date(`${iso}T00:00:00Z`).getTime() / DIA_MS);
/** Data de nascimento a partir da idade (meio do ano de nascimento). */
const nascDeIdade = (idade: number, dia: number) => isoDe(Math.round(dia - (idade + 0.5) * 365.25));
const idadeDe = (iso: string, dia: number) => Math.floor((dia - diaDe(iso)) / 365.25);
const L = EDITOR.limitesEntidade;

// ------------------------------------------------------------------------------------------------ procurar

export function acharTreinador(w: World, id: string): Treinador | undefined {
  for (const t of w.motor?.treinadores ?? []) if (t?.id === id) return t;
  return w.economia?.mercadoT.livres.find((t) => t.id === id);
}
export function acharStaff(w: World, id: string): MembroStaff | undefined {
  const sm = w.economia?.staff;
  if (!sm) return undefined;
  for (const ms of sm.porClube) for (const m of ms ?? []) if (m.id === id) return m;
  return sm.livres.find((m) => m.id === id);
}
/** Pessoa do quadro alargado com a forma de um membro do staff (cópia: quem edita volta a escrever nas listas). */
function doQuadro(w: World, i: number): MembroStaff | undefined {
  if (i < 0) return undefined;
  const p = w.quadro.pessoa(i);
  return { id: p.id, nome: p.nome, cargo: CARGOS_DO_GRUPO[grupoDaFuncao(p.funcao)]?.[0] ?? 'coach', nivel: 10, atributos: {}, salario: p.salario, contratoFim: p.fim, clube: p.clube, idade: p.idade, pais: p.pais, origem: p.real ? 'real' : 'gerado' };
}
const acharClube = (w: World, id: string) => w.clubes.findIndex((c) => c.id === id);

/** Pessoa real (FM27 ou introduzida à mão nos CSV): o id identifica-a em qualquer semente. */
export const pessoaReal = (o: { origem: string }) => o.origem === 'real' || o.origem === 'manual';
/** Chave das fotos de pessoas e escudos no mapa da galeria (distinta dos ids dos jogadores). */
export const chaveFoto = (alvo: AlvoEntidade, id: string) => `${alvo}:${id}`;

// ------------------------------------------------------------------------------------------------ ficha

const pct = (n: number) => Math.round(n);
const nomeClube = (w: World, c: number) => (c >= 0 && w.clubes[c] ? w.clubes[c].nome : 'Sem clube');
const opcoesPaises = (w: World) => [...new Set([...(w.jogadores?.paises ?? []), ...w.clubes.map((c) => c.pais)].filter(Boolean))].sort().map((p) => ({ v: p, t: p }));
const opcoesEstilos = () => ESTILOS_IDS.map((e) => ({ v: e, t: ESTILO_POR_ID[e].nome }));

function marcar(campos: CampoFicha[], ed: EdicaoPlana | undefined, confirmados: string[] | undefined, real: boolean): CampoFicha[] {
  for (const c of campos) {
    if (ed && c.k in ed.campos) { c.valor = ed.campos[c.k]; c.editado = true; }
    if (real && confirmados && !confirmados.includes(c.k) && !c.editado) c.aConfirmar = true;
  }
  return campos;
}

/** Prompt 30: OVR, POT e os 22 atributos do FM (1–20) de treinadores, staff e directores. `pre`: prefixo dos campos. */
function camposFicha(w: World, id: string, pre = ''): { valores: CampoFicha[]; atributos: CampoFicha[] } {
  const F = w.fichas, i = F.linha(id);
  if (i < 0) return { valores: [], atributos: [] };
  return {
    valores: [
      { k: `${pre}ovr`, rot: 'OVR (1–100)', tipo: 'num', valor: F.ovr[i], min: 1, max: 100 },
      { k: `${pre}pot`, rot: 'Potencial (1–100)', tipo: 'num', valor: F.pot[i], min: 1, max: 100 },
    ],
    atributos: ATRIBUTOS_FM.map((a): CampoFicha => ({ k: `${pre}fm:${a.id}`, rot: a.nome, tipo: 'num', valor: F.a(i, a.id), min: 1, max: 20 })),
  };
}
const NOME_ATR_FM: Record<string, string> = Object.fromEntries(ATRIBUTOS_FM.map((a) => [a.id, a.nome]));
const NOTA_FICHA = 'Mudar atributos recalcula o OVR. Mudar o OVR acerta o ajuste pessoal, não os atributos. O potencial nunca fica abaixo do OVR.';
/** Lê os campos da ficha (null se `k` não é um deles). */
interface EdicaoFicha { atr: Partial<Record<AtributoFM, number>>; ovr?: number; pot?: number; jogo: [string, number][] }
const edicaoVazia = (): EdicaoFicha => ({ atr: {}, jogo: [] });
function lerCampoFicha(e: EdicaoFicha, k: string, v: string | number): boolean {
  if (k === 'ovr') e.ovr = Math.round(num(v, 'OVR', 1, 100));
  else if (k === 'pot') e.pot = Math.round(num(v, 'Potencial', 1, 100));
  else if (k.startsWith('fm:') && k.slice(3) in IFM) e.atr[k.slice(3) as AtributoFM] = Math.round(num(v, NOME_ATR_FM[k.slice(3)], 1, 20));
  else return false;
  return true;
}
function gravarFicha(w: World, id: string, e: EdicaoFicha, mapa: Partial<Record<string, AtributoFM[]>>, antes: Partial<Record<string, number>>) {
  const i = w.fichas.linha(id);
  if (i < 0) return;
  if (e.ovr !== undefined && e.pot !== undefined && e.ovr > e.pot) throw new Error('O OVR não pode passar do potencial.');
  // Edições antigas (atributos do jogo): passam para os do FM que lhes dão origem.
  for (const [a, v] of e.jogo) somarAtributoDoJogo(w, i, mapa[a], antes[a] ?? 10, v);
  if (Object.keys(e.atr).length || e.ovr !== undefined || e.pot !== undefined) w.fichas.editar(i, { atr: e.atr, ovr: e.ovr, pot: e.pot });
}

export function fichaTreinador(w: World, id: string, dia: number, ed?: EdicaoPlana): FichaEntidade {
  const t = acharTreinador(w, id);
  if (!t) throw new Error(`Treinador desconhecido: ${id}.`);
  const real = pessoaReal(t);
  const dados: CampoFicha[] = [
    { k: 'nome', rot: 'Nome', tipo: 'texto', valor: t.nome },
    { k: 'pais', rot: 'Nacionalidade', tipo: 'sel', valor: t.pais, opcoes: opcoesPaises(w) },
    { k: 'nascimento', rot: 'Data de nascimento', tipo: 'data', valor: nascDeIdade(t.idade ?? 50, dia) },
    { k: 'perfil', rot: 'Estilo táctico preferido', tipo: 'sel', valor: t.perfil, opcoes: opcoesEstilos() },
    { k: 'reputacao', rot: 'Reputação (1–100)', tipo: 'num', valor: pct(t.reputacao ?? 50), min: 1, max: 100 },
  ];
  const fx = camposFicha(w, id);
  const contrato: CampoFicha[] = [
    { k: 'salario', rot: 'Salário anual (€)', tipo: 'dinheiro', valor: Math.round(t.contratoReal?.salario ?? t.salario ?? 0), min: 0, max: L.dinheiro },
    { k: 'contratoFim', rot: 'Contrato até', tipo: 'data', valor: isoDe(t.contratoReal?.fim ?? t.contratoFim ?? dia + 730) },
  ];
  const conf = t.confirmados;
  return {
    alvo: 'treinador', id, titulo: t.nome, subtitulo: `Treinador · ${nomeClube(w, t.clube)}`, real, fonte: w.fonte,
    foto: fotosGaleria.get(chaveFoto('treinador', id)) ?? null, fotoRot: 'Foto',
    seccoes: [
      { titulo: 'Dados', campos: marcar(dados, ed, conf, real) },
      { titulo: 'OVR e potencial', nota: NOTA_FICHA, campos: marcar(fx.valores, ed, undefined, real) },
      { titulo: 'Atributos (1–20)', campos: marcar(fx.atributos, ed, undefined, real) },
      { titulo: 'Conhecimento táctico por fase (1–20)', nota: 'Sai dos atributos e do estilo. O que editares aqui ganha sempre.', campos: marcar(FASES_CT.map((f): CampoFicha => ({ k: `ct:${f}`, rot: NOME_FASE_CT[f], tipo: 'num', valor: ctDaFicha(w, t)[f], min: 1, max: 20 })), ed, undefined, real) },
      { titulo: 'Contrato', nota: 'O clube muda-se pelo mercado de treinadores, não no editor.', campos: marcar(contrato, ed, conf, real) },
    ],
    leitura: [['Clube', nomeClube(w, t.clube)], ['Origem', real ? 'Real (FM27)' : 'Gerado pelo jogo'], ['Estado', t.estado ?? 'empregado']],
  };
}

export function fichaStaff(w: World, id: string, dia: number, ed?: EdicaoPlana): FichaEntidade {
  const qi = acharStaff(w, id) ? -1 : w.quadro.indice(id), m = acharStaff(w, id) ?? doQuadro(w, qi);
  if (!m) throw new Error(`Membro do staff desconhecido: ${id}.`);
  const real = pessoaReal(m);
  const cargo = CARGO_POR_ID[m.cargo], funcao = qi >= 0 ? nomeFuncao(w.quadro.funcao[qi]) : NOME_CARGO[m.cargo];
  const dados: CampoFicha[] = [
    { k: 'nome', rot: 'Nome', tipo: 'texto', valor: m.nome },
    { k: 'pais', rot: 'Nacionalidade', tipo: 'sel', valor: m.pais ?? (m.clube >= 0 ? w.clubes[m.clube].pais : ''), opcoes: opcoesPaises(w) },
    { k: 'nascimento', rot: 'Data de nascimento', tipo: 'data', valor: nascDeIdade(m.idade, dia) },
    ...(qi >= 0 ? [] : [{ k: 'cargo', rot: 'Função', tipo: 'sel' as const, valor: m.cargo, opcoes: CARGOS.map((c) => ({ v: c, t: NOME_CARGO[c] })) }]),
  ];
  if (qi < 0 && cargo.atributos.includes('estilo')) dados.push({ k: 'estilo', rot: 'Estilo táctico preferido', tipo: 'sel', valor: m.estilo?.estilo ?? 'tiki_taka', opcoes: opcoesEstilos() });
  const fx = camposFicha(w, id);
  // Só os que não saem dos 22 (contactos e prudência do director financeiro).
  const atr: CampoFicha[] = cargo.atributos.filter((a) => a !== 'estilo' && !DERIVA_STAFF[a]).map((a) => ({ k: `atr:${a}`, rot: ATRIBUTOS_STAFF[a].split(' (')[0], tipo: 'num', valor: m.atributos[a] ?? m.nivel, min: 1, max: 20 }));
  const contrato: CampoFicha[] = [
    { k: 'salario', rot: 'Salário anual (€)', tipo: 'dinheiro', valor: Math.round(m.salario), min: 0, max: L.dinheiro },
    { k: 'contratoFim', rot: 'Contrato até', tipo: 'data', valor: isoDe(m.contratoFim) },
  ];
  const conf = m.confirmados;
  return {
    alvo: 'staff', id, titulo: m.nome, subtitulo: `${funcao} · ${nomeClube(w, m.clube)}`, real, fonte: w.fonte,
    foto: fotosGaleria.get(chaveFoto('staff', id)) ?? null, fotoRot: 'Foto',
    seccoes: [
      { titulo: 'Dados', nota: 'Ao mudar a função, o OVR é recalculado com os pesos da função nova e a aptidão dele para ela.', campos: marcar(dados, ed, conf, real) },
      { titulo: 'OVR e potencial', nota: NOTA_FICHA, campos: marcar(fx.valores, ed, undefined, real) },
      { titulo: 'Atributos (1–20)', campos: marcar([...fx.atributos, ...atr], ed, undefined, real) },
      { titulo: 'Contrato', nota: 'O clube muda-se pelo mercado de staff, não no editor.', campos: marcar(contrato, ed, conf, real) },
    ],
    leitura: [['Clube', nomeClube(w, m.clube)], ['Origem', real ? 'Real (FM27)' : 'Gerado pelo jogo']],
  };
}

export function fichaClube(w: World, id: string, _dia: number, ed?: EdicaoPlana): FichaEntidade {
  const c = acharClube(w, id);
  if (c < 0) throw new Error(`Clube desconhecido: ${id}.`);
  const k = w.clubes[c], e = w.economia, s = e?.clubes;
  const dados: CampoFicha[] = [
    { k: 'nome', rot: 'Nome', tipo: 'texto', valor: k.nome },
    { k: 'nome_curto', rot: 'Nome curto', tipo: 'texto', valor: k.nome_curto },
    { k: 'cor1', rot: 'Cor principal', tipo: 'cor', valor: k.cores[0] },
    { k: 'cor2', rot: 'Cor secundária', tipo: 'cor', valor: k.cores[1] },
    { k: 'reputacao', rot: 'Reputação (1–100)', tipo: 'num', valor: pct(w.reputacao[c]), min: 1, max: 100 },
    ...(w.economia?.ia?.estilo?.[c] ? [{ k: 'filosofia', rot: 'Filosofia de jogo', tipo: 'sel', valor: w.economia.ia.estilo[c], opcoes: opcoesEstilos() } as CampoFicha] : []),
  ];
  const estadio: CampoFicha[] = [
    { k: 'estadio', rot: 'Nome do estádio', tipo: 'texto', valor: k.estadio },
    { k: 'capacidade', rot: 'Capacidade (lugares)', tipo: 'num', valor: s ? s.capacidade[c] : k.capacidade, min: 0, max: L.capacidade },
    ...(s ? [{ k: 'tecto_lugares_anuais', rot: 'Máximo de bilhetes de época (0 = 80% da lotação)', tipo: 'num', valor: Math.round(s.p22[c * N_F + F.TECTO]), min: 0, max: L.capacidade } as CampoFicha] : []),
  ];
  const seccoes: FichaEntidade['seccoes'] = [{ titulo: 'Dados', nota: 'O escudo genérico segue as cores e o nome.', campos: marcar(dados, ed, undefined, false) }, { titulo: 'Estádio', campos: marcar(estadio, ed, undefined, false) }];
  if (s && e) {
    // Prompt 23: o nível do estádio e das instalações é derivado; editam-se a ficha do estádio, a Qualidade e a Condição de
    // cada bloco e a Qualidade do Departamento de Scouting.
    const x = s.p23, o = c * N23;
    const infra: CampoFicha[] = [
      { k: 'est:ano_construcao', rot: 'Estádio: ano de construção', tipo: 'num', valor: x[o + G23.ANO_CONS], min: 1850, max: 2100 },
      { k: 'est:ano_ultima_reforma', rot: 'Estádio: ano da última reforma (0 = nenhuma)', tipo: 'num', valor: x[o + G23.ANO_REF], min: 0, max: 2100 },
      { k: 'est:estado', rot: 'Estádio: estado (0–100)', tipo: 'num', valor: Math.round(x[o + G23.ESTADO]), min: 0, max: 100 },
      { k: 'est:propriedade', rot: `Estádio: propriedade (${PROPRIEDADES.join(', ')})`, tipo: 'texto', valor: PROPRIEDADES[x[o + G23.PROP]] },
      { k: 'est:naming', rot: 'Estádio: naming rights (€/ano)', tipo: 'dinheiro', valor: Math.round(x[o + G23.NAMING]), min: 0, max: 100_000_000 },
      { k: 'est:categoria_uefa', rot: 'Estádio: categoria UEFA (1–4)', tipo: 'num', valor: x[o + G23.UEFA], min: 1, max: 4 },
      { k: 'est:pista', rot: 'Estádio: pista de atletismo (0/1)', tipo: 'num', valor: x[o + G23.PISTA], min: 0, max: 1 },
      { k: 'est:relvado', rot: `Estádio: relvado (${RELVADOS.join(', ')})`, tipo: 'texto', valor: RELVADOS[x[o + G23.RELVADO]] },
      ...BLOCOS.flatMap((b, i) => [
        { k: `q:${b}`, rot: `${NOME_BLOCO[b]}: qualidade (1–10)`, tipo: 'num' as const, valor: x[o + G23.Q + i], min: 1, max: 10 },
        { k: `c:${b}`, rot: `${NOME_BLOCO[b]}: condição (0–100)`, tipo: 'num' as const, valor: Math.round(x[o + G23.C + i]), min: 0, max: 100 },
      ]),
      { k: 'infra:recrutamento', rot: 'Departamento de Scouting (qualidade 1–10)', tipo: 'num', valor: s.infra[c * N_INFRA + TIPOS_INFRA.indexOf('recrutamento')], min: 1, max: 10 },
    ];
    const fin: CampoFicha[] = [
      { k: 'orcTransferencias', rot: 'Orçamento de mercado (€)', tipo: 'dinheiro', valor: Math.round(s.orcTransferencias[c]), min: 0, max: L.dinheiro },
      { k: 'orcSalarios', rot: 'Orçamento salarial (€/época)', tipo: 'dinheiro', valor: Math.round(s.orcSalarios[c]), min: 0, max: L.dinheiro },
      { k: 'caixa', rot: 'Caixa (€)', tipo: 'dinheiro', valor: Math.round(s.caixaReal(c)), min: -L.dinheiro, max: L.dinheiro },
      { k: 'divida:banco', rot: 'Dívida à banca (€)', tipo: 'dinheiro', valor: Math.round(s.dividaBanco[c]), min: 0, max: L.dinheiro },
      { k: 'divida:dono', rot: 'Dívida ao dono (€)', tipo: 'dinheiro', valor: Math.round(s.dividaDono[c]), min: 0, max: L.dinheiro },
      { k: 'divida:outros', rot: 'Dívida a outros credores (€)', tipo: 'dinheiro', valor: Math.round(s.dividaOutros[c]), min: 0, max: L.dinheiro },
    ];
    seccoes.push({ titulo: 'Infraestruturas', nota: 'Mudar a ficha, a qualidade ou a condição define o estado; não cobra obra. Os níveis 1–10 do estádio e das instalações são derivados. Instalações corporativas: não existem no jogo.', campos: marcar(infra, ed, undefined, false) });
    seccoes.push({ titulo: 'Finanças', nota: 'A dívida segue os contratos do Prompt 12: a mais abre ou reforça um contrato do credor; a menos reduz todos os contratos na mesma proporção.', campos: marcar(fin, ed, undefined, false) });
    const p = e.direccao.presidente(c), d = e.direccao.dd(c);
    if (p) {
      const pc: CampoFicha[] = [
        { k: 'pres:nome', rot: 'Presidente: nome', tipo: 'texto', valor: p.nome },
        { k: 'pres:idade', rot: 'Presidente: idade', tipo: 'num', valor: p.idade, min: 18, max: 100 },
        { k: 'pres:pais', rot: 'Presidente: nacionalidade', tipo: 'sel', valor: p.pais, opcoes: opcoesPaises(w) },
        { k: 'pres:reputacao', rot: 'Presidente: reputação (1–100)', tipo: 'num', valor: pct(p.reputacao), min: 1, max: 100 },
      ];
      if (p.arquetipo) pc.push({ k: 'pres:arquetipo', rot: 'Presidente: arquétipo', tipo: 'sel', valor: p.arquetipo, opcoes: ARQUETIPOS_PRESIDENTE.map((a) => ({ v: a, t: NOME_ARQ_PRESIDENTE[a] })) });
      seccoes.push({ titulo: 'Presidente', campos: marcar(pc, ed, undefined, false) });
    }
    if (d) {
      const dc: CampoFicha[] = [
        { k: 'dd:nome', rot: 'Director desportivo: nome', tipo: 'texto', valor: d.nome },
        { k: 'dd:idade', rot: 'Director desportivo: idade', tipo: 'num', valor: d.idade, min: 18, max: 100 },
        { k: 'dd:pais', rot: 'Director desportivo: nacionalidade', tipo: 'sel', valor: d.pais, opcoes: opcoesPaises(w) },
        { k: 'dd:reputacao', rot: 'Director desportivo: reputação (1–100)', tipo: 'num', valor: pct(d.reputacao), min: 0, max: 100 },
        ...camposFicha(w, d.id, 'dd:').valores, ...camposFicha(w, d.id, 'dd:').atributos,
      ];
      seccoes.push({ titulo: 'Director desportivo', campos: marcar(dc, ed, undefined, false) });
    }
  }
  const lg = w.liga[c];
  return {
    alvo: 'clube', id, titulo: k.nome, subtitulo: `Clube · ${lg >= 0 ? w.ligas[lg].regras.nome : 'sem liga'}`, real: k.origem === 'real', fonte: w.fonte,
    foto: fotosGaleria.get(chaveFoto('clube', id)) ?? null, fotoRot: 'Escudo',
    seccoes,
    leitura: s ? [['Saúde financeira', SAUDES[s.saude[c]] ?? '—'], ['Dívida total', `${Math.round((s.dividaBanco[c] + s.dividaDono[c] + s.dividaOutros[c] + s.dividaParcelas[c]) / 1e5) / 10} M€`.replace('.', ',')]] : [],
  };
}

/** Prompt 24 §2: juventude por país — cultura, qualidade juvenil, coorte e os pesos da diáspora (destino = este país).
 *  Repor: escrever o valor do ficheiro (mostrado no rótulo) apaga a edição. */
const MAX_DIASPORA_EDITOR = 10;
export function fichaPais(w: World, id: string, _dia: number, ed?: EdicaoPlana): FichaEntidade {
  const juv = w.academia?.juventude;
  const p = juv?.tabela().get(id), b = juv?.tabelaBase().get(id);
  if (!juv || !p || !b) throw new Error(`País desconhecido: ${id}.`);
  const dia = [...(juv.diaspora().get(id) ?? new Map<string, number>())].sort((x, y) => y[1] - x[1]).slice(0, MAX_DIASPORA_EDITOR);
  const db = juv.diasporaBase().get(id);
  const campos: CampoFicha[] = [
    { k: 'cultura', rot: `Cultura de futebol (1–10; ficheiro ${b.cultura})`, tipo: 'num', valor: p.cultura, min: 1, max: 10 },
    { k: 'qualidade', rot: `Qualidade juvenil (0–100; ficheiro ${b.qualidade})`, tipo: 'num', valor: p.qualidade, min: 0, max: 100 },
    { k: 'coorte', rot: `Coorte anual de rapazes de 16 anos (ficheiro ${b.coorte.toLocaleString('pt-PT')})`, tipo: 'num', valor: p.coorte, min: 0, max: 20_000_000 },
  ];
  const diasp: CampoFicha[] = dia.map(([o, v]) => ({ k: `diaspora:${o}`, rot: `${juv.tabela().get(o)?.nome ?? o} (0–100; ficheiro ${db?.get(o) ?? 0})`, tipo: 'num' as const, valor: v, min: 0, max: 100 }));
  const ult = juv.historico.get(id)?.at(-1);
  return {
    alvo: 'pais', id, titulo: p.nome, subtitulo: `País · ${p.conf}${p.gerado ? ' · linha gerada (não está no índice)' : ''}`, real: false, fonte: w.fonte,
    foto: null, fotoRot: '',
    seccoes: [
      { titulo: 'Juventude', nota: 'Bolsa de futebolistas de 16 anos = coorte × 0,08% × cultura². Para repor, escreve o valor do ficheiro.', campos: marcar(campos, ed, undefined, false) },
      { titulo: 'Diáspora (origens dos jovens formados aqui)', nota: 'Pesos relativos das origens (as 10 maiores). Para repor, escreve o valor do ficheiro.', campos: marcar(diasp, ed, undefined, false) },
    ],
    leitura: [['Bolsa de 16 anos', p.bolsa.toLocaleString('pt-PT')], ['Confiança dos índices', p.confianca], ...(ult ? [['Última classe', `${ult.ano}: ${ult.n} jovens, PA médio ${Math.round(ult.media)} (${ult.rotulo})`] as [string, string]] : [])],
  };
}

export function aplicarPais(w: World, id: string, e: EdicaoPlana) {
  const juv = w.academia?.juventude, b = juv?.tabelaBase().get(id);
  if (!juv || !b) throw new Error(`País desconhecido: ${id}.`);
  const db = juv.diasporaBase().get(id), acoes: (() => void)[] = [];
  for (const [ch, v] of Object.entries(e.campos)) {
    if (ch === 'cultura' || ch === 'qualidade' || ch === 'coorte') {
      const [a, z] = ch === 'cultura' ? [1, 10] : ch === 'qualidade' ? [0, 100] : [0, 20_000_000];
      const n = num(v, ch, a, z), igual = n === b[ch];
      acoes.push(() => {
        const actual = { ...juv.edicoesPais.get(id) };
        if (igual) delete actual[ch]; else actual[ch] = n;
        juv.editarPais(id, null);
        if (Object.keys(actual).length) juv.editarPais(id, actual);
      });
    } else if (ch.startsWith('diaspora:')) {
      const o = ch.slice(9), n = num(v, `Diáspora ${o}`, 0, 100);
      acoes.push(() => juv.editarDiaspora(id, o, n === (db?.get(o) ?? 0) ? null : n));
    } else desconhecido(ch);
  }
  for (const f of acoes) f();
}

export function fichaEntidade(w: World, alvo: AlvoEntidade, id: string, dia: number, ed?: EdicaoPlana): FichaEntidade {
  return alvo === 'treinador' ? fichaTreinador(w, id, dia, ed) : alvo === 'staff' ? fichaStaff(w, id, dia, ed) : alvo === 'pais' ? fichaPais(w, id, dia, ed) : fichaClube(w, id, dia, ed);
}

// ------------------------------------------------------------------------------------------------ aplicar

const num = (v: string | number, k: string, min: number, max: number) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(`${k}: valor fora de ${min}–${max}.`);
  return n;
};
const txt = (v: string | number, k: string) => { const t = String(v).trim(); if (!t) throw new Error(`${k}: não pode ficar vazio.`); return t.slice(0, 60); };
const data = (v: string | number, k: string) => { const t = String(v); if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) throw new Error(`${k}: data inválida (aaaa-mm-dd).`); return t; };
const cor = (v: string | number, k: string) => { const t = String(v).trim(); if (!/^#[0-9a-f]{6}$/i.test(t)) throw new Error(`${k}: cor inválida (#rrggbb).`); return t; };
const desconhecido = (k: string): never => { throw new Error(`Campo desconhecido: ${k}.`); };

function aplicarFoto(w: World, alvo: AlvoEntidade, id: string, foto: string | undefined) {
  if (foto === undefined || !fotoAplicavel(w.fonte, foto)) return;
  if (foto) fotosGaleria.set(chaveFoto(alvo, id), foto); else fotosGaleria.delete(chaveFoto(alvo, id));
}

export function aplicarTreinador(w: World, id: string, e: EdicaoPlana, dia: number) {
  const t = acharTreinador(w, id);
  if (!t) throw new Error(`Treinador desconhecido: ${id}.`);
  // Validar tudo antes de mudar (uma edição inválida não muda nada).
  const novo: Partial<Treinador> = {}, fx = edicaoVazia();
  const ct: Partial<Record<Fase, number>> = {};
  for (const [k, v] of Object.entries(e.campos)) {
    if (k === 'nome') novo.nome = txt(v, 'Nome');
    else if (k === 'pais') novo.pais = txt(v, 'Nacionalidade');
    else if (k === 'nascimento') novo.idade = idadeDe(data(v, 'Data de nascimento'), dia);
    else if (k === 'perfil') { if (!(ESTILOS_IDS as readonly string[]).includes(String(v))) throw new Error('Estilo desconhecido.'); novo.perfil = String(v); }
    else if (k === 'reputacao') novo.reputacao = num(v, 'Reputação', 1, 100);
    else if (k === 'salario') novo.salario = num(v, 'Salário', 0, L.dinheiro);
    else if (k === 'contratoFim') novo.contratoFim = diaDe(data(v, 'Contrato'));
    else if (k.startsWith('ct:') && (FASES_CT as string[]).includes(k.slice(3))) ct[k.slice(3) as Fase] = Math.round(num(v, 'Conhecimento táctico', 1, 20));
    else if (k.startsWith('atr:') && (ATRIBUTOS_TREINADOR as readonly string[]).includes(k.slice(4))) fx.jogo.push([k.slice(4), Math.round(num(v, k.slice(4), 1, 20))]);
    else if (!lerCampoFicha(fx, k, v)) desconhecido(k);
  }
  if (novo.perfil && novo.perfil !== t.perfil) {
    // O estilo traz as formações, instruções e papéis desse estilo (como num treinador gerado com ele).
    const p = PERFIS.find((x) => x.id === novo.perfil)!;
    Object.assign(novo, { formacoes: [...p.formacoes], instrucoes: { ...p.instrucoes }, papeis: { ...p.papeis } });
  }
  // «Conhecimento táctico» editado directamente (edições antigas): são os 7 valores por fase editados à mão, com esta média.
  const tactica = fx.jogo.find(([a]) => a === 'tactica')?.[1];
  fx.jogo = fx.jogo.filter(([a]) => a !== 'tactica');
  gravarFicha(w, id, fx, DERIVA_TREINADOR, { ...t.atributos });
  Object.assign(t, novo);
  if (tactica !== undefined) Object.assign(ct, { ...comMedia(ctDaFicha(w, { ...t, ct: undefined }), tactica), ...ct });
  // Só ficam guardadas as fases editadas à mão; as outras continuam a sair da ficha.
  if (Object.keys(ct).length) t.ct = { ...t.ct, ...ct };
  sincTreinador(w, t);
  // O contrato editado é o do treinador: o "contrato real" da importação deixa de o substituir.
  if (t.contratoReal && ('salario' in e.campos || 'contratoFim' in e.campos)) {
    if ('salario' in e.campos) delete t.contratoReal.salario;
    if ('contratoFim' in e.campos) delete t.contratoReal.fim;
  }
  aplicarFoto(w, 'treinador', id, e.foto);
  w.motor?.cache.limpar();
}

export function aplicarStaff(w: World, id: string, e: EdicaoPlana, dia: number) {
  const qi = acharStaff(w, id) ? -1 : w.quadro.indice(id), m = acharStaff(w, id) ?? doQuadro(w, qi);
  if (!m) throw new Error(`Membro do staff desconhecido: ${id}.`);
  let cargo = m.cargo;
  if ('cargo' in e.campos) { if (!(CARGOS as readonly string[]).includes(String(e.campos.cargo))) throw new Error('Função desconhecida.'); cargo = e.campos.cargo as Cargo; }
  const defs = CARGO_POR_ID[cargo].atributos;
  const novo: Partial<MembroStaff> = {}, fx = edicaoVazia();
  const atr: Partial<Record<AtributoStaff, number>> = {};
  for (const a of defs) if (a !== 'estilo') atr[a] = m.atributos[a] ?? m.nivel;
  for (const [k, v] of Object.entries(e.campos)) {
    if (k === 'nome') novo.nome = txt(v, 'Nome');
    else if (k === 'pais') novo.pais = txt(v, 'Nacionalidade');
    else if (k === 'nascimento') novo.idade = idadeDe(data(v, 'Data de nascimento'), dia);
    else if (k === 'cargo') continue;
    else if (k === 'estilo') { if (!(ESTILOS_IDS as readonly string[]).includes(String(v))) throw new Error('Estilo desconhecido.'); const s = String(v) as IdEstilo; novo.estilo = { estilo: s, esquema: m.estilo?.estilo === s ? m.estilo.esquema : ESTILO_POR_ID[s].esquemas[0] }; }
    else if (k === 'salario') novo.salario = num(v, 'Salário', 0, L.dinheiro);
    else if (k === 'contratoFim') novo.contratoFim = diaDe(data(v, 'Contrato'));
    else if (k.startsWith('atr:') && k.slice(4) in ATRIBUTOS_STAFF) { const a = k.slice(4) as AtributoStaff; const n = Math.round(num(v, a, 1, 20)); if (DERIVA_STAFF[a]) fx.jogo.push([a, n]); else if (defs.includes(a)) atr[a] = n; }
    else if (!lerCampoFicha(fx, k, v)) desconhecido(k);
  }
  if (w.fichas.linha(id) >= 0) w.fichas.mudarGrupo(w.fichas.linha(id), qi >= 0 ? grupoDaFuncao(w.quadro.funcao[qi]) : GRUPO_DO_CARGO[cargo]);
  gravarFicha(w, id, fx, DERIVA_STAFF, { ...m.atributos });
  Object.assign(m, novo);
  if (qi >= 0) {
    const q = w.quadro;
    q.nomes[qi] = m.nome; q.paises[qi] = m.pais ?? ''; q.idade[qi] = m.idade; q.salario[qi] = m.salario; q.fim[qi] = m.contratoFim;
  } else {
    m.cargo = cargo;
    m.atributos = atr;
    if (defs.includes('estilo') && !m.estilo) m.estilo = { estilo: 'tiki_taka', esquema: ESTILO_POR_ID.tiki_taka.esquemas[0] };
    sincMembro(w, m);
  }
  aplicarFoto(w, 'staff', id, e.foto);
  w.motor?.cache.limpar();
}

export function aplicarClube(w: World, id: string, e: EdicaoPlana, dia: number) {
  const c = acharClube(w, id);
  if (c < 0) throw new Error(`Clube desconhecido: ${id}.`);
  const k = w.clubes[c], eco = w.economia, s = eco?.clubes;
  const p = eco?.direccao.presidente(c), d = eco?.direccao.dd(c);
  // 1) validar tudo; 2) aplicar.
  const acoes: (() => void)[] = [];
  const fxDD = edicaoVazia();
  let cores: [string, string] | null = null, dividas = false;
  for (const [ch, v] of Object.entries(e.campos)) {
    if (ch === 'nome') { const t = txt(v, 'Nome'); acoes.push(() => { k.nome = t; }); }
    else if (ch === 'nome_curto') { const t = txt(v, 'Nome curto').slice(0, 12); acoes.push(() => { k.nome_curto = t; }); }
    else if (ch === 'cor1' || ch === 'cor2') { const t = cor(v, ch === 'cor1' ? 'Cor principal' : 'Cor secundária'); cores ??= [k.cores[0], k.cores[1]]; cores[ch === 'cor1' ? 0 : 1] = t; }
    else if (ch === 'reputacao') { const n = num(v, 'Reputação', 1, 100); acoes.push(() => { w.reputacao[c] = n; k.reputacao = n; k.patrimonio = n; }); }
    else if (ch === 'filosofia') { if (!(ESTILOS_IDS as readonly string[]).includes(String(v)) || !eco?.ia) throw new Error('Estilo desconhecido.'); acoes.push(() => { eco!.ia.mudarEstilo(c, String(v), dia, 'editor'); }); }
    else if (ch === 'estadio') { const t = txt(v, 'Estádio'); acoes.push(() => { k.estadio = t; }); }
    else if (ch === 'capacidade') { const n = Math.round(num(v, 'Capacidade', 0, L.capacidade)); acoes.push(() => { k.capacidade = n; if (s) s.capacidade[c] = n; }); }
    else if (!s || !eco) desconhecido(ch);
    else if (ch === 'tecto_lugares_anuais') { const n = Math.round(num(v, 'Máximo de bilhetes de época', 0, L.capacidade)); acoes.push(() => { s.p22[c * N_F + F.TECTO] = n; }); }
    else if (ch === 'infra:estadio') throw new Error('O nível do estádio é derivado da ficha (Prompt 23): edita o estado, a capacidade ou a categoria.');
    else if (ch.startsWith('infra:') && (TIPOS_INFRA as readonly string[]).includes(ch.slice(6))) {
      // Treino/médico/academia pelo nível antigo: a Qualidade dos dois blocos que dá esse nível com a condição actual.
      const t = ch.slice(6) as TipoInfra, n = Math.round(num(v, INFRA[t].nome, 1, 10)), i = c * N_INFRA + TIPOS_INFRA.indexOf(t);
      acoes.push(() => {
        if (t === 'recrutamento') { s.infra[i] = n; return; }
        const bs = t === 'treino' ? [0, 1] : t === 'medico' ? [2, 3] : [4, 5];
        for (const b of bs) s.p23[c * N23 + G23.Q + b] = qualidadePara(n, s.p23[c * N23 + G23.C + b]);
        sincronizarNiveis(eco, c);
      });
    }
    else if (ch.startsWith('q:') || ch.startsWith('c:')) {
      const b = BLOCOS.indexOf(ch.slice(2) as (typeof BLOCOS)[number]);
      if (b < 0) desconhecido(ch);
      const q = ch[0] === 'q', n = Math.round(num(v, NOME_BLOCO[BLOCOS[b]], q ? 1 : 0, q ? 10 : 100));
      acoes.push(() => { s.p23[c * N23 + (q ? G23.Q : G23.C) + b] = n; sincronizarNiveis(eco, c); });
    }
    else if (ch.startsWith('est:')) {
      const campo = ch.slice(4), x = s.p23, o = c * N23;
      const idx: Record<string, [number, number, number]> = { ano_construcao: [G23.ANO_CONS, 1850, 2100], ano_ultima_reforma: [G23.ANO_REF, 0, 2100], estado: [G23.ESTADO, 0, 100], naming: [G23.NAMING, 0, 100_000_000], categoria_uefa: [G23.UEFA, 1, 4], pista: [G23.PISTA, 0, 1] };
      if (campo === 'propriedade' || campo === 'relvado') {
        const t = txt(v, campo), lista = (campo === 'propriedade' ? PROPRIEDADES : RELVADOS) as readonly string[];
        if (!lista.includes(t)) throw new Error(`${campo}: usa ${lista.join(', ')}.`);
        acoes.push(() => { x[o + (campo === 'propriedade' ? G23.PROP : G23.RELVADO)] = lista.indexOf(t); if (campo === 'propriedade') calibrar23Renda(eco, c); });
      } else if (idx[campo]) {
        const [i, a0, a1] = idx[campo], n = num(v, campo, a0, a1);
        acoes.push(() => { x[o + i] = campo === 'naming' ? n : Math.round(n); actualizarNivelEstadio(eco, c); if (campo === 'categoria_uefa') x[o + G23.UEFA] = Math.round(n); });
      } else desconhecido(ch);
    }
    else if (ch === 'orcTransferencias' || ch === 'orcSalarios') { const n = num(v, 'Orçamento', 0, L.dinheiro); acoes.push(() => { s[ch][c] = n; }); }
    else if (ch === 'caixa') { const n = num(v, 'Caixa', -L.dinheiro, L.dinheiro); acoes.push(() => { s.caixa[c] = n - s.diferido(c); }); }
    else if (ch === 'divida:banco' || ch === 'divida:dono') { const n = num(v, 'Dívida', 0, L.dinheiro); dividas = true; acoes.push(() => { (ch === 'divida:banco' ? s.dividaBanco : s.dividaDono)[c] = n; }); }
    else if (ch === 'divida:outros') {
      const n = num(v, 'Dívida', 0, L.dinheiro);
      const ks = eco.dividas.de(c).filter((x) => x.credor !== 'banco' && x.credor !== 'dono');
      const soma = ks.reduce((t, x) => t + x.capital, 0);
      if (soma <= 0 && n > 0) throw new Error('Este clube não tem contratos com outros credores: acrescenta a dívida à banca ou ao dono.');
      dividas = true;
      // Todos os contratos dos outros credores na mesma proporção (o prazo e o juro ficam).
      if (soma > 0) acoes.push(() => {
        const f = n / soma;
        for (const x of ks) { x.capital *= f; x.prestacao *= f; x.final *= f; x.original = Math.max(x.original, x.capital); }
        eco.dividas.porClube[c] = eco.dividas.de(c).filter((x) => x.capital > 1 || x.credor === 'banco' || x.credor === 'dono');
      });
    }
    else if (ch.startsWith('pres:') && p) {
      const a = ch.slice(5);
      if (a === 'nome') { const t = txt(v, 'Presidente'); acoes.push(() => { p.nome = t; }); }
      else if (a === 'idade') { const n = Math.round(num(v, 'Idade', 18, 100)); acoes.push(() => { p.idade = n; }); }
      else if (a === 'pais') { const t = txt(v, 'Nacionalidade'); acoes.push(() => { p.pais = t; }); }
      else if (a === 'reputacao') { const n = num(v, 'Reputação', 1, 100); acoes.push(() => { p.reputacao = n; }); }
      else if (a === 'arquetipo' && p.arquetipo) { if (!(ARQUETIPOS_PRESIDENTE as readonly string[]).includes(String(v))) throw new Error('Arquétipo desconhecido.'); acoes.push(() => { p.arquetipo = v as ArquetipoPresidente; }); }
      else desconhecido(ch);
    }
    else if (ch.startsWith('dd:') && d) {
      const a = ch.slice(3);
      if (a === 'nome') { const t = txt(v, 'Director desportivo'); acoes.push(() => { d.nome = t; }); }
      else if (a === 'idade') { const n = Math.round(num(v, 'Idade', 18, 100)); acoes.push(() => { d.idade = n; }); }
      else if (a === 'pais') { const t = txt(v, 'Nacionalidade'); acoes.push(() => { d.pais = t; }); }
      else if (a === 'reputacao') { const n = num(v, 'Reputação', 0, 100); acoes.push(() => { d.reputacao = n; }); }
      else if (a.startsWith('atr:') && (ATRIBUTOS_DD as readonly string[]).includes(a.slice(4))) fxDD.jogo.push([a.slice(4), Math.round(num(v, a.slice(4), 1, 20))]);
      else if (!lerCampoFicha(fxDD, a, v)) desconhecido(ch);
    }
    else desconhecido(ch);
  }
  if (d) { gravarFicha(w, d.id, fxDD, DERIVA_DD, { ...d.atributos }); sincDD(w, d); }
  for (const a of acoes) a();
  if (cores || 'nome' in e.campos) {
    const antes = k.cores;
    k.cores = coresComEscudo({ ...k, cores: cores ?? [k.cores[0], k.cores[1]] }, DATA_SOURCE === 'fm27');
    if (antes.img) k.cores.img = antes.img;
  }
  // Dívida: o saldo editado passa para os contratos (Prompt 12).
  if (dividas && s && eco) eco.dividas.reconciliar(s, c, dia);
  if (e.foto !== undefined && w.fonte === 'fm27') {
    aplicarFoto(w, 'clube', id, e.foto);
    if (e.foto) k.cores.img = e.foto; else delete k.cores.img;
  }
  w.recalcularForca?.();
  w.motor?.cache.limpar();
}

export function aplicarEntidade(w: World, alvo: AlvoEntidade, id: string, e: EdicaoPlana, dia: number) {
  if (alvo === 'treinador') aplicarTreinador(w, id, e, dia);
  else if (alvo === 'staff') aplicarStaff(w, id, e, dia);
  else if (alvo === 'pais') aplicarPais(w, id, e);
  else aplicarClube(w, id, e, dia);
}

/** Existe no mundo e, se for uma pessoa gerada, é a mesma pessoa (mesma semente). */
export function existeEntidade(w: World, alvo: AlvoEntidade, id: string, e: EdicaoPlana): boolean {
  if (e._semente !== undefined && e._semente !== w.sementeDe()) return false;
  return alvo === 'treinador' ? !!acharTreinador(w, id) : alvo === 'staff' ? !!(acharStaff(w, id) ?? doQuadro(w, w.quadro.indice(id))) : alvo === 'pais' ? !!w.academia?.juventude.tabela().has(id) : acharClube(w, id) >= 0;
}

/** Pessoa gerada pelo motor (a edição antes da carreira guarda a semente). Clubes: os ids vêm dos pacotes (estáveis). */
export function entidadeGerada(w: World, alvo: AlvoEntidade, id: string): boolean {
  if (alvo === 'clube' || alvo === 'pais') return false;
  const o = alvo === 'treinador' ? acharTreinador(w, id) : acharStaff(w, id) ?? doQuadro(w, w.quadro.indice(id));
  return !!o && !pessoaReal(o);
}

// ------------------------------------------------------------------------------------------------ lista

export interface FiltrosEntidade { q?: string; pais?: string; liga?: string; clube?: string; idadeMin?: number; idadeMax?: number; pagina?: number }
export interface LinhaEntidade { id: string; nome: string; sub: string; idade: number | null; nivel: number; clube: string; pais: string; editado: boolean; foto: boolean }

const semAcentos = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export interface ListaEntidades { total: number; pagina: number; paginas: number; linhas: LinhaEntidade[]; paises: string[]; ligas: { id: string; nome: string }[] }
export function listaEntidades(w: World, alvo: AlvoEntidade, f: FiltrosEntidade, editados: Record<string, unknown> | undefined): ListaEntidades {
  const q = semAcentos(f.q ?? '').trim(), clubeQ = semAcentos(f.clube ?? '').trim();
  const liga = f.liga ? w.ligas.findIndex((l) => l.regras.id === f.liga) : -1;
  const passa = (nome: string, c: number, pais: string, idade: number | null) => {
    if (q && !semAcentos(nome).includes(q)) return false;
    if (f.pais && pais !== f.pais) return false;
    if (liga >= 0 && (c < 0 || w.liga[c] !== liga)) return false;
    if (clubeQ && (c < 0 || !semAcentos(w.clubes[c].nome).includes(clubeQ))) return false;
    if (idade !== null && ((f.idadeMin !== undefined && idade < f.idadeMin) || (f.idadeMax !== undefined && idade > f.idadeMax))) return false;
    return true;
  };
  const linhas: LinhaEntidade[] = [];
  const linha = (alvoF: AlvoEntidade, id: string, nome: string, sub: string, idade: number | null, nivel: number, c: number, pais: string) =>
    linhas.push({ id, nome, sub, idade, nivel, clube: nomeClube(w, c), pais, editado: !!editados?.[id], foto: fotosGaleria.has(chaveFoto(alvoF, id)) });
  if (alvo === 'treinador') {
    const vistos = new Set<string>();
    for (const t of [...(w.motor?.treinadores ?? []), ...(w.economia?.mercadoT.livres ?? [])]) {
      if (!t || vistos.has(t.id)) continue;
      vistos.add(t.id);
      if (passa(t.nome, t.clube, t.pais, t.idade ?? null)) linha('treinador', t.id, t.nome, ESTILO_POR_ID[t.perfil as IdEstilo]?.nome ?? t.perfil, t.idade ?? null, w.fichas.ovrDe(t.id), t.clube, t.pais);
    }
  } else if (alvo === 'staff') {
    const sm = w.economia?.staff;
    for (const m of [...(sm?.porClube ?? []).flat(), ...(sm?.livres ?? [])]) {
      if (!m) continue;
      const pais = m.pais ?? (m.clube >= 0 ? w.clubes[m.clube].pais : '');
      if (passa(m.nome, m.clube, pais, m.idade)) linha('staff', m.id, m.nome, NOME_CARGO[m.cargo], m.idade, w.fichas.ovrDe(m.id), m.clube, pais);
    }
    // Quadro alargado (Prompt 30).
    const q = w.quadro;
    for (let i = 0; i < q.n; i++) if (passa(q.nomes[i], q.clube[i], q.paises[i], q.idade[i])) linha('staff', q.ids[i], q.nomes[i], nomeFuncao(q.funcao[i]), q.idade[i], w.fichas.ovrDe(q.ids[i]), q.clube[i], q.paises[i]);
  } else if (alvo === 'pais') {
    for (const p of w.academia?.juventude.tabela().values() ?? []) if (passa(p.nome, -1, p.codigo, null)) linha('pais', p.codigo, p.nome, p.conf, null, Math.round(p.qualidade), -1, p.codigo);
  } else {
    w.clubes.forEach((k, c) => { if (w.liga[c] >= 0 && passa(k.nome, c, k.pais, null)) linha('clube', k.id, k.nome, w.ligas[w.liga[c]].regras.nome, null, Math.round(w.reputacao[c]), c, k.pais); });
  }
  linhas.sort((a, b) => b.nivel - a.nivel || a.nome.localeCompare(b.nome));
  const por = EDITOR.porPagina, paginas = Math.max(1, Math.ceil(linhas.length / por)), pagina = Math.min(Math.max(0, f.pagina ?? 0), paginas - 1);
  return { total: linhas.length, pagina, paginas, linhas: linhas.slice(pagina * por, (pagina + 1) * por), paises: opcoesPaises(w).map((o) => o.v), ligas: w.ligas.map((l) => ({ id: l.regras.id, nome: l.regras.nome })) };
}

export { CARGOS, TIPOS_INFRA };

// Prompt 23: infraestruturas realistas — funções puras sobre o estado de cada clube (Float64Array `p23`, passo N23).
// Estádio concreto (ficha, estado, idade, pressão de lotação, projectos), instalações em blocos de Qualidade e Condição,
// licenciamento. Determinístico (a aleatoriedade entra por um gerador com semente).
import { ESTADIO, type Relvado, RELVADOS } from '../config/infraestruturas/estadio.ts';
import { INSTALACOES, BLOCOS } from '../config/infraestruturas/instalacoes.ts';
import { LICENCA_ESCALAO, LICENCA_LIGA, type Licenca } from '../config/infraestruturas/licenciamento.ts';
import { SCOUTING_DEP } from '../config/infraestruturas/scouting.ts';
import { OBRAS_ESTADIO } from '../config/infraestruturas/obras.ts';
import { PROCESSO_LICENCA } from '../config/infraestruturas/licenciamento.ts';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export const N_BLOCOS = BLOCOS.length;

/** Índices do estado por clube. */
export const G = {
  // Ficha do estádio.
  ANO_CONS: 0, ANO_REF: 1, ESTADO: 2, PROP: 3, PARTILHA: 4, NAMING: 5, HOSP_CAP: 6, UEFA: 7, PISTA: 8, RELVADO: 9, RENDA: 10,
  // Pressão de lotação (época em curso e últimas 3 épocas), ocupação e esgotados da última época.
  PR_SOMA: 11, PR_N: 12, P3A: 13, P3B: 14, P3C: 15, P3_N: 16, ESG_ULT: 17, OCUP_ULT: 18,
  // Projecto de estádio (1 de cada vez).
  PJ_TIPO: 19, PJ_FASE: 20, PJ_INI: 21, PJ_PLAN_FIM: 22, PJ_FIM: 23, PJ_CUSTO: 24, PJ_PAGO: 25, PJ_CAP: 26, PJ_RED: 27, PJ_SEMANAL: 28, PJ_ALUGA: 29, PJ_ORC: 30,
  ULT_NOVO: 31, BAIXA_ANOS: 32,
  // Licenciamento.
  LIC_EST: 33, LIC_PRAZO: 34, LIC_MOTIVO: 35, LIC_REINC: 36,
  // Blocos: Qualidade (6) e Condição (6).
  Q: 37, C: 43,
  // Obras de instalações antes do Prompt 35 (uma por instalação): só para ler gravações antigas; agora estão nos BO_*.
  BP_BLOCO: 49, BP_TIPO: 52, BP_FIM: 55, BP_SEMANAL: 58,
  MANUT: 61, REPOS: 62, CAP_FECHADA: 63, INICIADO: 64, NIVEL_EST: 65, ULT_DESCIDA: 66, PJ_ATRASO: 67, PJ_DERRAP: 68, CUSTO_PAIS: 69,
  // Financiamento do projecto (€ por fonte), fim do contrato de naming, origem do projecto (0 IA, 1 utilizador, 2 obrigatório).
  FIN_CAIXA: 70, FIN_BANCO: 71, FIN_DONO: 72, FIN_NAMING: 73, FIN_PUBLICO: 74, FIN_OUTROS: 75, NAMING_FIM: 76, PJ_ORIGEM: 77, DONO_DESDE: 78, PJ_GANHO: 79,
  // Ano do fim do último projecto de lotação (ampliação, novo, fecho de sectores): intervalo mínimo entre obras.
  ULT_AMPL: 80,
  /** Capacidade no arranque (base fixa da derrogação de capacidade da licença). */
  CAP0: 81,
  /** Prompt 35: uma obra por bloco, todas ao mesmo tempo (6 blocos): tipo (1 melhorar, 2 renovar), início, fim, parcela
   *  semanal, custo final e pago; Departamento de Scouting (início, custo final e pago; o fim e a parcela estão em `obraFim`). */
  BO_TIPO: 82, BO_INI: 88, BO_FIM: 94, BO_SEMANAL: 100, BO_CUSTO: 106, BO_PAGO: 112, SC_INI: 118, SC_CUSTO: 119, SC_PAGO: 120,
} as const;
export const N23 = 121;
/** Passo das gravações anteriores ao Prompt 35. */
export const N23_ANTES = 82;

/** Tipos de projecto de estádio. */
export const PROJECTO = { NENHUM: 0, NOVO: 1, AMPLIACAO: 2, RENOVACAO: 3, REDUCAO: 4 } as const;
export const NOME_PROJECTO = ['—', 'Estádio novo', 'Ampliação', 'Renovação', 'Fecho de sectores'];
/** Fases: 1 planeamento e licenças, 2 obra. */
export const FASE = { PLANEAMENTO: 1, OBRA: 2 } as const;

/** Motivos de incumprimento da licença (bits). */
export const MOTIVO = { CAPACIDADE: 1, ESTADO: 2, RELVADO: 4, INSTALACOES: 8, UEFA: 16 } as const;
export const NOME_MOTIVO: [number, string][] = [[1, 'capacidade abaixo do mínimo'], [2, 'estado do estádio abaixo do mínimo'], [4, 'relvado sintético não permitido'], [8, 'condição das instalações abaixo do mínimo'], [16, 'categoria UEFA insuficiente']];
/** Estados do processo de licenciamento. */
export const LIC = { OK: 0, AVISO: 1, OBRAS: 2, OUTRO_ESTADIO: 3, MULTA: 4, SANCAO: 5 } as const;
export const NOME_LIC = ['Em ordem', 'Aviso', 'Obras obrigatórias', 'A jogar noutro estádio', 'Multa', 'Sanção'];

// ---------------------------------------------------------------- índices e níveis

/** Índice de custo de construção do país (PIB per capita), não da riqueza do clube. */
export function custoPais(pibPc: number): number {
  const K = ESTADIO.custo_pais;
  return clamp(Math.pow(Math.max(1, pibPc) / K.pib_ref, K.expoente), K.min, K.max);
}

/** Retornos decrescentes da Qualidade (0–1). */
export function fQ(q: number): number {
  const a = INSTALACOES.retorno;
  return (1 - Math.exp(-a * clamp(q, 0, 10))) / (1 - Math.exp(-10 * a));
}

/** Peso da Condição (0–1). */
export function gC(c: number): number {
  const K = INSTALACOES.condicao;
  return Math.min(1, K.piso + ((1 - K.piso) * clamp(c, 0, 100)) / K.referencia);
}

/** Nível efectivo (1–10) de um bloco: 1 + 9·f(Q)·g(C). */
export function nivelBloco(q: number, c: number): number {
  return 1 + 9 * fQ(q) * gC(c);
}

/** Efeito centrado de um bloco: (nível efectivo − 5)/5 ∈ [−0,8; 1] (neutro num clube típico). */
export function efeitoBloco(x: Float64Array, o: number, b: number): number {
  return (nivelBloco(x[o + G.Q + b], x[o + G.C + b]) - 5) / 5;
}

/** Qualidade inteira que dá o nível efectivo mais próximo de `nivel` com a condição dada (migração dos níveis 1–10). */
export function qualidadePara(nivel: number, c: number): number {
  let melhor = 1, d = Infinity;
  for (let q = 1; q <= 10; q++) { const e = Math.abs(nivelBloco(q, c) - nivel); if (e < d) { d = e; melhor = q; } }
  return melhor;
}

/** Nível (1–10, arredondado) de uma instalação: média dos níveis efectivos dos seus dois blocos. */
export function nivelInstalacao(x: Float64Array, o: number, tipo: 'treino' | 'medico' | 'academia'): number {
  const bs = tipo === 'treino' ? [0, 1] : tipo === 'medico' ? [2, 3] : [4, 5];
  return clamp(Math.round(bs.reduce((a, b) => a + nivelBloco(x[o + G.Q + b], x[o + G.C + b]), 0) / bs.length), 1, 10);
}

/** Categoria UEFA pela lotação e estado. */
export function categoriaUefa(capacidade: number, estado: number): number {
  const U = ESTADIO.uefa;
  const cat = capacidade >= U.cat4 ? 4 : capacidade >= U.cat3 ? 3 : capacidade >= U.cat2 ? 2 : 1;
  return Math.max(1, cat - (estado < U.estado_min ? 1 : 0));
}

/** Nível derivado do estádio (1–10): capacidade relativa à liga, estado, idade, hospitalidade e categoria UEFA. */
export function nivelEstadio(x: Float64Array, o: number, capacidade: number, mediaLiga: number, ano: number): number {
  const K = ESTADIO.nivel;
  const capRel = Math.min(1, capacidade / Math.max(1, K.cap_ref * mediaLiga));
  const idade = Math.max(0, ano - Math.max(x[o + G.ANO_CONS], x[o + G.ANO_REF]));
  const hosp = Math.min(1, x[o + G.HOSP_CAP] / ESTADIO.hospitalidade.max);
  const v = K.capacidade * capRel + (K.estado * x[o + G.ESTADO]) / 100 + K.idade * Math.max(0, 1 - idade / K.idade_ref) + K.hospitalidade * hosp + (K.uefa * x[o + G.UEFA]) / 4;
  return clamp(Math.round(1 + 9 * v), 1, 10);
}

/** Custo de reposição de um estádio existente (€). */
export function custoReposicao(capacidade: number, indicePais: number, nivel: number): number {
  const R = ESTADIO.reposicao;
  return capacidade * ESTADIO.custo_por_lugar * indicePais * (R.base + (1 - R.base) * Math.pow(clamp(nivel, 1, 10) / 10, R.expoente));
}

/** Factor do ambiente sobre a procura avulsa: estado baixo afasta; pista de atletismo reduz a ocupação percebida. */
export function factorAmbiente(x: Float64Array, o: number): number {
  const E = ESTADIO.efeito_estado;
  const est = x[o + G.ESTADO] || 70;
  const k = est < E.limiar ? 1 - (E.ocupacao_max * (E.limiar - est)) / E.limiar : 1;
  return k * (x[o + G.PISTA] ? 1 - ESTADIO.pista_ambiente : 1);
}

/** Factor da hospitalidade (receita) pelo estado do estádio. */
export function factorHospitalidade(x: Float64Array, o: number): number {
  const E = ESTADIO.efeito_estado, est = x[o + G.ESTADO] || 70;
  return est < E.limiar ? 1 - (E.hospitalidade_max * (E.limiar - est)) / E.limiar : 1;
}

/** Estado do relvado (motor 2D e vantagem em casa): tipo × estado do estádio. */
export function factorRelvado(x: Float64Array, o: number): number {
  const tipo = RELVADOS[x[o + G.RELVADO]] as Relvado | undefined;
  return (ESTADIO.relvado[tipo ?? 'natural'] ?? 1) * (0.9 + (0.1 * (x[o + G.ESTADO] || 70)) / 100);
}

/** Fracção da capacidade disponível: obra (sectores fechados), estádio alugado durante a obra ou castigo da licença. */
export function factorCapacidade(x: Float64Array, o: number): number {
  if (x[o + G.LIC_EST] === LIC.OUTRO_ESTADIO) return PROCESSO_LICENCA.outro_estadio_capacidade;
  if (x[o + G.PJ_TIPO] && x[o + G.PJ_FASE] === FASE.OBRA) return x[o + G.PJ_ALUGA] ? OBRAS_ESTADIO.aluguer.capacidade : 1 - x[o + G.PJ_RED];
  return 1;
}

/** Factor do ambiente durante uma obra num estádio alugado ou partilhado à força (menos procura). */
export function factorAluguer(x: Float64Array, o: number): number {
  const fora = x[o + G.LIC_EST] === LIC.OUTRO_ESTADIO || (x[o + G.PJ_TIPO] && x[o + G.PJ_FASE] === FASE.OBRA && x[o + G.PJ_ALUGA]);
  return fora ? OBRAS_ESTADIO.aluguer.ambiente : 1;
}

/** Modificador pequeno da vantagem de casa pelo relvado/estado e pela pista (1 = estádio típico). */
export function modificadorCasa(x: Float64Array, o: number): number {
  if (!x[o + G.INICIADO]) return 1;
  const V = ESTADIO.vantagem_casa;
  return clamp(1 + V.peso * (factorRelvado(x, o) - V.ref) - (x[o + G.PISTA] ? V.pista : 0), V.min, V.max);
}

// ---------------------------------------------------------------- pressão de lotação

/** Regista a procura de um jogo (antes do limite da capacidade). */
export function registarPressao(x: Float64Array, o: number, procura: number, capacidade: number) {
  x[o + G.PR_SOMA] += procura / Math.max(1, capacidade);
  x[o + G.PR_N]++;
}

/** Fecho da época: a pressão média entra na janela das 3 épocas. */
export function fecharPressao(x: Float64Array, o: number) {
  if (!x[o + G.PR_N]) return;
  const p = x[o + G.PR_SOMA] / x[o + G.PR_N];
  x[o + G.P3C] = x[o + G.P3B]; x[o + G.P3B] = x[o + G.P3A]; x[o + G.P3A] = p;
  x[o + G.P3_N] = Math.min(3, x[o + G.P3_N] + 1);
  x[o + G.PR_SOMA] = 0; x[o + G.PR_N] = 0;
}

/** Pressão média das últimas 3 épocas (com as que houver). */
export function pressao3a(x: Float64Array, o: number): number {
  const n = x[o + G.P3_N];
  if (!n) return x[o + G.PR_N] ? x[o + G.PR_SOMA] / x[o + G.PR_N] : 0;
  return (x[o + G.P3A] + (n > 1 ? x[o + G.P3B] : 0) + (n > 2 ? x[o + G.P3C] : 0)) / n;
}

/** Mínimo da pressão nas últimas N épocas (para "persistente"). */
export function pressaoMinima(x: Float64Array, o: number, n: number): number {
  if (x[o + G.P3_N] < n) return 0;
  return Math.min(...[x[o + G.P3A], x[o + G.P3B], x[o + G.P3C]].slice(0, n));
}

// ---------------------------------------------------------------- desgaste

export interface Aleatorio { next(): number; normal(m: number, d: number): number; int(a: number, b: number): number; chance(p: number): boolean }

/** Desgaste anual: estado do estádio e condição de cada bloco, mais rápido com manutenção abaixo da necessária. */
export function desgasteAnual(x: Float64Array, o: number, ano: number, rng: Aleatorio) {
  const D = ESTADIO.desgaste, falta = Math.max(0, 1 - x[o + G.MANUT]);
  const idade = Math.max(0, ano - Math.max(x[o + G.ANO_CONS], x[o + G.ANO_REF]));
  const base = D.min + (D.max - D.min) * Math.min(1, idade / D.idade_max);
  x[o + G.ESTADO] = clamp(x[o + G.ESTADO] - base - D.extra_sem_manutencao * falta, 0, 100);
  const B = INSTALACOES.desgaste;
  for (let b = 0; b < N_BLOCOS; b++) x[o + G.C + b] = clamp(x[o + G.C + b] - (B.min + (B.max - B.min) * rng.next()) - B.extra_sem_manutencao * falta, 0, 100);
}

// ---------------------------------------------------------------- licenciamento

/** Requisitos da licença de uma liga (escalão por omissão; valores próprios por cima). */
export function licencaDe(ligaId: string, nivel: number): Licenca {
  return { ...LICENCA_ESCALAO[Math.min(3, Math.max(1, nivel))], ...(LICENCA_LIGA[ligaId] ?? {}) };
}

/** Motivos de incumprimento (bits) com a capacidade dada; `uefaMin` = categoria exigida (0 = sem Europa). */
export function motivosLicenca(x: Float64Array, o: number, capacidade: number, lic: Licenca, uefaMin: number): number {
  let m = 0;
  if (capacidade < lic.capacidade) m |= MOTIVO.CAPACIDADE;
  if (x[o + G.ESTADO] < lic.estado) m |= MOTIVO.ESTADO;
  if (lic.proibe_sintetico && RELVADOS[x[o + G.RELVADO]] === 'sintetico') m |= MOTIVO.RELVADO;
  if (lic.condicao_instalacoes > 0) for (const b of [0, 4]) if (x[o + G.C + b] < lic.condicao_instalacoes) m |= MOTIVO.INSTALACOES;
  if (uefaMin > 0 && x[o + G.UEFA] < uefaMin) m |= MOTIVO.UEFA;
  return m;
}

export function textoMotivos(m: number): string {
  return NOME_MOTIVO.filter(([b]) => m & b).map(([, t]) => t).join(', ');
}

// ---------------------------------------------------------------- scouting

/** Olheiros (seniores) no máximo pelo Departamento de Scouting. */
export function maxOlheiros(q: number): number {
  return Math.round(SCOUTING_DEP.max_base + SCOUTING_DEP.max_por_qualidade * clamp(q, 1, 10));
}

/** Tecto do nível (1–20) dos olheiros que o departamento atrai (±2 pela reputação e pelo orçamento de staff). */
export function tectoOlheiro(q: number, reputacao: number, orcamentoRel = 1): number {
  const K = SCOUTING_DEP;
  const ajuste = clamp(((reputacao - 60) / 20) + (orcamentoRel - 1), -1, 1) * K.tecto_desvio;
  return clamp(Math.round(K.tecto_base + K.tecto_por_qualidade * clamp(q, 1, 10) + ajuste), 1, 20);
}

/** Peso da precisão (0–1): jovens dependem sobretudo da cobertura/familiaridade; seniores do nível do olheiro. */
export function precisaoScout(nivel: number, cobertura: number, familiaridade: number, jovens: boolean): number {
  const K = jovens ? SCOUTING_DEP.jovens : SCOUTING_DEP.seniores;
  const cf = clamp(cobertura, 0, 1) * clamp(familiaridade, 0, 1);
  return K.nivel * clamp(nivel / 20, 0, 1) + K.cobertura * cf;
}

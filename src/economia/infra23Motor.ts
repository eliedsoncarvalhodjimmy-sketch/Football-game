// Prompt 23: motor das infraestruturas realistas — ficha do estádio, desgaste, manutenção, projectos (novo, ampliação,
// renovação, fecho de sectores) com risco e financiamento, obras dos blocos das instalações, licenciamento e a IA das obras.
// Funções sobre a Economia (sem classe nova: o estado vive em `clubes.p23` e em dois mapas da Economia).
import { reservaDefice } from './aperto37.ts';
import { proximaEntrada } from './calendario37.ts';
import type { Economia } from './motorEconomico.ts';
import { Rng } from '../core/rng.ts';
import { MACRO_22 } from './ligasEconomia.ts';
import { F, N_F } from './adeptos22.ts';
import { E22 } from '../config/economia22.ts';
import { ESTADIO, PROPRIEDADES, RELVADOS } from '../config/infraestruturas/estadio.ts';
import { INSTALACOES, BLOCOS, NOME_BLOCO, INSTALACAO_DO_BLOCO } from '../config/infraestruturas/instalacoes.ts';
import { OBRAS_ESTADIO as OB, FINANCIAMENTO as FIN, IA_OBRAS as IAO } from '../config/infraestruturas/obras.ts';
import { PROCESSO_LICENCA as PL, LICENCA_UEFA, DERROGACAO_CAPACIDADE } from '../config/infraestruturas/licenciamento.ts';
import { SCOUTING_DEP } from '../config/infraestruturas/scouting.ts';
import { TIPOS_INFRA, INFRA, OBRAS_IA } from '../config/infraestruturas.ts';
import { N_INFRA } from '../club/store.ts';
import { FINANCAS_INICIAIS as FI } from '../config/economia.ts';
import { capacidadeAnual } from '../donos/dono.ts';
import {
  G, N23, N23_ANTES, N_BLOCOS, PROJECTO, NOME_PROJECTO, FASE, LIC, NOME_LIC, MOTIVO,
  custoPais, nivelBloco, qualidadePara, nivelInstalacao, categoriaUefa, nivelEstadio, custoReposicao, efeitoBloco,
  fecharPressao, pressaoMinima, desgasteAnual, licencaDe, motivosLicenca, textoMotivos, maxOlheiros,
} from './infra23.ts';

const MES_ANO = new Intl.DateTimeFormat('pt-PT', { month: 'long', year: 'numeric', timeZone: 'UTC' });

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const anoDe = (dia: number) => new Date(dia * 864e5).getUTCFullYear();
const M = (v: number) => `${(v / 1e6).toFixed(1).replace('.', ',')} M€`;
const sorteio = (rng: Rng, [a, b]: [number, number]) => a + (b - a) * rng.next();

/** Chave de tabela por país (código do clube; senão o prefixo da liga; senão `outros`). */
function chave(e: Economia, c: number, t: Record<string, unknown>): string {
  const p = e.w.clubes[c].pais, l = e.w.liga[c];
  if (p && p in t) return p;
  const pre = l >= 0 ? e.w.ligas[l].regras.id.slice(0, 3) : '';
  return pre in t ? pre : 'outros';
}

const k = (c: number) => c * N23;

// ---------------------------------------------------------------- arranque

/** Ficha do estádio e blocos de cada clube novo. Depois de `realismoInfra` (os níveis antigos dão a Qualidade dos blocos). */
export function iniciar23(e: Economia, n0: number, n: number, linhas: Map<string, Record<string, string>>) {
  for (let c = n0; c < n; c++) iniciarClube23(e, c, linhas.get(e.w.clubes[c].id));
  for (let c = n0; c < n; c++) actualizarNivelEstadio(e, c);
  // Nível do estádio dado à mão (financas.csv): o estado da ficha mais próximo desse nível; o nível manual vale no arranque.
  for (const [c, v] of e.estadioManual23) {
    if (c < n0 || c >= n) continue;
    const x = e.clubes.p23, o = k(c);
    let melhor = x[o + G.ESTADO], d = Infinity;
    for (let est = 10; est <= 100; est += 5) {
      x[o + G.ESTADO] = est;
      const dv = Math.abs(nivelEstadio(x, o, e.clubes.capacidade[c], mediaCapacidadeLiga(e, c), e.w.epoca) - v);
      if (dv < d) { d = dv; melhor = est; }
    }
    x[o + G.ESTADO] = melhor;
    actualizarNivelEstadio(e, c);
    x[o + G.NIVEL_EST] = v; sincronizarNiveis(e, c);
  }
  e.estadioManual23.clear();
}

function num(v: string | undefined): number | undefined {
  if (v === undefined || v === '') return undefined;
  const x = Number(String(v).replace(',', '.'));
  return Number.isFinite(x) ? x : undefined;
}

export function iniciarClube23(e: Economia, c: number, l?: Record<string, string>) {
  const w = e.w, s = e.clubes, x = s.p23, o = k(c), rep = w.reputacao[c];
  const rng = Rng.de(w.semente, 'estadio23', w.clubes[c].id);
  const ano = w.epoca, E = ESTADIO;
  // Idade: log-normal à volta da mediana (estádios dos clubes grandes um pouco mais novos ou renovados).
  const idade = Math.round(clamp(E.idade.mediana * Math.exp(rng.normal(0, E.idade.desvio)), E.idade.min, E.idade.max));
  x[o + G.ANO_CONS] = num(l?.ano_construcao) ?? ano - idade;
  const reforma = rng.chance(E.idade.reforma_prob) ? ano - Math.round(sorteio(rng, E.idade.reforma)) : 0;
  x[o + G.ANO_REF] = num(l?.ano_ultima_reforma) ?? (reforma > x[o + G.ANO_CONS] ? reforma : 0);
  const desde = ano - Math.max(x[o + G.ANO_CONS], x[o + G.ANO_REF]);
  x[o + G.ESTADO] = clamp(num(l?.estado_inicial) ?? E.estado_inicial.topo - E.estado_inicial.por_ano * desde + rng.normal(0, E.estado_inicial.ruido), E.estado_inicial.min, E.estado_inicial.max);
  const prop = l?.propriedade && (PROPRIEDADES as readonly string[]).includes(l.propriedade) ? l.propriedade : rng.chance(E.municipal[chave(e, c, E.municipal)] ?? E.municipal.outros) ? 'municipal' : 'proprio';
  x[o + G.PROP] = PROPRIEDADES.indexOf(prop as (typeof PROPRIEDADES)[number]);
  if (l?.partilha_com) e.estadio23Texto.set(`p${c}`, l.partilha_com);
  x[o + G.PARTILHA] = l?.partilha_com ? 1 : 0;
  // Naming rights: nome da folha (valor pelo modelo) ou gerado nas ligas onde é comum.
  const sorteioNaming = rep >= E.naming.rep_min && rng.chance(E.naming.prob[chave(e, c, E.naming.prob)] ?? E.naming.prob.outros);
  // Da folha quando preenchido; vazio = desconhecido → gerado (confiança «gerado»).
  const temNaming = l?.naming_rights ? true : sorteioNaming;
  if (temNaming) {
    x[o + G.NAMING] = valorNaming(e, c);
    if (l?.naming_rights) e.estadio23Texto.set(`n${c}`, l.naming_rights);
    x[o + G.NAMING_FIM] = ano + rng.int(1, 8);
  }
  x[o + G.HOSP_CAP] = E.hospitalidade.min + (E.hospitalidade.max - E.hospitalidade.min) * clamp(rep / 100, 0, 1) * (0.7 + 0.3 * Math.max(0, 1 - desde / 60));
  x[o + G.PISTA] = num(l?.pista_de_atletismo) ?? (rng.chance(E.pista[chave(e, c, E.pista)] ?? E.pista.outros) ? 1 : 0);
  const relv = l?.relvado && (RELVADOS as readonly string[]).includes(l.relvado) ? l.relvado
    : rng.chance(E.sintetico[chave(e, c, E.sintetico)] ?? E.sintetico.outros) && rep < E.rep_hibrido ? 'sintetico' : rep >= E.rep_hibrido && rng.chance(E.prob_hibrido) ? 'hibrido' : 'natural';
  x[o + G.RELVADO] = RELVADOS.indexOf(relv as (typeof RELVADOS)[number]);
  const pib = MACRO_22[e.paisMacro(c)]?.pib_pc_eur ?? ESTADIO.custo_pais.pib_ref;
  x[o + G.CUSTO_PAIS] = custoPais(pib);
  x[o + G.UEFA] = num(l?.categoria_uefa) ?? categoriaUefa(s.capacidade[c], x[o + G.ESTADO]);
  x[o + G.MANUT] = 1;
  // Blocos: condição pela idade estimada das instalações; Qualidade que mantém o nível antigo (migração dos níveis 1–10).
  const CI = INSTALACOES.condicao_inicial;
  BLOCOS.forEach((b, i) => {
    const tipo = INSTALACAO_DO_BLOCO[b];
    const cond = clamp(num(l?.[`c_${b}`]) ?? CI.media + rng.normal(0, CI.desvio), CI.min, CI.max);
    x[o + G.C + i] = cond;
    x[o + G.Q + i] = clamp(num(l?.[`q_${b}`]) ?? qualidadePara(s.infra[c * N_INFRA + TIPOS_INFRA.indexOf(tipo)], cond), 1, 10);
  });
  x[o + G.DONO_DESDE] = e.donos[c]?.desde ?? 0;
  x[o + G.ULT_DESCIDA] = -99;
  x[o + G.ULT_NOVO] = x[o + G.ANO_CONS];
  x[o + G.INICIADO] = 1; x[o + G.CAP0] = s.capacidade[c];
  sincronizarNiveis(e, c);
}

/** Valor anual (€) de um contrato de naming pela reputação e pelo índice de custo do país (mercado). */
export function valorNaming(e: Economia, c: number): number {
  const N = ESTADIO.naming, rep = e.w.reputacao[c];
  const idx = e.clubes.p23[k(c) + G.CUSTO_PAIS] || 1;
  return Math.min(N.max, N.base * Math.pow(rep / 80, N.expoente) * idx);
}

/** Depois da calibração das receitas: o naming sai dos "outros" contratos comerciais (sem dupla contagem) e a renda dos
 *  estádios municipais/terceiros fixa-se pela bilheteira prevista. */
export function calibrar23(e: Economia, n0: number, n: number) {
  const s = e.clubes, x = s.p23, y = s.p22;
  for (let c = n0; c < n; c++) {
    const o = k(c), oF = c * N_F;
    if (x[o + G.NAMING] > 0) {
      const v = Math.min(x[o + G.NAMING], 0.8 * y[oF + F.OUTROS]);
      y[oF + F.OUTROS] -= v;
      x[o + G.NAMING] = v;
    }
    const prop = PROPRIEDADES[x[o + G.PROP]];
    x[o + G.RENDA] = prop === 'municipal' || prop === 'terceiros' ? ESTADIO.renda_municipal * e.bilheteiraPrevista(c) : 0;
  }
}

/** Grava o nível derivado do estádio e os níveis das instalações (média dos blocos) em `infra`, lida pelo resto do jogo. */
export function sincronizarNiveis(e: Economia, c: number) {
  const s = e.clubes, x = s.p23, o = k(c);
  for (const t of ['treino', 'medico', 'academia'] as const) s.infra[c * N_INFRA + TIPOS_INFRA.indexOf(t)] = nivelInstalacao(x, o, t);
  if (x[o + G.NIVEL_EST]) s.infra[c * N_INFRA + TIPOS_INFRA.indexOf('estadio')] = x[o + G.NIVEL_EST];
  x[o + G.REPOS] = custoReposicao(s.capacidade[c], x[o + G.CUSTO_PAIS] || 1, x[o + G.NIVEL_EST] || 5);
}

function mediaCapacidadeLiga(e: Economia, c: number): number {
  const l = e.w.liga[c];
  if (l < 0) return Math.max(1, e.clubes.capacidade[c]);
  const cs = e.w.ligas[l].clubes.filter((d) => d < e.clubes.n);
  return Math.max(1, cs.reduce((a, d) => a + e.clubes.capacidade[d], 0) / Math.max(1, cs.length));
}

export function actualizarNivelEstadio(e: Economia, c: number, ano = e.w.epoca) {
  const x = e.clubes.p23, o = k(c);
  x[o + G.UEFA] = Math.max(categoriaUefa(e.clubes.capacidade[c], x[o + G.ESTADO]), x[o + G.UEFA] && x[o + G.ESTADO] >= ESTADIO.uefa.estado_min ? Math.min(x[o + G.UEFA], categoriaUefa(e.clubes.capacidade[c], 100)) : 0);
  x[o + G.NIVEL_EST] = nivelEstadio(x, o, e.clubes.capacidade[c], mediaCapacidadeLiga(e, c), ano);
  sincronizarNiveis(e, c);
}

/** Migração (gravação antiga sem `p23`): níveis 1–10 → Qualidade/Condição pela idade estimada; estádio → ficha gerada. */
export function reconciliar23(e: Economia) {
  const s = e.clubes;
  // Gravações anteriores ao Prompt 35: as obras em curso continuam, agora uma por bloco.
  if (s.n && s.p23.length === s.n * N23_ANTES) {
    const b = new Float64Array(s.n * N23);
    for (let c = 0; c < s.n; c++) {
      const o = c * N23;
      b.set(s.p23.subarray(c * N23_ANTES, (c + 1) * N23_ANTES), o);
      for (let i = 0; i < 3; i++) {
        const bl = b[o + G.BP_BLOCO + i] - 1;
        if (bl >= 0 && b[o + G.BP_FIM + i]) { b[o + G.BO_TIPO + bl] = b[o + G.BP_TIPO + i]; b[o + G.BO_FIM + bl] = b[o + G.BP_FIM + i]; b[o + G.BO_SEMANAL + bl] = b[o + G.BP_SEMANAL + i]; }
        b[o + G.BP_BLOCO + i] = b[o + G.BP_TIPO + i] = b[o + G.BP_FIM + i] = b[o + G.BP_SEMANAL + i] = 0;
      }
    }
    s.p23 = b;
  }
  if (s.p23.length !== s.n * N23) { const b = new Float64Array(s.n * N23); b.set(s.p23.subarray(0, Math.min(s.p23.length, b.length))); s.p23 = b; }
  let feitos = 0;
  for (let c = 0; c < s.n; c++) if (!s.p23[k(c) + G.INICIADO]) { iniciarClube23(e, c); feitos++; }
  // Gravação anterior ao Prompt 23 completada com o modelo da compilação: os níveis gravados mandam (Qualidade refeita com a
  // condição gerada); obras antigas do estádio e das instalações terminam (o scouting mantém a sua).
  const x = s.p23;
  for (let c = 0; c < s.n; c++) {
    const o = k(c);
    if (!x[o + G.CAP0]) x[o + G.CAP0] = s.capacidade[c];
    let mudou = false;
    for (const [t, bs] of [['treino', [0, 1]], ['medico', [2, 3]], ['academia', [4, 5]]] as const) {
      const nv = s.infra[c * N_INFRA + TIPOS_INFRA.indexOf(t)];
      if (nivelInstalacao(x, o, t) === nv) continue;
      for (const b of bs) x[o + G.Q + b] = qualidadePara(nv, x[o + G.C + b]);
      mudou = true;
    }
    for (const t of ['estadio', 'treino', 'academia', 'medico'] as const) { const i = c * N_INFRA + TIPOS_INFRA.indexOf(t); if (s.obraSemanal[i]) { s.obraSemanal[i] = 0; s.obraFim[i] = 0; mudou = true; } }
    if (mudou) { sincronizarNiveis(e, c); feitos++; }
  }
  if (!feitos) return;
  for (let c = 0; c < s.n; c++) if (!s.p23[k(c) + G.NIVEL_EST]) actualizarNivelEstadio(e, c);
  calibrar23(e, 0, s.n);
}

// ---------------------------------------------------------------- efeitos (lidos pelo resto do jogo)

const E_ = INSTALACOES.efeito;
/** Pontos de "desenvolvimento" dos campos de treino (máx. +2 ≈ +8% de evolução). */
export function efeitoCamposTreino(e: Economia, c: number) { return E_.campos_treino * efeitoBloco(e.clubes.p23, k(c), 0); }
/** Factor de recuperação da condição pelo ginásio/recuperação (±10%). */
export function efeitoGinasio(e: Economia, c: number) { return 1 + E_.ginasio * efeitoBloco(e.clubes.p23, k(c), 1); }
/** Factor dos dias de lesão pela clínica (até −20%). */
export function efeitoClinica(e: Economia, c: number) { return 1 - E_.clinica * efeitoBloco(e.clubes.p23, k(c), 2); }
/** Factor da taxa de lesões pela reabilitação: recaídas (até −25%) × peso das recaídas nas lesões. */
export function efeitoReabilitacao(e: Economia, c: number) { return 1 - E_.reabilitacao * E_.fraccao_recaidas * efeitoBloco(e.clubes.p23, k(c), 3); }
/** Nível dos campos juvenis (1–10, evolução dos jovens) e da residência (raio de recrutamento). */
export function nivelBloco23(e: Economia, c: number, b: number) {
  const x = e.clubes.p23, o = k(c);
  return x[o + G.INICIADO] ? nivelBloco(x[o + G.Q + b], x[o + G.C + b]) : 5;
}
/** Fracção de jovens vindos de fora (vizinhos/estrangeiros): 0 a 20%, 10% num clube típico. */
export function fraccaoVizinhos(e: Economia, c: number) {
  return clamp((E_.residencia_max / 2) * (1 + efeitoBloco(e.clubes.p23, k(c), 5)), 0, E_.residencia_max);
}
/** Cobertura do Departamento de Scouting (0–1): regiões cobertas pela Qualidade. */
export function coberturaScouting(e: Economia, c: number) {
  const q = c < 0 ? SCOUTING_DEP.cobertura_ref_q : e.nivel(c, 'recrutamento');
  return clamp(SCOUTING_DEP.cobertura_base + SCOUTING_DEP.cobertura_por_q * q, 0, 1);
}

// ---------------------------------------------------------------- semana: manutenção, renda, naming, obras

/** Custos semanais de estádio e instalações (substitui os 40 €/lugar e a manutenção por nível do estádio). */
export function semana23(e: Economia, c: number, segunda: number, factorCustoInstalacoes: number) {
  const s = e.clubes, x = s.p23, o = k(c);
  const crise = s.emFaltaCaixa(c) || s.administracaoAte[c] > 0;
  x[o + G.MANUT] = crise ? 0.5 : 1;
  const prop = PROPRIEDADES[x[o + G.PROP]];
  let manut = 0;
  if (x[o + G.RENDA] > 0) manut += x[o + G.RENDA];
  else manut += x[o + G.MANUT] * ESTADIO.manutencao * x[o + G.REPOS] * (prop === 'partilhado' ? 0.5 : 1);
  // Instalações: o modelo anterior por nível (agora o nível derivado dos blocos) e a Qualidade do Departamento de Scouting.
  TIPOS_INFRA.forEach((tipo, i) => {
    if (tipo === 'estadio') return;
    const t = INFRA[tipo];
    manut += (tipo === 'recrutamento' ? 1 : x[o + G.MANUT]) * factorCustoInstalacoes * t.manutencao * t.base * Math.pow(t.crescimento, s.infra[c * N_INFRA + i]);
  });
  if (x[o + G.PJ_TIPO] && x[o + G.PJ_FASE] === FASE.OBRA && x[o + G.PJ_ALUGA]) manut += OB.aluguer.custo * e.bilheteiraPrevista(c);
  if (x[o + G.LIC_EST] === LIC.OUTRO_ESTADIO) manut += PL.outro_estadio_custo * e.bilheteiraPrevista(c);
  s.lancar(c, 'manutencao', manut / 52, 'manutenção e renda das instalações');
  // Projecto do estádio.
  if (x[o + G.PJ_TIPO]) avancarProjecto(e, c, segunda);
  // Obras dos blocos (uma por bloco, todas ao mesmo tempo: Prompt 35).
  for (let b = 0; b < N_BLOCOS; b++) {
    const fim = x[o + G.BO_FIM + b];
    if (!fim) continue;
    const custo = x[o + G.BO_CUSTO + b], falta = custo - x[o + G.BO_PAGO + b], acaba = fim <= segunda + 7;
    // Sem custo guardado (gravação antiga) paga só a parcela; com custo, a última acerta o total.
    const v = !custo ? x[o + G.BO_SEMANAL + b] : acaba ? falta : Math.min(falta, x[o + G.BO_SEMANAL + b]);
    if (v > 0) { s.lancar(c, 'obras', v, `obra: ${NOME_BLOCO[BLOCOS[b]]}`); x[o + G.BO_PAGO + b] += v; }
    if (acaba) concluirObraBloco(e, c, b, segunda);
  }
}

function avancarProjecto(e: Economia, c: number, segunda: number) {
  const s = e.clubes, x = s.p23, o = k(c), nome = e.w.clubes[c].nome;
  if (x[o + G.PJ_FASE] === FASE.PLANEAMENTO) {
    if (segunda < x[o + G.PJ_PLAN_FIM]) return;
    x[o + G.PJ_FASE] = FASE.OBRA;
    const derr = x[o + G.PJ_DERRAP];
    e.registar(segunda, c, 'infra', `${NOME_PROJECTO[x[o + G.PJ_TIPO]]} do ${nome}: começam as obras${derr > 0.005 ? ` (derrapagem prevista de ${Math.round(100 * derr)}%)` : ''}`, x[o + G.PJ_CUSTO]);
  }
  const falta = x[o + G.PJ_CUSTO] - x[o + G.PJ_PAGO];
  const v = Math.min(falta, x[o + G.PJ_SEMANAL]);
  if (v > 0) { s.lancar(c, 'obras', v, NOME_PROJECTO[x[o + G.PJ_TIPO]]); x[o + G.PJ_PAGO] += v; }
  if (segunda + 7 >= x[o + G.PJ_FIM]) concluirProjecto(e, c, segunda);
}

function concluirProjecto(e: Economia, c: number, dia: number) {
  const w = e.w, s = e.clubes, x = s.p23, o = k(c), ano = anoDe(dia), nome = w.clubes[c].nome, tipo = x[o + G.PJ_TIPO];
  const falta = x[o + G.PJ_CUSTO] - x[o + G.PJ_PAGO];
  if (falta > 0) s.lancar(c, 'obras', falta, NOME_PROJECTO[tipo]);
  const antes = s.capacidade[c];
  if (tipo === PROJECTO.NOVO) {
    s.capacidade[c] = Math.round(x[o + G.PJ_CAP]);
    x[o + G.ANO_CONS] = ano; x[o + G.ANO_REF] = 0; x[o + G.ESTADO] = 97; x[o + G.ULT_NOVO] = ano;
    x[o + G.PISTA] = 0; x[o + G.HOSP_CAP] = ESTADIO.hospitalidade.max * (0.6 + 0.4 * clamp(w.reputacao[c] / 100, 0, 1));
    x[o + G.RELVADO] = RELVADOS.indexOf(w.reputacao[c] >= ESTADIO.rep_hibrido - 10 ? 'hibrido' : 'natural');
    x[o + G.PROP] = PROPRIEDADES.indexOf('proprio'); x[o + G.RENDA] = 0; x[o + G.PARTILHA] = 0; x[o + G.ULT_AMPL] = ano;
    w.clubes[c].capacidade = s.capacidade[c];
    novidade(e, c);
  } else if (tipo === PROJECTO.AMPLIACAO) {
    s.capacidade[c] = Math.round(x[o + G.PJ_CAP]);
    x[o + G.ESTADO] = Math.min(100, x[o + G.ESTADO] + 5); x[o + G.ULT_AMPL] = ano;
    w.clubes[c].capacidade = s.capacidade[c];
    novidade(e, c);
  } else if (tipo === PROJECTO.RENOVACAO) {
    x[o + G.ESTADO] = Math.max(x[o + G.ESTADO], OB.renovacao.estado); x[o + G.ANO_REF] = ano;
    x[o + G.HOSP_CAP] = Math.min(ESTADIO.hospitalidade.max, x[o + G.HOSP_CAP] + OB.renovacao.hospitalidade);
  }
  const custo = x[o + G.PJ_CUSTO];
  e.registar(dia, c, 'infra', `${NOME_PROJECTO[tipo]} do ${nome} concluída${s.capacidade[c] !== antes ? `: ${s.capacidade[c].toLocaleString('pt-PT')} lugares` : ''} (custo final ${M(custo)})`, custo);
  limparProjecto(x, o);
  actualizarNivelEstadio(e, c, ano);
}

/** Estádio novo/ampliado: procura de novidade (Prompt 22) durante 3 anos. */
function novidade(e: Economia, c: number) {
  e.clubes.p22[c * N_F + F.NOVO_EST] = E22.ocupacao.novo_estadio_anos;
}

function limparProjecto(x: Float64Array, o: number) {
  for (const i of [G.PJ_TIPO, G.PJ_FASE, G.PJ_INI, G.PJ_PLAN_FIM, G.PJ_FIM, G.PJ_CUSTO, G.PJ_PAGO, G.PJ_CAP, G.PJ_RED, G.PJ_SEMANAL, G.PJ_ALUGA, G.PJ_ORC, G.PJ_ATRASO, G.PJ_DERRAP, G.PJ_ORIGEM, G.PJ_GANHO,
    G.FIN_CAIXA, G.FIN_BANCO, G.FIN_DONO, G.FIN_NAMING, G.FIN_PUBLICO, G.FIN_OUTROS]) x[o + i] = 0;
}

// ---------------------------------------------------------------- projectos do estádio

export interface OrcamentoProjecto { tipo: number; custo: number; mesesPlan: number; mesesObra: number; lugares: number; reducao: number }

/** Orçamento (sem risco) de um projecto. `lugares` = capacidade final (novo/ampliação). */
export function orcamentoProjecto(e: Economia, c: number, tipo: number, lugares: number, rng?: Rng): OrcamentoProjecto {
  const x = e.clubes.p23, o = k(c), idx = x[o + G.CUSTO_PAIS] || 1, cap = e.clubes.capacidade[c];
  const meio = (r: [number, number]) => (rng ? sorteio(rng, r) : (r[0] + r[1]) / 2);
  const plan = OB.planeamento_anos[chave(e, c, OB.planeamento_anos)] ?? OB.planeamento_anos.outros;
  if (tipo === PROJECTO.NOVO) {
    const L = Math.max(OB.novo.min_lugares, Math.round(lugares));
    return { tipo, lugares: L, custo: L * ESTADIO.custo_por_lugar * idx * (1 + ESTADIO.extras_novo), mesesPlan: Math.round(12 * meio(plan)), mesesObra: Math.round(12 * meio(OB.obra_anos)), reducao: 0 };
  }
  if (tipo === PROJECTO.AMPLIACAO) {
    const L = Math.max(cap + 500, Math.round(lugares));
    return { tipo, lugares: L, custo: (L - cap) * ESTADIO.custo_por_lugar * idx * meio(OB.ampliacao.custo), mesesPlan: 6, mesesObra: Math.round(12 * meio(OB.ampliacao.anos)), reducao: meio(OB.ampliacao.reducao) };
  }
  return { tipo, lugares: cap, custo: x[o + G.REPOS] * meio(OB.renovacao.custo), mesesPlan: 0, mesesObra: Math.round(meio(OB.renovacao.meses)), reducao: OB.renovacao.reducao };
}

/** Lança um projecto: risco (derrapagem e atraso), financiamento e calendário. `origem`: 0 IA, 1 utilizador, 2 obrigatório. */
export function iniciarProjecto(e: Economia, c: number, tipo: number, lugares: number, dia: number, origem = 0): OrcamentoProjecto {
  const w = e.w, s = e.clubes, x = s.p23, o = k(c);
  const rng = Rng.de(w.semente, 'projecto23', w.clubes[c].id, dia);
  const orc = orcamentoProjecto(e, c, tipo, lugares, rng);
  const R = OB.risco;
  const derr = rng.chance(R.derrapagem_prob) ? Math.min(R.derrapagem_max, -R.derrapagem_media * Math.log(1 - rng.next() * 0.999) ) : 0;
  const atraso = rng.chance(R.atraso_prob) ? rng.int(1, R.atraso_max_meses) : 0;
  const escala = tipo === PROJECTO.RENOVACAO ? 0.3 : 1;
  x[o + G.PJ_TIPO] = tipo; x[o + G.PJ_INI] = dia; x[o + G.PJ_ORIGEM] = origem;
  x[o + G.PJ_FASE] = orc.mesesPlan > 0 ? FASE.PLANEAMENTO : FASE.OBRA;
  x[o + G.PJ_PLAN_FIM] = dia + orc.mesesPlan * 30;
  x[o + G.PJ_ATRASO] = Math.round(atraso * escala);
  x[o + G.PJ_FIM] = x[o + G.PJ_PLAN_FIM] + (orc.mesesObra + x[o + G.PJ_ATRASO]) * 30;
  x[o + G.PJ_ORC] = orc.custo;
  x[o + G.PJ_DERRAP] = derr * escala;
  x[o + G.PJ_CUSTO] = orc.custo * (1 + x[o + G.PJ_DERRAP]);
  x[o + G.PJ_SEMANAL] = x[o + G.PJ_CUSTO] / Math.max(1, ((orc.mesesObra + x[o + G.PJ_ATRASO]) * 30) / 7);
  x[o + G.PJ_CAP] = orc.lugares; x[o + G.PJ_RED] = orc.reducao;
  x[o + G.PJ_ALUGA] = tipo === PROJECTO.NOVO && rng.chance(OB.aluguer.prob) ? 1 : 0;
  x[o + G.PJ_PAGO] = 0;
  financiar(e, c, orc.custo, tipo, dia, rng);
  e.registar(dia, c, 'infra', `${NOME_PROJECTO[tipo]} do ${w.clubes[c].nome} aprovada${tipo !== PROJECTO.RENOVACAO ? ` (${orc.lugares.toLocaleString('pt-PT')} lugares)` : ''}: orçamento ${M(orc.custo)}, conclusão prevista em ${anoDe(dia + (orc.mesesPlan + orc.mesesObra) * 30)}`, orc.custo);
  return orc;
}

/** Mistura de financiamento: caixa, banco (limitado), dono, adiantamento de naming, venda do estádio antigo, apoio
 *  público e obrigações dos sócios. As entradas não são receita (empréstimos e capital); a dívida entra no Prompt 12. */
function financiar(e: Economia, c: number, custo: number, tipo: number, dia: number, rng: Rng) {
  const w = e.w, s = e.clubes, x = s.p23, o = k(c), receita = Math.max(1, s.receitaPrevista[c]);
  let resto = custo;
  const reserva = (FI.reserva_meses / 12) * receita;
  const caixa = Math.min(resto, Math.max(0, (s.caixa[c] - reserva) * FIN.caixa));
  x[o + G.FIN_CAIXA] = caixa; resto -= caixa;
  if (resto <= 0) return;
  // Apoio público (municipal/estatal; mais provável antes de um grande torneio no país).
  const torneio = FIN.apoio_publico.torneio[w.clubes[c].pais];
  const pPub = PROPRIEDADES[x[o + G.PROP]] === 'municipal' ? FIN.apoio_publico.prob_municipal : torneio && anoDe(dia) <= torneio && anoDe(dia) >= torneio - 6 ? 0.5 : FIN.apoio_publico.prob;
  if (tipo !== PROJECTO.RENOVACAO && rng.chance(pPub)) {
    const v = Math.min(resto, custo * sorteio(rng, FIN.apoio_publico.fraccao));
    s.mover(c, v, 'capital', 'apoio público ao estádio'); x[o + G.FIN_PUBLICO] = v; resto -= v;
  }
  // Estádio novo: adiantamento de naming (contrato de 15–25 anos) e venda do antigo (se for do clube).
  if (tipo === PROJECTO.NOVO && resto > 0) {
    if (w.reputacao[c] >= ESTADIO.naming.rep_min) {
      const anos = Math.round(sorteio(rng, FIN.naming_anos)), valor = valorNaming(e, c);
      const adiant = Math.min(resto, FIN.naming_adiantamento * valor * anos * 0.25);
      x[o + G.NAMING] = Math.max(x[o + G.NAMING], valor * (1 - (FIN.naming_adiantamento * 0.25)));
      x[o + G.NAMING_FIM] = anoDe(dia) + anos;
      s.mover(c, adiant, 'emprestimos', 'adiantamento do contrato de naming'); x[o + G.FIN_NAMING] = adiant; resto -= adiant;
    }
    if (PROPRIEDADES[x[o + G.PROP]] === 'proprio' && resto > 0) {
      const v = Math.min(resto, FIN.venda_antigo * x[o + G.REPOS]);
      s.mover(c, v, 'capital', 'venda do estádio antigo'); x[o + G.FIN_OUTROS] += v; resto -= v;
    }
  }
  const d = e.donos[c];
  if (d && resto > 0) {
    if (d.tipo === 'adeptos' && tipo !== PROJECTO.RENOVACAO) {
      const v = Math.min(resto, FIN.obrigacoes_socios * custo);
      s.mover(c, v, 'emprestimos', 'obrigações dos sócios'); e.dividas.emprestar(s, c, 'banco', v, dia, FIN.juro_banco / 24); x[o + G.FIN_OUTROS] += v; resto -= v;
    } else {
      const v = Math.min(resto, FIN.dono * custo, Math.max(0, capacidadeAnual(d)));
      if (v > 0) { s.mover(c, v, 'capital', 'capital do dono para o estádio'); s.injeccoes[c] += v; x[o + G.FIN_DONO] = v; resto -= v; }
    }
  }
  if (resto > 0) {
    const lim = Math.max(0, FIN.divida_receita * receita - s.divida(c));
    const v = Math.min(resto, lim);
    if (v > 0) { s.mover(c, v, 'emprestimos', 'empréstimo bancário para o estádio'); e.dividas.emprestar(s, c, 'banco', v, dia, FIN.juro_banco / 12); x[o + G.FIN_BANCO] = v; resto -= v; }
  }
  // O que falta paga-se da tesouraria ao longo da obra.
  x[o + G.FIN_CAIXA] += Math.max(0, resto);
}

// ---------------------------------------------------------------- obras dos blocos e do scouting

/** Custo e prazo de uma obra num bloco: melhorar (Q+1) ou renovar (repõe a condição). */
export function orcamentoBloco(e: Economia, c: number, b: number, modo: 1 | 2): { custo: number; semanas: number } {
  const x = e.clubes.p23, o = k(c), tipo = INSTALACAO_DO_BLOCO[BLOCOS[b]], t = INFRA[tipo];
  const q = x[o + G.Q + b], idx = x[o + G.CUSTO_PAIS] || 1;
  const base = (idx * t.base * Math.pow(t.crescimento, modo === 1 ? q : q - 1)) / 2;
  const [a, z] = INSTALACOES.prazo_meses[tipo as 'treino' | 'medico' | 'academia'];
  const meses = modo === 1 ? (a + z) / 2 : a / 2;
  return { custo: modo === 1 ? base : base * INSTALACOES.renovar_fraccao, semanas: Math.round((meses * 30) / 7) };
}

/** Lança uma obra num bloco (uma por bloco). Devolve null se esse bloco já estiver em obra ou no máximo. */
export function obraBloco(e: Economia, c: number, b: number, modo: 1 | 2, dia: number) {
  const x = e.clubes.p23, o = k(c);
  if (x[o + G.BO_FIM + b]) return null;
  if (modo === 1 && x[o + G.Q + b] >= 10) return null;
  const rng = Rng.de(e.w.semente, 'bloco23', e.w.clubes[c].id, dia, b);
  const R = INSTALACOES.risco, orc = orcamentoBloco(e, c, b, modo);
  const custo = orc.custo * (rng.chance(R.derrapagem_prob) ? 1 + R.derrapagem_media * 2 * rng.next() : 1);
  const semanas = orc.semanas + (rng.chance(R.atraso_prob) ? Math.round((rng.int(1, R.atraso_max_meses) * 30) / 7) : 0);
  x[o + G.BO_TIPO + b] = modo; x[o + G.BO_INI + b] = dia; x[o + G.BO_FIM + b] = dia + semanas * 7; x[o + G.BO_SEMANAL + b] = custo / semanas; x[o + G.BO_CUSTO + b] = custo; x[o + G.BO_PAGO + b] = 0;
  return { custo, semanas };
}

function limparBloco(x: Float64Array, o: number, b: number) { for (const g of [G.BO_TIPO, G.BO_INI, G.BO_FIM, G.BO_SEMANAL, G.BO_CUSTO, G.BO_PAGO]) x[o + g + b] = 0; }

function concluirObraBloco(e: Economia, c: number, b: number, dia: number) {
  const x = e.clubes.p23, o = k(c);
  if (x[o + G.BO_TIPO + b] === 1) x[o + G.Q + b] = Math.min(10, x[o + G.Q + b] + 1);
  x[o + G.C + b] = Math.max(x[o + G.C + b], INSTALACOES.condicao_obra);
  if (c === (e.w.motor?.clubeUtilizador ?? -1)) e.registar(dia, c, 'infra', `${NOME_BLOCO[BLOCOS[b]]}: obra concluída (qualidade ${x[o + G.Q + b]}, condição ${Math.round(x[o + G.C + b])})`);
  limparBloco(x, o, b);
  sincronizarNiveis(e, c);
}

/** Crise de caixa: obras dos blocos suspensas (perde-se o já pago). */
export function suspenderBlocos(e: Economia, c: number) {
  const x = e.clubes.p23, o = k(c);
  for (let b = 0; b < N_BLOCOS; b++) if (x[o + G.BO_FIM + b]) limparBloco(x, o, b);
}

/** Obras em curso de um clube (blocos, scouting e estádio), com o que falta pagar. */
export interface ObraEmCurso { alvo: 'bloco' | 'scouting' | 'estadio'; bloco: number; nome: string; modo: string; inicio: number; fim: number; custo: number; pago: number; semanal: number; primeira: number; atraso: number; fase: string }
export function obrasEmCurso(e: Economia, c: number, dia: number): ObraEmCurso[] {
  const s = e.clubes, x = s.p23, o = k(c), out: ObraEmCurso[] = [];
  if (x[o + G.PJ_TIPO]) out.push({ alvo: 'estadio', bloco: -1, nome: 'Estádio', modo: NOME_PROJECTO[x[o + G.PJ_TIPO]], inicio: x[o + G.PJ_INI], fim: x[o + G.PJ_FIM], custo: x[o + G.PJ_CUSTO], pago: x[o + G.PJ_PAGO], semanal: x[o + G.PJ_SEMANAL],
    primeira: Math.max(dia, x[o + G.PJ_PLAN_FIM]), atraso: x[o + G.PJ_ATRASO], fase: x[o + G.PJ_FASE] === FASE.PLANEAMENTO ? 'planeamento' : 'obra' });
  for (let b = 0; b < N_BLOCOS; b++) {
    const fim = x[o + G.BO_FIM + b];
    if (!fim) continue;
    const sem = x[o + G.BO_SEMANAL + b], falta = (Math.max(0, fim - dia) / 7) * sem, custo = x[o + G.BO_CUSTO + b] || falta;
    out.push({ alvo: 'bloco', bloco: b, nome: NOME_BLOCO[BLOCOS[b]], modo: x[o + G.BO_TIPO + b] === 1 ? 'Melhorar' : 'Renovar', inicio: x[o + G.BO_INI + b] || dia, fim, custo, pago: x[o + G.BO_CUSTO + b] ? x[o + G.BO_PAGO + b] : 0, semanal: sem, primeira: dia, atraso: 0, fase: 'obra' });
  }
  const kr = c * N_INFRA + TIPOS_INFRA.indexOf('recrutamento');
  if (s.obraFim[kr] > 0 && s.obraSemanal[kr] > 0) {
    const falta = (Math.max(0, s.obraFim[kr] - dia) / 7) * s.obraSemanal[kr], custo = x[o + G.SC_CUSTO] || falta;
    out.push({ alvo: 'scouting', bloco: -1, nome: 'Departamento de Scouting', modo: 'Melhorar', inicio: x[o + G.SC_INI] || dia, fim: s.obraFim[kr], custo, pago: x[o + G.SC_PAGO], semanal: s.obraSemanal[kr], primeira: dia, atraso: 0, fase: 'obra' });
  }
  return out;
}

/** Quanto custa cancelar já uma obra: indemnização ao empreiteiro e, no estádio, os apoios que se devolvem. */
export function custoCancelar(e: Economia, c: number, q: ObraEmCurso): { indemnizacao: number; devolver: number } {
  const x = e.clubes.p23, o = k(c), K = INSTALACOES.cancelar;
  if (q.alvo !== 'estadio') return { indemnizacao: K.obra * Math.max(0, q.custo - q.pago), devolver: 0 };
  return { indemnizacao: q.fase === 'planeamento' ? K.estadio_planeamento * q.custo : K.obra * Math.max(0, q.custo - q.pago), devolver: x[o + G.FIN_PUBLICO] + x[o + G.FIN_NAMING] + (x[o + G.PJ_TIPO] === PROJECTO.NOVO && e.donos[c]?.tipo !== 'adeptos' ? x[o + G.FIN_OUTROS] : 0) };
}

/** Cancela uma obra do clube (botão próprio): perde-se o já pago; os empréstimos e o capital do dono ficam. */
export function cancelarObra(e: Economia, c: number, alvo: ObraEmCurso['alvo'], bloco: number, dia: number): string | null {
  const s = e.clubes, x = s.p23, o = k(c), q = obrasEmCurso(e, c, dia).find((y) => y.alvo === alvo && (alvo !== 'bloco' || y.bloco === bloco));
  if (!q) return 'Essa obra já não está em curso.';
  const { indemnizacao, devolver } = custoCancelar(e, c, q);
  if (devolver > 0 && s.paraPagar(c) < devolver + indemnizacao) return `Para cancelar é preciso devolver ${M(devolver)} de apoios e adiantamentos, e a caixa não chega.${proximaEntrada(e, c, dia)}`;
  if (indemnizacao > 0) s.lancar(c, 'obras', indemnizacao, `cancelamento da obra: ${q.nome}`);
  if (devolver > 0) s.mover(c, -devolver, 'capital', 'devolução dos apoios ao estádio');
  if (alvo === 'bloco') limparBloco(x, o, bloco);
  else if (alvo === 'scouting') { const kr = c * N_INFRA + TIPOS_INFRA.indexOf('recrutamento'); s.obraFim[kr] = 0; s.obraSemanal[kr] = 0; x[o + G.SC_INI] = x[o + G.SC_CUSTO] = x[o + G.SC_PAGO] = 0; }
  else { if (x[o + G.FIN_NAMING]) { x[o + G.NAMING] = 0; x[o + G.NAMING_FIM] = 0; } limparProjecto(x, o); }
  e.registar(dia, c, 'infra', `${q.nome}: obra cancelada${q.pago > 0 ? ` (${M(q.pago)} já pagos)` : ''}`, indemnizacao);
  return null;
}

export type ObraIA = { bloco: number; modo: 1 | 2 } | { scouting: true };

/** IA mensal das obras das instalações: repor a condição baixa primeiro; depois melhorar o bloco com melhor ganho por euro,
 *  até ao tecto da reputação (o score do Prompt 3: ganho × ambição × folga / custo). */
export function decidirObraIA(e: Economia, c: number, dia: number): ObraIA | null {
  const w = e.w, s = e.clubes, x = s.p23, o = k(c);
  if (s.administracaoAte[c] || s.emFaltaCaixa(c)) return null;
  let emCurso = s.obraFim[c * N_INFRA + TIPOS_INFRA.indexOf('recrutamento')] > dia ? 1 : 0;
  for (let b = 0; b < N_BLOCOS; b++) if (x[o + G.BO_FIM + b]) emCurso++;
  if (emCurso >= OBRAS_IA.simultaneas) return null;
  const receita = Math.max(1, s.receitaPrevista[c]);
  const reserva = (FI.reserva_meses / 12) * receita;
  const pode = (custo: number) => s.caixa[c] - custo >= reserva + reservaDefice(e, c) && custo <= 1.5 * Math.max(s.orcInfra[c], 1);
  const amb = 0.5 + ((e.donos[c]?.atributos.ambicao ?? 10) / 20 + w.reputacao[c] / 100) / 2;
  // 1) Condição baixa (ou exigida pela licença): renovar.
  const exige = x[o + G.LIC_MOTIVO] & MOTIVO.INSTALACOES && w.liga[c] >= 0 ? licencaClube(e, c).condicao_instalacoes : 0;
  for (let b = 0; b < N_BLOCOS; b++) {
    if (x[o + G.BO_FIM + b]) continue;
    if (x[o + G.C + b] < Math.max(IAO.renovar_bloco, exige + 5) && pode(orcamentoBloco(e, c, b, 2).custo)) return { bloco: b, modo: 2 };
  }
  // 2) Melhorar.
  const tecto = Math.min(10, Math.floor(OBRAS_IA.folga_reputacao + (9 * w.reputacao[c]) / 100));
  let melhor: ObraIA | null = null, mv = 0;
  for (let b = 0; b < N_BLOCOS; b++) {
    if (x[o + G.BO_FIM + b]) continue;
    const q = x[o + G.Q + b];
    if (q >= tecto) continue;
    const { custo } = orcamentoBloco(e, c, b, 1);
    if (!pode(custo)) continue;
    const v = (OBRAS_IA.ganho[INSTALACAO_DO_BLOCO[BLOCOS[b]]] * amb * (tecto - q)) / custo;
    if (v > mv) { mv = v; melhor = { bloco: b, modo: 1 }; }
  }
  const kr = c * N_INFRA + TIPOS_INFRA.indexOf('recrutamento'), qr = s.infra[kr];
  if (qr < tecto && !(s.obraFim[kr] > dia)) {
    const t = INFRA.recrutamento, custo = (x[o + G.CUSTO_PAIS] || 1) * t.base * Math.pow(t.crescimento, qr);
    const v = (OBRAS_IA.ganho.recrutamento * amb * (tecto - qr)) / custo;
    if (pode(custo) && v > mv) return { scouting: true };
  }
  return melhor;
}

// ---------------------------------------------------------------- mês: licenciamento e crises

/** Licença da liga do clube com a derrogação de capacidade (percentil 10 das capacidades da liga). */
export function licencaClube(e: Economia, c: number) {
  const w = e.w, l = w.liga[c], L = w.ligas[l].regras, lic = licencaDe(L.id, L.nivel);
  // Base fixa (capacidade no arranque): as ampliações forçadas não sobem o mínimo dos outros.
  const caps = w.ligas[l].clubes.filter((d) => d < e.clubes.n).map((d) => e.clubes.p23[k(d) + G.CAP0] || e.clubes.capacidade[d]).sort((a, b) => a - b);
  if (caps.length) lic.capacidade = Math.min(lic.capacidade, caps[Math.floor(DERROGACAO_CAPACIDADE.percentil * (caps.length - 1))]);
  return lic;
}

/** Licenciamento (mensal): aviso (6–12 meses) → obras obrigatórias → jogar noutro estádio → multa → sanção na reincidência.
 *  Um projecto aprovado e em curso dá tolerância; a IA trata logo do aviso. */
export function licenca23(e: Economia, c: number, dia: number) {
  const w = e.w, s = e.clubes, x = s.p23, o = k(c), l = w.liga[c];
  if (l < 0) return;
  const lic = licencaClube(e, c);
  const europa = s.p22[c * N_F + F.EUROPA] > 0 ? LICENCA_UEFA.conference : 0;
  const m = motivosLicenca(x, o, s.capacidade[c], lic, europa);
  const util = c === (w.motor?.clubeUtilizador ?? -1), nome = w.clubes[c].nome;
  const data = (d: number) => MES_ANO.format(d * 864e5);
  if (!m) {
    if (x[o + G.LIC_EST]) { if (util) e.registar(dia, c, 'infra', `Licença do ${nome}: requisitos cumpridos, processo encerrado`); x[o + G.LIC_EST] = LIC.OK; x[o + G.LIC_MOTIVO] = 0; x[o + G.LIC_PRAZO] = 0; }
    return;
  }
  x[o + G.LIC_MOTIVO] = m;
  const grave = !!(m & MOTIVO.CAPACIDADE) && s.capacidade[c] < PL.folga_capacidade * lic.capacidade;
  const tolerancia = x[o + G.PJ_TIPO] > 0 && !(m & MOTIVO.INSTALACOES) && !grave;
  const est = x[o + G.LIC_EST];
  if (est === LIC.OK) {
    const rng = Rng.de(w.semente, 'licenca23', w.clubes[c].id, dia);
    x[o + G.LIC_EST] = LIC.AVISO;
    x[o + G.LIC_PRAZO] = dia + Math.round(sorteio(rng, PL.aviso_meses)) * 30;
    e.registar(dia, c, 'infra', `Licença do ${nome} em risco (${textoMotivos(m)}): prazo até ${data(x[o + G.LIC_PRAZO])}`);
    if (!util && rng.chance(PL.ia_corrige_aviso)) corrigirLicenca(e, c, m, dia, 2);
    return;
  }
  if (tolerancia) { x[o + G.LIC_PRAZO] = Math.max(x[o + G.LIC_PRAZO], x[o + G.PJ_FIM] + 30); if (est > LIC.AVISO && est !== LIC.OUTRO_ESTADIO) x[o + G.LIC_EST] = LIC.AVISO; return; }
  if (dia < x[o + G.LIC_PRAZO]) return;
  // Défice grave de lotação com a obra em curso: joga noutro estádio até ao fim da obra (sem multa).
  if (est === LIC.OUTRO_ESTADIO && grave && x[o + G.PJ_TIPO]) { x[o + G.LIC_PRAZO] = Math.max(dia + 30, x[o + G.PJ_FIM] + 30); return; }
  if (est === LIC.AVISO) {
    x[o + G.LIC_EST] = LIC.OBRAS; x[o + G.LIC_PRAZO] = dia + PL.obras_meses * 30;
    e.registar(dia, c, 'infra', `Licença do ${nome}: obras obrigatórias (${textoMotivos(m)}) até ${data(x[o + G.LIC_PRAZO])}`);
    corrigirLicenca(e, c, m, dia, 2);
  } else if (est === LIC.OBRAS) {
    x[o + G.LIC_EST] = LIC.OUTRO_ESTADIO; x[o + G.LIC_PRAZO] = dia + PL.outro_estadio_meses * 30;
    e.registar(dia, c, 'infra', `Licença do ${nome}: o clube tem de jogar noutro estádio até cumprir (${textoMotivos(m)})`);
  } else if (est === LIC.OUTRO_ESTADIO || est === LIC.MULTA) {
    const multa = PL.multa * s.receitaPrevista[c];
    s.lancar(c, 'multas', multa, 'multa do licenciamento');
    x[o + G.LIC_REINC]++;
    if (x[o + G.LIC_REINC] >= 2) {
      e.penalizar(c, PL.pontos_reincidencia, 'licenciamento: reincidência', dia);
      x[o + G.LIC_EST] = LIC.SANCAO;
      e.registar(dia, c, 'infra', `Licença do ${nome}: reincidência — multa de ${M(multa)} e −${PL.pontos_reincidencia} pontos`, multa);
    } else {
      x[o + G.LIC_EST] = LIC.MULTA;
      e.registar(dia, c, 'infra', `Licença do ${nome}: multa de ${M(multa)} por incumprimento`, multa);
    }
    x[o + G.LIC_PRAZO] = dia + PL.outro_estadio_meses * 30;
    corrigirLicenca(e, c, m, dia, 2);
  } else {
    x[o + G.LIC_EST] = LIC.AVISO; x[o + G.LIC_PRAZO] = dia + PL.obras_meses * 30;
  }
}

/** Obras para cumprir a licença (a IA logo no aviso; obrigatórias para todos depois do prazo). */
export function corrigirLicenca(e: Economia, c: number, m: number, dia: number, origem: number) {
  const w = e.w, s = e.clubes, x = s.p23, o = k(c), l = w.liga[c];
  if (l < 0) return;
  const lic = licencaClube(e, c);
  if (m & MOTIVO.RELVADO) {
    const custo = 0.004 * x[o + G.REPOS] + 300_000 * (x[o + G.CUSTO_PAIS] || 1);
    s.lancar(c, 'obras', custo, 'relvado novo (licença)'); x[o + G.RELVADO] = RELVADOS.indexOf('hibrido');
  }
  if (m & MOTIVO.INSTALACOES) for (const b of [0, 4]) if (x[o + G.C + b] < lic.condicao_instalacoes + 5) obraBloco(e, c, b, 2, dia);
  if (x[o + G.PJ_TIPO]) return;
  if (m & MOTIVO.CAPACIDADE || (m & MOTIVO.UEFA && s.capacidade[c] < ESTADIO.uefa.cat3)) {
    const alvo = Math.max(Math.round(lic.capacidade * 1.05), m & MOTIVO.UEFA ? ESTADIO.uefa.cat3 + 200 : 0);
    iniciarProjecto(e, c, alvo > 2 * s.capacidade[c] ? PROJECTO.NOVO : PROJECTO.AMPLIACAO, alvo, dia, origem);
  } else if (m & (MOTIVO.ESTADO | MOTIVO.UEFA)) iniciarProjecto(e, c, PROJECTO.RENOVACAO, s.capacidade[c], dia, origem);
}

// ---------------------------------------------------------------- fecho da época

/** Fecho da época de um clube: pressão (3 épocas), desgaste, nível derivado, naming, crises nos projectos, fecho de
 *  sectores e a decisão de obra do estádio da IA. Antes do fecho do Prompt 22 (lê a ocupação da época). */
export function fecharEpoca23(e: Economia, c: number, ano: number, dia: number, desceu: boolean, util: boolean) {
  const w = e.w, s = e.clubes, x = s.p23, o = k(c), y = s.p22, oF = c * N_F;
  if (!x[o + G.INICIADO]) return;
  const rng = Rng.de(w.semente, 'epoca23', w.clubes[c].id, ano);
  fecharPressao(x, o);
  const jogos = y[oF + F.JOGOS];
  x[o + G.OCUP_ULT] = jogos ? y[oF + F.OCUP_SOMA] / jogos : x[o + G.OCUP_ULT];
  x[o + G.ESG_ULT] = jogos ? y[oF + F.ESG] / jogos : 0;
  if (desceu) x[o + G.ULT_DESCIDA] = ano;
  desgasteAnual(x, o, ano, rng);
  actualizarNivelEstadio(e, c, ano + 1);
  // Naming: renova pelo valor de mercado (reputação).
  if (x[o + G.NAMING] > 0 && x[o + G.NAMING_FIM] && ano >= x[o + G.NAMING_FIM]) {
    const novo = valorNaming(e, c) * Math.min(1, x[o + G.NAMING] / Math.max(1, valorNaming(e, c)) + 0.3);
    if (util) e.registar(dia, c, 'comercial', `Naming do estádio renovado: ${M(novo)} por ano (antes ${M(x[o + G.NAMING])})`, novo);
    x[o + G.NAMING] = novo; x[o + G.NAMING_FIM] = ano + rng.int(5, 10);
  }
  // Crises: descida, crise financeira ou mudança de dono atrasam, redimensionam ou cancelam o projecto.
  const desde = e.donos[c]?.desde ?? 0, trocaDono = desde !== x[o + G.DONO_DESDE] && x[o + G.DONO_DESDE] !== 0;
  x[o + G.DONO_DESDE] = desde;
  if (x[o + G.PJ_TIPO] && x[o + G.PJ_TIPO] !== PROJECTO.RENOVACAO && (desceu || s.saude[c] >= 2 || trocaDono)) crise(e, c, dia, rng);
  // Fecho de sectores: ocupação < 50% durante 3 épocas, bem abaixo da média da liga, uma só vez (até nova obra de
  // lotação), com um piso (licença com folga, 5 000 lugares) e sem obra de lotação nos últimos 12 anos.
  const R = ESTADIO.reduzir;
  x[o + G.BAIXA_ANOS] = jogos && x[o + G.OCUP_ULT] < R.ocupacao ? x[o + G.BAIXA_ANOS] + 1 : 0;
  if (x[o + G.BAIXA_ANOS] >= R.epocas && !x[o + G.PJ_TIPO] && !util && !x[o + G.CAP_FECHADA] && w.liga[c] >= 0 && ano - x[o + G.ULT_AMPL] >= IAO.intervalo_lotacao) {
    const antes = s.capacidade[c], novo = Math.round(antes * (1 - R.fraccao));
    const pares = w.ligas[w.liga[c]].clubes.filter((d) => d < s.n && s.p23[k(d) + G.OCUP_ULT] > 0);
    const media = pares.reduce((a, d) => a + s.p23[k(d) + G.OCUP_ULT], 0) / Math.max(1, pares.length);
    const piso = Math.max(R.min_lugares, R.folga_licenca * licencaClube(e, c).capacidade);
    if (x[o + G.OCUP_ULT] < 0.85 * media && novo >= piso && rng.chance(R.prob)) {
      s.capacidade[c] = novo; w.clubes[c].capacidade = novo;
      x[o + G.CAP_FECHADA] += antes - novo; x[o + G.BAIXA_ANOS] = 0; x[o + G.ULT_AMPL] = ano;
      e.registar(dia, c, 'infra', `${w.clubes[c].nome} fecha sectores do estádio: ${antes.toLocaleString('pt-PT')} → ${novo.toLocaleString('pt-PT')} lugares`);
      actualizarNivelEstadio(e, c, ano + 1);
    }
  }
  if (!util) decidirEstadioIA(e, c, ano, dia, rng);
}

function crise(e: Economia, c: number, dia: number, rng: Rng) {
  const s = e.clubes, x = s.p23, o = k(c), C = OB.crise, nome = e.w.clubes[c].nome, tipo = x[o + G.PJ_TIPO];
  const u = rng.next();
  if (u < C.cancelar) {
    e.registar(dia, c, 'infra', `${NOME_PROJECTO[tipo]} do ${nome} cancelada (perdem-se ${M(x[o + G.PJ_PAGO])} já gastos)`, x[o + G.PJ_PAGO]);
    e.projectos23.cancelados++;
    limparProjecto(x, o);
  } else if (u < C.cancelar + C.redimensionar && tipo !== PROJECTO.RENOVACAO) {
    const cap = s.capacidade[c], ganho = x[o + G.PJ_CAP] - cap;
    x[o + G.PJ_CAP] = Math.round(cap + ganho * (1 - C.reduzir));
    const corte = (x[o + G.PJ_CUSTO] - x[o + G.PJ_PAGO]) * C.reduzir;
    x[o + G.PJ_CUSTO] -= corte;
    e.registar(dia, c, 'infra', `${NOME_PROJECTO[tipo]} do ${nome} redimensionada para ${x[o + G.PJ_CAP].toLocaleString('pt-PT')} lugares`);
  } else if (u < C.cancelar + C.redimensionar + C.atrasar) {
    const meses = rng.int(C.atraso_meses[0], C.atraso_meses[1]);
    x[o + G.PJ_FIM] += meses * 30; x[o + G.PJ_ATRASO] += meses;
    if (x[o + G.PJ_FASE] === FASE.PLANEAMENTO) x[o + G.PJ_PLAN_FIM] += meses * 30;
    e.projectos23.atrasados++;
    e.registar(dia, c, 'infra', `${NOME_PROJECTO[tipo]} do ${nome} atrasada ${meses} meses`);
  }
}

/** Decisão anual da IA sobre o estádio. Constrói só se TODAS as condições se verificarem (pressão persistente ou estado
 *  muito baixo ou licença em risco; capacidade financeira; desempenho estável; ambição e riqueza do dono). */
export function decidirEstadioIA(e: Economia, c: number, ano: number, dia: number, rng: Rng) {
  const w = e.w, s = e.clubes, x = s.p23, o = k(c), l = w.liga[c];
  if (l < 0 || x[o + G.PJ_TIPO] || s.administracaoAte[c] || s.saude[c] >= 2) return;
  const rep = w.reputacao[c], receita = Math.max(1, s.receitaPrevista[c]);
  // Estado: renovar quando muito baixo (ou baixo, com alguma probabilidade).
  const est = x[o + G.ESTADO], minLic = licencaClube(e, c).estado;
  const renovar = est < Math.max(IAO.estado_critico, minLic + 5) || (est < IAO.estado_renovar && rng.chance(IAO.prob_renovar));
  const podeCusto = (custo: number, mult = 1) => custo <= IAO.custo_receita * mult * receita && s.caixa[c] >= IAO.caixa_custo * custo + reservaDefice(e, c) && s.divida(c) <= IAO.divida_receita * receita;
  if (renovar) {
    const orc = orcamentoProjecto(e, c, PROJECTO.RENOVACAO, s.capacidade[c]);
    if (podeCusto(orc.custo, 1) || est < IAO.estado_critico - 10) { iniciarProjecto(e, c, PROJECTO.RENOVACAO, s.capacidade[c], dia, 0); return; }
  }
  // Pressão persistente (3 épocas).
  const pMin = pressaoMinima(x, o, IAO.epocas_pressao);
  if (pMin < IAO.pressao_ampliar || ano - x[o + G.ULT_AMPL] < IAO.intervalo_lotacao) return;
  // Desempenho: sem descida nos últimos anos, resultado médio ≥ 0 em 3 anos, posições estáveis (5 anos), ocupação alta.
  if (ano - x[o + G.ULT_DESCIDA] <= IAO.sem_descida || x[o + G.OCUP_ULT] < IAO.ocupacao) return;
  const bal = (s.balancos[c] ?? []).slice(-5);
  const res3 = bal.slice(-3);
  if (res3.length && res3.reduce((a, b) => a + b.resultado, 0) / res3.length < 0) return;
  if (bal.length >= 3) {
    const pos = bal.map((b) => b.posicao).filter((p) => p > 0);
    const m = pos.reduce((a, p) => a + p, 0) / Math.max(1, pos.length);
    if (pos.some((p) => Math.abs(p - m) > 8)) return;
  }
  // Dono: ambição e riqueza.
  const d = e.donos[c], amb = (d?.atributos.ambicao ?? 10) / 20, riq = (d?.atributos.riqueza ?? 10) / 20;
  if (!rng.chance(IAO.prob_lancar * (0.4 + amb) * (0.6 + 0.8 * riq))) return;
  const pequeno = rep < IAO.pequeno;
  const cap = s.capacidade[c];
  const procura = cap * x[o + G.P3A];
  const L = w.ligas[l].regras;
  const principal = IAO.ligas_principais.includes(L.id);
  const novos = w.ligas[l].clubes.filter((d2) => d2 < s.n && s.p23[k(d2) + G.ULT_NOVO] > ano - 10 && s.p23[k(d2) + G.ULT_NOVO] !== s.p23[k(d2) + G.ANO_CONS] - 0 ? true : d2 < s.n && s.p23[k(d2) + G.PJ_TIPO] === PROJECTO.NOVO).length;
  const tecto = principal ? IAO.tecto_decada.principais : IAO.tecto_decada.outras;
  const querNovo = !pequeno && pMin >= IAO.pressao_novo && ano - x[o + G.ULT_NOVO] >= IAO.intervalo_novo && novos < tecto && (est < 70 || ano - x[o + G.ANO_CONS] > 40);
  if (querNovo) {
    const lug = Math.round(Math.min(cap * sorteio(rng, OB.novo.factor), procura * 1.05) / 500) * 500;
    const orc = orcamentoProjecto(e, c, PROJECTO.NOVO, lug);
    // Score do Prompt 3: ganho (lugares a mais × ocupação) × ambição / custo — só avança se a receita extra paga a obra em ≤ 40 anos.
    const ganho = (lug - cap) * e.bilheteiraPrevista(c) / Math.max(1, cap);
    if (lug > cap * 1.1 && podeCusto(orc.custo, 2.5) && ganho * 40 * (0.5 + amb) >= orc.custo * 0.5) { iniciarProjecto(e, c, PROJECTO.NOVO, lug, dia, 0); return; }
  }
  const recentes = w.ligas[l].clubes.filter((d2) => d2 < s.n && s.p23[k(d2) + G.ULT_AMPL] > ano - 10).length;
  if (recentes >= Math.max(1, Math.round(IAO.ampliacoes_decada * w.ligas[l].clubes.length))) return;
  const fr = pequeno ? Math.min(IAO.ampliacao_pequeno_max, sorteio(rng, OB.ampliacao.fraccao)) : sorteio(rng, OB.ampliacao.fraccao);
  const lug = Math.round(Math.min(cap * (1 + fr), Math.max(procura, cap * 1.05)) / 100) * 100;
  if (lug <= cap * 1.04) return;
  const orc = orcamentoProjecto(e, c, PROJECTO.AMPLIACAO, lug);
  if (podeCusto(orc.custo)) iniciarProjecto(e, c, PROJECTO.AMPLIACAO, lug, dia, 0);
}

// ---------------------------------------------------------------- vista (UI)

export function fichaEstadio(e: Economia, c: number) {
  const s = e.clubes, x = s.p23, o = k(c), w = e.w;
  const lic = w.liga[c] >= 0 ? licencaDe(w.ligas[w.liga[c]].regras.id, w.ligas[w.liga[c]].regras.nivel) : null;
  return {
    nome: w.clubes[c].estadio || `Estádio do ${w.clubes[c].nome}`, cidade: w.clubes[c].cidade, capacidade: s.capacidade[c],
    anoConstrucao: x[o + G.ANO_CONS], anoReforma: x[o + G.ANO_REF], estado: x[o + G.ESTADO], propriedade: PROPRIEDADES[x[o + G.PROP]],
    partilha: e.estadio23Texto.get(`p${c}`) ?? '', naming: x[o + G.NAMING], namingNome: e.estadio23Texto.get(`n${c}`) ?? '', namingFim: x[o + G.NAMING_FIM],
    hospitalidade: x[o + G.HOSP_CAP], uefa: x[o + G.UEFA], pista: !!x[o + G.PISTA], relvado: RELVADOS[x[o + G.RELVADO]], renda: x[o + G.RENDA],
    nivel: s.infra[c * N_INFRA], pressao: x[o + G.P3_N] ? [x[o + G.P3A], x[o + G.P3B], x[o + G.P3C]].slice(0, x[o + G.P3_N]) : [],
    pressaoActual: x[o + G.PR_N] ? x[o + G.PR_SOMA] / x[o + G.PR_N] : 0, ocupacao: x[o + G.OCUP_ULT], esgotados: x[o + G.ESG_ULT],
    manutencaoAno: x[o + G.RENDA] > 0 ? 0 : ESTADIO.manutencao * x[o + G.REPOS], reposicao: x[o + G.REPOS],
    projecto: x[o + G.PJ_TIPO] ? {
      tipo: NOME_PROJECTO[x[o + G.PJ_TIPO]], fase: x[o + G.PJ_FASE] === FASE.PLANEAMENTO ? 'Planeamento e licenças' : 'Obra', fim: x[o + G.PJ_FIM], orcamento: x[o + G.PJ_ORC],
      custo: x[o + G.PJ_CUSTO], pago: x[o + G.PJ_PAGO], lugares: x[o + G.PJ_CAP], reducao: x[o + G.PJ_RED], aluga: !!x[o + G.PJ_ALUGA], atraso: x[o + G.PJ_ATRASO],
      financiamento: { caixa: x[o + G.FIN_CAIXA], banco: x[o + G.FIN_BANCO], dono: x[o + G.FIN_DONO], naming: x[o + G.FIN_NAMING], publico: x[o + G.FIN_PUBLICO], outros: x[o + G.FIN_OUTROS] },
    } : null,
    licenca: { estado: NOME_LIC[x[o + G.LIC_EST]], codigo: x[o + G.LIC_EST], prazo: x[o + G.LIC_PRAZO], motivos: textoMotivos(x[o + G.LIC_MOTIVO]), requisitos: lic },
  };
}

export function blocosClube(e: Economia, c: number) {
  const x = e.clubes.p23, o = k(c);
  return BLOCOS.map((b, i) => {
    return { id: b, nome: NOME_BLOCO[b], q: x[o + G.Q + i], c: x[o + G.C + i], nivel: nivelBloco(x[o + G.Q + i], x[o + G.C + i]),
      obra: x[o + G.BO_FIM + i] ? { modo: x[o + G.BO_TIPO + i], fim: x[o + G.BO_FIM + i] } : null, ocupada: !!x[o + G.BO_FIM + i],
      melhorar: orcamentoBloco(e, c, i, 1), renovar: orcamentoBloco(e, c, i, 2) };
  });
}

/** Recomendações para o clube do utilizador (Estádio e Infraestruturas). */
export function recomendacoes(e: Economia, c: number): string[] {
  const x = e.clubes.p23, o = k(c), out: string[] = [];
  if (x[o + G.LIC_EST]) out.push(`Licença: ${NOME_LIC[x[o + G.LIC_EST]].toLowerCase()} — ${textoMotivos(x[o + G.LIC_MOTIVO])}.`);
  if (x[o + G.ESTADO] < IAO.estado_renovar) out.push(`O estado do estádio (${Math.round(x[o + G.ESTADO])}) já afasta público e hospitalidade: considera uma renovação.`);
  const p = pressaoMinima(x, o, IAO.epocas_pressao);
  if (p >= IAO.pressao_novo) out.push(`Procura acima da lotação há 3 épocas (pressão ${p.toFixed(2).replace('.', ',')}): há margem para um estádio novo ou uma ampliação grande.`);
  else if (p >= IAO.pressao_ampliar) out.push(`Pressão de lotação persistente (${p.toFixed(2).replace('.', ',')}): uma ampliação pagaria lugares vendidos.`);
  if (x[o + G.OCUP_ULT] && x[o + G.OCUP_ULT] < ESTADIO.reduzir.ocupacao) out.push('Ocupação abaixo de 50%: fechar sectores reduz a manutenção.');
  BLOCOS.forEach((b, i) => { if (x[o + G.C + i] < IAO.renovar_bloco) out.push(`${NOME_BLOCO[b]}: condição ${Math.round(x[o + G.C + i])} — renovar repõe o efeito.`); });
  return out;
}

/** Fecho de sectores por decisão do utilizador. */
export function fecharSectores(e: Economia, c: number, dia: number) {
  const s = e.clubes, x = s.p23, o = k(c), antes = s.capacidade[c];
  s.capacidade[c] = Math.round(antes * (1 - ESTADIO.reduzir.fraccao)); e.w.clubes[c].capacidade = s.capacidade[c];
  x[o + G.CAP_FECHADA] += antes - s.capacidade[c];
  e.registar(dia, c, 'infra', `Fecho de sectores: ${antes.toLocaleString('pt-PT')} → ${s.capacidade[c].toLocaleString('pt-PT')} lugares`);
  actualizarNivelEstadio(e, c, anoDe(dia));
}

export { maxOlheiros, SCOUTING_DEP };

// ---------------------------------------------------------------- obras por tipo antigo (objectivos da época e comando `obra`)

/** Próxima obra de uma infraestrutura pelo tipo antigo: estádio → renovação; treino/médico/academia → melhorar o bloco de
 *  menor Qualidade; recrutamento → Departamento de Scouting (+1). */
export function proximaObra(e: Economia, c: number, tipo: (typeof TIPOS_INFRA)[number]): { custo: number; bloco?: number } | null {
  const x = e.clubes.p23, o = k(c);
  if (tipo === 'estadio') return x[o + G.PJ_TIPO] ? null : { custo: orcamentoProjecto(e, c, PROJECTO.RENOVACAO, e.clubes.capacidade[c]).custo };
  if (tipo === 'recrutamento') {
    const q = e.clubes.infra[c * N_INFRA + TIPOS_INFRA.indexOf('recrutamento')], t = INFRA.recrutamento;
    return q >= 10 ? null : { custo: (x[o + G.CUSTO_PAIS] || 1) * t.base * Math.pow(t.crescimento, q) };
  }
  const bs = tipo === 'treino' ? [0, 1] : tipo === 'medico' ? [2, 3] : [4, 5];
  const b = bs.filter((i) => x[o + G.Q + i] < 10 && !x[o + G.BO_FIM + i]).sort((a, z) => x[o + G.Q + a] - x[o + G.Q + z] || a - z)[0];
  return b === undefined ? null : { custo: orcamentoBloco(e, c, b, 1).custo, bloco: b };
}

/** Há obra desta infraestrutura lançada desde `desde`? */
export function obraEmCurso(e: Economia, c: number, tipo: (typeof TIPOS_INFRA)[number], dia: number): boolean {
  const x = e.clubes.p23, o = k(c);
  if (tipo === 'estadio') return x[o + G.PJ_TIPO] > 0;
  if (tipo === 'recrutamento') return e.clubes.obraFim[c * N_INFRA + TIPOS_INFRA.indexOf('recrutamento')] > dia;
  const b = tipo === 'treino' ? 0 : tipo === 'medico' ? 2 : 4;
  return x[o + G.BO_FIM + b] > dia || x[o + G.BO_FIM + b + 1] > dia;
}

/** Lança a próxima obra de uma infraestrutura (tipo antigo). */
export function lancarObra(e: Economia, c: number, tipo: (typeof TIPOS_INFRA)[number], dia: number, origem = 1) {
  const p = proximaObra(e, c, tipo);
  if (!p) return null;
  if (tipo === 'estadio') return iniciarProjecto(e, c, PROJECTO.RENOVACAO, e.clubes.capacidade[c], dia, origem);
  if (tipo === 'recrutamento') return e.iniciarObra(c, 'recrutamento', dia);
  return obraBloco(e, c, p.bloco!, 1, dia);
}

/** Renda do estádio depois de mudar a propriedade (editor). */
export function calibrar23Renda(e: Economia, c: number) {
  const x = e.clubes.p23, o = k(c), prop = PROPRIEDADES[x[o + G.PROP]];
  x[o + G.RENDA] = prop === 'municipal' || prop === 'terceiros' ? ESTADIO.renda_municipal * e.bilheteiraPrevista(c) : 0;
}

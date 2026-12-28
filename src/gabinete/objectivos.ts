// Reunião de objectivos (19/12/2026; regras em config/objectivos.ts). A 1 de Julho o presidente (utilizador) fixa os
// objectivos da época; o treinador, o chefe de recrutamento, o director financeiro e o director comercial recomendam e
// dão parecer. Tudo ligado: a ambição na liga, na taça e na prova continental mexe na facturação prevista, nos
// orçamentos, nas camisolas e nos sócios; a decisão fixa os orçamentos e o objectivo que o dono avalia, e o plano de
// recrutamento (reunião de contratações) sai daqui. Sem decisão em `prazo_dias`, ficam as recomendações. Determinístico.
import { CALENDARIO } from '../config/calendario.ts';
import { AREAS, type Area } from '../config/objectivosAreas.ts';
import { objectivosAreas, prioridadesRecomendadas, aplicarEscolhas, type ObjArea } from './objectivosAreas.ts';
import { proximaObra, obraEmCurso } from '../economia/infra23Motor.ts';
import { OBJECTIVOS_EPOCA as K } from '../config/objectivos.ts';
import { TIPOS_INFRA, type TipoInfra } from '../config/infraestruturas.ts';
import { N_INFRA } from '../club/store.ts';
import { custoObra } from '../club/controlador.ts';
import { indiceRiqueza } from '../economia/contratos.ts';
import { unidadesAno } from '../economia/camisolas.ts';
import { valorMercado } from '../mercado/valor.ts';
import { mediaOnze, necessidades, plantelUtil } from './recrutamento.ts';
import { FASES_CONT, FASES_TACA, NOME_CONT, NOME_TACA, lugaresAmbicao, realismo, realismoFase, recomendar,
  type BaseObjectivos, type EscolhaObjectivos, type ObjCont, type ObjLiga, type ObjTaca, type Realismo, type Recomendacoes } from './objectivosCalc.ts';
import type { World } from '../engine/world.ts';
import type { Temporada } from '../engine/season/temporada.ts';
import type { MataMata } from '../engine/competitions/matamata.ts';

export const NOME_INFRA: Record<TipoInfra | 'nenhuma', string> = { estadio: 'Estádio', treino: 'Centro de treino', academia: 'Academia', medico: 'Departamento médico', recrutamento: 'Rede de recrutamento', nenhuma: 'Sem obra este ano' };

export interface ObjectivosEpoca extends EscolhaObjectivos {
  ano: number;
  /** Dia da reunião, da decisão (0 = por decidir) e quem decidiu. */
  dia: number; decidido: number; modo: 'presidente' | 'automatico' | null;
  ligaId: string; alvoLiga: number; esperada: number;
  tacaId: string | null; contId: string | null;
  /** Ponto de partida (para medir o crescimento dos sócios e as obras). */
  adeptos0: number; infraNivel0: number;
  /** Objectivos por áreas (24/12/2026): com o que já se mediu. */
  areas?: ObjArea[];
}

export interface OpcaoLiga { id: ObjLiga; nome: string; alvo: number; realismo: Realismo }
export interface OpcaoFase<T> { id: T; nome: string; realismo: Realismo }
export interface Reuniao {
  ano: number; ligaId: string; n: number; esperada: number;
  base: BaseObjectivos;
  liga: OpcaoLiga[]; recLiga: ObjLiga;
  taca: { id: string; nome: string; opcoes: OpcaoFase<ObjTaca>[]; rec: ObjTaca } | null;
  cont: { id: string; nome: string; preEliminatoria: boolean; opcoes: OpcaoFase<ObjCont>[]; rec: ObjCont } | null;
  infra: { id: TipoInfra | 'nenhuma'; nome: string; nivel: number; custo: number }[]; recInfra: TipoInfra | 'nenhuma';
  rec: Recomendacoes;
  /** A proposta da equipa (o que fica se o presidente não decidir). */
  proposta: EscolhaObjectivos;
  /** Objectivos por áreas (24/12/2026): prioridades recomendadas e os objectivos da época. */
  areas?: { prioridades: number[]; lista: ObjArea[] };
}

/** Época de gestão de um dia: a partir de 21 de Junho já é a seguinte (transição a 23 de Junho). */
export const anoEpoca = (dia: number) => { const d = new Date(dia * 864e5), a = d.getUTCFullYear(); return dia >= Date.UTC(a, CALENDARIO.inicio_gestao.mes, CALENDARIO.inicio_gestao.dia) / 864e5 ? a : a - 1; };
const diaDe = (ano: number, m: { mes: number; dia: number }) => Math.round(Date.UTC(ano, m.mes, m.dia) / 864e5);
/** O dia está na janela da reunião (1 de Julho até `ate`)? */
export const naJanela = (dia: number) => { const a = anoEpoca(dia); return dia >= diaDe(a, K.reuniao) && dia <= diaDe(a, K.ate); };

/** Lugares das vagas continentais de uma liga, por patamar (cumulativo: o 1.º patamar, até ao 2.º, até ao 3.º). */
function patamaresContinentais(w: World, ligaId: string): { nome: string; ate: number }[] {
  const c = w.continental, porComp = c?.vagas.vagas[ligaId];
  if (!c || !porComp) return [];
  const conf = Object.values(c.vagas.ordem_competicoes).find((comps) => comps.some((x) => x in porComp)) ?? [];
  const out: { nome: string; ate: number }[] = [];
  let soma = 0;
  for (const comp of conf) {
    soma += porComp[comp]?.liga ?? 0;
    if (comp.endsWith('_PO')) { if (out.length) out[out.length - 1].ate = soma; continue; }
    if ((porComp[comp]?.liga ?? 0) > 0 || (porComp[`${comp}_PO`]?.liga ?? 0) > 0) out.push({ nome: c.competicoes.find((x) => x.id === comp)?.nome ?? comp, ate: soma });
  }
  return out.filter((x) => x.ate > 0).slice(0, 3);
}

/** A reunião: opções, recomendações e números de partida do clube `c` no dia. */
export function prepararReuniao(w: World, c: number, dia: number, t: Temporada | undefined): Reuniao | null {
  const e = w.economia, st = w.jogadores, l = w.liga[c];
  if (!e || !st || l < 0) return null;
  const s = e.clubes, L = w.ligas[l], R = L.regras, n = L.clubes.length;
  // Lugar esperado: força do onze e reputação.
  const forca = new Map(L.clubes.map((x) => [x, mediaOnze(w, x)]));
  const porForca = [...L.clubes].sort((a, b) => forca.get(b)! - forca.get(a)! || a - b), porRep = [...L.clubes].sort((a, b) => w.reputacao[b] - w.reputacao[a] || a - b);
  const esperada = Math.max(1, Math.min(n, Math.round(K.peso_forca * (porForca.indexOf(c) + 1) + (1 - K.peso_forca) * (porRep.indexOf(c) + 1))));
  // Liga.
  const alvos: Partial<Record<ObjLiga, number>> = {}, nomes: Partial<Record<ObjLiga, string>> = {};
  const pôr = (id: ObjLiga, alvo: number, nome: string) => { if (alvo >= 1 && alvo <= n) { alvos[id] = alvo; nomes[id] = nome; } };
  pôr('titulo', 1, 'Ser campeão');
  if (n >= 8) pôr('top3', 3, 'Acabar nos 3 primeiros');
  if (R.nivel === 1) patamaresContinentais(w, R.id).forEach((p, i) => pôr((['cont1', 'cont2', 'cont3'] as const)[i], p.ate, `Qualificar para a ${p.nome} (até ao ${p.ate}.º)`));
  if (R.nivel > 1 && R.subidas.directas > 0) pôr('subida', R.subidas.directas, `Subir de divisão (até ao ${R.subidas.directas}.º)`);
  pôr('meio', Math.ceil(n / 2), 'Acabar na metade de cima');
  pôr('manutencao', n - (R.descidas.directas ?? 0) - (R.descidas.barragem ? 1 : 0), 'Garantir a manutenção');
  const liga: OpcaoLiga[] = (Object.keys(alvos) as ObjLiga[]).map((id) => ({ id, nome: nomes[id]!, alvo: alvos[id]!, realismo: realismo(esperada - alvos[id]!) })).sort((a, b) => a.alvo - b.alvo);
  const recLiga = liga.find((o) => o.alvo >= esperada && o.id !== 'titulo')?.id ?? (esperada === 1 ? 'titulo' : liga[liga.length - 1].id);
  // Conservador só abaixo da recomendação (a mais exigente das realistas).
  const recAlvo = alvos[recLiga]!;
  for (const o of liga) if (o.realismo === 'conservador' && o.alvo <= recAlvo) o.realismo = 'realista';
  // Taça: a principal do país (a que tem a liga do clube); fase esperada pelo lugar na reputação.
  let taca: Reuniao['taca'] = null;
  const tc = t ? [...t.tacas.values()].find((x) => x.regras.participantes.includes(R.id)) : undefined;
  if (tc && !tc.terminada()) {
    const todos = tc.regras.participantes.flatMap((li) => w.ligas.find((x) => x.regras.id === li)?.clubes ?? []);
    const lugar = [...todos].sort((a, b) => w.reputacao[b] - w.reputacao[a] || a - b).indexOf(c) + 1;
    const esp = K.taca_lugar.find(([ate]) => lugar <= ate)?.[1] ?? 0;
    taca = { id: tc.id, nome: tc.nome, opcoes: [...FASES_TACA].reverse().map((id) => ({ id, nome: NOME_TACA[id], realismo: realismoFase(FASES_TACA.indexOf(id), esp) })), rec: FASES_TACA[esp] };
  }
  // Prova continental: a vaga do clube nesta época (directa ou pré-eliminatória).
  let cont: Reuniao['cont'] = null;
  for (const [k, q] of w.qualificados) {
    if (!q.some((x) => x.clube === c)) continue;
    const id = k.replace(/_PO$/, ''), pre = k.endsWith('_PO');
    const todos = [...(w.qualificados.get(id) ?? []), ...(w.qualificados.get(`${id}_PO`) ?? [])].map((x) => x.clube);
    const pct = ([...todos].sort((a, b) => w.reputacao[b] - w.reputacao[a] || a - b).indexOf(c) + 1) / Math.max(1, todos.length);
    let esp = K.cont_percentil.find(([ate]) => pct <= ate)?.[1] ?? 1;
    if (pre) esp = Math.min(esp, pct <= 0.6 ? 2 : 1);
    // Entrada directa: a fase de liga já está garantida (não é opção); o mínimo recomendado é a fase seguinte.
    else esp = Math.max(esp, FASES_CONT.indexOf('eliminatorias'));
    const fases = FASES_CONT.filter((f) => pre || f !== 'fase_liga');
    cont = { id, nome: w.continental?.competicoes.find((x) => x.id === id)?.nome ?? id, preEliminatoria: pre,
      opcoes: [...fases].reverse().map((f) => ({ id: f, nome: NOME_CONT[f], realismo: realismoFase(FASES_CONT.indexOf(f), esp) })), rec: FASES_CONT[esp] };
    break;
  }
  // Números de partida.
  const onze = plantelUtil(w, c).sort((a, b) => st.ovrNat(b) - st.ovrNat(a)).slice(0, 11).map((j) => valorMercado(w, j, dia)).sort((a, b) => a - b);
  const base: BaseObjectivos = {
    receita: s.receitaPrevista[c], orcSalarios: s.orcSalarios[c], orcTransferencias: s.orcTransferencias[c], limiteSalarios: e.limiteFairPlay(c) * s.receitaPrevista[c],
    caixa: s.caixa[c], camisolas: unidadesAno(w, c), adeptos: s.adeptos[c] * 1000,
    necessidades: necessidades(w, c, dia).length, valorReforco: onze.length ? onze[Math.floor(onze.length / 2)] : 0, esperada, alvos };
  const rec = recomendar(base, recLiga, taca?.rec ?? null, cont?.rec ?? null);
  // Infraestruturas: a mais fraca que caiba na caixa livre.
  const infra: Reuniao['infra'] = [{ id: 'nenhuma', nome: NOME_INFRA.nenhuma, nivel: 0, custo: 0 }];
  // Prompt 23: estádio → renovação; treino/médico/academia → melhorar o bloco mais fraco; recrutamento → scouting.
  TIPOS_INFRA.forEach((tipo, k) => {
    const nivel = s.infra[c * N_INFRA + k], p = proximaObra(e, c, tipo);
    if (!p || obraEmCurso(e, c, tipo, dia)) return;
    infra.push({ id: tipo, nome: NOME_INFRA[tipo], nivel, custo: Math.round(p.custo) });
  });
  // Obra: paga pelo orçamento de infraestruturas e por parte da caixa livre depois das transferências.
  const livre = s.orcInfra[c] + Math.max(0, s.caixa[c] - rec.reserva - rec.transferencias) * K.infra_fraccao_caixa;
  const recInfra = infra.filter((x) => x.id !== 'nenhuma' && x.custo <= livre).sort((a, b) => a.nivel - b.nivel || a.custo - b.custo)[0]?.id ?? 'nenhuma';
  const ano = anoEpoca(dia);
  const prioridades = prioridadesRecomendadas(w, c, R.nivel);
  const lista = objectivosAreas(w, c, dia, ano, base.receita);
  const proposta: EscolhaObjectivos = { liga: recLiga, taca: taca?.rec ?? null, continental: cont?.rec ?? null, faturacao: rec.faturacao, salarios: rec.salarios, transferencias: rec.transferencias, camisolas: rec.camisolas, socios: rec.socios, infra: recInfra,
    prioridades, extras: Object.fromEntries(lista.map((o) => [o.id, o.escolha])) };
  return { ano, ligaId: R.id, n, esperada, base, liga, recLiga, taca, cont, infra, recInfra, rec, proposta, areas: { prioridades, lista } };
}

/** Valida a escolha do presidente contra a reunião (lança erro com o motivo). */
export function validar(r: Reuniao, x: EscolhaObjectivos) {
  if (!r.liga.some((o) => o.id === x.liga)) throw new Error('Objectivo de liga inválido.');
  if (r.taca ? !r.taca.opcoes.some((o) => o.id === x.taca) : x.taca !== null) throw new Error('Objectivo de taça inválido.');
  if (r.cont ? !r.cont.opcoes.some((o) => o.id === x.continental) : x.continental !== null) throw new Error('Objectivo continental inválido.');
  if (!r.infra.some((o) => o.id === x.infra)) throw new Error('Infraestrutura inválida.');
  for (const k of ['faturacao', 'salarios', 'transferencias', 'camisolas', 'socios'] as const) if (!(Number.isFinite(x[k]) && x[k] >= 0)) throw new Error('Valores inválidos.');
  const rec = recomendar(r.base, x.liga, x.taca, x.continental);
  if (x.salarios > rec.salariosMax) throw new Error('O orçamento salarial passa o limite do fair play.');
  if (x.transferencias > rec.transferenciasMax) throw new Error('Não há caixa para esse orçamento de transferências.');
  if (x.socios > K.socios.maximo) throw new Error('Crescimento de sócios fora do razoável.');
  if (x.prioridades !== undefined && !(x.prioridades.length === AREAS.length && x.prioridades.every((p) => Number.isInteger(p) && p >= 1 && p <= 5))) throw new Error('Prioridades inválidas.');
  for (const [id, k] of Object.entries(x.extras ?? {})) {
    const o = r.areas?.lista.find((y) => y.id === id);
    if (!o) continue; // objectivos que já não existem (médio e longo prazo, comandos antigos)
    if (!Number.isInteger(k) || k < 0 || k >= o.opcoes.length) throw new Error('Objectivo de área inválido.');
  }
}

/** Objectivo de liga no vocabulário do dono (o que avalia no fim da época). */
function paraDono(id: ObjLiga, alvo: number): string {
  return id === 'titulo' ? 'título' : id === 'manutencao' ? 'manutenção' : id === 'subida' ? 'subida' : id === 'meio' ? 'metade de cima' : `top ${alvo}`;
}

/** Aplica os objectivos: orçamentos, objectivo do dono e plano de recrutamento (a reunião de contratações). */
export function aplicarObjectivos(w: World, c: number, dia: number, r: Reuniao, x: EscolhaObjectivos, modo: 'presidente' | 'automatico'): ObjectivosEpoca {
  const e = w.economia!, s = e.clubes;
  s.orcSalarios[c] = x.salarios;
  s.orcTransferencias[c] = x.transferencias;
  const alvo = r.liga.find((o) => o.id === x.liga)!.alvo;
  e.objectivos[c] = paraDono(x.liga, alvo);
  const d = lugaresAmbicao(r.base, x.liga);
  // As prioridades orientam o staff: Categorias de base acima do Sucesso nacional puxa por jovens (24/12/2026).
  const pr = x.prioridades ?? r.areas?.prioridades, pBase = pr?.[AREAS.indexOf('base')] ?? 3, pNac = pr?.[AREAS.indexOf('nacional')] ?? 3;
  w.mercado?.recrutamento.definir(c, dia, false, d >= 2 ? { perfil: 'rendimento', horizonte: 'curto' } : d <= -3 || (pBase <= 2 && pBase < pNac) ? { perfil: 'jovem', horizonte: 'longo' } : pNac === 1 && pBase > 2 ? { perfil: 'rendimento', horizonte: 'medio' } : undefined);
  const k = TIPOS_INFRA.indexOf(x.infra as TipoInfra);
  return { ...x, ano: r.ano, dia, decidido: dia, modo, ligaId: r.ligaId, alvoLiga: alvo, esperada: r.esperada, tacaId: r.taca?.id ?? null, contId: r.cont?.id ?? null,
    adeptos0: s.adeptos[c] * 1000, infraNivel0: k >= 0 ? s.infra[c * N_INFRA + k] : 0,
    prioridades: x.prioridades ?? r.areas?.prioridades, areas: r.areas ? aplicarEscolhas(r.areas.lista, x.extras) : undefined };
}

export type EstadoObjectivo = 'cumprido' | 'em curso' | 'falhado';
export interface LinhaAvaliacao { grupo: 'Desportivos' | 'Financeiros e comerciais' | 'Infraestruturas'; objectivo: string; actual: string; estado: EstadoObjectivo; area?: Area; /** Prova sem objectivo marcado: não conta para nada. */ sem?: true }

/** Nível atingido numa eliminatória (MataMata/Taça): `fim` = nível de quem ganha; d = rondas a contar do fim. */
function nivelEliminatoria(fase: Map<number, number>, nRondas: number, venc: number | null, c: number, porFim: (d: number) => number, fim: number): { nivel: number; fora: boolean } | null {
  if (venc === c) return { nivel: fim, fora: false };
  const r = fase.get(c);
  if (r === undefined) return null;
  if (r >= nRondas) return { nivel: fim, fora: false };
  return { nivel: porFim(nRondas - 1 - r), fora: true };
}

/** Nível atingido numa prova continental (0 fora; 1 fase de liga … 7 vencedor) e se já está fora. */
export function nivelNaProva(comp: Temporada['continentais'] extends Map<string, infer V> ? V : never, c: number): { nivel: number; fora: boolean } {
  let nivel = 0, fora = false;
  const ko: MataMata = 'final' in comp ? comp.final : comp.ko, po: MataMata | null = 'playoff' in comp ? comp.playoff : null;
  const dentro = 'grupos' in comp ? comp.grupos.some((g) => g.clubes.includes(c)) : comp.equipas.some((x) => x.clube === c);
  if (dentro) nivel = 1;
  if (po?.participantes?.includes(c) || ko.participantes?.includes(c)) nivel = 2;
  const n = nivelEliminatoria(ko.fase, ko.nRondas, ko.vencedorFinal, c, (d) => Math.max(2, 6 - d), 7);
  if (n) { nivel = Math.max(nivel, n.nivel); fora = n.fora; }
  // Antes do sorteio a prova ainda não tem equipas: ninguém está fora.
  const sorteada = 'grupos' in comp ? comp.grupos.some((g) => g.clubes.length) : comp.equipas.length > 0;
  if (!dentro) fora = sorteada;
  else if (nivel === 1 && (po ? po.participantes !== null : ko.participantes !== null)) fora = true;
  else if (nivel === 2 && po?.fase.has(c) && (po.fase.get(c) ?? 0) < po.nRondas) fora = true;
  if (comp.terminada()) fora = true;
  return { nivel, fora };
}

/** Como vão os objectivos (no dia). */
export function avaliarObjectivos(w: World, c: number, o: ObjectivosEpoca, t: Temporada | undefined, dia: number): LinhaAvaliacao[] {
  const e = w.economia!, s = e.clubes, out: LinhaAvaliacao[] = [];
  const fimEpoca = !!t && t.ano === o.ano && [...t.ligas.values()].some((l) => l.regras.id === o.ligaId && l.terminada());
  const est = (ok: boolean, falhou: boolean): EstadoObjectivo => (ok ? 'cumprido' : falhou ? 'falhado' : 'em curso');
  // Liga.
  const L = t?.ano === o.ano ? [...t.ligas.values()].find((l) => l.regras.id === o.ligaId) : undefined;
  const pos = L ? L.classificacaoActual().findIndex((x) => x.clube === c) + 1 : 0;
  out.push({ area: 'nacional', grupo: 'Desportivos', objectivo: `Liga: ${o.liga === 'titulo' ? 'ser campeão' : o.liga === 'manutencao' ? `manutenção (até ao ${o.alvoLiga}.º)` : `acabar até ao ${o.alvoLiga}.º`}`,
    actual: pos ? `${pos}.º${L!.terminada() ? ' (final)' : ''}` : '—', estado: est(!!L?.terminada() && pos > 0 && pos <= o.alvoLiga, !!L?.terminada() && pos > o.alvoLiga) });
  // Taça.
  if (o.taca && o.tacaId) {
    const tc = t?.ano === o.ano ? t.tacas.get(o.tacaId) : undefined, alvo = FASES_TACA.indexOf(o.taca);
    const n = tc ? nivelEliminatoria(tc.fase, tc.nRondas, tc.vencedorFinal, c, (d) => (d === 0 ? 3 : d === 1 ? 2 : d === 2 ? 1 : 0), 4) : null;
    const nivel = n?.nivel ?? 0, fora = !!n?.fora || !!tc?.terminada();
    out.push({ area: 'nacional', grupo: 'Desportivos', objectivo: `${tc?.nome ?? 'Taça'}: ${NOME_TACA[o.taca].toLowerCase()}`, actual: o.taca === 'nada' ? '—' : fora ? (nivel ? `chegou a: ${NOME_TACA[FASES_TACA[nivel]].replace(/^Chegar (à|aos|às) /, '').replace('Ganhar a taça', 'vencedor')}` : 'eliminado cedo') : 'em prova',
      estado: o.taca === 'nada' ? 'cumprido' : est(nivel >= alvo, fora && nivel < alvo), ...(o.taca === 'nada' ? { sem: true as const } : {}) });
  }
  // Prova continental.
  if (o.continental && o.contId) {
    const alvo = FASES_CONT.indexOf(o.continental);
    const comp = t?.ano === o.ano ? t.continentais.get(o.contId) : undefined;
    let nivel = 0, fora = false;
    if (comp) ({ nivel, fora } = nivelNaProva(comp, c));
    else if (t?.ano === o.ano && t.continentais.size) fora = true;
    // Pré-eliminatória (play-off de acesso) ainda por jogar ou a decorrer: ainda não está fora.
    const ac = t?.ano === o.ano ? t.acesso.get(`${o.contId}_PO`) : undefined;
    if (fora && nivel === 0 && ac && (ac.participantes === null || ac.participantes.includes(c)) && !ac.terminada()) fora = false;
    out.push({ area: 'continental', grupo: 'Desportivos', objectivo: `${w.continental?.competicoes.find((x) => x.id === o.contId)?.nome ?? o.contId}: ${NOME_CONT[o.continental].toLowerCase()}`,
      actual: o.continental === 'nada' ? '—' : nivel ? `${fora ? 'chegou a' : 'já em'}: ${NOME_CONT[FASES_CONT[nivel]].replace(/^(Chegar (à|aos|às)|Passar às) /, '').replace('Ganhar a prova', 'vencedor')}` : fora ? 'fora da prova' : 'pré-eliminatória',
      estado: o.continental === 'nada' ? 'cumprido' : est(nivel >= alvo, fora && nivel < alvo), ...(o.continental === 'nada' ? { sem: true as const } : {}) });
  }
  // Financeiros e comerciais.
  const M = (x: number) => `${(x / 1e6).toFixed(1).replace('.', ',')} M€`;
  const rec = s.receitaEpoca(c);
  out.push({ area: 'financeiro', grupo: 'Financeiros e comerciais', objectivo: `Facturar ${M(o.faturacao)}`, actual: M(rec), estado: est(rec >= o.faturacao, fimEpoca) });
  out.push({ area: 'financeiro', grupo: 'Financeiros e comerciais', objectivo: `Massa salarial até ${M(o.salarios)}`, actual: M(s.folha[c]), estado: s.folha[c] <= s.orcSalarios[c] + 1 ? (fimEpoca ? 'cumprido' : 'em curso') : 'falhado' });
  out.push({ area: 'financeiro', grupo: 'Financeiros e comerciais', objectivo: `Transferências até ${M(o.transferencias)}`, actual: `${M(Math.max(0, s.orcTransferencias[c]))} por gastar`, estado: s.orcTransferencias[c] >= -1 ? (fimEpoca ? 'cumprido' : 'em curso') : 'falhado' });
  const cam = e.camisolas?.meses.filter((x) => (x.mes >= 6 ? x.ano : x.ano - 1) === o.ano).reduce((a, x) => a + x.unidades, 0) ?? 0;
  out.push({ area: 'financeiro', grupo: 'Financeiros e comerciais', objectivo: `Vender ${Math.round(o.camisolas).toLocaleString('pt-PT')} camisolas`, actual: Math.round(cam).toLocaleString('pt-PT'), estado: est(cam >= o.camisolas, fimEpoca) });
  const cresc = o.adeptos0 > 0 ? ((s.adeptos[c] * 1000) / o.adeptos0 - 1) * 100 : 0;
  out.push({ area: 'financeiro', grupo: 'Financeiros e comerciais', objectivo: `Crescer ${String(o.socios).replace('.', ',')}% nos sócios`, actual: `${cresc >= 0 ? '+' : ''}${cresc.toFixed(1).replace('.', ',')}%`, estado: est(cresc >= o.socios, fimEpoca) });
  // Infraestruturas.
  if (o.infra !== 'nenhuma') {
    const k = TIPOS_INFRA.indexOf(o.infra as TipoInfra), nivel = s.infra[c * N_INFRA + k], obra = obraEmCurso(w.economia!, c, o.infra as TipoInfra, o.dia);
    out.push({ area: 'infra', grupo: 'Infraestruturas', objectivo: `${NOME_INFRA[o.infra as TipoInfra]}: arrancar a obra para o nível ${o.infraNivel0 + 1}`, actual: nivel > o.infraNivel0 ? `nível ${nivel}` : obra ? 'obra em curso' : `nível ${nivel}, sem obra`, estado: est(nivel > o.infraNivel0 || obra, fimEpoca) });
  }
  void dia;
  return out;
}

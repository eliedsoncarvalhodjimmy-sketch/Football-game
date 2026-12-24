// Prompt 28 §3–§4: calendário de sedes, concurso, pontuação (0–100), rotação, reabertura, retirada e inspecção.
import type { World } from '../../engine/world.ts';
import { Rng } from '../../core/rng.ts';
import { COMPS_FINAL, ESTADIOS_SEDE, FINAIS_UEFA as F, PERFIS, RESERVAS, SEDES_REAIS, type CompFinal } from '../../config/finais_uefa.ts';
import { G, N23, LIC, FASE } from '../../economia/infra23.ts';
import { anoFinal, chaveFinal, cumprePerfil, diaFinal, epocaDoDia, infoEstadio, sedeDe, type Candidato, type Concurso, type EstadoFinais, type InfoEstadio, type Sede } from './estado.ts';

const CLUBES: CompFinal[] = ['UCL', 'UEL', 'UECL'];
const ORDEM: Record<CompFinal, number> = { UCL: 0, UEL: 1, UECL: 2, UESC: 3 };
const diaDe = (ano: number, m: { mes: number; dia: number }) => Math.floor(Date.UTC(ano, m.mes - 1, m.dia) / 864e5);
const C = F.ciclo;

/** Datas do ciclo cuja decisão é em Setembro do ano par `d`. */
export function datasCiclo(d: number) {
  return { abertura: diaDe(d - 1, C.abertura), interesse: diaDe(d - 1, C.interesse), dossiers: diaDe(d, C.dossiers), decisao: diaDe(d, C.decisao) };
}
const anoDeCiclo = (a: number) => (a % C.de_anos === C.paridade ? a : a + 1);

/** Reputação de organização de uma federação (0–100). */
export const repFed = (st: EstadoFinais, pais: string) => Math.max(0, Math.min(100, (F.reputacao_fed[pais] ?? 55) + (st.repFed[pais] ?? 0)));

/** Federações da UEFA no mundo (países dos clubes de pacotes UEFA) e dos estádios de sede. */
export function federacoes(w: World): string[] {
  const s = new Set<string>(ESTADIOS_SEDE.map((e) => e.pais));
  const uefa = new Set(w.pacotes.filter((p) => p.manifest.confederacao === 'UEFA').map((p) => p.manifest.id));
  for (let c = 0; c < w.clubes.length; c++) { const l = w.liga[c]; if (l >= 0 && uefa.has(w.ligas[l].pacote)) s.add(w.clubes[c].pais); }
  return [...s].sort();
}

/** Estádios elegíveis de um país: os de ESTADIOS_SEDE e os 3 maiores dos clubes UEFA (≥ 30 000 lugares). */
export function estadiosDoPais(w: World, pais: string): InfoEstadio[] {
  const out: InfoEstadio[] = [], vistos = new Set<number>();
  for (const e of ESTADIOS_SEDE) if (e.pais === pais) { const i = infoEstadio(w, `v:${e.id}`); if (i) { out.push(i); if (i.clube >= 0) vistos.add(i.clube); } }
  const cl: number[] = [];
  for (let c = 0; c < w.clubes.length; c++) if (w.clubes[c].pais === pais && w.liga[c] >= 0 && !vistos.has(c) && w.clubes[c].capacidade >= PERFIS.UECL.min) cl.push(c);
  cl.sort((a, b) => w.clubes[b].capacidade - w.clubes[a].capacidade);
  for (const c of cl.slice(0, 3)) { const i = infoEstadio(w, `c:${w.clubes[c].id}`); if (i) out.push(i); }
  return out;
}

/** Falha de garantias do estádio para uma final no dia `diaF` (texto) ou null. */
export function falhaGarantias(w: World, i: InfoEstadio, comp: CompFinal, diaF: number): string | null {
  if (i.categoria < F.categoria_min) return `categoria UEFA ${i.categoria} (exige ${F.categoria_min})`;
  if (!cumprePerfil(comp, i.capacidade)) return `capacidade ${i.capacidade.toLocaleString('pt-PT')} fora do perfil (mín. ${PERFIS[comp].min.toLocaleString('pt-PT')})`;
  const s = w.economia?.clubes;
  if (i.clube >= 0 && s && s.p23.length >= (i.clube + 1) * N23) {
    const x = s.p23, o = i.clube * N23;
    if (x[o + G.LIC_EST] >= LIC.OUTRO_ESTADIO) return 'licença do estádio perdida';
    if (x[o + G.PJ_TIPO] && x[o + G.PJ_FASE] === FASE.OBRA && x[o + G.PJ_FIM] > diaF - F.retirada.margem_obra_dias && x[o + G.PJ_INI] < diaF) return 'obras com o fim previsto em cima da data da final';
  }
  return null;
}

/** Regras duras (rotação e geografia). `relaxar`: 1 = ignora o limite por país; 2 = também a cidade. */
export function valida(st: EstadoFinais, comp: CompFinal, ano: number, i: { estadio?: string; chave?: string; cidade: string; pais: string }, relaxar = 0): boolean {
  const chave = i.estadio ?? i.chave;
  for (const s of st.sedes) {
    if (s.estado === 'retirada') continue;
    if (s.ano === ano && s.estadio === chave && s.comp !== comp) return false;
    if (relaxar < 2 && s.comp === comp && s.cidade === i.cidade && Math.abs(s.ano - ano) < F.intervalo_cidade && s.ano !== ano) return false;
    if (relaxar < 1 && comp !== 'UESC' && s.comp !== 'UESC' && s.comp !== comp && s.ano === ano && s.pais === i.pais && F.max_por_pais_epoca <= 1) return false;
  }
  return true;
}

/** Pontuação 0–100 (pesos da config) com ruído determinístico ±`ruido`. */
export function pontuar(w: World, st: EstadoFinais, comp: CompFinal, ano: number, i: InfoEstadio, rng: Rng | null): number {
  const P = PERFIS[comp], K = F.pesos;
  const cap = i.capacidade, [p0, p1] = P.pref;
  const ajuste = cap >= p0 && cap <= p1 ? 1 : cap < p0 ? 0.6 + 0.4 * Math.max(0, (cap - P.min) / Math.max(1, p0 - P.min)) : Math.max(0.5, 1 - (0.8 * (cap - p1)) / p1);
  const estadio = ajuste * (0.7 + (0.3 * i.estado) / 100);
  const cidade = i.logistica;
  const obra = i.clube >= 0 ? falhaGarantias(w, i, comp, diaFinal(comp, ano)) : null;
  const garantias = i.clube < 0 ? 0.9 : obra ? 0.2 : i.estado >= F.estado_min ? 1 : 0.6;
  const anteriores = st.sedes.filter((s) => s.estado !== 'retirada' && s.pais === i.pais && s.ano < ano);
  const rotacao = anteriores.some((s) => s.comp === comp && ano - s.ano < 3) ? 0.3 : anteriores.some((s) => ano - s.ano <= 1) ? 0.5 : 1;
  const org = st.sedes.filter((s) => s.estadio === i.chave && s.organizacao !== undefined).map((s) => s.organizacao!);
  const historico = (0.7 * repFed(st, i.pais)) / 100 + 0.3 * (org.length ? org.reduce((a, b) => a + b, 0) / org.length / 100 : 0.6);
  const geografia = anteriores.some((s) => s.comp === comp && ano - s.ano < 5) ? 0.4 : 1;
  const v = K.estadio * estadio + K.cidade * cidade + K.garantias * garantias + K.rotacao * rotacao + K.historico * historico + K.geografia * geografia;
  return Math.max(0, Math.min(100, Math.round(v + (rng ? (rng.next() * 2 - 1) * F.ruido : 0))));
}

const paraCand = (i: InfoEstadio, pontuacao = 0, extra: Partial<Candidato> = {}): Candidato => ({ estadio: i.chave, nome: i.nome, cidade: i.cidade, pais: i.pais, capacidade: i.capacidade, pontuacao, ...extra });

function nomear(st: EstadoFinais, comp: CompFinal, ano: number, i: { estadio: string; nome: string; cidade: string; pais: string; capacidade: number }, x: Partial<Sede>): Sede {
  const s: Sede = { comp, ano, estadio: i.estadio, nome: i.nome, cidade: i.cidade, pais: i.pais, capacidade: i.capacidade, pontuacao: null, decidida: null, origem: 'concurso', estado: 'nomeada', ...x };
  st.sedes.push(s);
  st.sedes.sort((a, b) => a.ano - b.ano || ORDEM[a.comp] - ORDEM[b.comp]);
  return s;
}

/** Melhor reserva válida (pontuada), relaxando as regras se for preciso. */
export function melhorReserva(w: World, st: EstadoFinais, comp: CompFinal, ano: number, excluir: Set<string> = new Set()): Candidato | null {
  for (let relaxar = 0; relaxar <= 2; relaxar++) {
    const cs = RESERVAS.map((id) => infoEstadio(w, `v:${id}`)).filter((i): i is InfoEstadio => !!i && !excluir.has(i.chave) && !falhaGarantias(w, i, comp, diaFinal(comp, ano)) && valida(st, comp, ano, i, relaxar))
      .map((i) => paraCand(i, pontuar(w, st, comp, ano, i, null), { reserva: true }));
    if (cs.length) return cs.sort((a, b) => b.pontuacao - a.pontuacao || a.estadio.localeCompare(b.estadio))[0];
  }
  return null;
}

/** Estado inicial: sedes reais (2026 já jogadas: só histórico) e o resto do horizonte por decisão "inicial". */
export function novoEstadoFinais(w: World, dia: number): EstadoFinais {
  const st: EstadoFinais = { sedes: [], concursos: [], seq: 0, util: null, repFed: {}, caminhos: [], feitas: [] };
  const ep = epocaDoDia(dia);
  for (const r of SEDES_REAIS) {
    const i = infoEstadio(w, `v:${r.estadio}`);
    if (!i) continue;
    nomear(st, r.comp, r.ano, { estadio: i.chave, nome: i.nome, cidade: i.cidade, pais: i.pais, capacidade: i.capacidade }, { origem: 'real', fonte: r.fonte, estado: diaFinal(r.comp, r.ano) < dia ? 'realizada' : 'nomeada' });
  }
  // Ciclos cuja abertura já passou: o que estiver aberto à data arranca comprimido; os anteriores ficam decididos.
  const d0 = anoDeCiclo(new Date(dia * 864e5).getUTCFullYear());
  const dt = datasCiclo(d0);
  const limiteInicial = dia >= dt.abertura && dia < dt.decisao ? d0 - C.de_anos + C.decide_ate : dia >= dt.decisao ? d0 + C.decide_ate : d0 - C.de_anos + C.decide_ate;
  preencher(w, st, Math.max(limiteInicial, ep + F.horizonte_epocas), dia, 'inicial');
  if (dia >= dt.abertura && dia < dt.decisao) abrirConcurso(w, st, d0, dia, true);
  return st;
}

/** Decide já (sem concurso) as finais sem sede até `ateAno`, pela melhor candidatura (IA + reservas). */
export function preencher(w: World, st: EstadoFinais, ateAno: number, dia: number, origem: Sede['origem']) {
  const ep = epocaDoDia(dia);
  for (let a = ep; a <= ateAno; a++) for (const comp of COMPS_FINAL) {
    const ano = anoFinal(comp, a);
    if (ano > ateAno || sedeDe(st, comp, ano) || diaFinal(comp, ano) <= dia) continue;
    const rng = Rng.de(w.semente, 'finais-inicial', comp, ano);
    const cs = federacoes(w).flatMap((p) => estadiosDoPais(w, p)).filter((i) => !falhaGarantias(w, i, comp, diaFinal(comp, ano)) && valida(st, comp, ano, i))
      .map((i) => paraCand(i, pontuar(w, st, comp, ano, i, rng))).sort((x, y) => y.pontuacao - x.pontuacao || x.estadio.localeCompare(y.estadio));
    const v = cs[0] ?? melhorReserva(w, st, comp, ano);
    if (v) nomear(st, comp, ano, v, { pontuacao: v.pontuacao, decidida: dia, origem: v.reserva ? 'reserva' : origem });
  }
}

/** Abre o ciclo cuja decisão é em Setembro de `d` (comprimido se já passou a data normal de abertura). */
export function abrirConcurso(w: World, st: EstadoFinais, d: number, dia: number, comprimido = false): Concurso | null {
  if (st.concursos.some((c) => !c.reaberto && c.decisao === datasCiclo(d).decisao)) return null;
  const dt = datasCiclo(d), finais: Concurso['finais'] = [];
  for (let a = epocaDoDia(dia); a <= d + C.decide_ate; a++) for (const comp of COMPS_FINAL) {
    const ano = anoFinal(comp, a);
    if (ano <= d + C.decide_ate && !sedeDe(st, comp, ano) && diaFinal(comp, ano) > dt.decisao && !finais.some((f) => f.comp === comp && f.ano === ano)) finais.push({ comp, ano });
  }
  if (!finais.length) return null;
  const k = comprimido ? { abertura: dia, interesse: Math.min(dia + 14, dt.decisao - 30), dossiers: Math.min(dia + 40, dt.decisao - 10), decisao: dt.decisao } : dt;
  const c: Concurso = { id: ++st.seq, finais, ...k, fase: 'aberto', reaberto: false, candidatos: {} };
  st.concursos.push(c);
  return c;
}

/** Reabre o concurso de uma final (retirada ou poucos candidatos): decisão `reabertura_dias` depois (ou já, se a final
 *  estiver próxima). */
export function reabrir(w: World, st: EstadoFinais, comp: CompFinal, ano: number, dia: number, base: Candidato[] = []): Concurso {
  const df = diaFinal(comp, ano), dec = Math.min(dia + F.reabertura_dias, df - 30);
  const ex = new Set(base.map((x) => x.estadio));
  const res = RESERVAS.map((id) => infoEstadio(w, `v:${id}`)).filter((i): i is InfoEstadio => !!i && !ex.has(i.chave) && !falhaGarantias(w, i, comp, df) && valida(st, comp, ano, i))
    .map((i) => paraCand(i, 0, { reserva: true }));
  const c: Concurso = { id: ++st.seq, finais: [{ comp, ano }], abertura: dia, interesse: dia, dossiers: dia, decisao: Math.max(dia, dec), fase: 'dossiers', reaberto: true, candidatos: { [chaveFinal(comp, ano)]: [...base, ...res] } };
  st.concursos.push(c);
  return c;
}

/** Declarações de interesse: as federações candidatam o seu melhor estádio (IA), com probabilidade pela reputação, pelo
 *  estádio e por não terem acolhido há pouco; no máximo 2 finais por federação e ciclo. `util`: estádio do utilizador e
 *  as finais a que se candidata. */
export function declararInteresse(w: World, st: EstadoFinais, c: Concurso, util: { chave: string; finais: { comp: CompFinal; ano: number }[] } | null) {
  for (const f of c.finais) c.candidatos[chaveFinal(f.comp, f.ano)] ??= [];
  const ordem = [...c.finais].sort((a, b) => ORDEM[a.comp] - ORDEM[b.comp] || a.ano - b.ano);
  for (const pais of federacoes(w)) {
    const rng = Rng.de(w.semente, 'finais-interesse', c.id, pais);
    const recente = st.sedes.some((s) => s.pais === pais && s.estado !== 'retirada' && Math.abs(s.ano - c.finais[0].ano) <= 2);
    const p = F.ia.base + (F.ia.por_reputacao * repFed(st, pais)) / 100 + (recente ? F.ia.recente : 0);
    const estadios = estadiosDoPais(w, pais).filter((i) => !util || i.chave !== util.chave);
    let n = 0;
    for (const f of ordem) {
      if (n >= 2) break;
      const ok = estadios.filter((i) => !falhaGarantias(w, i, f.comp, diaFinal(f.comp, f.ano)) && valida(st, f.comp, f.ano, i));
      if (!ok.length || !rng.chance(p)) continue;
      const melhor = ok.map((i) => ({ i, v: pontuar(w, st, f.comp, f.ano, i, null) })).sort((a, b) => b.v - a.v || a.i.chave.localeCompare(b.i.chave))[0].i;
      c.candidatos[chaveFinal(f.comp, f.ano)].push(paraCand(melhor));
      n++;
    }
  }
  if (util) for (const f of util.finais) {
    const i = infoEstadio(w, util.chave);
    if (i && c.candidatos[chaveFinal(f.comp, f.ano)]) c.candidatos[chaveFinal(f.comp, f.ano)].push(paraCand(i, 0, { util: true }));
  }
}

export interface Decisao { comp: CompFinal; ano: number; sede: Sede | null; candidatos: Candidato[]; reaberto: boolean; utilPerdeuPrioridade?: boolean }

/** Decide o concurso: pontua, aplica a prioridade nacional (a federação leva o seu melhor), as regras de rotação e a
 *  reabertura quando há menos de `min_candidatos`. */
export function decidirConcurso(w: World, st: EstadoFinais, c: Concurso, dia: number): Decisao[] {
  const out: Decisao[] = [];
  const ordem = [...c.finais].sort((a, b) => a.ano - b.ano || ORDEM[a.comp] - ORDEM[b.comp]);
  for (const f of ordem) {
    if (sedeDe(st, f.comp, f.ano)) continue;
    const k = chaveFinal(f.comp, f.ano), rng = Rng.de(w.semente, 'finais-decisao', c.id, k);
    const df = diaFinal(f.comp, f.ano);
    const todos = (c.candidatos[k] ?? []).map((x) => { const i = infoEstadio(w, x.estadio); return i ? { x, i } : null; }).filter((y): y is { x: Candidato; i: InfoEstadio } => !!y);
    for (const y of todos) y.x.pontuacao = pontuar(w, st, f.comp, f.ano, y.i, rng);
    // Prioridade nacional: cada federação apresenta só o seu melhor (o do utilizador pode perder a vez).
    const porPais = new Map<string, Candidato>();
    for (const { x, i } of todos) {
      if (falhaGarantias(w, i, f.comp, df)) continue;
      const a = porPais.get(x.pais);
      if (!a || x.pontuacao > a.pontuacao || (x.pontuacao === a.pontuacao && !!x.reserva < !!a.reserva)) porPais.set(x.pais, x);
    }
    const util = todos.find((y) => y.x.util)?.x;
    const perdeu = !!util && porPais.get(util.pais) !== util;
    const validos = [...porPais.values()].filter((x) => valida(st, f.comp, f.ano, x)).sort((a, b) => b.pontuacao - a.pontuacao || a.estadio.localeCompare(b.estadio));
    if (!c.reaberto && validos.length < F.min_candidatos) {
      reabrir(w, st, f.comp, f.ano, dia, validos);
      out.push({ comp: f.comp, ano: f.ano, sede: null, candidatos: validos, reaberto: true, utilPerdeuPrioridade: perdeu });
      continue;
    }
    const v: Candidato | null = validos[0] ?? melhorReserva(w, st, f.comp, f.ano);
    const sede = v ? nomear(st, f.comp, f.ano, v, { pontuacao: v.pontuacao, decidida: dia, origem: v.reserva ? 'reserva' : 'concurso' }) : null;
    out.push({ comp: f.comp, ano: f.ano, sede, candidatos: validos, reaberto: false, utilPerdeuPrioridade: perdeu });
  }
  c.fase = 'decidido';
  return out;
}

/** Retira uma sede (falha de garantias) e reabre o concurso; perto da data escolhe já a melhor reserva. */
export function retirarSede(w: World, st: EstadoFinais, s: Sede, motivo: string, dia: number): { nova: Sede | null; concurso: Concurso | null } {
  s.estado = 'retirada'; s.motivo = motivo;
  st.repFed[s.pais] = (st.repFed[s.pais] ?? 0) - 3;
  const df = diaFinal(s.comp, s.ano);
  // Final a 3 épocas ou menos: reserva logo (nunca fica sem sede no horizonte); mais longe: a UEFA reabre o concurso.
  if (df - dia <= F.horizonte_epocas * 365) {
    const r = melhorReserva(w, st, s.comp, s.ano, new Set([s.estadio]));
    return { nova: r ? nomear(st, s.comp, s.ano, r, { pontuacao: r.pontuacao, decidida: dia, origem: 'reserva' }) : null, concurso: null };
  }
  return { nova: null, concurso: reabrir(w, st, s.comp, s.ano, dia) };
}

/** Sedes por verificar (nomeadas, futuras) que falham as garantias neste dia. Sedes sem clube no mundo: risco anual. */
export function verificarGarantias(w: World, st: EstadoFinais, dia: number): { s: Sede; motivo: string }[] {
  const out: { s: Sede; motivo: string }[] = [];
  for (const s of st.sedes) {
    if (s.estado !== 'nomeada') continue;
    const df = diaFinal(s.comp, s.ano);
    if (df <= dia + 7) continue;
    const i = infoEstadio(w, s.estadio);
    if (!i) { out.push({ s, motivo: 'estádio indisponível' }); continue; }
    const f = i.clube >= 0 ? falhaGarantias(w, i, s.comp, df) : null;
    if (f) { out.push({ s, motivo: f }); continue; }
    if (i.clube < 0 && s.origem !== 'real' && Rng.de(w.semente, 'finais-risco', s.comp, s.ano, dia).chance(F.retirada.risco_anual / 12)) out.push({ s, motivo: 'atrasos nas obras de renovação do estádio' });
  }
  return out;
}

/** Inspecção da UEFA (~3 meses antes): aprovada, com reservas ou reprovada. */
export function inspeccionar(w: World, s: Sede): 'aprovada' | 'reservas' | 'reprovada' {
  const i = infoEstadio(w, s.estadio), K = F.inspeccao;
  if (!i) return 'reprovada';
  if (i.clube >= 0 && falhaGarantias(w, i, s.comp, diaFinal(s.comp, s.ano))) return 'reprovada';
  const e = i.estado + (Rng.de(w.semente, 'finais-inspeccao', s.comp, s.ano).next() * 10 - 5);
  return e >= K.estado_ok ? 'aprovada' : e >= K.estado_reservas ? 'reservas' : 'reprovada';
}

/** Finais sem sede no horizonte (época em curso + `horizonte_epocas` − 1). */
export function semSedeNoHorizonte(st: EstadoFinais, dia: number): { comp: CompFinal; ano: number }[] {
  const ep = epocaDoDia(dia), out: { comp: CompFinal; ano: number }[] = [];
  for (let a = ep; a < ep + F.horizonte_epocas; a++) for (const comp of COMPS_FINAL) {
    const ano = anoFinal(comp, a);
    if (diaFinal(comp, ano) > dia && !sedeDe(st, comp, ano) && !st.concursos.some((c) => c.fase !== 'decidido' && c.finais.some((f) => f.comp === comp && f.ano === ano))) out.push({ comp, ano });
  }
  return out;
}

export { CLUBES as COMPS_CLUBES, anoDeCiclo };

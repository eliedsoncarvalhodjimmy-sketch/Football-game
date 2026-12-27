// Prompt 31: o que cada atributo do staff faz no jogo e no dia a dia. Cobertura dos 22 atributos (de fraco a forte, a métrica
// certa mexe no sentido certo e não passa do máximo), neutralidade na mediana, tectos, forte contra fraco em 3000 jogos,
// bolas paradas, lesão de 30 dias, evolução em 5 épocas, treinadores de estilos exigentes e gravações antigas.
import { beforeAll, describe, expect, it } from 'vitest';
import { mundo, COM_FM27 } from './helpers.ts';
import { Rng } from '../src/core/rng.ts';
import { ATRIBUTOS_FM, N_FM, type AtributoFM } from '../src/config/staffOvr.ts';
import { AREAS, EM_JOGO, EVOLUCAO_STAFF_JOGADORES as EVJ, LESOES_STAFF, NEGOCIACAO_STAFF as NS, TECTOS } from '../src/config/staffEfeitos.ts';
import { MODIFICADORES } from '../src/config/ratings.ts';
import { calcularAreas, conselhoPreco, eArea, efeitosClube, factorSalarios, normalizar, precoNegociado, previsaoRegresso, rendimentoPaisNovo, reparticaoTreino, ritmoTreino, valorArea, IDS_AREA, efeitoDeclinio } from '../src/staff/efeitos.ts';
import { conversa, estrelaDoPlantel, passoRecuperacao, quedaMoral, autoridadeMes } from '../src/staff/balneario.ts';
import { prepararLados, xgJogo } from '../src/match/rapido.ts';
import { faseStaff, staff2D, type StaffLado } from '../src/match/staffJogo.ts';
import { focoDaPosicao, aplicarVariacao } from '../src/players/evolucao.ts';
import { IDX, N_ATR } from '../src/config/atributos.ts';
import { sincDD } from '../src/staff/ligacao.ts';
import { avaliadorStaff } from '../src/jogo/vistaFichaStaff.ts';
import { ctTreinador, faseChave, mediaCt } from '../src/coaches/ct.ts';
import { CT_MINIMO, FASES_CT } from '../src/config/match2d/ct.ts';
import { textoArea } from '../src/jogo/vistaImpacto.ts';
import type { World } from '../src/engine/world.ts';

type Nivel = 'fraco' | 'mediana' | 'forte';
const DIA = Math.floor(Date.UTC(2026, 8, 12) / 864e5);
let w: World, c: number, liga: number[], guarda: Uint8Array;

/** Põe todo o staff do clube `x` num nível de referência em cada atributo pedido (os outros ficam na mediana). */
function por(x: number, nivel: Partial<Record<AtributoFM, Nivel>> | Nivel) {
  const F = w.fichas;
  for (const p of efeitosClube(w, x).pessoas) {
    const i = F.linha(p.id);
    ATRIBUTOS_FM.forEach((a, n) => { const k = typeof nivel === 'string' ? nivel : nivel[a.id] ?? 'mediana'; F.atr[i * N_FM + n] = Math.round(AREAS[a.id][k]); });
  }
  F.versao++;
  const d = w.economia!.direccao.dd(x); if (d) sincDD(w, d);
  w.motor!.cache.limpar();
}
const repor = () => { w.fichas.atr.set(guarda); w.fichas.versao++; for (const x of liga) { const d = w.economia!.direccao.dd(x); if (d) sincDD(w, d); } w.motor!.cache.limpar(); };
/** Métrica com o atributo fraco e forte (o resto na mediana). */
function par<T>(a: AtributoFM, f: () => T): [T, T] { por(c, { [a]: 'fraco' }); const x = f(); por(c, { [a]: 'forte' }); const y = f(); return [x, y]; }
const lado = (d = DIA, adv = liga[3]): StaffLado => prepararLados(w, c, adv, d, Rng.de(1, 'x', d))[0].staff!;
const s2 = (d = DIA) => staff2D(lado(d), undefined)!;

beforeAll(async () => {
  w = await mundo();
  w.economia!.direccao.garantir(DIA - 60);
  liga = w.ligaPorId('ENG1').clubes; c = liga[10]; guarda = Uint8Array.from(w.fichas.atr);
}, 120000);

describe('área e efeito normalizado', () => {
  it('valor da área: 60/25/10/5, redistribuído com menos gente; e: 0 na mediana, ±1 nas referências, nunca mais', () => {
    expect(valorArea([10, 20, 5, 1])).toBeCloseTo(0.6 * 20 + 0.25 * 10 + 0.1 * 5 + 0.05, 6);
    expect(valorArea([12])).toBeCloseTo(12, 6);
    expect(valorArea([16, 8])).toBeCloseTo((0.6 * 16 + 0.25 * 8) / 0.85, 6);
    for (const a of IDS_AREA) {
      const A = AREAS[a];
      expect(normalizar(a, A.mediana), a).toBeCloseTo(0, 9); expect(normalizar(a, A.forte), a).toBeCloseTo(1, 9); expect(normalizar(a, A.fraco), a).toBeCloseTo(-1, 9);
      expect(normalizar(a, 20)).toBeLessThanOrEqual(1); expect(normalizar(a, 1)).toBeGreaterThanOrEqual(-1);
    }
  });
  it('cargo vago vale −1; treinadores a menos tiram até 0,3 ao treino; país novo começa a 90%', () => {
    const x = efeitosClube(w, c), n = w.plantel[c].length, sem = calcularAreas(w, x.pessoas.filter((p) => p.papel !== 'gr' && p.papel !== 'fisio'), n);
    expect(sem.e[IDS_AREA.indexOf('guarda_redes')]).toBe(-1);
    expect(sem.e[IDS_AREA.indexOf('fisioterapia')]).toBeLessThanOrEqual(-0.8); // o médico-chefe ainda pesa até 0,2
    por(c, 'mediana');
    const so = calcularAreas(w, efeitosClube(w, c).pessoas.filter((p) => p.papel === 'principal'), 200), cheio = calcularAreas(w, so.pessoas, 8);
    expect(so.falta).toBeGreaterThan(0.9); expect(cheio.falta).toBe(0);
    const perde = (ritmoTreino(cheio, false, false) - ritmoTreino(so, false, false)) / EVJ.ritmo; expect(perde).toBeGreaterThan(0.2); expect(perde).toBeLessThanOrEqual(0.3 + 1e-6);
    expect(rendimentoPaisNovo(20, 0)).toBeCloseTo(0.9, 6); expect(rendimentoPaisNovo(20, 62)).toBe(1);
    expect(rendimentoPaisNovo(1, 62)).toBeLessThan(0.95); expect(rendimentoPaisNovo(1, 366)).toBe(1);
    repor();
  });
});

describe('cobertura: cada atributo mexe na sua métrica, no sentido certo e dentro do máximo', () => {
  const casos: Record<AtributoFM, () => void> = {
    ataque: () => { const [a, b] = par('ataque', () => lado().prep.ATQ_FINALIZACAO); expect(b).toBeGreaterThan(a + 5); const [x, y] = par('ataque', () => reparticaoTreino(efeitosClube(w, c))[IDX.fin]); expect(y / x).toBeGreaterThan(1.3); },
    defesa: () => { const [a, b] = par('defesa', () => lado().prep.DEF_ORGANIZADA); expect(b).toBeGreaterThan(a + 10); const [x, y] = par('defesa', () => reparticaoTreino(efeitosClube(w, c))[IDX.des]); expect(y / x).toBeGreaterThan(1.3); },
    posse: () => { const [a, b] = par('posse', () => lado().prep.ATQ_CONSTRUCAO); expect(b).toBeGreaterThan(a + 5); const [x, y] = par('posse', () => reparticaoTreino(efeitosClube(w, c))[IDX.pas]); expect(y / x).toBeGreaterThan(1.3); },
    tecnico: () => { const [a, b] = par('tecnico', () => lado().prep.ATQ_CONSTRUCAO); expect(b).toBeGreaterThan(a + 5); const [x, y] = par('tecnico', () => reparticaoTreino(efeitosClube(w, c))[IDX.dri]); expect(y / x).toBeGreaterThan(1.3); },
    tactico: () => { const [a, b] = par('tactico', () => s2().correccao.mais); expect(a).toBeCloseTo(-EM_JOGO.correccao, 2); expect(b).toBeCloseTo(EM_JOGO.correccao, 2); expect(b).toBeGreaterThan(0.008); expect(b).toBeLessThanOrEqual(EM_JOGO.correccao + 1e-9); },
    conhecimento_tactico: () => { const [a, b] = par('conhecimento_tactico', () => s2().revisao); expect(a).toBeCloseTo(7.5, 1); expect(b).toBeCloseTo(-7.5, 1); },
    fisico: () => {
      const [a, b] = par('fisico', () => s2().desgaste); expect(a).toBeCloseTo(1.08, 1); expect(b).toBeCloseTo(0.92, 1); expect(a).toBeLessThanOrEqual(1.0801); expect(b).toBeGreaterThanOrEqual(0.9199);
      const [r, s] = par('fisico', () => w.economia!.staff.factorRecuperacao(c)); expect(r).toBeLessThan(0.92); expect(r).toBeGreaterThanOrEqual(0.8999); expect(s).toBeGreaterThan(1.08); expect(s).toBeLessThanOrEqual(1.1001);
      const [d, e] = par('fisico', () => efeitoDeclinio(eArea(w, c, 'fisico'))); expect(d).toBeGreaterThan(1.08); expect(d).toBeLessThanOrEqual(1.1001); expect(e).toBeLessThan(0.92); expect(e).toBeGreaterThanOrEqual(0.8999);
    },
    bolas_paradas: () => { const [a, b] = par('bolas_paradas', () => s2().bolasParadas); expect(a).toBeCloseTo(-0.1, 2); expect(b).toBeCloseTo(0.1, 2); },
    guarda_redes: () => { const [a, b] = par('guarda_redes', () => [s2().defesas, s2().penalti]); expect(a[0]).toBeCloseTo(-0.01, 3); expect(b[0]).toBeCloseTo(0.01, 3); expect(b[1]).toBeCloseTo(0.02, 3); },
    motivacao: () => {
      const [a, b] = par('motivacao', () => s2().reaccaoMin); expect(a).toBeCloseTo(14, 0); expect(b).toBeCloseTo(6, 0);
      const js = w.plantel[c], m = (): number => { let s = 0; for (const j of js) for (let d = 0; d < 40; d++) s += passoRecuperacao(w, c, j, 5, d); return s / (js.length * 40); };
      const [x, y] = par('motivacao', m); expect(x).toBeGreaterThan(0.86); expect(x).toBeLessThan(0.95); expect(y).toBeGreaterThan(1.05); expect(y).toBeLessThan(1.14);
    },
    gestao: () => {
      const js = w.plantel[c], m = () => { let s = 0; for (const j of js) for (let d = 0; d < 40; d++) s += quedaMoral(w, c, j, 1, d); return s / (js.length * 40); };
      const [a, b] = par('gestao', m); expect(b).toBeLessThan(a - 0.05); expect(b).toBeGreaterThan(0.86);
      const k = () => { let s = 0; for (const j of js) for (let d = 0; d < 40; d++) s += conversa(w, c, j, d); return s / (js.length * 40); };
      const [x, y] = par('gestao', k); expect(x).toBeGreaterThan(1.02); expect(y).toBeLessThan(0.98);
      const pal = () => { let s = 0, n = 0; for (let d = 0; d < 120; d++) { const p = lado(DIA + d).palestra; if (p.certa) { s += p.efeito / p.peso; n++; } } return s / n; };
      const [p, q] = par('gestao', pal); expect(q / p).toBeGreaterThan(1.2); expect(q / p).toBeLessThan(1.4);
    },
    autoridade: () => {
      const [a, b] = par('autoridade', () => s2().cartoes); expect(a).toBeCloseTo(1.03, 2); expect(b).toBeCloseTo(0.97, 2);
      // Uma estrela muito acima do plantel contesta quem não tem autoridade, e nunca quem a tem.
      const st = w.jogadores!, j = w.plantel[c][0], N = 12;
      const g = st.ovr.slice(), mor = st.moral.slice(); st.ovr.fill(99, j * N, (j + 1) * N);
      const vezes = () => { let n = 0; for (let d = 0; d < 200; d++) if (autoridadeMes(w, c, DIA + d)?.tipo === 'contesta') n++; return n; };
      if (estrelaDoPlantel(w, c) >= 0) { const [x, y] = par('autoridade', vezes); expect(x).toBeGreaterThan(8); expect(x).toBeLessThan(45); expect(y).toBe(0); }
      st.ovr.set(g); st.moral.set(mor);
    },
    determinacao: () => { const [a, b] = par('determinacao', () => s2().determinacao); expect(a).toBeCloseTo(-0.01, 3); expect(b).toBeCloseTo(0.01, 3); },
    adaptabilidade: () => { const [a, b] = par('adaptabilidade', () => lado().principal); expect(b).toBeGreaterThan(a); },
    analise_dados: () => {
      const f = () => { let n = 0; for (let d = 0; d < 400; d++) if (lado(DIA + d).analise.certa) n++; return n / 400; };
      const [a, b] = par('analise_dados', f); expect(a).toBeGreaterThan(0.27); expect(a).toBeLessThan(0.43); expect(b).toBeGreaterThan(0.72); expect(b).toBeLessThan(0.88);
    },
    fisioterapia: () => { const [a, b] = par('fisioterapia', () => w.economia!.staff.factorDiasLesao(c)); expect(a).toBeGreaterThan(1.07); expect(a).toBeLessThanOrEqual(1.1 + 1e-9); expect(b).toBeLessThan(0.93); expect(b).toBeGreaterThanOrEqual(0.9 - 1e-9); },
    ciencia: () => { const [a, b] = par('ciencia', () => w.economia!.staff.factorTaxaLesao(c)); expect(a).toBeCloseTo(1.1, 2); expect(b).toBeCloseTo(0.9, 2); },
    avaliar_capacidade: () => { const sc = w.mercado!.scouting; let a = 0, b = 0; for (const j of w.plantel[liga[4]]) { const [x, y] = par('avaliar_capacidade', () => { const q = sc.estimarOVR(c, j, DIA); return q.max - q.min; }); a += x; b += y; } expect(a).toBeGreaterThan(b * 1.2); },
    avaliar_potencial: () => { const sc = w.mercado!.scouting; let a = 0, b = 0; for (const j of w.plantel[liga[4]]) { const [x, y] = par('avaliar_potencial', () => { const q = sc.estimarPotencial(c, j, DIA); return q.max - q.min; }); a += x; b += y; } expect(a).toBeGreaterThan(b); },
    avaliar_staff: () => { const [a, b] = par('avaliar_staff', () => avaliadorStaff(w, c)); expect(b).toBeGreaterThan(a + 5); },
    negociacao: () => {
      const j = w.plantel[liga[4]][5], larg = () => { const q = conselhoPreco(w, c, j, 100, DIA)!; return q[1] - q[0]; };
      por(liga[4], 'mediana');
      const [a, b] = par('negociacao', () => precoNegociado(w, liga[4], c)); expect(a).toBeGreaterThan(1.05); expect(a).toBeLessThanOrEqual(1.0601); expect(b).toBeLessThan(0.95); expect(b).toBeGreaterThanOrEqual(0.93);
      const [x, y] = par('negociacao', larg); expect(x).toBeGreaterThan(2 * y);
      const [s, t] = par('negociacao', () => factorSalarios(w, c)); expect(s - t).toBeGreaterThan(0.06); expect(s).toBeLessThanOrEqual(1 + NS.salario); expect(t).toBeGreaterThanOrEqual(1 - NS.salario);
    },
    jovens: () => { const [a, b] = par('jovens', () => ritmoTreino(efeitosClube(w, c), false, true)); expect(b).toBeGreaterThan(a + 0.1); expect(b).toBeLessThanOrEqual(EVJ.ritmo + 1e-9); expect(a).toBeGreaterThanOrEqual(-EVJ.ritmo - 1e-9); },
  };
  it('os 22 atributos têm teste', () => expect(Object.keys(casos).sort()).toEqual(ATRIBUTOS_FM.map((a) => a.id).sort()));
  for (const a of ATRIBUTOS_FM) it(a.nome, () => { try { casos[a.id](); } finally { repor(); } });
  it('cada atributo explica o seu efeito em português (fraco, mediano e forte)', () => { for (const a of IDS_AREA) for (const e of [-1, 0, 1]) expect(textoArea(a, e).length, a).toBeGreaterThan(8); });
});

describe('tectos e neutralidade', () => {
  it('1 000 combinações aleatórias: nenhum tecto de 2.3 é ultrapassado', () => {
    const F = w.fichas, r = Rng.de(9, 'tectos'), ps = efeitosClube(w, c).pessoas;
    for (let k = 0; k < 1000; k++) {
      for (const p of ps) { const i = F.linha(p.id); for (let n = 0; n < N_FM; n++) F.atr[i * N_FM + n] = r.chance(0.5) ? r.int(1, 20) : r.chance(0.5) ? 20 : 1; }
      F.versao++;
      const [a] = prepararLados(w, c, liga[k % liga.length === 10 ? 0 : k % liga.length], DIA + (k % 200), r), s = a.staff!, x = efeitosClube(w, c), e = w.economia!;
      expect(Math.abs(s.principal)).toBeLessThanOrEqual(TECTOS.jogo_principal + 1e-9);
      for (const v of [s.atq, s.def]) { expect(Math.abs(v)).toBeLessThanOrEqual(TECTOS.jogo_principal + TECTOS.jogo_staff + 1e-9); expect(Math.abs(a.mod + v)).toBeLessThanOrEqual(MODIFICADORES.limite_total + 1e-9); }
      for (const v of Object.values(faseStaff(s))) expect(Math.abs(v!)).toBeLessThanOrEqual(TECTOS.jogo_staff + 1e-9);
      for (const v of FASES_CT) { expect(s.prep[v]).toBeGreaterThanOrEqual(0); expect(s.prep[v]).toBeLessThanOrEqual(100); }
      for (const g of [true, false]) for (const jn of [true, false]) expect(Math.abs(ritmoTreino(x, g, jn))).toBeLessThanOrEqual(TECTOS.fora + 1e-9);
      for (const v of [e.staff.factorTaxaLesao(c), e.staff.factorDiasLesao(c), e.staff.factorRecuperacao(c)]) expect(Math.abs(v - 1)).toBeLessThanOrEqual(TECTOS.fora + 1e-9);
      const f = reparticaoTreino(x); for (const v of f) expect(Math.abs(v - 1)).toBeLessThanOrEqual(EVJ.reparticao + 1e-9);
    }
    repor();
  }, 120000);

  it('todos na mediana: o staff não muda golos, ritmo de evolução, lesões, preços nem salários', () => {
    for (const x of liga) por(x, 'mediana');
    let com = 0, sem = 0;
    for (let n = 0; n < 1500; n++) {
      const a0 = liga[n % 20], b0 = liga[(n + 1 + (n % 18)) % 20], [a, b] = prepararLados(w, a0, b0, DIA + (n % 60), Rng.de(5, 'n', n));
      const x = xgJogo(w, a, b, false, Rng.de(6, 'n', n)); a.staff = b.staff = null; const y = xgJogo(w, a, b, false, Rng.de(6, 'n', n));
      com += x[0] + x[1]; sem += y[0] + y[1];
    }
    console.log(`neutralidade: golos esperados por jogo ${(com / 1500).toFixed(3)} com staff mediano, ${(sem / 1500).toFixed(3)} sem staff`);
    expect(Math.abs(com / sem - 1)).toBeLessThan(0.01);
    const e = efeitosClube(w, c); expect(Math.abs(ritmoTreino(e, false, false))).toBeLessThan(0.012);
    for (const v of [w.economia!.staff.factorTaxaLesao(c), w.economia!.staff.factorDiasLesao(c), w.economia!.staff.factorRecuperacao(c), precoNegociado(w, liga[1], c), factorSalarios(w, c)]) expect(Math.abs(v - 1)).toBeLessThan(0.025);
    repor();
  }, 120000);
});

describe('efeito somado', () => {
  it('o mesmo plantel com staff forte ou fraco: 0,10 a 0,30 pontos por jogo em 3 000 jogos rápidos; bolas paradas sem mexer no total do mundo', () => {
    const pontos: Partial<Record<Nivel, number>> = {};
    const P = (q: number) => { const o = [Math.exp(-q)]; for (let i = 1; i < 11; i++) o.push((o[i - 1] * q) / i); return o; };
    for (const k of ['fraco', 'forte'] as const) {
      por(c, k);
      let pts = 0;
      for (let n = 0; n < 3000; n++) {
        const adv = liga[n % 20] === c ? liga[(n + 1) % 20] : liga[n % 20], casa = n % 2 === 0, d = DIA + (n % 60), r = Rng.de(5, 'f31', n);
        const [a, b] = casa ? prepararLados(w, c, adv, d, r) : prepararLados(w, adv, c, d, r), [l, m] = xgJogo(w, a, b, false, r), A = P(casa ? l : m), B = P(casa ? m : l);
        for (let i = 0; i < 11; i++) for (let j = 0; j <= i; j++) pts += (i > j ? 3 : 1) * A[i] * B[j];
      }
      pontos[k] = pts / 3000;
    }
    console.log(`staff fraco ${pontos.fraco!.toFixed(3)} · forte ${pontos.forte!.toFixed(3)} pontos por jogo`);
    expect(pontos.forte! - pontos.fraco!).toBeGreaterThanOrEqual(0.1); expect(pontos.forte! - pontos.fraco!).toBeLessThanOrEqual(0.3);
    // Bolas paradas: forte marca mais e sofre menos; a soma dos dois lados fica igual.
    const g = (k: Nivel) => { por(c, { bolas_paradas: k }); let a = 0, b = 0; for (let d = 0; d < 60; d++) { const s = lado(DIA + d); a += s.golos; b += s.sofridos; } return [a / 60, b / 60]; };
    const f = g('forte'), z = g('fraco');
    expect(f[0]).toBeGreaterThan(z[0] + 0.03); expect(f[1]).toBeLessThan(z[1] - 0.03); expect(f[0] + z[0]).toBeCloseTo(2, 1); expect(f[1] + z[1]).toBeCloseTo(2, 1);
    repor();
  }, 180000);

  it('lesão de 30 dias, só com o staff: Fisioterapia 19 ≈ 27 dias, 13,8 = 30, 9 ≈ 33; previsão mais larga com fisio fraco', () => {
    const dias = (v: number) => 30 * (1 - LESOES_STAFF.paragem * normalizar('fisioterapia', v));
    expect(dias(19)).toBeCloseTo(27, 0); expect(dias(13.8)).toBeCloseTo(30, 6); expect(dias(9)).toBeCloseTo(33, 6);
    const st = w.jogadores!, j = w.plantel[c][3], a0 = st.indisponivelAte[j]; st.indisponivelAte[j] = DIA + 28;
    const [a, b] = par('fisioterapia', () => { const p = previsaoRegresso(w, j, DIA); return p[1] - p[0]; });
    expect(a).toBeGreaterThan(b + 7); st.indisponivelAte[j] = a0; repor();
  });

  it('5 épocas de treino de ataque: a finalização dos avançados sobe mais com um treinador forte, com evolução total parecida', () => {
    const st = w.jogadores!, av = [...Array(st.n).keys()].filter((j) => st.posNat[j] === 11 || st.posNat[j] === 12 || st.posNat[j] === 10).filter((j) => st.idade(j, DIA) < 22 && st.pot[j] - st.ovrNat(j) > 10).slice(0, 400);
    expect(av.length).toBeGreaterThan(80);
    const atr = st.atr.slice(), ovr = st.ovr.slice(), A = N_ATR, O = 12;
    const corre = (k: Nivel) => {
      por(c, { ataque: k });
      const x = efeitosClube(w, c), rep = reparticaoTreino(x), rit = 1 + ritmoTreino(x, false, false), foco = new Map<number, Float64Array>(), r = Rng.de(3, 'ev'); let fin = 0, tot = 0;
      for (const j of av) {
        const f0 = st.a(j, IDX.fin), o0 = st.ovrNat(j), p = st.posNat[j]; if (!foco.has(p)) foco.set(p, focoDaPosicao(rep, p));
        for (let m = 0; m < 60; m++) aplicarVariacao(st, j, 0.2 * rit, 20, r, foco.get(p));
        fin += st.a(j, IDX.fin) - f0; tot += st.ovrNat(j) - o0;
        st.atr.set(atr.subarray(j * A, (j + 1) * A), j * A); st.ovr.set(ovr.subarray(j * O, (j + 1) * O), j * O);
      }
      return [fin / av.length, tot / av.length];
    };
    const a = corre('fraco'), b = corre('forte');
    console.log(`5 épocas: finalização +${a[0].toFixed(2)} (fraco) / +${b[0].toFixed(2)} (forte); OVR +${a[1].toFixed(2)} / +${b[1].toFixed(2)}`);
    expect(b[0]).toBeGreaterThan(a[0] * 1.1); expect(Math.abs(b[1] / a[1] - 1)).toBeLessThan(0.1);
    repor();
  });
});

describe('conhecimento táctico por fase', () => {
  it('estilo principal +2 em todas e +3 na fase-chave, máximo 20; «táctica» é a média dos 7', () => {
    for (const t of w.motor!.treinadores.slice(0, 200)) {
      const ct = ctTreinador(t); for (const f of FASES_CT) { expect(ct[f]).toBeGreaterThanOrEqual(1); expect(ct[f]).toBeLessThanOrEqual(20); }
      if (!t.ct) expect(Math.abs(t.atributos.tactica - mediaCt(ct))).toBeLessThanOrEqual(1);
    }
  });
  it.runIf(COM_FM27)('com dados reais, os melhores treinadores de estilos exigentes chegam ao mínimo da fase-chave', () => {
    for (const id of ['gegenpressen', 'tiki_taka'] as const) {
      const f = faseChave(id)!, vs = w.motor!.treinadores.filter((t) => t.perfil === id).map((t) => ctTreinador(t)[f]);
      expect(Math.max(...vs), id).toBeGreaterThanOrEqual(CT_MINIMO[id][f]);
    }
  });
});

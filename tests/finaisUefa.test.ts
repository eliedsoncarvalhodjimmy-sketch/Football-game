// Prompt 28: finais da UEFA em campo neutro — sedes (reais e concurso), rotação, retirada, candidatura do utilizador,
// imersão sem repetição, frequência, final na sede (neutra, bilhetes), Caminho para ___, cutscene, gravações antigas.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { mundo } from './helpers.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { gravarEstado, lerEstado, chaveEstado } from '../src/storage/estadoGravado.ts';
import { VERSAO_MOTOR } from '../src/config/interface.ts';
import type { EstadoGravado } from '../src/jogo/instantaneo.ts';
import { FINAIS_UEFA as F, PERFIS, SEDES_REAIS } from '../src/config/finais_uefa.ts';
import { chaveEstadioClube, chaveFinal, diaFinal, sedeDe } from '../src/competicoes/finaisUefa/estado.ts';
import { abrirConcurso, decidirConcurso, retirarSede, verificarGarantias } from '../src/competicoes/finaisUefa/sedes.ts';
import { diaFinais, sedeDoJogo, opcoesCandidatura } from '../src/competicoes/finaisUefa/motor.ts';
import { validarFinais } from '../src/competicoes/finaisUefa/validar.ts';
import { mostrarFinais } from '../src/competicoes/finaisUefa/frequencia.ts';
import { diaInicioMundo } from '../src/engine/world.ts';

const ano0 = new Date(diaInicioMundo() * 864e5).getUTCFullYear();

describe('Finais UEFA: sedes', () => {
  it('sedes reais (com fonte) até 2029; 2026 é história; sempre ≥3 épocas de horizonte', async () => {
    const w = await mundo(2026), st = w.finais!;
    for (const r of SEDES_REAIS) {
      const s = sedeDe(st, r.comp, r.ano)!;
      expect(s, `${r.comp} ${r.ano}`).toBeTruthy();
      expect(s.origem).toBe('real');
      expect(s.fonte).toBeTruthy();
    }
    expect(sedeDe(st, 'UCL', 2027)!.cidade).toBe('Madrid');
    expect(sedeDe(st, 'UCL', 2029)!.cidade).toBe('Barcelona');
    expect(st.sedes.filter((s) => s.ano === 2026 && s.comp !== 'UESC').every((s) => s.estado === 'realizada')).toBe(true);
    for (const comp of ['UCL', 'UEL', 'UECL'] as const) expect(sedeDe(st, comp, ano0 + F.horizonte_epocas), comp).toBeTruthy();
  });

  it('30 épocas: rotação por país, cidade sem repetir <3 épocas, capacidade no perfil, só estádios licenciados, sempre sede 2 épocas à frente; <2 s', async () => {
    const w = await mundo(2026);
    const r = validarFinais(w, 30);
    expect(r.erros).toEqual([]);
    expect(r.sedes).toBeGreaterThan(110);
    expect(r.ms).toBeLessThan(2000);
  });

  it('concurso: abre, recebe interesse, decide e preenche; com <2 candidatos válidos reabre com reservas', async () => {
    const w = await mundo(2026), st = w.finais!;
    const c0 = st.concursos[0];
    // O ciclo comprimido do arranque decide-se em Setembro: as finais de 2030–31 ficam nomeadas.
    for (let d = diaInicioMundo(); d <= c0.decisao + 1; d++) diaFinais(w, d, undefined);
    expect(c0.fase).toBe('decidido');
    for (const f of c0.finais) expect(sedeDe(st, f.comp, f.ano) ?? st.concursos.some((c) => c.reaberto && c.finais.some((x) => x.comp === f.comp && x.ano === f.ano)), chaveFinal(f.comp, f.ano)).toBeTruthy();
    // Concurso seguinte com um só candidato numa final: reabre.
    const c = abrirConcurso(w, st, 2028, c0.decisao + 10)!;
    expect(c).toBeTruthy();
    const f = c.finais.find((x) => x.comp === 'UEL')!, k = chaveFinal(f.comp, f.ano);
    for (const x of c.finais) c.candidatos[chaveFinal(x.comp, x.ano)] ??= [];
    c.candidatos[k] = c.candidatos[k].slice(0, 1);
    if (!c.candidatos[k].length) c.candidatos[k] = [{ estadio: 'v:wembley', nome: 'Wembley', cidade: 'Londres', pais: 'ENG', capacidade: 90000, pontuacao: 0 }];
    c.fase = 'dossiers';
    const r = decidirConcurso(w, st, c, c.decisao);
    expect(r.find((x) => x.comp === 'UEL')!.reaberto).toBe(true);
    const reab = st.concursos.find((x) => x.reaberto && x.finais.some((y) => y.comp === 'UEL' && y.ano === f.ano))!;
    expect(reab).toBeTruthy();
    for (let d = c.decisao; d <= reab.decisao + 1; d++) diaFinais(w, d, undefined);
    expect(sedeDe(st, 'UEL', f.ano)).toBeTruthy();
  });

  it('retirada: falha de garantias tira a sede; longe reabre o concurso, perto entra uma reserva', async () => {
    const w = await mundo(2026), st = w.finais!, dia = diaInicioMundo();
    for (let d = dia; d <= st.concursos[0].decisao + 1; d++) diaFinais(w, d, undefined);
    const hoje = st.concursos[0].decisao + 2;
    const longe = st.sedes.find((s) => s.estado === 'nomeada' && s.comp === 'UCL' && diaFinal(s.comp, s.ano) - hoje > F.horizonte_epocas * 365)!;
    const r1 = retirarSede(w, st, longe, 'teste', hoje);
    expect(longe.estado).toBe('retirada');
    expect(r1.concurso?.reaberto).toBe(true);
    const perto = sedeDe(st, 'UEL', 2028)!;
    const r2 = retirarSede(w, st, perto, 'teste', hoje);
    expect(r2.nova).toBeTruthy();
    expect(r2.nova!.estadio).not.toBe(perto.estadio);
    expect(sedeDe(st, 'UEL', 2028)).toBe(r2.nova);
    // Garantias: um estádio de clube que perde capacidade falha na verificação.
    const c = w.clubes.findIndex((k, i) => w.liga[i] >= 0 && k.pais === 'POR');
    const s = sedeDe(st, 'UECL', 2028)!;
    s.estadio = `c:${w.clubes[c].id}`; s.pais = 'POR';
    w.economia!.clubes.capacidade[c] = 9000;
    expect(verificarGarantias(w, st, hoje).some((x) => x.s === s)).toBe(true);
  });
});

describe('Finais UEFA: candidatura do utilizador, imersão e gravações', async () => {
  const a = new Sessao(fontePacotes());
  const paises = await a.novoMundo(2026);
  a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[0].id, { nome: 'T', perfilDono: 'dono-banca' });
  a.aoFimSemana = () => {
    if (a.registo!.semanas !== 2) return;
    const g = a.estadoGravado()!;
    try { void gravarEstado(chaveEstado(a.registo!.semente, a.registo!.clube), g.estado); } finally { g.repor(); }
  };
  for (let d = 0; d < 7 * 3 + 2; d++) a.avancarDia();
  const w = a.w!, st = w.finais!, u = w.gabinete!.c;

  it('ecrã Sedes das finais e gravação antiga sem o campo: abre e cria-o no 1.º dia', async () => {
    const v = a.vista({ ecra: 'finais' });
    expect(v.ecra === 'finais' && v.dados.sedes.length).toBeGreaterThan(10);
    const chave = chaveEstado(a.registo!.semente, a.registo!.clube);
    const e = (await lerEstado(chave)) as EstadoGravado;
    e.meta.build = `${VERSAO_MOTOR}|outra-compilacao`;
    const i = e.nomes.indexOf('World');
    delete (e.classes[i] as Record<string, unknown>).finais;
    await gravarEstado(chave, e);
    const b = new Sessao(fontePacotes());
    await b.carregar(JSON.parse(JSON.stringify(a.registo)));
    expect(b.semanasRestauradas).toBe(2);
    expect(b.estadoOutraCompilacao).toBe(true);
    // Os dias depois da gravação refazem-se: o campo nasce no 1.º dia simulado (não se copia de um mundo novo).
    expect(b.w!.finais?.sedes.length).toBeGreaterThan(10);
    expect(() => b.vista({ ecra: 'finais' })).not.toThrow();
    b.avancarDia();
    expect(b.resumo().data).not.toBe(a.resumo().data);
  }, 600000);

  it('cartão do conselheiro na abertura (uma só vez) e botões; estádio pequeno não é elegível', () => {
    const msgs = w.gabinete!.mensagens.filter((m) => m.tipo === 'finais' && m.cand !== undefined && m.titulo.startsWith('Finais UEFA: abrir'));
    expect(msgs.length).toBe(1);
    const c = st.concursos.find((x) => x.id === msgs[0].cand)!;
    w.economia!.clubes.capacidade[u] = 20000;
    const op = opcoesCandidatura(w, st, c);
    expect(op.every((o) => !o.elegivel)).toBe(true);
    const ucl = op.find((o) => o.comp === 'UCL')!;
    expect(() => a.comando({ tipo: 'candidaturaFinal', concurso: c.id, escolha: 'esta', comp: 'UCL', ano: ucl.ano })).toThrow();
    // Ampliado: elegível para todas.
    w.economia!.clubes.capacidade[u] = 58000;
    expect(opcoesCandidatura(w, st, c).every((o) => o.elegivel)).toBe(true);
    const v = a.vista({ ecra: 'reunioes' });
    const m = v.ecra === 'reunioes' ? v.dados.mensagens.find((x) => x.cand) : null;
    expect(m?.cand?.opcoes.length).toBe(c.finais.length);
  });

  it('ganha (único candidato do país e da final) e perde a prioridade nacional para um estádio melhor', () => {
    const c = st.concursos[0];
    // Novo concurso controlado: só o utilizador numa final; noutra, perde para outro estádio português maior.
    const c2 = abrirConcurso(w, st, 2030, st.concursos.at(-1)!.decisao + 1)!;
    const [f1, f2] = c2.finais.filter((x) => x.comp !== 'UESC');
    const k1 = chaveFinal(f1.comp, f1.ano), k2 = chaveFinal(f2.comp, f2.ano);
    for (const x of c2.finais) c2.candidatos[chaveFinal(x.comp, x.ano)] = [];
    const meu = chaveEstadioClube(w, u);
    const eu = { estadio: meu, nome: 'Nós', cidade: w.clubes[u].cidade, pais: w.clubes[u].pais, capacidade: 70000, pontuacao: 0, util: true };
    const outro = w.clubes.findIndex((k, i) => i !== u && k.pais === w.clubes[u].pais && w.liga[i] >= 0);
    w.economia!.clubes.capacidade[outro] = 90000;
    c2.candidatos[k1] = [eu];
    c2.candidatos[k2] = [{ ...eu }, { estadio: chaveEstadioClube(w, outro), nome: 'Outro', cidade: 'X', pais: w.clubes[u].pais, capacidade: 90000, pontuacao: 0 }];
    c2.reaberto = true; c2.fase = 'dossiers';
    // Evita conflitos de rotação com sedes já nomeadas nesses anos.
    for (const s of st.sedes) if (s.ano === f1.ano || s.ano === f2.ano) if (s.comp === f1.comp || s.comp === f2.comp) s.estado = 'retirada';
    const r = decidirConcurso(w, st, c2, c2.decisao);
    const d1 = r.find((x) => x.comp === f1.comp && x.ano === f1.ano)!, d2 = r.find((x) => x.comp === f2.comp && x.ano === f2.ano)!;
    expect(d1.sede?.estadio).toBe(meu);
    expect(d2.utilPerdeuPrioridade || d2.sede?.estadio !== meu).toBe(true);
    void c;
  });

  it('desistir de uma final atribuída: multa e reputação', () => {
    const meu = chaveEstadioClube(w, u);
    const s = st.sedes.find((x) => x.estadio === meu && x.estado === 'nomeada')!;
    expect(s).toBeTruthy();
    const rep = w.reputacao[u];
    a.comando({ tipo: 'desistirFinal', comp: s.comp, ano: s.ano });
    expect(s.estado).toBe('retirada');
    expect(w.reputacao[u]).toBeLessThan(rep);
  });

  it('imersão sem repetir; «Mínimo» mostra menos que «Todas»', () => {
    const it0 = (w.imprensa?.itens ?? []).filter((x) => x.cat === 'finais').length;
    const dia = st.concursos[0].abertura;
    diaFinais(w, dia, undefined); diaFinais(w, dia, undefined);
    expect((w.imprensa?.itens ?? []).filter((x) => x.cat === 'finais').length).toBe(it0);
    const titulos = (w.imprensa?.itens ?? []).filter((x) => x.cat === 'finais').map((x) => x.titulo + x.dia);
    expect(new Set(titulos).size).toBe(titulos.length);
    const fins = [...(w.imprensa?.itens ?? []).filter((x) => x.cat === 'finais').map((x) => x.fin), ...w.gabinete!.mensagens.filter((m) => m.tipo === 'finais').map((m) => m.fin)];
    expect(fins.length).toBeGreaterThan(0);
    const n = (f: 'todas' | 'essenciais' | 'minimo') => fins.filter((x) => mostrarFinais(x, f)).length;
    expect(n('minimo')).toBeLessThan(n('todas'));
    expect(n('essenciais')).toBeLessThanOrEqual(n('todas'));
    expect(mostrarFinais(undefined, 'minimo')).toBe(true);
  });

});

describe('Finais UEFA: a final na sede', async () => {
  const w = await mundo(2026);
  const sim = new Simulador(w);
  const t = sim.temporada;
  // Semana normal com o motor das sedes: <2 s.
  const t0 = Date.now(); sim.simularSemana(); const semana = Date.now() - t0;
  const ultima = () => t.jogos.filter((j) => j.comp === 'UCL_ko').sort((x, y) => (y.diaAbs ?? 0) - (x.diaAbs ?? 0))[0];
  for (let k = 0; k < 60 && sim.temporada === t; k++) { const f = ultima(); if (f?.neutro && f.r) break; sim.simularSemana(); }
  const st = w.finais!;
  const fin = t.jogos.filter((j) => j.comp === 'UCL_ko').sort((x, y) => (y.diaAbs ?? 0) - (x.diaAbs ?? 0))[0];
  const s = sedeDe(st, 'UCL', t.ano + 1) ?? st.sedes.find((x) => x.comp === 'UCL' && x.ano === t.ano + 1)!;

  it('semana simulada <2 s', () => { expect(semana).toBeLessThan(2000); });

  it('final neutra no estádio da sede, bilhetes 16–20 mil por finalista, vencedor e organização registados', () => {
    expect(fin.neutro).toBe(true);
    expect(fin.r).toBeTruthy();
    expect(s.estado).toBe('realizada');
    expect(s.cidade).toBe('Madrid');
    expect(s.finalistas!.sort()).toEqual([w.clubes[fin.casa].id, w.clubes[fin.fora].id].sort());
    for (const b of s.bilhetes!) { expect(b).toBeGreaterThanOrEqual(F.bilhetes_finalista[0]); expect(b).toBeLessThanOrEqual(F.bilhetes_finalista[1]); }
    expect(s.bilhetes![0] + s.bilhetes![1]).toBeLessThan(s.capacidade);
    expect(s.capacidade).toBeGreaterThanOrEqual(PERFIS.UCL.min);
    expect(s.vencedor).toBeTruthy();
    expect(s.organizacao).toBeGreaterThanOrEqual(0);
  });

  it('Caminho para Madrid: os dois finalistas, jogos e estatísticas iguais aos do calendário (sem o utilizador)', () => {
    const cams = st.caminhos.filter((x) => x.comp === 'UCL' && x.ano === t.ano + 1);
    expect(cams.map((x) => x.clube).sort()).toEqual([w.clubes[fin.casa].id, w.clubes[fin.fora].id].sort());
    for (const cm of cams) {
      const c = w.clubes.findIndex((k) => k.id === cm.clube);
      const js = t.jogos.filter((j) => (j.comp === 'UCL' || j.comp.startsWith('UCL_')) && j.r && (j.casa === c || j.fora === c) && j !== fin);
      expect(cm.jogos.length).toBe(js.length);
      const gm = js.reduce((a, j) => a + (j.casa === c ? j.r!.gc : j.r!.gf), 0);
      expect(cm.stats.gm).toBe(gm);
      expect(cm.stats.j).toBe(js.length);
      expect(cm.linha.length).toBeGreaterThan(10);
    }
    expect((w.imprensa?.itens ?? []).some((x) => x.cat === 'finais' && x.titulo.startsWith('Caminho para Madrid'))).toBe(true);
  });

  it('cutscene e ecrã de jogo: a sede da final (estádio e cidade); sem dados, nada muda', () => {
    expect(sedeDoJogo(w, fin.comp, t.ano, fin.diaAbs ?? 0)?.nome).toBe(s.nome);
    const outro = t.jogos.find((j) => j.comp === 'UCL_ko' && !j.neutro)!;
    expect(sedeDoJogo(w, outro.comp, t.ano, outro.diaAbs ?? 0)).toBeNull();
    const guardado = w.finais; w.finais = null;
    expect(sedeDoJogo(w, fin.comp, t.ano, fin.diaAbs ?? 0)).toBeNull();
    w.finais = guardado;
  });

  it('o motor (sedes, simulador) não importa cutscene nem áudio', () => {
    const dir = 'src/competicoes/finaisUefa';
    for (const f of [...readdirSync(dir).map((x) => `${dir}/${x}`), 'src/engine/simulador.ts']) {
      const txt = readFileSync(f, 'utf8');
      expect(/from '[^']*(cutscene|audio)[^']*'/.test(txt), f).toBe(false);
    }
  });
});

// 31/12/2026: director desportivo com trabalho no clube do utilizador, treinador de bolas paradas em qualquer clube e a equipa
// técnica que o treinador pede.
import { beforeAll, describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { DIRECTOR } from '../src/config/directorDesportivo.ts';
import { EQUIPA_TECNICA as ET } from '../src/config/equipaTecnica.ts';
import { porRenovar, semanaDirector, relatorioDirector, tectoSugerido } from '../src/direccao/trabalho.ts';
import { equipaDoTreinador, equipaEmAberto } from '../src/staff/equipaTecnica.ts';
import { vistaMembroStaff, vistaStaff } from '../src/jogo/vistasA4.ts';
import { vistaNegociacao } from '../src/jogo/vistasA3.ts';
import { htmlMembroStaff, htmlStaff } from '../src/ui/ecrasA4.ts';
import { htmlNegociacao, rascunhoInicial } from '../src/ui/ecrasA3.ts';
import type { World } from '../src/engine/world.ts';

let a: Sessao, w: World, c: number;
const DIA = (s: string) => Date.parse(s) / 864e5;
const ui = () => ({ tab: 'equipa', cargo: '', motivo: 'acordo', renovar: null, perfil: null, termo: '' }) as never;
beforeAll(async () => {
  a = new Sessao(fontePacotes());
  const paises = await a.novoMundo(2026);
  a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[6].id, { nome: 'Teste', perfilDono: 'dono-banca' });
  while (a.hoje < DIA('2026-07-13')) a.avancar();
  w = a.w!; c = a.clube;
}, 240000);

const comDirector = () => {
  const dr = w.economia!.direccao;
  if (!dr.dd(c)) a.comando({ tipo: 'contratarDD', dd: vistaStaff(w, c, a.hoje).ddLivres[0].id });
  return dr.dd(c)!;
};

describe('treinador de bolas paradas', () => {
  it('contrata-se num clube de qualquer reputação; os da IA continuam como estavam', () => {
    const sm = w.economia!.staff;
    const rep = w.reputacao[c]; w.reputacao[c] = 40;
    expect(sm.vagas(c, 'treinador_bolas_paradas')).toBe(1);
    const outro = w.reputacao.findIndex((r, k) => k !== c && r < 50 && !!sm.porClube[k]?.length);
    expect(sm.vagas(outro, 'treinador_bolas_paradas')).toBe(0);
    for (const m of sm.porClube[c].filter((x) => x.cargo === 'treinador_bolas_paradas')) a.comando({ tipo: 'despedirStaff', membro: m.id });
    const livre = sm.livres.find((x) => x.cargo === 'treinador_bolas_paradas')!;
    expect(livre).toBeTruthy();
    a.comando({ tipo: 'contratarStaff', membro: livre.id });
    expect(sm.porClube[c].some((x) => x.id === livre.id)).toBe(true);
    expect(vistaStaff(w, c, a.hoje).vagas.treinador_bolas_paradas).toEqual({ tem: 1, max: 1 });
    w.reputacao[c] = rep;
  });
});

describe('director desportivo', () => {
  it('o perfil mostra o que faz e o botão de despedir; despedido, fica livre e o clube sem director', () => {
    const d = comDirector(), v = vistaMembroStaff(w, c, `dd:${d.id}`, a.hoje);
    expect(v.dd).toBeTruthy(); expect(v.dono).toBeUndefined();
    const h = htmlMembroStaff(v, ui(), null);
    expect(h).toContain('data-despedir-dd'); expect(h).toContain('data-dd-auto="1:0"');
    a.comando({ tipo: 'despedirDD' });
    expect(w.economia!.direccao.dd(c)).toBeUndefined();
    expect(() => a.comando({ tipo: 'ddAutonomia', renovacoes: true, colocar: true })).toThrow(/director/);
    comDirector();
  });

  it('negoceia uma compra até ao limite: nunca passa do preço nem do salário que o presidente deu', () => {
    comDirector();
    const m = w.mercado!, st = w.jogadores!, u = m.util!, tectos = { preco: 0, salario: 0 };
    w.economia!.clubes.caixa[c] += 80e6; w.economia!.clubes.orcTransferencias[c] += 60e6; w.economia!.clubes.orcSalarios[c] += 20e6;
    let feitos = 0, abertos = 0;
    const alvos = w.ligaPorId('POR2').clubes.flatMap((k) => m.plantel(k)).filter((j) => st.idade(j, a.hoje) < 27).sort((x, y) => st.ovrNat(y) - st.ovrNat(x)).slice(0, 14);
    for (const j of alvos) {
      let n; try { n = u.abrir(j, 'transferencia', a.hoje); } catch { continue; }
      if (n.fase !== 'clube') continue;
      const vn = vistaNegociacao(w, c, n.id, a.hoje), h = htmlNegociacao(vn, rascunhoInicial(vn));
      expect(h).toContain('data-neg="director"');
      Object.assign(tectos, tectoSugerido(w, c, n, a.hoje));
      tectos.preco *= 1.2; tectos.salario *= 2;
      a.comando({ tipo: 'ddNegociar', id: n.id, preco: tectos.preco, salario: tectos.salario });
      if (n.acordo) expect(n.acordo).toBeLessThanOrEqual(tectos.preco);
      if (n.ultimaJogador) expect(n.ultimaJogador.salario).toBeLessThanOrEqual(tectos.salario);
      if (['registo', 'concluida'].includes(n.fase as string)) feitos++; else if (n.fase === 'clube' || n.fase === 'jogador') abertos++;
      if (n.fase === 'clube' || n.fase === 'jogador') u.desistir(n.id, a.hoje);
    }
    expect(feitos, `abertos ${abertos}`).toBeGreaterThan(0);
    expect(w.economia!.direccao.feito.length).toBeGreaterThan(0);
  });

  it('com um limite curto não fecha nem ofende: a conversa fica em aberto', () => {
    const m = w.mercado!, u = m.util!, st = w.jogadores!;
    const j = w.ligaPorId('POR2').clubes.flatMap((k) => m.plantel(k)).find((x) => { if (u.negs.some((n) => n.jogador === x)) return false; try { return u.abrir(x, 'transferencia', a.hoje).fase === 'clube'; } catch { return false; } })!;
    const n = u.activa(j)!;
    a.comando({ tipo: 'ddNegociar', id: n.id, preco: Math.round(n.pedido * 0.3), salario: 1e6 });
    expect(n.fase).toBe('clube'); expect(st.clube[j]).not.toBe(c);
    expect(n.historico.at(-1)!.texto).toContain('Não fechei');
    u.desistir(n.id, a.hoje);
  });

  it('renova dentro do limite; com autonomia fá-lo à segunda-feira, e sem ela não mexe em nada', () => {
    const st = w.jogadores!, dr = w.economia!.direccao;
    const q = porRenovar(w, c, a.hoje);
    if (!q.length) { for (const j of w.mercado!.plantel(c).slice(0, 6)) st.fimContrato[j] = a.hoje + 330; }
    const l = porRenovar(w, c, a.hoje); expect(l.length).toBeGreaterThan(0);
    const antes = dr.feito.length;
    semanaDirector(w, c, a.hoje);
    expect(dr.feito.length).toBe(antes);
    let ok = false;
    for (const x of l) {
      const fim = st.fimContrato[x.j], tecto = Math.round(x.pede * DIRECTOR.tecto.salario * 1.15);
      try { a.comando({ tipo: 'ddRenovar', jogador: st.ids[x.j], salario: tecto }); } catch { continue; }
      if (st.fimContrato[x.j] > fim) { ok = true; expect(st.salario[x.j]).toBeLessThanOrEqual(tecto); break; }
    }
    expect(ok).toBe(true);
    for (const j of w.mercado!.plantel(c).slice(6, 14)) st.fimContrato[j] = a.hoje + 330;
    a.comando({ tipo: 'ddAutonomia', renovacoes: true, colocar: true });
    const n0 = dr.feito.length;
    semanaDirector(w, c, a.hoje);
    expect(dr.feito.length).toBeGreaterThan(n0);
    expect(w.gabinete!.mensagens.some((x) => x.autor === 'director')).toBe(true);
    relatorioDirector(w, c, a.hoje);
    expect(w.gabinete!.mensagens.some((x) => x.titulo === 'Relatório do director desportivo')).toBe(true);
    a.comando({ tipo: 'ddAutonomia', renovacoes: false, colocar: false });
  });
});

describe('equipa técnica do treinador', () => {
  it('quem chega diz com quem quer trabalhar; aceitar troca as pessoas, recusar baixa-lhe a moral', () => {
    const mt = w.economia!.mercadoT, sm = w.economia!.staff;
    w.economia!.clubes.caixa[c] += 50e6;
    const novo = mt.livres.filter((t) => mt.probAceitar(t, c) >= 0.5).find((t) => equipaDoTreinador(w, c, t).length >= 2)!;
    expect(novo).toBeTruthy();
    const previsto = vistaMembroStaff(w, c, `tr:${novo.id}`, a.hoje).traz!;
    expect(previsto.length).toBeGreaterThanOrEqual(2);
    a.comando({ tipo: 'despedirTreinador', motivo: 'acordo', novo: novo.id } as never);
    const p = equipaEmAberto(w, c, a.hoje)!;
    expect(p.treinador).toBe(novo.id);
    expect(p.itens.every((x) => ET.cargos.includes(x.cargo))).toBe(true);
    expect(w.gabinete!.mensagens.some((x) => x.tipo === 'equipa')).toBe(true);
    const v = vistaStaff(w, c, a.hoje);
    expect(htmlStaff(v, ui())).toContain('data-equipa-sim');
    const t = w.motor!.treinadores[c], [x, y] = p.itens.filter((i) => !v.equipa!.itens.find((q) => q.membro === i.membro)!.impedimento), m0 = t.moral ?? 70;
    const sai = v.equipa!.itens.find((q) => q.membro === x.membro)!.sai;
    a.comando({ tipo: 'equipaTecnica', membros: [x.membro], aceitar: true });
    expect(sm.porClube[c].some((q) => q.id === x.membro)).toBe(true);
    if (sai) expect(sm.livres.some((q) => q.nome === sai.nome)).toBe(true);
    expect(sm.porClube[c].filter((q) => q.cargo === x.cargo).length).toBeLessThanOrEqual(sm.vagas(c, x.cargo));
    const m1 = t.moral!; expect(m1).toBeGreaterThanOrEqual(Math.min(100, m0));
    a.comando({ tipo: 'equipaTecnica', membros: [y.membro], aceitar: false });
    expect(t.moral!).toBeLessThan(m1);
    expect(() => a.comando({ tipo: 'equipaTecnica', membros: [y.membro], aceitar: true })).toThrow();
  });
});

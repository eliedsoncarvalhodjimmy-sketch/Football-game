// 31/12/2026 (utilizador): escolher a filosofia do clube no Escritório e obrigar o staff a segui-la, com as devidas relutâncias.
import { beforeAll, describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { abertura, meioCaminho, pessoasFilosofia, probabilidadesFilosofia } from '../src/coaches/filosofia.ts';
import { encaixeEstilo, IMPOR_FILOSOFIA as I } from '../src/config/filosofiaJogo.ts';
import { ESTILOS_IDS } from '../src/config/estilos.ts';
import { htmlEscritorio, UI_ESCRITORIO } from '../src/ui/ecrasA4.ts';

let a: Sessao;
beforeAll(async () => {
  a = new Sessao(fontePacotes());
  const paises = await a.novoMundo(2026);
  a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[2].id, { nome: 'T', perfilDono: 'dono-banca' });
}, 300000);

describe('obrigar o staff a seguir a filosofia do clube', () => {
  it('a personalidade e a distância pesam: ideias próximas e pessoas adaptáveis aceitam mais', () => {
    const w = a.w!, c = a.clube, ia = w.economia!.ia!;
    const conta = { proximo: [0, 0], distante: [0, 0] };
    for (let k = 0; k < w.clubes.length; k++) if (w.liga[k] >= 0) for (const p of pessoasFilosofia(w, k, a.hoje)) {
      const e = encaixeEstilo(ia.estilo[k], p.estilo); if (e === 'mesmo') continue;
      const pr = probabilidadesFilosofia(abertura(w, k, p));
      expect(pr.aceita + pr.parcial + pr.recusa).toBeCloseTo(1, 6);
      expect(pr.parcial).toBeGreaterThan(0);
      conta[e][0] += pr.recusa; conta[e][1]++;
    }
    const pr = conta.proximo[0] / conta.proximo[1], di = conta.distante[0] / conta.distante[1];
    console.log(`recusa média: ideias próximas ${pr.toFixed(2)}, distantes ${di.toFixed(2)} (${conta.distante[1]} pessoas)`);
    expect(pr).toBeLessThan(di);
    expect(di).toBeGreaterThan(0.3); expect(di).toBeLessThan(0.75); // relutância a sério, sem ser impossível
    const t = w.motor!.treinadores[c], p = pessoasFilosofia(w, c, a.hoje)[0], i = w.fichas.linha(t.id);
    const base = abertura(w, c, p); expect(i).toBeGreaterThanOrEqual(0);
    expect(abertura(w, c, { ...p, idade: 70 })).toBeLessThanOrEqual(base);
    for (const x of ESTILOS_IDS) for (const y of ESTILOS_IDS) if (encaixeEstilo(x, y) === 'distante') expect(encaixeEstilo(meioCaminho(x, y), y)).toBe('proximo');
  });

  it('a ordem: cada um responde, quem aceita muda ao fim de semanas, quem recusa fica; mensagem, ecrã, prazo e gravação', async () => {
    const w = a.w!, c = a.clube, ia = w.economia!.ia!, t = w.motor!.treinadores[c];
    const novo = ESTILOS_IDS.find((e) => encaixeEstilo(e, t.perfil) === 'distante')!;
    a.comando({ tipo: 'filosofiaJogo', estilo: novo });
    const antes = new Map(pessoasFilosofia(w, c, a.hoje).map((p) => [p.id, p.estilo])), moral = t.moral ?? 70, capital = w.motor!.relacao!.capital;
    a.comando({ tipo: 'imporFilosofia' });
    const e = w.filosofiaStaff!;
    expect(e.pessoas.length).toBe(antes.size);
    expect(e.pessoas.map((p) => p.cargo).join()).toMatch(/Treinador principal.*juvenil/i);
    expect(t.moral!).toBeLessThan(moral);
    expect(w.motor!.relacao!.capital).toBeLessThan(capital);
    for (const p of pessoasFilosofia(w, c, a.hoje)) expect(p.estilo).toBe(antes.get(p.id)); // ninguém muda no próprio dia
    expect(w.gabinete!.mensagens.at(-1)!.linhas.length).toBe(e.pessoas.filter((p) => p.resposta !== 'segue').length);
    expect(() => a.comando({ tipo: 'imporFilosofia' })).toThrow(/pouco tempo/);
    UI_ESCRITORIO.tab = 'filosofia';
    const v = a.vista({ ecra: 'escritorio' });
    if (v.ecra !== 'escritorio') throw new Error();
    const h = htmlEscritorio(v.dados);
    expect(h).toContain('data-fil-impor'); expect(h).toContain('data-fil-escolher'); expect(h).not.toMatch(/undefined|NaN/);
    UI_ESCRITORIO.tab = 'geral';
    // Encurta a espera e confirma a mudança no dia marcado (sem esperar as semanas todas).
    for (const p of e.pessoas) if (p.resposta === 'aceita' || p.resposta === 'parcial') { expect(p.fim - p.dia).toBeGreaterThanOrEqual(I.semanas.minimo * 7); p.fim = a.hoje + 1; }
    a.avancar(); a.avancar();
    for (const p of pessoasFilosofia(w, c, a.hoje)) { const o = e.pessoas.find((x) => x.id === p.id)!; expect(p.estilo).toBe(o.resposta === 'recusa' ? o.de : o.para); if (o.resposta === 'aceita') expect(p.estilo).toBe(ia.estilo[c]); }
    const b = new Sessao(fontePacotes());
    await b.carregar(JSON.parse(JSON.stringify(a.registo)));
    expect(b.w!.filosofiaStaff!.pessoas.map((p) => p.resposta)).toEqual(e.pessoas.map((p) => p.resposta));
  }, 300000);
});

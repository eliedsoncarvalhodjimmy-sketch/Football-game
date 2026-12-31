// 31/12/2026 (utilizador): scout, mensagens e staff em blocos que abrem e fecham, com menos informação à vista.
import { beforeAll, describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao, type Vista } from '../src/jogo/sessao.ts';
import { htmlMembroStaff, htmlStaff, type UiStaff } from '../src/ui/ecrasA4.ts';
import { htmlScouting, type UiAcademia } from '../src/ui/ecrasA3.ts';
import { htmlReunioes, uiReunioesInicial } from '../src/ui/ecraReunioes.ts';

type De<E extends Vista['ecra']> = Extract<Vista, { ecra: E }>['dados' & keyof Extract<Vista, { ecra: E }>];
let a: Sessao;
const ui = (x: Partial<UiStaff> = {}): UiStaff => ({ cargo: '', motivo: 'mutuo_acordo', renovar: null, pesquisa: '', ...x });
/** O que se vê com os blocos como vêm de origem: tira o corpo dos que estão fechados. */
const aVista = (h: string) => { let s = h; for (let k = 0; k < 9; k++) s = s.replace(/<details class="dobra[^>]*?"\s*><summary>((?:(?!<details).)*?)<\/details>/gs, (_m, x: string) => x.split('</summary>')[0]); return s; };
const abertos = (h: string) => [...h.matchAll(/data-dobra="([^"]+)" open/g)].map((m) => m[1]);

beforeAll(async () => {
  a = new Sessao(fontePacotes());
  const paises = await a.novoMundo(2026);
  a.comecar(paises.find((p) => p.id === 'esp')!.ligas[0].clubes[2].id, { nome: 'T', perfilDono: 'dono-banca' });
  a.comando({ tipo: 'missao', pais: 'BRA', posicao: 'Todas', meses: 1 });
  const pronta = () => { const v = a.vista({ ecra: 'scouting' }); return v.ecra === 'scouting' && v.dados.missoes.some((m) => m.relatorio.length > 0); };
  for (let k = 0; k < 40 && !pronta(); k++) a.avancar();
}, 300000);

describe('Scout, mensagens e staff arrumados', () => {
  it('scout: NXGN, relatórios, equipa e ligas abrem e fecham; cada missão e cada jovem é um bloco', () => {
    const v = a.vista({ ecra: 'scouting' }); if (v.ecra !== 'scouting') throw new Error();
    const h = htmlScouting(v.dados, { ala: 'scouting', pais: 'BRA', posicao: 'Todas', semanas: 3, zoom: 'Mundo', ligasScout: null } as unknown as UiAcademia, []);
    for (const id of ['sc-relatorios', 'sc-enviar', 'sc-nxgn', 'sc-short', 'sc-equipa', 'sc-ligas']) expect(h, id).toContain(`data-dobra="${id}"`);
    expect(h).toContain('data-dobra-todas="sc-|0"'); expect(h).not.toMatch(/undefined|NaN/);
    expect(abertos(h).filter((x) => x.startsWith('sc-'))).toEqual(['sc-relatorios']); // só os relatórios vêm abertos
    for (const m of v.dados.missoes) { expect(h).toContain(`data-dobra="sc-mis-${m.id}"`); for (const j of m.relatorio) expect(h).toContain(`data-dobra="scj-${m.id}-${j.id}"`); }
  });

  it('mensagens: fechadas de origem, com quem escreve e o começo do texto; longas só ao abrir; as que pedem resposta primeiro', () => {
    const v = a.vista({ ecra: 'reunioes' }); if (v.ecra !== 'reunioes') throw new Error();
    const h = htmlReunioes(v.dados, uiReunioesInicial()), ms = v.dados.mensagens.filter((m) => !m.arquivada);
    expect(ms.length).toBeGreaterThan(2); expect(h).not.toMatch(/undefined|NaN/);
    expect(abertos(h).filter((x) => x.startsWith('msg-'))).toEqual([]);
    expect((h.match(/data-dobra="msg-/g) ?? []).length).toBeLessThanOrEqual(ms.length);
    expect(h).toContain('data-dobra-todas="msg-|1"');
    const longa = ms.find((m) => m.linhas.length > 2 && h.includes(`msg-${m.id}"`));
    if (longa) { const u = longa.linhas[longa.linhas.length - 1].slice(0, 30).replace(/&/g, '&amp;'); expect(h).toContain(u); expect(aVista(h)).not.toContain(u); }
  });

  it('staff: a equipa só mostra quem é quem; salários, atributos e botões ficam no perfil; contratar é outro separador', () => {
    const v = a.vista({ ecra: 'staff' }); if (v.ecra !== 'staff') throw new Error();
    const d = v.dados as De<'staff'>, t = d.treinador, h = aVista(htmlStaff(d, ui()));
    for (const m of d.departamentos.flatMap((x) => x.membros)) expect(h).toContain(`data-membro-staff="${m.id}"`);
    expect(h).not.toMatch(/undefined|NaN/); expect(h).not.toContain('data-despedir-staff'); expect(h).not.toContain('Conhecimento táctico'); expect(h).not.toContain('st-atrs');
    const c = htmlStaff(d, ui({ tab: 'contratar', cargo: 'treinador' }));
    expect(c).toContain('data-contratar-tr'); expect(c).toContain('data-pesq-staff'); expect(c).toContain('data-motivo');
    const cargo = d.livres[0].cargoId; expect(htmlStaff(d, ui({ tab: 'contratar', cargo }))).toContain(`data-membro-staff="${d.livres.find((x) => x.cargoId === cargo)!.id}"`);
    // Nada se perdeu: o perfil do treinador do clube tem a renovação, a troca, o entrosamento e as fases.
    const p = a.vista({ ecra: 'membroStaff', id: `tr:${t.id}` }); if (p.ecra !== 'membroStaff') throw new Error();
    const r = htmlMembroStaff(p.dados, ui(), d); expect(r).toContain('data-renov-abrir="treinador"'); expect(r).toContain('data-trocar-treinador'); expect(r).toContain(`até ${t.fim}`);
    const n = htmlMembroStaff(p.dados, ui({ perfil: { id: p.dados.m.id, tab: 'trabalho' } }), d); expect(n).toContain('Conhecimento táctico'); expect(n).toContain('Entrosamento');
    const m = d.departamentos.flatMap((x) => x.membros)[0], q = a.vista({ ecra: 'membroStaff', id: m.id } as never); if (q.ecra !== 'membroStaff') throw new Error();
    const s = htmlMembroStaff(q.dados, ui(), d); expect(s).toContain(`data-despedir-staff="${m.id}"`); expect(s).toContain('data-st-perfil="atributos"'); expect(s).not.toMatch(/undefined|NaN/);
  });
});

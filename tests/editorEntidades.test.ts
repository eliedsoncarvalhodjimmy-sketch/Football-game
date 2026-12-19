// Prompt 17, Paragem 2 (DECISIONS 277): treinador, staff e clube (infraestruturas, finanças, direcção). As edições ficam na
// camada antes da carreira e no registo em carreira; sobrevivem a gravar e carregar; mudar a infraestrutura não cobra obra;
// a dívida segue os contratos do Prompt 12; a pessoa gerada editada noutra semente fica em quarentena; imagens só no fm27.
import { G as G23, N23 } from '../src/economia/infra23.ts';
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { N_INFRA } from '../src/club/store.ts';
import { fotoPessoa } from '../src/players/fotosEditadas.ts';
import { fichaTreinador } from '../src/editor/entidades.ts';
import { diaInicioMundo } from '../src/engine/world.ts';

const FOTO = 'data:image/webp;base64,UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==';

describe('editor de base de dados: treinador, staff e clube', () => {
  it('edita, valida, sobrevive a gravar e carregar; infra sem obra; dívida pelos contratos', async () => {
    const a = new Sessao(fontePacotes());
    const paises = await a.novoMundo(2026);
    const w = a.w!, e = w.economia!;
    const clube = paises.find((p) => p.id === 'por')!.ligas[0].clubes[2];
    const c = w.idx(clube.id);
    const t = w.motor!.treinadores[c], m = e.staff.porClube[c][0];

    // Lista e ficha.
    const lt = a.vista({ ecra: 'editorEntidades', alvo: 'treinador', filtros: { q: t.nome.split(' ')[0] } });
    if (lt.ecra !== 'editorEntidades') throw new Error('vista');
    expect(lt.dados.linhas.some((l) => l.id === t.id)).toBe(true);
    const lc = a.vista({ ecra: 'editorEntidades', alvo: 'clube', filtros: { liga: w.ligas[w.liga[c]].regras.id } });
    if (lc.ecra !== 'editorEntidades') throw new Error('vista');
    expect(lc.dados.linhas.some((l) => l.id === clube.id)).toBe(true);
    const fc = a.vista({ ecra: 'editorEntidade', alvo: 'clube', id: clube.id });
    if (fc.ecra !== 'editorEntidade') throw new Error('vista');
    expect(fc.dados.seccoes.map((s) => s.titulo)).toEqual(expect.arrayContaining(['Infraestruturas', 'Finanças', 'Presidente']));

    // Validação: inválido não muda nada.
    expect(() => a.comando({ tipo: 'editarEntidade', alvo: 'treinador', id: t.id, campos: { 'atr:tactica': 25 } })).toThrow(/fora/);
    expect(() => a.comando({ tipo: 'editarEntidade', alvo: 'clube', id: clube.id, campos: { 'q:campos_treino': 11, nome: 'X' } })).toThrow(/fora/);
    expect(w.clubes[c].nome).toBe(clube.nome);

    // Treinador: nome, estilo (traz as formações), atributo, idade pela data de nascimento.
    const outro = t.perfil === 'catenaccio' ? 'tiki_taka' : 'catenaccio';
    a.comando({ tipo: 'editarEntidade', alvo: 'treinador', id: t.id, campos: { nome: 'Mister Editado', perfil: outro, 'atr:tactica': 19, nascimento: '1970-01-15' } });
    expect(t.nome).toBe('Mister Editado');
    expect(t.perfil).toBe(outro);
    expect(t.atributos.tactica).toBe(19);
    expect(t.idade).toBe(Math.floor((diaInicioMundo() - Date.UTC(1970, 0, 15) / 864e5) / 365.25));
    // Staff: atributo e nível recalculado.
    const a0 = Object.keys(m.atributos)[0];
    a.comando({ tipo: 'editarEntidade', alvo: 'staff', id: m.id, campos: { nome: 'Staff Editado', [`atr:${a0}`]: 20 } });
    expect(m.nome).toBe('Staff Editado');
    expect(m.atributos[a0 as keyof typeof m.atributos]).toBe(20);
    // Clube: infra sem obra (a caixa não muda), cores, orçamento, dívida pelos contratos.
    const s = e.clubes, caixa0 = s.caixa[c], obra0 = s.obraFim[c * N_INFRA];
    a.comando({ tipo: 'editarEntidade', alvo: 'clube', id: clube.id, campos: { nome: 'Clube Editado', cor1: '#123456', 'est:estado': 90, 'q:campos_juvenis': 2, orcTransferencias: 12_345_000, 'divida:banco': 50_000_000 } });
    expect(w.clubes[c].nome).toBe('Clube Editado');
    expect(w.clubes[c].cores[0]).toBe('#123456');
    // Prompt 23: a ficha do estádio e a Qualidade dos blocos editam-se; os níveis 1–10 são derivados.
    expect(s.p23[c * N23 + G23.ESTADO]).toBe(90);
    expect(s.p23[c * N23 + G23.Q + 4]).toBe(2);
    expect(s.caixa[c]).toBe(caixa0);
    expect(s.obraFim[c * N_INFRA]).toBe(obra0);
    expect(s.orcTransferencias[c]).toBe(12_345_000);
    expect(s.dividaBanco[c]).toBeCloseTo(50_000_000, -2);
    expect(e.dividas.soma(c, (k) => k.credor === 'banco')).toBeCloseTo(50_000_000, -2);
    expect(a.registo!.edicoes!.clube![clube.id].campos.nome).toBe('Clube Editado');
    expect(a.registo!.editado).toBe(true);

    // Nova carreira com a camada (mesma semente): tudo volta a aplicar-se.
    const b = new Sessao(fontePacotes());
    await b.novoMundo(2026, undefined, a.registo!.edicoes);
    const wb = b.w!, tb = wb.motor!.treinadores[c];
    expect(tb.nome).toBe('Mister Editado');
    expect(wb.clubes[c].nome).toBe('Clube Editado');
    expect(wb.economia!.clubes.p23[c * N23 + G23.ESTADO]).toBe(90);
    expect(b.foraDaCamada).toEqual([]);
    b.comecar(clube.id, { nome: 'T', perfilDono: 'dono-banca' });
    // Em carreira: comando no registo, save editado; replay igual.
    b.comando({ tipo: 'editarEntidade', alvo: 'clube', id: clube.id, campos: { 'q:campos_treino': 8, reputacao: 77 } });
    b.avancar();
    b.comando({ tipo: 'editarEntidade', alvo: 'treinador', id: tb.id, campos: { 'atr:motivacao': 18 } });
    for (let k = 0; k < 2; k++) b.avancar();
    expect(b.registo!.comandos.filter((x) => x.tipo === 'editarEntidade')).toHaveLength(2);
    const cc = new Sessao(fontePacotes());
    await cc.carregar(JSON.parse(JSON.stringify(b.registo)));
    expect(cc.w!.economia!.clubes.infra[c * N_INFRA + 1]).toBe(wb.economia!.clubes.infra[c * N_INFRA + 1]);
    expect(cc.w!.clubes[c].nome).toBe('Clube Editado');
    expect(cc.resumo()).toEqual(b.resumo());

    // Outra semente: as pessoas geradas editadas (treinador/staff gerados) ficam em quarentena; o clube aplica-se.
    const d = new Sessao(fontePacotes());
    await d.novoMundo(2027, undefined, a.registo!.edicoes);
    expect(d.w!.clubes[c].nome).toBe('Clube Editado');
    if (t.origem === 'gerado') expect(d.foraDaCamada).toContain(`treinador:${t.id}`);
    if (m.origem === 'gerado') expect(d.foraDaCamada).toContain(`staff:${m.id}`);
  }, 600000);

  it('treinador real: campos sem dados ficam "a confirmar"; fotos e escudo só no fm27', async () => {
    const a = new Sessao(fontePacotes());
    await a.novoMundo(2026);
    const w = a.w!;
    const real = w.motor!.treinadores.find((t) => t?.origem === 'real');
    if (real) {
      const f = fichaTreinador(w, real.id, diaInicioMundo());
      const campos = f.seccoes.flatMap((s) => s.campos);
      expect(campos.find((x) => x.k === 'perfil')!.aConfirmar).toBe(true);
      expect(campos.find((x) => x.k === 'nome')!.aConfirmar).toBeFalsy();
    }
    const t = w.motor!.treinadores.find((x) => !!x)!, c = w.clubes.findIndex((k) => w.liga[w.idx(k.id)] >= 0);
    a.comando({ tipo: 'editarEntidade', alvo: 'treinador', id: t.id, campos: {}, foto: FOTO });
    a.comando({ tipo: 'editarEntidade', alvo: 'clube', id: w.clubes[c].id, campos: {}, foto: FOTO });
    if (w.fonte === 'fm27') { expect(fotoPessoa('treinador', t.id)).toBe(FOTO); expect(w.clubes[c].cores.img).toBe(FOTO); }
    else { expect(fotoPessoa('treinador', t.id)).toBeNull(); expect(w.clubes[c].cores.img).toBeUndefined(); }
  }, 300000);
});

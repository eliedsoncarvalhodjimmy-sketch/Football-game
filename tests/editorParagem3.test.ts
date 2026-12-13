// Prompt 17, Paragem 3 (DECISIONS 279): exportar/importar edições (com relatório e quarentena), registo de alterações,
// repor por campo, por pessoa e global, conflito com a base reimportada e save editado sem conquistas.
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao, conquistasPermitidas } from '../src/jogo/sessao.ts';
import { exportarCamada, lerFicheiroEdicoes } from '../src/editor/ficheiro.ts';
import { camadaVazia } from '../src/editor/camada.ts';
import { fotoJogador } from '../src/players/fotosEditadas.ts';
import { pesquisarRegisto } from '../src/editor/historico.ts';
import { N_ATR, IDX } from '../src/config/atributos.ts';

const FIN = (j: number) => j * N_ATR + IDX.fin;

const FOTO = 'data:image/webp;base64,UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==';
const v = <T extends string>(s: Sessao, p: Parameters<Sessao['vista']>[0], ecra: T) => {
  const r = s.vista(p);
  if (r.ecra !== ecra) throw new Error('vista');
  return r.dados as never;
};

describe('editor, Paragem 3: ficheiro de edições', () => {
  it('lê o formato da app e o do artefacto; valida tipo, versão, campos e fotos', () => {
    const c = camadaVazia();
    c.jogador.fm1 = { nome: 'A', atr: { fin: 15 }, foto: FOTO };
    c.clube = { por_001: { campos: { nome: 'Clube X', cor1: '#112233' } } };
    const l = lerFicheiroEdicoes(exportarCamada(c));
    expect(l.erros).toEqual([]);
    expect(l.formato).toBe('app');
    expect(l.camada.jogador.fm1).toEqual(c.jogador.fm1);
    expect(l.camada.clube!.por_001.campos.nome).toBe('Clube X');

    const art = lerFicheiroEdicoes(JSON.stringify({ tipo: 'futceo_edicoes', versao: 1, edicoes: {
      jogador: { 123: { altura_cm: 181, peso_kg: 77, foto: FOTO, alcunha: 'x' }, 456: { atr: { fin: 40 } } },
      staff: { 789: { nome: 'Novo Nome', foto: FOTO } }, clube: { por_002: { nome: 'Y' } } }, staff_por_nome: { 'Fulano': { foto: FOTO } } }));
    expect(art.formato).toBe('artefacto');
    expect(art.camada.jogador.fm123).toEqual({ altura_cm: 181, peso_kg: 77, foto: FOTO });
    expect(art.camada.jogador.fm456).toBeUndefined();
    expect(art.erros.some((e) => /fm456/.test(e))).toBe(true);
    expect(art.avisos.some((a) => /alcunha/.test(a))).toBe(true);
    expect(art.avisos.some((a) => /staff por nome/.test(a))).toBe(true);
    expect(art.camada.staff!.fm789).toEqual({ campos: { nome: 'Novo Nome' }, foto: FOTO });
    expect(art.camada.clube!.por_002.campos.nome).toBe('Y');

    expect(lerFicheiroEdicoes('{').erros[0]).toMatch(/JSON/);
    expect(lerFicheiroEdicoes(JSON.stringify({ tipo: 'outra' })).erros[0]).toMatch(/Tipo desconhecido/);
    expect(lerFicheiroEdicoes(JSON.stringify({ tipo: 'futceo_edicoes_app', versao: 99 })).erros[0]).toMatch(/Versão/);
    expect(lerFicheiroEdicoes(JSON.stringify({ tipo: 'futceo_edicoes_app', jogador: { x: { foto: 'http://a/b.png' } } })).erros[0]).toMatch(/foto inválida/);
  });
});

describe('editor, Paragem 3: registo, reposição, importação e exportação', () => {
  it('antes da carreira: repor campo, pessoa e tudo; importar com quarentena; exportar; a base reimportada aparece ao lado', async () => {
    const base = new Sessao(fontePacotes());
    const paises = await base.novoMundo(2026);
    const w0 = base.w!, st0 = w0.jogadores!;
    const clube = paises.find((p) => p.id === 'por')!.ligas[0].clubes[2];
    // Jogador de campo (não GR) com o OVR mais baixo, para a edição ter margem de subir.
    const campo = w0.plantel[w0.idx(clube.id)].filter((k: number) => st0.posNat[k] !== 0);
    const j0 = campo.reduce((m: number, k: number) => (st0.ovrNat(k) < st0.ovrNat(m) ? k : m), campo[0]), id = st0.ids[j0];
    const ovrBase = st0.ovrNat(j0), nomeBase = st0.nomes[j0], finBase = st0.atr[FIN(j0)];

    const a = new Sessao(fontePacotes());
    await a.novoMundo(2026);
    const st = a.w!.jogadores!, j = st.idx(id)!;
    a.comando({ tipo: 'editarJogador', id, campos: { nome: 'Editado', atr: { fin: 20, dri: 20, pas: 20, tec: 20, dec: 20 } } });
    a.comando({ tipo: 'editarEntidade', alvo: 'clube', id: clube.id, campos: { nome: 'Clube Editado' } });
    expect(st.ovrNat(j)).toBeGreaterThan(ovrBase);
    // Registo: quem, o quê, antes, depois.
    const reg = a.registo!.edicoes!.registo!;
    expect(reg.find((x) => x.campo === 'nome' && x.alvo === 'jogador')).toMatchObject({ quem: 'editor', onde: 'base', antes: nomeBase, depois: 'Editado' });
    expect(pesquisarRegisto(reg, 'clube editado')).toHaveLength(1);
    // Campos editados com o original ao lado.
    const o = v(a, { ecra: 'editorOriginais', alvo: 'jogador', id }, 'editorOriginais') as { campos: { campo: string; original: string | number; actual: string | number }[] };
    expect(o.campos.find((c) => c.campo === 'nome')).toMatchObject({ original: nomeBase, actual: 'Editado' });
    // Repor um campo.
    a.comando({ tipo: 'reporEdicao', alvo: 'jogador', id, campos: ['nome'] });
    expect(st.nomes[j]).toBe(nomeBase);
    expect(a.registo!.edicoes!.jogador[id].nome).toBeUndefined();
    expect(a.registo!.edicoes!.jogador[id].atr!.fin).toBe(20);
    expect(a.registo!.edicoes!.registo!.at(-1)).toMatchObject({ quem: 'reposição', campo: 'nome', depois: nomeBase });
    // Repor a pessoa toda: volta ao OVR da base e sai da camada.
    a.comando({ tipo: 'reporEdicao', alvo: 'jogador', id });
    expect(st.ovrNat(j)).toBe(ovrBase);
    expect(st.atr[FIN(j)]).toBe(finBase);
    expect(a.registo!.edicoes!.jogador[id]).toBeUndefined();
    expect(a.w!.clubes[a.w!.idx(clube.id)].nome).toBe('Clube Editado');

    // Importar: uma entrada aplica-se, uma vai para a quarentena (id inexistente) e uma tem erro (campo desconhecido).
    const imp = camadaVazia();
    imp.jogador[id] = { atr: { fin: 19 } };
    imp.jogador.fm999999999 = { nome: 'Fantasma' };
    imp.clube = { [clube.id]: { campos: { xyz: 3 } } };
    a.comando({ tipo: 'importarEdicoes', camada: imp });
    const rel = v(a, { ecra: 'editorRelatorio' }, 'editorRelatorio') as { aplicadas: number; quarentena: string[]; erros: string[] };
    expect(rel.aplicadas).toBe(1);
    expect(rel.quarentena).toEqual(['fm999999999']);
    expect(rel.erros).toHaveLength(1);
    expect(st.atr[FIN(j)]).toBe(19);
    expect(a.registo!.edicoes!.jogador.fm999999999).toEqual({ nome: 'Fantasma' });
    expect(a.registo!.edicoes!.clube![clube.id].campos.xyz).toBeUndefined();
    expect(a.registo!.edicoes!.registo!.at(-1)).toMatchObject({ quem: 'importação' });

    // Exportar: o estado actual (campos editados com o valor de agora) e a quarentena; o ficheiro volta a ler-se igual.
    const ex = v(a, { ecra: 'editorExportar' }, 'editorExportar') as ReturnType<typeof camadaVazia>;
    expect(ex.jogador[id]).toMatchObject({ atr: { fin: 19 } });
    expect(ex.jogador.fm999999999).toEqual({ nome: 'Fantasma' });
    expect(ex.clube![clube.id].campos.nome).toBe('Clube Editado');
    const relido = lerFicheiroEdicoes(exportarCamada(ex));
    expect(relido.erros).toEqual([]);

    // Reimportar a base (mundo novo com a camada): a edição ganha e o original mostra o valor da base ao lado; quarentena mantém-se.
    const b = new Sessao(fontePacotes());
    await b.novoMundo(2026, undefined, a.registo!.edicoes);
    const jb = b.w!.jogadores!.idx(id)!;
    expect(b.w!.jogadores!.atr[FIN(jb)]).toBe(19);
    const ob = v(b, { ecra: 'editorOriginais', alvo: 'jogador', id }, 'editorOriginais') as { campos: { campo: string; original: string | number }[] };
    expect(ob.campos.find((c) => c.campo === 'atr.fin')!.original).toBe(finBase);
    expect(b.foraDaCamada).toContain('fm999999999');
    const rb = v(b, { ecra: 'editorRegisto', q: '' }, 'editorRegisto') as { quarentena: string[]; linhas: unknown[] };
    expect(rb.quarentena).toContain('fm999999999');
    expect(rb.linhas.length).toBeGreaterThan(0);

    // Apagar todas: o mundo volta à base e a camada fica vazia (mantém só o registo).
    b.comando({ tipo: 'reporEdicao' });
    expect(b.w!.jogadores!.atr[FIN(jb)]).toBe(finBase);
    expect(b.w!.clubes[b.w!.idx(clube.id)].nome).toBe(w0.clubes[w0.idx(clube.id)].nome);
    expect(Object.keys(b.registo!.edicoes!.jogador)).toHaveLength(0);
    expect(b.registo!.edicoes!.registo!.length).toBeGreaterThan(0);
  }, 300000);

  it('em carreira: repor e importar ficam no registo, sobrevivem a gravar e carregar; save editado sem conquistas', async () => {
    const a = new Sessao(fontePacotes());
    const paises = await a.novoMundo(2026);
    expect(conquistasPermitidas(a.registo)).toBe(true);
    const clube = paises.find((p) => p.id === 'por')!.ligas[0].clubes[5];
    const w = a.w!, st = w.jogadores!;
    const j = w.plantel[w.idx(clube.id)][1], id = st.ids[j];
    a.comecar(clube.id, { nome: 'T', perfilDono: 'dono-banca' });
    const fin0 = st.atr[FIN(j)];
    a.comando({ tipo: 'editarJogador', id, campos: { atr: { fin: fin0 === 20 ? 1 : 20 }, nome: 'Carreira' } });
    expect(conquistasPermitidas(a.registo)).toBe(false);
    a.avancar();
    a.comando({ tipo: 'reporEdicao', alvo: 'jogador', id, campos: ['atr.fin'] });
    expect(st.atr[FIN(j)]).toBe(fin0);
    expect(st.nomes[j]).toBe('Carreira');
    const imp = camadaVazia();
    imp.jogador[id] = { ocu: { prof: 20 }, potencial: 99 };
    imp.jogador.naoexiste = { nome: 'X' };
    a.comando({ tipo: 'importarEdicoes', camada: imp });
    const rel = v(a, { ecra: 'editorRelatorio' }, 'editorRelatorio') as { aplicadas: number; quarentena: string[]; erros: string[] };
    expect(rel).toMatchObject({ aplicadas: 1, quarentena: ['naoexiste'] });
    expect(rel.erros[0]).toMatch(/potencial está bloqueado/);
    expect(a.registo!.quarentenaEdicoes!.jogador.naoexiste).toEqual({ nome: 'X' });
    expect(a.registo!.alteracoes!.map((x) => x.quem)).toEqual(expect.arrayContaining(['editor', 'reposição', 'importação']));
    for (let k = 0; k < 2; k++) a.avancar();
    const b = new Sessao(fontePacotes());
    await b.carregar(JSON.parse(JSON.stringify(a.registo)));
    const jb = b.w!.jogadores!.idx(id)!;
    expect(b.w!.jogadores!.atr[FIN(jb)]).toBe(fin0);
    expect(b.w!.jogadores!.nomes[jb]).toBe('Carreira');
    expect(b.resumo()).toEqual(a.resumo());
    expect(conquistasPermitidas(b.registo)).toBe(false);
    // Repor tudo em carreira: o nome volta ao da base.
    b.comando({ tipo: 'reporEdicao' });
    expect(b.w!.jogadores!.nomes[jb]).not.toBe('Carreira');
  }, 300000);

  it('fotos: exportam-se e repõem-se só no modo fm27; no modo publicável nenhuma foto sai', async () => {
    const a = new Sessao(fontePacotes());
    await a.novoMundo(2026);
    const id = a.w!.jogadores!.ids[25];
    a.comando({ tipo: 'editarJogador', id, campos: { foto: FOTO, nome: 'Com Foto' } });
    const ex = v(a, { ecra: 'editorExportar' }, 'editorExportar') as ReturnType<typeof camadaVazia>;
    if (a.w!.fonte === 'fm27') {
      expect(ex.jogador[id].foto).toBe(FOTO);
      a.comando({ tipo: 'reporEdicao', alvo: 'jogador', id, campos: ['foto'] });
      expect(fotoJogador(id)).toBeNull();
    } else {
      expect(ex.jogador[id].foto).toBeUndefined();
      expect(exportarCamada(ex)).not.toContain('data:image');
    }
    expect(ex.jogador[id].nome).toBe('Com Foto');
  }, 120000);
});

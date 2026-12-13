// Prompt 17, Paragem 1: editor de jogador. A camada de edições recalcula OVR e valor, a idade sai da data de nascimento,
// sobrevive a gravar e carregar, o potencial fica bloqueado em carreira e a foto só vale no modo fm27.
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { camadaVazia, fundirJogador, avisosJogador, validarJogador, sha256 } from '../src/editor/camada.ts';
import { EDITOR_SENHA_SHA256 } from '../src/config/editor.ts';
import { verificarSenhaEditor } from '../src/storage/edicoes.ts';
import { fotoJogador } from '../src/players/fotosEditadas.ts';

const FOTO = 'data:image/webp;base64,UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==';

describe('editor de base de dados: jogador', () => {
  it('palavra-passe só como hash, pedida sempre (a antiga já não abre); validação e avisos não bloqueiam', async () => {
    expect(await sha256('@editar091122')).toBe(EDITOR_SENHA_SHA256);
    expect(await verificarSenhaEditor('@editar091122')).toBe(true);
    expect(await verificarSenhaEditor('@editar')).toBe(false);
    // Nada fica desbloqueado: cada verificação é independente e uma errada a seguir a uma certa falha.
    expect(await verificarSenhaEditor('outra')).toBe(false);
    expect(validarJogador({ atr: { fin: 25 } })).toHaveLength(1);
    expect(validarJogador({ altura_cm: 180, atr: { fin: 15 } })).toHaveLength(0);
    expect(avisosJogador({ altura_cm: 210, peso_kg: 72, idade: 16 }).length).toBeGreaterThanOrEqual(2);
    expect(avisosJogador({ altura_cm: 180, peso_kg: 75, idade: 25 })).toHaveLength(0);
    const c = fundirJogador(fundirJogador(camadaVazia(), 'x', { atr: { fin: 10 }, nome: 'A' }), 'x', { atr: { dri: 12 } });
    expect(c.jogador.x).toEqual({ atr: { fin: 10, dri: 12 }, nome: 'A' });
  });

  it('editar recalcula OVR e valor; a idade sai da data; a prévia não muda nada; edições valem antes e depois de gravar', async () => {
    const a = new Sessao(fontePacotes());
    const paises = await a.novoMundo(2026);
    const w = a.w!, st = w.jogadores!;
    const clube = paises.find((p) => p.id === 'por')!.ligas[0].clubes[3];
    const j = (w.plantel[w.idx(clube.id)] ?? [])[0];
    const id = st.ids[j];
    const antes = a.vista({ ecra: 'editorJogador', id });
    if (antes.ecra !== 'editorJogador') throw new Error('vista');
    const ovr0 = antes.dados.resultado.ovrNat, valor0 = antes.dados.resultado.valor, pot0 = st.pot[j];
    // Prévia: mostra o efeito sem aplicar.
    const todos: Record<string, number> = Object.fromEntries(antes.dados.atributos.filter((x) => !x.derivado).map((x) => [x.id, 20]));
    const pv = a.vista({ ecra: 'editorJogador', id, previa: { atr: todos, nascimento: '2005-06-01', potencial: 99 } });
    if (pv.ecra !== 'editorJogador') throw new Error('vista');
    expect(pv.dados.resultado.ovrNat).toBeGreaterThan(ovr0);
    expect(pv.dados.resultado.valor).toBeGreaterThan(valor0);
    expect(pv.dados.resultado.potencial).toBe(99);
    expect(st.ovrNat(j)).toBe(ovr0);
    expect(st.pot[j]).toBe(pot0);
    // Antes da carreira: a edição entra na camada do registo.
    a.comando({ tipo: 'editarJogador', id, campos: { atr: todos, nascimento: '2005-06-01', nome: 'Nome Editado', altura_cm: 195, peso_kg: 88, potencial: 90 } });
    expect(st.ovrNat(j)).toBeGreaterThan(ovr0);
    expect(st.nomes[j]).toBe('Nome Editado');
    expect(st.pot[j]).toBe(90);
    expect(a.registo!.edicoes!.jogador[id].nome).toBe('Nome Editado');
    expect(a.registo!.editado).toBe(true);
    const dep = a.vista({ ecra: 'editorJogador', id });
    if (dep.ecra !== 'editorJogador') throw new Error('vista');
    expect(dep.dados.valores.altura_cm).toBe(195);
    expect(Math.floor(dep.dados.idade)).toBe(21);
    // Uma carreira nova leva a camada consigo (hidratação) e a gravação reconstrói o mesmo.
    const b = new Sessao(fontePacotes());
    await b.novoMundo(2026, undefined, a.registo!.edicoes);
    const jb = b.w!.jogadores!.idx(id)!;
    expect(b.w!.jogadores!.ovrNat(jb)).toBe(st.ovrNat(j));
    b.comecar(clube.id, { nome: 'T', perfilDono: 'dono-banca' });
    // Em carreira: potencial bloqueado, a menos que se desbloqueie; o save fica marcado como editado e o comando vai para o registo.
    expect(() => b.comando({ tipo: 'editarJogador', id, campos: { potencial: 70 } })).toThrow(/bloqueado/);
    b.comando({ tipo: 'editarJogador', id, campos: { potencial: 70 }, potencialLivre: true });
    b.avancar();
    b.comando({ tipo: 'editarJogador', id, campos: { atr: { fin: 3 } } });
    for (let k = 0; k < 3; k++) b.avancar();
    expect(b.registo!.comandos.filter((c) => c.tipo === 'editarJogador')).toHaveLength(2);
    expect(b.registo!.editado).toBe(true);
    const c = new Sessao(fontePacotes());
    await c.carregar(JSON.parse(JSON.stringify(b.registo)));
    const jc = c.w!.jogadores!.idx(id)!;
    expect(c.w!.jogadores!.atr.slice(jc * 70, jc * 70 + 8)).toEqual(b.w!.jogadores!.atr.slice(jb * 70, jb * 70 + 8));
    expect(c.w!.jogadores!.nomes[jc]).toBe('Nome Editado');
    expect(c.resumo()).toEqual(b.resumo());
  }, 300000);

  it('foto da galeria: só no modo fm27; no gerado nunca sai', async () => {
    const a = new Sessao(fontePacotes());
    await a.novoMundo(2026);
    const w = a.w!, id = w.jogadores!.ids[10];
    a.comando({ tipo: 'editarJogador', id, campos: { foto: FOTO } });
    if (w.fonte === 'fm27') expect(fotoJogador(id)).toBe(FOTO); else expect(fotoJogador(id)).toBeNull();
  }, 120000);
});

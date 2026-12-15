// Selecções nacionais (DECISIONS 282): convocatória, seleccionador (ou vaga assinalada), sem jogadores repetidos.
import { describe, it, expect, beforeAll } from 'vitest';
import { mundo, COM_FM27 } from './helpers.ts';
import { diaInicioMundo, type World } from '../src/engine/world.ts';
import { SELECOES_NACIONAIS, CONVOCATORIA } from '../src/config/selecoesNacionais.ts';
import { construirSelecoes, treinadoresDisponiveis } from '../src/players/selecoesNacionais.ts';
import { IDX_POS } from '../src/config/papeis.ts';
import { vistaSelecoes } from '../src/jogo/vistasSelecoes.ts';
import { htmlSelecoes } from '../src/ui/ecraSelecoes.ts';

let w: World;
beforeAll(async () => { w = await mundo(); }, 600_000);

describe('selecções nacionais', () => {
  it('lista: as 48 do Mundial 2026 e outras principais, sem códigos nem nomes repetidos', () => {
    expect(SELECOES_NACIONAIS.filter((s) => s.grupo === 'mundial2026')).toHaveLength(48);
    expect(SELECOES_NACIONAIS.filter((s) => s.grupo === 'principal').length).toBeGreaterThan(20);
    expect(new Set(SELECOES_NACIONAIS.map((s) => s.codigo)).size).toBe(SELECOES_NACIONAIS.length);
    expect(new Set(SELECOES_NACIONAIS.map((s) => s.nome)).size).toBe(SELECOES_NACIONAIS.length);
  });

  it('cada selecção tem convocatória e seleccionador ou vaga assinalada; ninguém está em duas selecções', () => {
    const dia = diaInicioMundo(), st = w.jogadores!;
    const sel = construirSelecoes(w, dia);
    expect(sel).toHaveLength(SELECOES_NACIONAIS.length);
    const vistos = new Map<number, string>();
    for (const s of sel) {
      // No fm27 todas têm convocados; no gerado só há jogadores de alguns países (a convocatória vazia fica incompleta).
      if (COM_FM27) expect(s.convocados.length, s.nome).toBeGreaterThan(0);
      expect(s.convocados.length).toBeLessThanOrEqual(CONVOCATORIA.tamanho);
      expect(s.incompleta).toBe(s.convocados.length < CONVOCATORIA.tamanho);
      expect(s.convocados.filter((c) => st.posNat[c.j] === IDX_POS.GR).length).toBeLessThanOrEqual(CONVOCATORIA.guarda_redes);
      // Seleccionador nomeado, ou vaga (null) — nunca um nome vazio.
      if (s.seleccionador) expect(s.seleccionador.nome.length).toBeGreaterThan(0);
      expect(s.adjuntos).toBe('a confirmar');
      for (const c of s.convocados) {
        expect(vistos.get(c.j), `${st.ids[c.j]} em ${vistos.get(c.j)} e ${s.nome}`).toBeUndefined();
        vistos.set(c.j, s.nome);
        // Referência ao registo do clube (nada copiado): o id é o do jogador e ele tem clube e o país da selecção.
        expect(c.id).toBe(st.ids[c.j]);
        expect(st.clube[c.j]).toBeGreaterThanOrEqual(0);
        expect(st.paises[st.pais[c.j]]).toBe(s.codigo);
        if (/^fm\d+$/.test(c.id)) expect(c.fm_uid).toBe(Number(c.id.slice(2)));
      }
    }
    // As grandes selecções têm a convocatória completa.
    for (const c of ['POR', 'BRA', 'ESP', 'FRA', 'ENG']) expect(sel.find((s) => s.codigo === c)!.incompleta, c).toBe(false);
  });

  it.runIf(COM_FM27)('fm27: seleccionadores da lista do utilizador, vagas assinaladas e treinadores livres disponíveis', () => {
    const sel = construirSelecoes(w, diaInicioMundo());
    const por = (n: string) => sel.find((s) => s.nome === n)!;
    expect(por('Portugal').seleccionador?.nome).toBe('Jorge Jesus');
    expect(por('Portugal').seleccionador?.fm_uid).toBe(4100521);
    expect(por('Japão').seleccionador?.nome).toBe('Hajime Moriyasu');
    expect(por('Japão').seleccionador?.fm_uid).toBeNull(); // não existe no save: só o nome, dados a confirmar
    for (const n of ['Equador', 'Chéquia', 'Gana', 'Coreia do Sul', 'Jordânia', 'Argélia']) expect(por(n).seleccionador, n).toBeNull();
    // Fora do Mundial ainda não há lista de seleccionadores: vaga assinalada.
    expect(por('Itália').seleccionador).toBeNull();
    const livres = treinadoresDisponiveis();
    expect(livres.length).toBeGreaterThan(900);
    const nomeados = new Set(sel.map((s) => s.seleccionador?.fm_uid).filter((u) => u != null));
    for (const t of livres) expect(nomeados.has(t.fm_uid)).toBe(false);
  });

  it.runIf(!COM_FM27)('gerado: sem dados privados, todas as selecções têm a vaga assinalada e não há lista de livres', () => {
    const sel = construirSelecoes(w, diaInicioMundo());
    expect(sel.every((s) => s.seleccionador === null)).toBe(true);
    expect(treinadoresDisponiveis()).toEqual([]);
  });

  it('ecrã: convocados ligam à ficha; os treinadores disponíveis aparecem na lista (fm27)', () => {
    const v = vistaSelecoes(w, diaInicioMundo());
    const h = htmlSelecoes(v, { sel: 'POR', livres: true });
    const por = v.selecoes.find((s) => s.codigo === 'POR')!;
    expect(h).toContain(`data-jogador="${por.convocados[0].id}"`);
    expect(h).toContain('Adjuntos');
    if (COM_FM27) {
      expect(h).toContain('Jorge Jesus');
      const linhas = h.match(/data-livre="\d+"/g) ?? [];
      expect(linhas.length).toBe(v.treinadoresLivres.length);
      expect(h).toContain(`data-livre="${v.treinadoresLivres[0].fm_uid}"`);
    } else {
      expect(h).not.toContain('data-livre=');
      // Mundo das selecções (16/12/2026): no gerado o seleccionador é o vivo (gerado), não há vaga.
      expect(h).toContain(w.selecoes!.treinadores.get('POR')!.nome);
    }
  });
});

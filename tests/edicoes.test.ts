// Importação do edicoes.json do Editor de base de dados (DECISIONS 273). Só corre no modo fm27 com edições importadas
// (data/fm27/edicoes/ e packs-fm27/_fm27/edicoes.json são privados); no modo gerado o registo tem de ficar vazio.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { mundo } from './helpers.ts';
import { generatePlayerFace } from '../src/players/faceGenerator.ts';
import { fotoJogador, fotoPorNome, type IndiceEdicoes } from '../src/players/fotosEditadas.ts';

const fInd = 'packs-fm27/_fm27/edicoes.json';

describe('edições do Editor de base de dados', () => {
  it('aplica fotos e nomes no fm27; nada no gerado', async () => {
    const w = await mundo();
    if (w.fonte !== 'fm27' || !existsSync(fInd)) {
      expect(fotoJogador('fm85138953')).toBeNull();
      expect(fotoPorNome('Carlo Ancelotti', 'real')).toBeNull();
      return;
    }
    const ind = JSON.parse(readFileSync(fInd, 'utf8')) as IndiceEdicoes;
    // Fotos dos jogadores pelo fm_uid.
    const st = w.jogadores!;
    let comFoto = 0;
    for (const uid of Object.keys(ind.jogador)) {
      const j = st.ids.indexOf(`fm${uid}`);
      if (j < 0) continue;
      comFoto++;
      expect(generatePlayerFace({ id: st.ids[j], nome: st.nomes[j], nacionalidade: 'X', idade: 25, posicao: 'MC', clubeId: '' } as never)).toContain(`edicoes/j/${uid}.`);
    }
    expect(comFoto).toBe(Object.keys(ind.jogador).length);
    // Mudança de nome do treinador (Bayern: fm_uid 8152556) e foto ligada ao nome novo.
    for (const e of Object.values(ind.staff)) if (e.nome && e.nome !== e.nome_original) {
      const nomes = w.motor!.treinadores.map((t) => t?.nome);
      expect(nomes).toContain(e.nome);
      expect(nomes).not.toContain(e.nome_original);
      expect(fotoPorNome(e.nome, 'real')).toMatch(/edicoes\/s\//);
      expect(fotoPorNome(e.nome, 'gerado')).toBeNull();
    }
    // Fotos por nome (treinadores que ainda não existem na base).
    for (const e of Object.values(ind.staffPorNome)) { expect(fotoPorNome(e.nome as string, 'real')).toMatch(/^\/edicoes\//); expect(fotoPorNome(e.nome as string, 'gerado')).toBeNull(); }
    // Jogadores novos (DECISIONS 274): existem, no clube e escalão pedidos, com a foto.
    for (const [uid, n] of Object.entries(ind.novos ?? {})) {
      const j = st.ids.indexOf(`fm${uid}`);
      expect(j).toBeGreaterThanOrEqual(0);
      const c = w.clubes.findIndex((x) => x.id === n.linha.clube);
      if (n.escalao === 'sub18') expect(w.academia!.sub18[c]).toContain(j);
      if (n.foto) expect(fotoJogador(`fm${uid}`)).toMatch(/edicoes\/j\//);
    }
  }, 300000);
});

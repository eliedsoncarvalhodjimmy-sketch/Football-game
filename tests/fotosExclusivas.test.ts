// DECISIONS 276: as fotos da camada de edições pertencem só à pessoa ligada pelo id (ou ao treinador real com esse nome).
// Nenhum jovem, regen, staff ou treinador gerado as sorteia, copia ou herda; quem se reforma leva a foto; ids que já não
// existem vão para a quarentena; o modo gerado ignora toda a camada.
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { Rng } from '../src/core/rng.ts';
import { diaInicioMundo } from '../src/engine/world.ts';
import { generatePlayerFace } from '../src/players/faceGenerator.ts';
import { renovarPlantel } from '../src/players/evolucao.ts';
import { gerarTreinador } from '../src/coaches/gerador.ts';
import { aplicarJogador } from '../src/editor/aplicar.ts';
import { caminhosFotosEditadas, definirFotosEditadas, fotoJogador, fotoPorNome, fotosEmQuarentena, quarentenaFotos, type IndiceEdicoes } from '../src/players/fotosEditadas.ts';

const FOTO = 'data:image/webp;base64,UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==';
const rosto = (st: { ids: string[]; nomes: string[] }, j: number) =>
  generatePlayerFace({ id: st.ids[j], nome: st.nomes[j], nacionalidade: 'POR', idade: 18, posicao: 'MC', clubeId: '' } as never);

describe('fotos editadas: exclusivas da pessoa', () => {
  it('jovens, regens e treinadores gerados nunca recebem fotos da camada; quem se reforma leva a foto; quarentena; gerado ignora', async () => {
    const s = new Sessao(fontePacotes());
    await s.novoMundo(2026);
    const w = s.w!, st = w.jogadores!, fm = w.fonte === 'fm27';
    const dia = diaInicioMundo();
    // Um jogador real com foto do editor (galeria) e, no fm27, as fotos importadas (edicoes.json) ficam no pool proibido.
    const c = w.plantel.findIndex((p) => (p?.length ?? 0) > 15);
    const dono = w.plantel[c][0];
    aplicarJogador(w, st.ids[dono], { foto: FOTO });
    const proibidas = caminhosFotosEditadas();
    if (!fm) { expect(proibidas.size).toBe(0); expect(fotoJogador(st.ids[dono])).toBeNull(); expect(fotoPorNome('Carlo Ancelotti', 'real')).toBeNull(); }
    else expect(fotoJogador(st.ids[dono])).toBe(FOTO);
    const semProibidas = (svg: string) => { for (const f of proibidas) expect(svg.includes(f)).toBe(false); expect(svg.includes('edicoes/')).toBe(false); };

    // 1000 jovens do motor de jovens (intake da academia).
    const n0 = st.n;
    for (let k = 0; st.n - n0 < 1000 && k < 4000; k++) { const cc = k % w.clubes.length; if (w.plantel[cc]?.length) w.academia!.intake(cc, dia + Math.floor(k / w.clubes.length) * 365); }
    expect(st.n - n0).toBeGreaterThanOrEqual(1000);
    for (let j = n0; j < st.n; j++) { expect(fotoJogador(st.ids[j])).toBeNull(); semProibidas(rosto(st, j)); }

    // 100 treinadores gerados: nem com o nome exacto de um treinador real com foto recebem a foto.
    for (let k = 0; k < 100; k++) {
      const t = gerarTreinador(w, k % w.clubes.length, Rng.de(9, 'tteste', k), `tteste${k}`);
      expect(t.origem).toBe('gerado');
      expect(fotoPorNome(t.nome, t.origem)).toBeNull();
      expect(fotoPorNome('Carlo Ancelotti', t.origem)).toBeNull();
    }

    // O dono da foto reforma-se: a foto sai com ele; nenhum regen do clube a recebe.
    st.clube[dono] = -2;
    w.plantel[c] = w.plantel[c].filter((j) => j !== dono);
    const r = renovarPlantel(w, st, c, dia, Rng.de(7, 'regen'), 2027, true);
    expect(r.novos.length).toBeGreaterThan(0);
    for (const j of r.novos) { expect(fotoJogador(st.ids[j])).toBeNull(); semProibidas(rosto(st, j)); }
    expect(fotoJogador(st.ids[dono])).toBe(fm ? FOTO : null);

    // Id que já não existe: vai para a quarentena e não se liga a ninguém.
    const ind: IndiceEdicoes = { versao: 1, jogador: { '999999999': { foto: 'edicoes/j/999999999.webp' } }, staff: {}, clube: {}, staffPorNome: {}, importado: [] };
    definirFotosEditadas(ind);
    expect(quarentenaFotos((id) => st.idx(id) !== undefined)).toEqual(['fm999999999']);
    expect(fotoJogador('fm999999999')).toBeNull();
    expect(fotosEmQuarentena().get('fm999999999')).toBe('/edicoes/j/999999999.webp');
    for (let j = 0; j < st.n; j += 97) expect(rosto(st, j).includes('999999999.webp')).toBe(false);
  }, 600000);
});

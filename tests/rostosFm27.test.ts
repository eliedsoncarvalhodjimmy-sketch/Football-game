// Caras fotográficas do pack FM27 (17/12/2026): só substituem os rostos automáticos de jogadores gerados e do staff, nunca
// uma foto escolhida pelo utilizador; sem caras repetidas no mesmo clube; staff com as caras de staff. O pack é privado: aqui
// usa-se um índice sintético (as imagens não são precisas para a escolha). O último teste só corre com o pack importado.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { afterAll, describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { rostoPackJogador, rostoPackPessoa } from '../src/jogo/rostosPack.ts';
import { definirRostosFm27, linhaRostoFm27, type IndiceRostosFm27, type LinhaRostoFm27 } from '../src/players/rostosFm27.ts';
import { gerarTracos, generatePlayerFace } from '../src/players/faceGenerator.ts';
import { fotosGaleria } from '../src/editor/runtime.ts';
import { ROSTOS_FM27 } from '../src/config/rostosFm27.ts';
import { presetDe } from '../src/players/nationalityPresets.ts';
import { PAIS_FM } from '../src/config/paisesFm.ts';

const CABELOS = ['e', 'm', 'c', 'r'] as const;
const sintetico: IndiceRostosFm27 = {
  versao: 1,
  rostos: Array.from({ length: 1200 }, (_, i): LinhaRostoFm27 => [i % 8, CABELOS[(i >> 3) % 4], i % 10 === 9 ? 'x' : i % 10 >= 7 ? 's' : 'j']),
};

describe('Caras do pack FM27', () => {
  afterAll(() => { definirRostosFm27(null); fotosGaleria.clear(); });

  it('jogadores gerados e staff recebem caras do seu conjunto, sem repetir no clube; fotos escolhidas ganham sempre', async () => {
    const s = new Sessao(fontePacotes());
    const paises = await s.novoMundo(2026);
    s.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[2].id, { nome: 'T', perfilDono: 'dono-banca' });
    const w = s.w!, st = w.jogadores!;
    // Sem o pack (modo gerado): nada muda.
    expect(rostoPackJogador(w, 0)).toBeUndefined();
    definirRostosFm27(sintetico);

    for (let c = 0; c < 30; c++) {
      const js: number[] = [];
      for (let j = 0; j < st.n; j++) if (st.clube[j] === c) js.push(j);
      const caras = js.map((j) => rostoPackJogador(w, j)!);
      expect(caras.every((i) => i >= 0 && linhaRostoFm27(i)![2] === 'j')).toBe(true);
      expect(new Set(caras).size).toBe(caras.length);
      // Tom de pele da nacionalidade: a cara fica no tom do jogador ou num vizinho.
      js.forEach((j, k) => {
        const pj = (st.paises[st.pais[j]] ?? '').toUpperCase();
        const t = gerarTracos({ id: st.ids[j], nome: '', nacionalidade: ROSTOS_FM27.regiao_por_pais[pj] ?? pj, idade: 25, posicao: '', clubeId: '' });
        expect(Math.abs(linhaRostoFm27(caras[k])![0] - t.pele)).toBeLessThanOrEqual(2);
      });
      // Staff, treinador e director desportivo: caras de staff, sem repetir.
      const pc = w.clubes[c].pais;
      const ids = [...(w.economia!.staff.porClube[c] ?? []).map((m) => [m.id, m.pais ?? pc]), ...(w.motor!.treinadores[c] ? [[w.motor!.treinadores[c].id, w.motor!.treinadores[c].pais ?? pc]] : [])];
      const cs = ids.map(([id, p]) => rostoPackPessoa(w, id!, p!, c)!);
      expect(cs.every((i) => i >= 0 && linhaRostoFm27(i)![2] === 's')).toBe(true);
      expect(new Set(cs).size).toBe(cs.length);
    }
    // Determinismo: a mesma pessoa, a mesma cara.
    expect(rostoPackJogador(w, 5)).toBe(rostoPackJogador(w, 5));

    // Um jogador real do FM27 (fm<uid>) sem foto fica com o rosto de sempre.
    const id0 = st.ids[0];
    st.ids[0] = 'fm999999';
    expect(rostoPackJogador(w, 0)).toBeUndefined();
    st.ids[0] = id0;

    // Plantel do utilizador: as caras são do pack; nenhuma foto protegida num jogador gerado.
    const v = s.vista({ ecra: 'plantel' });
    if (v.ecra !== 'plantel') throw new Error();
    const linhas = [...v.dados.principal, ...v.dados.sub21, ...v.dados.sub18];
    expect(linhas.length).toBeGreaterThan(10);
    expect(linhas.every((l) => l.rosto.includes('rostos-fm27/p/') && !l.rosto.includes('edicoes/'))).toBe(true);

    // Foto escolhida pelo utilizador (galeria/editor): ganha à cara do pack, no jogador e no staff.
    const alvo = linhas[0];
    fotosGaleria.set(alvo.id, '/edicoes/j/protegida.webp');
    const f = generatePlayerFace({ id: alvo.id, nome: '', nacionalidade: alvo.pais, idade: 25, posicao: '', clubeId: '' }, { rostoFm27: 3 });
    expect(f).toContain('/edicoes/j/protegida.webp');
    expect(f).not.toContain('rostos-fm27');
    const m = w.economia!.staff.porClube[s.clube][0];
    fotosGaleria.set(`staff:${m.id}`, '/edicoes/s/protegida.webp');
    const vs = s.vista({ ecra: 'staff' });
    if (vs.ecra !== 'staff') throw new Error();
    const procura = (o: unknown): { foto?: string } | undefined => {
      if (!o || typeof o !== 'object') return undefined;
      if ((o as { id?: string }).id === m.id && 'foto' in o) return o as { foto?: string };
      for (const v of Object.values(o)) { const r = procura(v); if (r) return r; }
      return undefined;
    };
    const mv = procura(vs.dados);
    expect(mv?.foto).toBe('/edicoes/s/protegida.webp');
  }, 300000);

  it('todas as nacionalidades do FM27 têm um perfil de rosto (próprio ou o de um vizinho da região)', () => {
    const sem = Object.values(PAIS_FM).filter((c) => presetDe(ROSTOS_FM27.regiao_por_pais[c] ?? c).nome === 'Global');
    expect(sem).toEqual([]);
  });

  // Com o pack importado (uso pessoal): as fotos protegidas ficam iguais byte a byte às do inventário feito antes da
  // importação, e nenhuma está na pasta do pack.
  const hashes = 'docs/relatorios/privado/protegidas_hashes.json';
  it.skipIf(!existsSync(hashes) || !existsSync('data/fm27/rostos-fm27/indice.json'))('fotos protegidas intactas e fora do pack', () => {
    const antes = JSON.parse(readFileSync(hashes, 'utf8')) as Record<string, string>;
    expect(Object.keys(antes).length).toBeGreaterThan(0);
    for (const [f, h] of Object.entries(antes)) expect(createHash('sha256').update(readFileSync(f)).digest('hex'), f).toBe(h);
    const pack = readdirSync('data/fm27/rostos-fm27/p');
    expect(pack.every((n) => /^\d{4}\.webp$/.test(n))).toBe(true);
    const doPack = new Set(pack.map((n) => createHash('sha256').update(readFileSync(`data/fm27/rostos-fm27/p/${n}`)).digest('hex')));
    expect(Object.values(antes).some((h) => doPack.has(h))).toBe(false);
  });
});

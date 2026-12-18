// Destaque dos atributos do papel na ficha do jogador (DECISIONS 281): verde = chave, azul = importante.
import { describe, it, expect } from 'vitest';
import { DESTAQUE_PAPEL, destaqueDoPapel } from '../src/config/destaquePapel.ts';
import { PAPEIS, IDX_PAPEL, IDX_POS } from '../src/config/papeis.ts';
import { diaInicioMundo } from '../src/engine/world.ts';
import { ATRIBUTOS } from '../src/config/atributos.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { vistaJogador } from '../src/jogo/vistas.ts';
import { htmlJogador, papelDaFicha } from '../src/ui/ecras.ts';

const ids = new Set(ATRIBUTOS.map((a) => a.id as string));
/** Atributos destacados no HTML da ficha: nome → nível. */
function destacados(html: string): Map<string, string> {
  const m = new Map<string, string>();
  // 18/12/2026: o destaque é uma faixa na linha inteira do atributo (como no FM).
  for (const x of html.matchAll(/<div class="atr-linha dest-(chave|imp)" title="[^"]*"><span>([^<]+)<\/span>/g)) m.set(x[2], x[1]);
  return m;
}

describe('destaque dos atributos do papel', () => {
  it('cada papel do motor táctico tem lista válida; chave e importantes não se repetem', () => {
    for (const p of PAPEIS) {
      const d = DESTAQUE_PAPEL[p.id];
      expect(d, p.id).toBeTruthy();
      for (const a of [...d.chave, ...d.importantes]) expect(ids.has(a), `${p.id}: ${a}`).toBe(true);
      expect(d.chave.filter((a) => d.importantes.includes(a)), p.id).toEqual([]);
    }
    for (const k of Object.keys(DESTAQUE_PAPEL)) expect(IDX_PAPEL[k], k).toBeDefined();
  });

  it('avançado de área destaca finalização e técnica; sem papel ou papel sem lista, nada', () => {
    const d = destaqueDoPapel('pl_fin');
    expect(d.fin).toBe('chave');
    expect(d.tec).toBe('importante');
    expect(destaqueDoPapel(null)).toEqual({});
    expect(destaqueDoPapel('')).toEqual({});
    expect(destaqueDoPapel('papel_que_nao_existe')).toEqual({});
  });

  it('na ficha: destaque do papel escolhido, troca de papel muda o destaque, sem papel não destaca', async () => {
    const s = new Sessao(fontePacotes());
    await s.novoMundo(2026);
    const w = s.w!, st = w.jogadores!;
    // Um ponta de lança: a lista de papéis da ficha tem o finalizador.
    const j = w.plantel.flat().find((k) => st.posNat[k] === IDX_POS.PL)!;
    const v = vistaJogador(w, j, diaInicioMundo(), st.clube[j]);
    // Ao abrir: o papel preferido do jogador.
    expect(papelDaFicha(v)).toBe(PAPEIS[st.papelPref[j]].id);
    expect(destacados(htmlJogador(v)).size).toBeGreaterThan(0);
    const fin = destacados(htmlJogador(v, 'pl_fin'));
    expect(fin.get('Finalização')).toBe('chave');
    expect(fin.get('Técnica')).toBe('imp');
    expect(fin.has('Desarme')).toBe(false);
    const trinco = destacados(htmlJogador(v, 'mdc_tri'));
    expect(trinco.get('Desarme')).toBe('chave');
    expect(trinco.has('Finalização')).toBe(false);
    expect([...trinco]).not.toEqual([...fin]);
    // Sem papel ('' = escolha "Sem papel"): nenhum atributo destacado.
    expect(destacados(htmlJogador(v, '')).size).toBe(0);
    expect(htmlJogador(v, 'pl_fin')).toContain('data-papel-ficha="pl_fin"');
  });
});

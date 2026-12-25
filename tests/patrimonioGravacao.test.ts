// 25/12/2026: património da reputação (os grandes não caem por uma época má) e crescimento da base de jogadores
// aos poucos (a gravação leva a capacidade inteira).
import { describe, expect, it } from 'vitest';
import { alvoComPatrimonio, topoDoMundo } from '../src/engine/season/rollover.ts';
import { REPUTACAO } from '../src/config/reputacao.ts';
import { PlayerStore } from '../src/players/store.ts';
import { CRESCIMENTO } from '../src/config/estado.ts';

describe('património da reputação', () => {
  const H = REPUTACAO.historia;
  it('um grande com uma época abaixo do seu património perde menos; um pequeno não é amortecido; subir não é travado', () => {
    // Real: património 95, alvo da época 85 → o alvo sobe peso_max da diferença.
    expect(alvoComPatrimonio(85, 95)).toBeCloseTo(85 + H.peso_max * 10, 6);
    // Abaixo de `de`, nada; entre `de` e `ate`, parte.
    expect(alvoComPatrimonio(50, H.de)).toBe(50);
    const meio = (H.de + H.ate) / 2;
    expect(alvoComPatrimonio(meio - 10, meio)).toBeCloseTo(meio - 10 + H.peso_max * 0.5 * 10, 6);
    // Acima do património: o alvo é o da época.
    expect(alvoComPatrimonio(92, 80)).toBe(92);
    // Em 5 épocas em 2.º lugar (alvo 85), um clube de 95 fica perto de 90, não de 85.
    let rep = 95, pat = 95;
    for (let k = 0; k < 5; k++) {
      rep += Math.max(-REPUTACAO.max_variacao, Math.min(REPUTACAO.max_variacao, REPUTACAO.alfa * (alvoComPatrimonio(85, pat) - rep)));
      pat += H.memoria * (rep - pat);
    }
    expect(rep).toBeGreaterThan(91);
  });

  it('o top 20 inicial do mundo aguenta em qualquer liga: 5 épocas com alvo muito abaixo e perde menos de 2 pontos', () => {
    const T = REPUTACAO.topo_mundo;
    const corre = (ini: number, alvo: number, topo: boolean) => {
      let rep = ini, pat = ini;
      for (let k = 0; k < 5; k++) {
        rep += Math.max(-REPUTACAO.max_variacao, Math.min(REPUTACAO.max_variacao, REPUTACAO.alfa * (alvoComPatrimonio(alvo, pat, topo) - rep)));
        pat += (topo ? T.memoria : H.memoria) * (rep - pat);
      }
      return rep;
    };
    // Ajax/Boca: 88 numa liga cujo campeão vale ~75.
    expect(88 - corre(88, 72, true)).toBeLessThan(2);
    expect(88 - corre(88, 72, false)).toBeGreaterThan(1.9);
    const reps = Array.from({ length: 60 }, (_, i) => 40 + i * 0.5);
    const topo = topoDoMundo(reps);
    expect(topo.size).toBe(T.clubes);
    expect(Math.min(...[...topo].map((x) => reps[x]))).toBe(reps[40]);
  });
});

describe('base de jogadores', () => {
  it('cresce uma fracção da capacidade (não duplica) e os jogadores mantêm-se', () => {
    const st = new PlayerStore(16);
    for (let i = 0; i < 16; i++) st.novo(`j${i}`, `J ${i}`, 'POR');
    st.nasc[15] = 12345;
    st.novo('j16', 'J 16', 'POR');
    expect(st.cap).toBe(16 + CRESCIMENTO.minimo);
    const grande = new PlayerStore(100000);
    grande.n = 100000; grande.novo('x', 'X', 'POR');
    expect(grande.cap).toBe(100000 + Math.ceil(100000 * CRESCIMENTO.fraccao));
    expect(st.nasc[15]).toBe(12345);
    expect(st.idx('j16')).toBe(16);
  });
});

// Notas do jogo 2D ao vivo (17/12/2026, centro de jogo): cada acontecimento do motor mexe na nota de quem o fez. São as
// notas que o ecrã mostra minuto a minuto e as que ficam na época (as mesmas). Números em config/match2d/fase6.ts.
import { NOTAS_2D as N } from '../config/match2d/fase6.ts';
import type { Evento2D } from '../engine/match2d/tipos.ts';

const DEF = new Set(['DC', 'DD', 'DE', 'ALD', 'ALE']);

export class Notas2D {
  /** Nota actual por id do motor (quem já jogou). */
  readonly nota = new Map<string, number>();
  /** Posição do lugar de cada id (para os golos sofridos e as balizas a zero). */
  private pos = new Map<string, string>();
  private equipa = new Map<string, 0 | 1>();
  private lido = 0;

  entrar(id: string, pos: string, e: 0 | 1) {
    if (!this.nota.has(id)) this.nota.set(id, N.base);
    this.pos.set(id, pos); this.equipa.set(id, e);
  }

  private mexe(id: string | undefined, d: number) {
    if (!id || !this.nota.has(id)) return;
    this.nota.set(id, this.nota.get(id)! + d);
  }

  /** Lê os acontecimentos novos do registo. `emCampo`: ids em campo agora (para os golos sofridos). */
  ler(registo: Evento2D[], emCampo: () => Iterable<string>) {
    for (; this.lido < registo.length; this.lido++) {
      const x = registo[this.lido], k = this.lido;
      switch (x.tipo) {
        case 'recepcao': this.mexe(x.outro, N.passe_certo); break;
        case 'intercepcao': this.mexe(x.jogador, N.intercepcao); this.mexe(x.outro, N.passe_cortado); break;
        case 'remate': this.mexe(x.jogador, N.remate + N.remate_xg * (x.previsto ?? 0)); break;
        case 'defesa': this.mexe(x.jogador, N.defesa); break;
        case 'desarme': this.mexe(x.jogador, N.desarme); this.mexe(x.outro, N.desarmado); break;
        case 'drible': this.mexe(x.jogador, N.drible); this.mexe(x.outro, N.driblado); break;
        case 'falta': this.mexe(x.jogador, N.falta); break;
        case 'cartao': this.mexe(x.jogador, N.amarelo); break;
        case 'expulsao': this.mexe(x.jogador, N.expulsao); break;
        case 'bloqueio': this.mexe(x.jogador, N.bloqueio); break;
        case 'mau_toque': this.mexe(x.jogador, N.mau_toque); break;
        case 'fora_de_jogo': this.mexe(x.jogador, N.fora_de_jogo); break;
        case 'poste': this.mexe(x.jogador, N.poste); break;
        case 'penalti': this.mexe(x.jogador, N.penalti_sofrido); this.mexe(x.outro, N.penalti_cometido); break;
        case 'golo': {
          const a = golo(registo, k);
          if (a.marcador) this.mexe(a.marcador, N.golo);
          if (a.assistencia) this.mexe(a.assistencia, N.assistencia);
          for (const id of emCampo()) {
            if (this.equipa.get(id) === x.equipa) continue;
            const p = this.pos.get(id);
            if (p === 'GR') this.mexe(id, N.sofrido_gr); else if (p && DEF.has(p)) this.mexe(id, N.sofrido_def);
          }
          break;
        }
      }
    }
  }

  /** Fim do jogo: baliza a zero e resultado. Devolve as notas finais (arredondadas a 0,1, entre 3 e 10). */
  fechar(golos: [number, number], jogou: Map<string, number>): Map<string, number> {
    const out = new Map<string, number>();
    for (const [id, n0] of this.nota) {
      const e = this.equipa.get(id)!, sofridos = golos[1 - e], res = Math.sign(golos[e] - sofridos), p = this.pos.get(id) ?? '';
      let n = n0 + N.resultado * res;
      if (sofridos === 0 && (jogou.get(id) ?? 0) >= N.zero_minutos) n += p === 'GR' ? N.zero_gr : DEF.has(p) ? N.zero_def : 0;
      out.set(id, Math.round(Math.max(3, Math.min(10, n)) * 10) / 10);
    }
    return out;
  }
}

/** Marcador e assistência de um golo (a mesma regra do resumo: autogolo sem marcador; assistência = último passe de um
 *  colega sem toque adversário pelo meio, até 15 s antes). */
export function golo(registo: Evento2D[], i: number): { marcador?: string; assistencia?: string; autogolo: boolean } {
  const x = registo[i];
  let equipaJ: number | undefined;
  for (let k = i - 1; k >= 0 && equipaJ === undefined; k--) {
    const y = registo[k];
    if (y.jogador === x.jogador && (y.tipo === 'passe' || y.tipo === 'recepcao' || y.tipo === 'remate')) equipaJ = y.equipa;
  }
  if (!x.jogador || (equipaJ ?? x.equipa) !== x.equipa) return { autogolo: true };
  for (let k = i - 1; k >= 0 && x.tick - registo[k].tick <= 150; k--) {
    const y = registo[k];
    if (y.equipa !== x.equipa && (y.tipo === 'intercepcao' || y.tipo === 'desarme' || y.tipo === 'recepcao')) break;
    if (y.tipo === 'passe' || y.tipo === 'cruzamento') {
      if ((y.outro === x.jogador || (y.tipo === 'cruzamento' && y.jogador !== x.jogador)) && y.jogador && y.jogador !== x.jogador) return { marcador: x.jogador, assistencia: y.jogador, autogolo: false };
      break;
    }
  }
  return { marcador: x.jogador, autogolo: false };
}

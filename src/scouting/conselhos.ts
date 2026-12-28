// Conselhos dos olheiros (Prompt 16, Bloco B; DECISIONS 270): caixa de entrada semanal do clube do utilizador.
// O olheiro "vê" o OVR com um erro que depende da qualidade do departamento (avaliação dos olheiros e do chefe) e do
// conhecimento do jogador; os conselhos decidem-se pelo que ele vê, e por isso podem estar errados. Cada conselho guarda
// se acertou (pelos valores reais) só para os testes e o relatório: a vista nunca o mostra.
import { FOCO_MERCADO } from '../config/focoMercado.ts';
import { correspondeFoco, focoDe } from './focoMercado.ts';
import { elegivel } from '../mercado/politicaClube.ts';
import { hash32 } from '../core/rng.ts';
import { CONSELHOS as K } from '../config/conselhos.ts';
import { VALOR as V } from '../config/valor.ts';
import { grupoPos, precoPedido, valorMercado } from '../mercado/valor.ts';
import { nivelFicha } from '../staff/efeitos.ts';
import type { World } from '../engine/world.ts';
import type { Mercado } from '../mercado/mercado.ts';

export type TipoConselho = 'recomendar' | 'caro' | 'oculto' | 'lesoes' | 'alternativa' | 'perder_valor' | 'oportunidade';
export interface Conselho {
  id: number; semana: number; tipo: TipoConselho; jogador: number; texto: string;
  /** Confiança do olheiro (0–100), pela qualidade e pelo conhecimento. */
  confianca: number;
  /** Preço sugerido (recomendar, alternativa, oportunidade). */
  preco?: number;
  /** Alvo de que este é a alternativa. */
  alvo?: number;
  /** Acertou pelos valores reais (só testes e relatórios). */
  certo: boolean;
}

const TITULARES: Record<string, number> = { GR: 1, DEF: 4, MED: 3, AVA: 3 };
const M = (x: number) => (x >= 1e6 ? `${(x / 1e6).toFixed(1).replace('.', ',')} M€` : `${Math.round(x / 1e3)} mil €`);

function gauss(a: number, b: number, k: number): number {
  const u = (hash32('cons', a, b, k) + 1) / 4294967297, v = (hash32('cons2', b, a, k) + 1) / 4294967297;
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export class Conselhos {
  caixa: Conselho[] = [];
  private seq = 0;
  private dados = new Set<string>();

  constructor(public w: World, public m: Mercado) {}

  /** Qualidade do departamento (1–20): média da «Avaliar capacidade» dos olheiros e do chefe de recrutamento. */
  qualidade(c: number): number {
    const ms = (this.w.economia?.staff.porClube[c] ?? []).filter((x) => x.cargo === 'olheiro' || x.cargo === 'chefe_recrutamento');
    if (!ms.length) return 5;
    return ms.reduce((s, x) => s + (x.atributos.avaliacao_habilidade ?? nivelFicha(this.w, x.id, 'avaliar_capacidade') ?? x.nivel), 0) / ms.length;
  }

  /** σ do OVR que o olheiro vê. */
  erro(q: number, conh: number): number { return Math.max(0.3, K.erro_base * (1.25 - q / 20) + (100 - conh) * K.erro_conhecimento); }

  /** OVR visto (estável numa época: muda quando o olheiro volta a olhar noutro ano). */
  visto(c: number, j: number, q: number, conh: number, ano: number): number {
    return this.w.jogadores!.ovrNat(j) + this.erro(q, conh) * gauss(c, j, ano);
  }

  confianca(q: number, conh: number): number { return Math.round(Math.min(95, Math.max(15, 100 - this.erro(q, conh) * 9))); }

  /** Todos os conselhos possíveis esta semana (ordenados por prioridade), para o clube c. `q` força a qualidade (testes). */
  candidatos(c: number, dia: number, q = this.qualidade(c)): Omit<Conselho, 'id' | 'semana'>[] {
    const w = this.w, st = w.jogadores!, sc = this.m.scouting, e = w.economia!;
    const ano = new Date(dia * 864e5).getUTCFullYear();
    // Pior titular por grupo (onze provável pelo OVR).
    const meus = w.plantel[c].filter((x) => st.clube[x] === c);
    const pior: Record<string, number> = {};
    for (const g of Object.keys(TITULARES)) { const v = meus.filter((x) => grupoPos(st.posNat[x]) === g).map((x) => st.ovrNat(x)).sort((a, b) => b - a); pior[g] = v[TITULARES[g] - 1] ?? 0; }
    const orc = Math.max(0, e.clubes.orcTransferencias[c]);
    const out: (Omit<Conselho, 'id' | 'semana'> & { p: number })[] = [];
    const recs: { j: number; preco: number; visto: number; g: string }[] = [];
    // Abordagem de mercado do presidente (27/12/2026): os que lhe correspondem vêm primeiro; os livres também contam.
    const foco = focoDe(w, c), serve = foco ? correspondeFoco(w, c, foco, dia) : () => false;
    const precos = new Map<number, number>();
    const precoDe = (j: number) => precos.get(j) ?? precos.set(j, precoPedido(w, this.m, j, c, dia, 1).preco).get(j)!;
    for (const j of sc.conhecidos(c)) {
      const cl = st.clube[j];
      if ((cl < 0 && !(foco === 'livres' && cl === -3)) || cl === c || !elegivel(w, c, j)) continue;
      const conh = sc.nivel(c, j, dia);
      if (conh < K.conhecimento_minimo) continue;
      if (cl < 0) {
        const g = grupoPos(st.posNat[j]), vis = this.visto(c, j, q, conh, ano);
        if (vis >= pior[g]) out.push({ tipo: 'oportunidade', jogador: j, confianca: this.confianca(q, conh), certo: st.ovrNat(j) >= pior[g] - 2, p: 8 + vis - pior[g], texto: `Oportunidade: ${st.nomes[j]} está livre; só custa o salário e o prémio de assinatura.` });
        continue;
      }
      const g = grupoPos(st.posNat[j]), real = st.ovrNat(j), vis = this.visto(c, j, q, conh, ano);
      const conf = this.confianca(q, conh), nome = st.nomes[j];
      const valorReal = valorMercado(w, j, dia, e.inflacao), valorVisto = valorReal * Math.exp(V.por_ponto_ovr * (vis - real));
      const preco = precoDe(j);
      if (vis >= pior[g] + K.recomendar_margem && preco <= orc) {
        const sug = Math.round(Math.min(preco, valorVisto * 1.1) / 1e4) * 1e4;
        out.push({ tipo: 'recomendar', jogador: j, confianca: conf, preco: sug, certo: real > pior[g], p: 10 + vis - pior[g],
          texto: `Contratar ${nome}: entra no onze (${g}), melhor do que o teu titular mais fraco. Preço sugerido até ${M(sug)}.` });
        recs.push({ j, preco, visto: vis, g });
      }
      if (this.m.util?.shortlist.includes(j) && preco >= K.caro * valorVisto) {
        out.push({ tipo: 'caro', jogador: j, confianca: conf, certo: preco >= (K.caro - 0.15) * valorReal, p: 9,
          texto: `${nome} está caro demais: pedem ${M(preco)} por um jogador que vale ${M(valorVisto)}.` });
      }
      if (conh >= 60) {
        const prof = st.oculto(j, 'prof' as never), cst = st.oculto(j, 'cst' as never);
        const vp = prof + this.erro(q, conh) * 0.5 * gauss(c, j, 7), vc = cst + this.erro(q, conh) * 0.5 * gauss(c, j, 8);
        if ((vp <= K.oculto_mau || vc <= K.oculto_mau) && vis >= pior[g])
          out.push({ tipo: 'oculto', jogador: j, confianca: conf, certo: Math.min(prof, cst) <= K.oculto_mau + 2, p: 6,
            texto: `Cuidado com ${nome}: ${vp <= vc ? 'pouco profissional' : 'irregular'} pelo que vimos; pode render abaixo do que promete.` });
      }
      if (st.eLesoes[j] >= K.lesoes_jogos && vis >= pior[g])
        out.push({ tipo: 'lesoes', jogador: j, confianca: 95, certo: true, p: 5, texto: `${nome} teve ${st.eLesoes[j]} lesões esta época: risco físico.` });
      const meses = (st.fimContrato[j] - dia) / 30.4;
      const crise = e.clubes.saude[cl] >= 2;
      if ((meses <= K.oportunidade_meses || crise) && vis >= pior[g] - 1)
        out.push({ tipo: 'oportunidade', jogador: j, confianca: conf, preco: Math.round(preco / 1e4) * 1e4, certo: real >= pior[g] - 2, p: 8,
          texto: meses <= K.oportunidade_meses ? `Oportunidade: ${nome} acaba contrato em ${Math.max(0, Math.round(meses))} meses; pode sair barato ou em pré-contrato.` : `Oportunidade: o clube de ${nome} está em crise e precisa de vender.` });
    }
    // Alternativas mais baratas aos alvos recomendados e à shortlist.
    // Só os que têm clube (um da shortlist pode ter ficado livre: sem clube não há preço pedido).
    const alvos = [...recs.map((r) => r.j), ...(this.m.util?.shortlist ?? [])].filter((a) => st.clube[a] >= 0 && st.clube[a] !== c).slice(0, 6);
    for (const a of alvos) {
      const pa = precoDe(a), ia = st.idade(a, dia), papel = st.papelPref[a], adA = st.adequacao(a, papel);
      const va = this.visto(c, a, q, sc.nivel(c, a, dia), ano);
      let melhor = -1, mv = -Infinity, mp = 0;
      for (const j of sc.conhecidos(c)) {
        if (j === a || st.clube[j] < 0 || st.clube[j] === c || !elegivel(w, c, j) || st.posNat[j] !== st.posNat[a]) continue;
        if (Math.abs(st.idade(j, dia) - ia) > K.alternativa_idade || st.adequacao(j, papel) < adA - K.alternativa_adequacao) continue;
        const conh = sc.nivel(c, j, dia);
        if (conh < K.conhecimento_minimo) continue;
        const vis = this.visto(c, j, q, conh, ano), p = precoDe(j);
        if (vis >= va - K.alternativa_margem && p <= K.alternativa_preco * pa && vis > mv) { mv = vis; melhor = j; mp = p; }
      }
      if (melhor >= 0) out.push({ tipo: 'alternativa', jogador: melhor, alvo: a, confianca: this.confianca(q, sc.nivel(c, melhor, dia)), preco: Math.round(mp / 1e4) * 1e4,
        certo: st.ovrNat(melhor) >= st.ovrNat(a) - K.alternativa_margem - 1, p: 7,
        texto: `Alternativa mais barata a ${st.nomes[a]}: ${st.nomes[melhor]} (${M(mp)} contra ${M(pa)}), nível parecido, mesma posição, ${Math.floor(st.idade(melhor, dia))} anos contra ${Math.floor(ia)} e perfil para o mesmo papel.` });
    }
    // O meu plantel: quem vai perder valor (idade ou contrato a acabar).
    for (const j of meus) {
      const idade = st.idade(j, dia), meses = (st.fimContrato[j] - dia) / 30.4;
      if (idade >= K.perder_idade && st.ovrNat(j) >= pior[grupoPos(st.posNat[j])])
        out.push({ tipo: 'perder_valor', jogador: j, confianca: 90, certo: true, p: 4, texto: `${st.nomes[j]} tem ${Math.floor(idade)} anos: o valor (${M(valorMercado(w, j, dia, e.inflacao))}) vai cair; vender agora rende mais.` });
      else if (meses <= K.perder_meses && meses > 0)
        out.push({ tipo: 'perder_valor', jogador: j, confianca: 90, certo: true, p: 4, texto: `${st.nomes[j]} acaba contrato em ${Math.round(meses)} meses: renova ou vende antes de sair a custo zero.` });
    }
    if (foco) for (const x of out) if (x.tipo !== 'perder_valor' && x.tipo !== 'caro' && serve(x.jogador)) x.p += FOCO_MERCADO.conselho_bonus;
    return out.sort((a, b) => b.p - a.p || a.jogador - b.jogador).map(({ p: _p, ...x }) => x);
  }

  /** Elimina um conselho lido (18/12/2026): não volta, porque o mesmo conselho sobre o mesmo jogador não se repete. */
  eliminar(id: number) {
    const i = this.caixa.findIndex((x) => x.id === id);
    if (i < 0) throw new Error('Conselho inexistente.');
    this.caixa.splice(i, 1);
  }

  /** Semana: novos conselhos para o clube do utilizador (sem repetir o mesmo conselho sobre o mesmo jogador). */
  semana(segunda: number) {
    const c = this.w.motor?.clubeUtilizador ?? -1;
    if (c < 0) return;
    let n = 0;
    for (const x of this.candidatos(c, segunda)) {
      const k = `${x.tipo}|${x.jogador}`;
      if (this.dados.has(k)) continue;
      this.dados.add(k);
      this.caixa.push({ ...x, id: ++this.seq, semana: segunda });
      if (++n >= K.por_semana) break;
    }
    if (this.caixa.length > K.caixa) this.caixa = this.caixa.slice(-K.caixa);
  }
}

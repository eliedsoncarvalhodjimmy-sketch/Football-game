// O jornalista de mercado (Prompt 16, Bloco D; DECISIONS 272). Lê, uma vez por semana, os estados REAIS das negociações
// da IA e publica: interesse, conversas, acordo entre clubes, "Here we go!" e oficial (e "caiu" quando um negócio que ele
// noticiou falha). Uma fracção declarada dos rumores de interesse é errada (um clube que não está a negociar) e é dada
// como "caiu" mais tarde. As confirmações finais (Here we go! e oficial) são sempre verdadeiras: saem quando o negócio
// fecha (o Here we go! com a data do acordo pessoal). As negociações do utilizador só aparecem quando ele as "descobre"
// (com atraso, sem valores) e a fuga sobe o pedido do vendedor.
import { hash32 } from '../core/rng.ts';
import { ROMANO as K } from '../config/romano.ts';
import { nomeReal } from '../config/nomesReais.ts';
import { frase } from './frases.ts';
import type { World } from '../engine/world.ts';
import type { Negocio } from '../mercado/mercado.ts';

export type FaseRomano = 'interesse' | 'conversas' | 'acordo_clubes' | 'here_we_go' | 'acordo_total' | 'oficial' | 'caiu' | 'fuga';
export interface ItemRomano {
  id: number; dia: number; fase: FaseRomano; jogador: number; de: number; para: number; texto: string;
  /** Negócio real (ausente nos rumores errados e nas fugas). */
  neg?: number;
  /** Rumor errado (só se sabe quando "cai"; a vista não o mostra antes disso). */
  errado?: boolean;
  /** Já caiu (rumor errado ou negócio falhado). */
  caiu?: boolean;
  /** Preço noticiado (oficial, acordo entre clubes). */
  valor?: number;
  /** Imagem do Here we go! (1 ou 2, pelo id do negócio). */
  img?: 1 | 2;
}

const M = (x: number) => (x >= 1e6 ? `${(x / 1e6).toFixed(1).replace('.', ',')} M€` : x > 0 ? `${Math.round(x / 1e3)} mil €` : 'a custo zero');
const u01 = (...k: (string | number)[]) => hash32('romano', ...k) / 4294967296;

export class Romano {
  itens: ItemRomano[] = [];
  private seq = 0;
  /** Última fase publicada por negócio. */
  private fase = new Map<number, FaseRomano>();
  /** Rumores errados por cair: id do item → dia em que cai. */
  private porCair = new Map<number, number>();
  /** Negociações do utilizador já descobertas. */
  private descobertas = new Set<number>();
  /** Here we go! por semana (limite). */
  private hwgSemana = 0;
  /** Rumores errados em dívida (acumulador determinístico: cumpre a taxa declarada mesmo com poucas notícias). */
  private dividaErrado = -1;

  constructor(public w: World) {}

  nome(): string { return nomeReal('jornalista', this.w.fonte); }

  /** Cobre este negócio? Os grandes de qualquer lado e os da liga do utilizador. */
  cobre(n: Negocio): boolean {
    const w = this.w, st = w.jogadores!;
    if (n.tipo === 'pre_contrato') return false;
    const ovr = st.ovrNat(n.jogador);
    if (ovr >= K.ovr_cobertura || n.oferta >= K.valor_cobertura || (n.comprador >= 0 && this.hereWeGo(n.jogador, n.comprador, n.dia))) return true;
    const cu = w.motor?.clubeUtilizador ?? -1, lu = cu >= 0 ? w.liga[cu] : -2;
    const daLiga = (c: number) => c >= 0 && w.liga[c] === lu;
    return lu >= 0 && ovr >= K.ovr_minha_liga && (daLiga(n.comprador) || daLiga(n.vendedor));
  }

  /** É um "Here we go!" (critério decidido): OVR > x, ou jovem de potencial enorme para um clube grande. */
  hereWeGo(j: number, para: number, dia: number): boolean {
    const st = this.w.jogadores!;
    if (st.ovrNat(j) > K.hwg_ovr) return true;
    return st.idade(j, dia) <= K.hwg_jovem_idade && st.pot[j] >= K.hwg_jovem_pot && this.w.reputacao[para] >= K.hwg_reputacao;
  }

  private add(x: Omit<ItemRomano, 'id'>): ItemRomano {
    const it = { id: ++this.seq, ...x };
    this.itens.push(it);
    return it;
  }

  /** Fim da semana do mercado (antes de se apagarem os negócios concluídos e falhados). */
  semana(segunda: number) {
    const w = this.w, st = w.jogadores, m = w.mercado;
    if (!st || !m) return;
    this.hwgSemana = 0;
    const cu = w.motor?.clubeUtilizador ?? -1;
    const nc = (c: number) => (c >= 0 ? w.clubes[c].nome : 'sem clube');
    const nj = (j: number) => st.nomes[j];
    const vezes = new Map<string, number>(), sem = Math.floor(segunda / 7);
    const fr = (cat: string, p: Record<string, string | number>) => { const i = vezes.get(cat) ?? 0; vezes.set(cat, i + 1); return frase(cat, sem, p, i); };
    // 1. Negócios da IA (e os do utilizador já em registo, que são públicos quando fecham).
    const hwg: { n: Negocio; dia: number }[] = [];
    for (const n of m.negocios) {
      if (!this.cobre(n)) continue;
      const doUtil = !!n.util || n.comprador === cu;
      const antes = this.fase.get(n.id);
      const base = { jogador: n.jogador, de: n.vendedor, para: n.comprador, neg: n.id };
      if (n.estado === 'falhou') {
        if (antes && antes !== 'oficial') {
          this.add({ ...base, dia: n.dia, fase: 'caiu', texto: fr('r_caiu', { nome: nj(n.jogador), para: nc(n.comprador), motivo: n.motivo ?? '' }) });
          for (const it of this.itens) if (it.neg === n.id) it.caiu = true;
          this.fase.set(n.id, 'caiu');
        }
        continue;
      }
      if (n.estado === 'concluido') {
        if (antes === 'oficial') continue;
        // Acordo pessoal: o dia em que o jogador aceitou os termos (se houver), senão o dia do fecho.
        const dAcordo = n.rondas.find((r) => r.texto.includes('aceita os termos') || r.texto.includes('aceita com +15%'))?.dia ?? n.dia;
        if (!doUtil && n.tipo !== 'emprestimo' && this.hereWeGo(n.jogador, n.comprador, n.dia)) hwg.push({ n, dia: dAcordo });
        else if (!antes || antes === 'interesse' || antes === 'conversas' || antes === 'acordo_clubes')
          this.add({ ...base, dia: dAcordo, fase: 'acordo_total', texto: fr('r_acordo_total', { nome: nj(n.jogador), para: nc(n.comprador), emp: n.tipo === 'emprestimo' ? 1 : '' }) });
        const fee = n.tipo === 'livre' || n.tipo === 'emprestimo' ? 0 : n.oferta;
        this.add({ ...base, dia: n.dia, fase: 'oficial', valor: fee, texto: `Oficial: ${nj(n.jogador)} é do ${nc(n.comprador)}${n.tipo === 'emprestimo' ? ' (empréstimo)' : n.tipo === 'livre' ? ' (livre)' : ` por ${M(fee)}`}${n.vendedor >= 0 ? `, vindo do ${nc(n.vendedor)}` : ''}.` });
        this.fase.set(n.id, 'oficial');
        continue;
      }
      if (doUtil) continue; // as negociações do utilizador em curso só saem como fuga (ver abaixo)
      if (!antes) {
        const conversas = n.estado === 'oferta' && n.dia - n.inicio >= 7;
        this.add({ ...base, dia: n.inicio, fase: conversas ? 'conversas' : 'interesse', texto: conversas ? fr('r_conversas', { para: nc(n.comprador), de: nc(n.vendedor), nome: nj(n.jogador) }) : fr('r_interesse', { para: nc(n.comprador), nome: nj(n.jogador), de: n.vendedor >= 0 ? nc(n.vendedor) : '' }) });
        this.fase.set(n.id, conversas ? 'conversas' : 'interesse');
        this.talvezErrado(n, segunda);
      }
      const f = this.fase.get(n.id)!;
      if ((n.estado === 'termos' || n.estado === 'exames' || n.estado === 'registo' || n.estado === 'recompra') && f !== 'acordo_clubes' && n.tipo !== 'livre') {
        this.add({ ...base, dia: n.dia, fase: 'acordo_clubes', valor: n.tipo === 'emprestimo' ? 0 : n.oferta, texto: fr('r_acordo_clubes', { para: nc(n.comprador), de: nc(n.vendedor), preco: n.tipo === 'emprestimo' ? 'o empréstimo' : M(n.oferta), nome: nj(n.jogador) }) });
        this.fase.set(n.id, 'acordo_clubes');
      }
    }
    // Here we go! (os maiores primeiro, até ao limite da semana; os outros ficam "acordo total").
    hwg.sort((a, b) => st.ovrNat(b.n.jogador) - st.ovrNat(a.n.jogador) || b.n.oferta - a.n.oferta || a.n.id - b.n.id);
    for (const { n, dia } of hwg) {
      const base = { jogador: n.jogador, de: n.vendedor, para: n.comprador, neg: n.id };
      if (this.hwgSemana < K.hwg_max_semana) {
        this.hwgSemana++;
        this.add({ ...base, dia, fase: 'here_we_go', valor: n.oferta, img: (n.id % 2 ? 1 : 2) as 1 | 2, texto: fr('r_hwg', { nome: nj(n.jogador), para: nc(n.comprador), de: n.vendedor >= 0 ? nc(n.vendedor) : '', preco: M(n.oferta) }) });
      } else this.add({ ...base, dia, fase: 'acordo_total', texto: fr('r_acordo_total', { nome: nj(n.jogador), para: nc(n.comprador), emp: '' }) });
    }
    // Rumores errados que caem nesta semana.
    for (const [id, d] of [...this.porCair]) if (d < segunda + 7) {
      const it = this.itens.find((x) => x.id === id);
      this.porCair.delete(id);
      if (!it) continue;
      it.caiu = true;
      this.add({ dia: d, fase: 'caiu', jogador: it.jogador, de: it.de, para: it.para, errado: true, texto: fr('r_caiu_errado', { para: nc(it.para), nome: nj(it.jogador) }) });
    }
    // 2. As negociações do utilizador: o jornalista descobre com atraso (sem valores) e a fuga sobe o pedido do vendedor.
    const u = m.util;
    if (u) for (const n of u.negs) {
      if (this.descobertas.has(n.id) || (n.fase !== 'clube' && n.fase !== 'jogador') || n.tipo === 'renovacao' || n.vendedor < 0) continue;
      if (segunda + 6 - n.inicio < K.descobre_dias || u01('descobre', w.semente, n.id, segunda) >= K.descobre_prob) continue;
      this.descobertas.add(n.id);
      this.add({ dia: segunda + 6, fase: 'fuga', jogador: n.jogador, de: n.vendedor, para: u.clube, texto: fr('r_fuga', { para: nc(u.clube), de: nc(n.vendedor), nome: nj(n.jogador) }) });
      if (n.fase === 'clube' && n.pedido > 0) {
        n.pedido = Math.round((n.pedido * (1 + K.fuga_subida)) / 1e4) * 1e4;
        n.piso = Math.round((n.piso * (1 + K.fuga_subida)) / 1e4) * 1e4;
        n.historico.push({ dia: segunda + 6, texto: `A negociação saiu na imprensa: o ${nc(n.vendedor)} sobe o pedido para ${M(n.pedido)}` });
      }
    }
    if (this.itens.length > K.guardar) this.itens.splice(0, this.itens.length - K.guardar);
  }

  ultimoId(): number { return this.seq; }

  /** Rumor errado (taxa em config): outro clube "interessado" no mesmo jogador, que não está a negociar. */
  private talvezErrado(n: Negocio, segunda: number) {
    const w = this.w, m = w.mercado!;
    const p = K.taxa_errados / (1 - K.taxa_errados);
    if (this.dividaErrado < 0) this.dividaErrado = u01('errado', w.semente, 0);
    this.dividaErrado = Math.min(this.dividaErrado + p, 2);
    if (this.dividaErrado < 1) return;
    const li = n.comprador >= 0 ? w.liga[n.comprador] : -1;
    if (li < 0) return;
    const negociam = new Set(m.negocios.filter((x) => x.jogador === n.jogador).map((x) => x.comprador));
    const outros = w.ligas[li].clubes.filter((c) => c !== n.comprador && c !== n.vendedor && !negociam.has(c) && m.janelaAberta(c, Math.max(segunda, n.inicio)));
    if (!outros.length) return;
    outros.sort((a, b) => w.reputacao[b] - w.reputacao[a] || a - b);
    const k = outros[hash32('romano-clube', w.semente, n.id) % Math.min(4, outros.length)];
    this.dividaErrado -= 1;
    const it = this.add({ dia: n.inicio, fase: 'interesse', jogador: n.jogador, de: n.vendedor, para: k, errado: true, texto: frase('r_interesse_outro', Math.floor(segunda / 7), { para: w.clubes[k].nome, nome: w.jogadores!.nomes[n.jogador] }, n.id) });
    const [d0, d1] = K.cai_dias;
    this.porCair.set(it.id, n.inicio + d0 + (hash32('romano-cai', w.semente, n.id) % (d1 - d0 + 1)));
  }
}

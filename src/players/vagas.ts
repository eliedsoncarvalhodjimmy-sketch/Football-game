// Lugares reaproveitados (30/12/2026). Entram cerca de 15 mil jovens por época no mundo e os que deixam o futebol ficavam para
// sempre na base de jogadores: a gravação e a memória cresciam sem fim. Agora, uma vez por ano, o lugar de quem saiu sem
// nunca ter jogado (nem ter ficado em nenhum registo) serve para um jogador novo. Quem jogou nunca sai: histórico, carreira
// e transferências ficam. Puro e determinístico: só depende do estado do mundo.
import type { World } from '../engine/world.ts';
import { VAGAS } from '../config/estado.ts';
import { fisicoEditado, fotosGaleria, originais } from '../editor/runtime.ts';

/** Todos os jogadores citados em registos, conversas, listas e históricos (esses lugares nunca se reaproveitam). */
export function citados(w: World): Set<number> {
  const s = new Set<number>(), um = (j: number | undefined | null) => { if (j !== undefined && j !== null && j >= 0) s.add(j); };
  const varios = (js: Iterable<number> | undefined | null) => { if (js) for (const j of js) um(j); };
  const de = (l: Iterable<{ jogador: number }> | undefined | null) => { if (l) for (const x of l) um(x.jogador); };
  for (const p of w.plantel) varios(p);
  const m = w.mercado;
  if (m) {
    de(m.registo); de(m.concluidos); de(m.negocios); de(m.caidosFecho);
    varios(m.oferecidoAgente.keys()); varios(m.termosPreContrato.keys()); varios(m.anuncios.keys()); varios(m.procuraIA.keys());
    for (const l of m.livres.values()) varios(l);
    varios(m.direitos.porJogador.keys());
    const k = m.contratos;
    varios(k.nossaAcademia); varios(k.emprestimo.keys()); varios(k.salarioPreContrato.keys());
    const u = m.util;
    if (u) {
      de(u.negs); varios(u.shortlist); varios(u.agente.keys()); varios(u.recompras.keys()); varios(u.pedidosNumero.keys()); varios(u.paraEmprestar);
      for (const x of u.negs) for (const v of Object.values(x)) if (v && typeof v === 'object' && 'jogador' in v) um((v as { jogador: number }).jogador);
    }
  }
  const ac = w.academia;
  if (ac) {
    for (const l of [ac.sub18, ac.sub21, ac.reserva]) for (const js of l) varios(js);
    de(ac.promovidos); de(ac.aliciados); de(ac.abordagens); de(ac.desceu); de(ac.foraDaCurva); varios(ac.destaques);
    for (const x of ac.excedente.values()) varios(x.jogadores);
    for (const x of ac.ritmo.values()) varios(x);
    const cu = w.motor?.clubeUtilizador ?? -1;
    if (cu >= 0) varios(ac.ultimoIntake[cu]?.jogadores);
    const jv = ac.juventude;
    for (const h of jv.historico.values()) for (const x of h) varios(x.top);
    for (const p of jv.perdidos.values()) de(p.lista);
    varios(jv.alternativas.keys()); varios(jv.destinos.values());
    for (const x of ac.missoes.missoes) de(x.nomes);
    varios(ac.missoes.externos.keys());
  }
  for (const l of w.nxgn?.listas ?? []) for (const e of l.entradas) um(e.j);
  for (const x of m?.conselhos.caixa ?? []) { um(x.jogador); um(x.alvo); }
  de(w.romano?.itens);
  const b = w.balneario;
  if (b) { for (const x of b.pedidos) um(x.j); varios(b.ultimaQueixa.keys()); varios(b.promessas.keys()); }
  for (const x of w.gabinete?.mensagens ?? []) { for (const y of x.jogadores ?? []) um(y.j); varios(x.onze); for (const y of x.prep ?? []) um(y[1]); }
  varios(w.treinoPosicao?.treinos.keys());
  const sel = w.selecoes;
  if (sel) {
    for (const l of [sel.convocados, sel.onze]) for (const js of l.values()) varios(js);
    for (const c of sel.convocatorias) for (const js of c.porSelecao.values()) varios(js);
    for (const x of sel.estat.values()) varios(x.keys());
    for (const c of sel.comps) { varios(c.jogosJog.keys()); varios(c.marcadores.keys()); }
  }
  varios(w.prestigio?.selos.keys());
  for (const p of w.historico?.premiosJogo ?? []) for (const f of p.finalistas ?? []) um(f.idx);
  for (const x of w.carreiras?.marcos ?? []) um(x.j);
  for (const x of w.carreiras?.recordes.values() ?? []) um(x.j);
  varios(w.economia?.camisolas?.porJogador.keys()); varios(w.economia?.camisolas?.numeroMudou.keys());
  // Quem passou a treinador ou membro do staff continua a ser a mesma pessoa.
  const st = w.jogadores!, ex = (l: Iterable<{ exJogador?: string } | null | undefined> | undefined) => { if (l) for (const x of l) if (x?.exJogador) um(st.idx(x.exJogador)); };
  ex(w.motor?.treinadores); ex(w.economia?.mercadoT.livres); ex(w.economia?.staff.livres);
  for (const l of w.economia?.staff.porClube ?? []) ex(l);
  // O que o utilizador editou à mão (campos, corpo, fotografia) nunca se perde.
  for (const k of originais.keys()) if (k.startsWith('jogador:')) um(st.idx(k.slice(8)));
  for (const m of [fisicoEditado, fotosGaleria]) for (const id of m.keys()) um(st.idx(id));
  return s;
}

/** Saiu do futebol sem nunca ter jogado (nem no clube, nem na selecção, nem nas épocas do histórico). */
function semHistoria(w: World, j: number): boolean {
  const st = w.jogadores!;
  if (st.clube[j] !== -2 || st.eJogos[j] || st.cJogos[j] || st.wJogos[j] || st.internacionalizacoes[j] || st.eSelJogos[j]) return false;
  for (let k = 0; k < 3; k++) if (st.hJogos[j * 3 + k]) return false;
  return (w.carreiras?.ult[j] ?? -1) < 0 && (w.passagens?.ult[j] ?? -1) < 0;
}

/** 1.º dia do mês: em Fevereiro marca quem já saiu; em Maio (antes dos jovens de Junho) liberta os lugares que continuam sem uso. */
export function mesVagas(w: World, dia: number) {
  const st = w.jogadores, mes = new Date(dia * 864e5).getUTCMonth() + 1;
  if (!st || (mes !== VAGAS.mes_marca && mes !== VAGAS.mes_liberta)) return;
  if (mes === VAGAS.mes_marca) {
    const livres = new Set(st.vagas);
    st.porVagar = [];
    for (let j = 0; j < st.n; j++) if (!livres.has(j) && semHistoria(w, j)) st.porVagar.push(j);
    return;
  }
  if (!st.porVagar.length) return;
  const cit = citados(w), cu = w.motor?.clubeUtilizador ?? -1, k = w.mercado?.contratos;
  const novas = st.porVagar.filter((j) => semHistoria(w, j) && !cit.has(j) && !(cu >= 0 && k && j < k.cap && k.formadoClube[j] === cu));
  st.porVagar = [];
  if (!novas.length) return;
  const sai = new Uint8Array(st.n);
  for (const j of novas) sai[j] = 1;
  esquecer(w, novas, sai);
  // Do lugar mais baixo para o mais alto (`novo` tira do fim da lista).
  st.vagas = [...st.vagas, ...novas].sort((a, b) => b - a);
}

/** Apaga o que cada módulo guarda sobre esses lugares, para o jogador novo começar do zero. */
function esquecer(w: World, js: number[], sai: Uint8Array) {
  for (const o of [w.academia, w.academia?.juventude, w.academia?.ligas, w.mercado?.contratos, w.mercado?.minutos]) if (o) limparLinhas(o, js, w.jogadores!.cap);
  const k = w.mercado?.contratos;
  if (k) for (const j of js) if (j < k.cap) { k.formadoClube[j] = -1; k.preContrato[j] = -1; k.salarioAnterior.delete(j); }
  for (const m of w.mercado?.scouting.conh ?? []) for (const j of m.keys()) if (sai[j]) m.delete(j);
  const ac = w.academia;
  if (ac) {
    for (const j of js) ac.interesse.delete(j);
    for (const x of ac.ultimoIntake) if (x.jogadores.some((j) => sai[j])) x.jogadores = x.jogadores.filter((j) => !sai[j]);
  }
  // Dados do arranque real que só servem no primeiro dia (contratos e escalões iniciais).
  const f = w.fm27;
  if (f) { f.contratos = []; f.secundarios = new Map(); f.descemSub21 = new Set(); }
}

/** Zera a linha de cada jogador em todas as tabelas (uma posição por jogador) de um módulo. */
function limparLinhas(o: object, js: number[], minimo: number) {
  for (const v of Object.values(o)) {
    if (!ArrayBuffer.isView(v)) continue;
    const a = v as unknown as Uint8Array;
    if (a.length >= minimo) for (const j of js) a[j] = 0;
  }
}

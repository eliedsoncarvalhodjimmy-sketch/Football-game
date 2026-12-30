// Vista da Imprensa (Prompt 16, Bloco C): feed (notícias, rumores, destaques), relatórios semanais e resultados da
// jornada de qualquer liga ou taça (com os destaques dessa jornada). As conferências ficam só como gancho.
import { cfgSupertaca } from '../config/supertacas.ts';
import { ambitoDe, destaquesJogos, type ItemImprensa, type Ligacao, type Tom } from '../imprensa/imprensa.ts';
import type { World } from '../engine/world.ts';
import type { Temporada } from '../engine/season/temporada.ts';
import type { JogoR } from '../engine/competitions/base.ts';
import { POSICOES } from '../config/papeis.ts';
import { ROMANO } from '../config/romano.ts';
import { deadlineDay, janelaDe, janelasComRegisto, topJanela, type Registo } from '../imprensa/janelas.ts';
import type { FaseRomano } from '../imprensa/romano.ts';

const DIA_MS = 864e5;
const dataPt = (dia: number) => { const d = new Date(dia * DIA_MS); return `${d.getUTCDate()} ${['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][d.getUTCMonth()]} ${d.getUTCFullYear()}`; };

export interface LinhaImprensa { id: number; data: string; tipo: ItemImprensa['tipo']; cat: string; titulo: string; texto: string; ligacao: Ligacao | null; novo: boolean; /** Prompt 28: importância nas finais UEFA (filtro de frequência). */ fin: number | null }
export interface VistaImprensa {
  novos: number;
  /** Notícias por âmbito (24/12/2026): Nacionais (notícias e destaques), Internacionais e Mercado (notícias e rumores). */
  nacionais: LinhaImprensa[]; internacionais: LinhaImprensa[]; mercadoNoticias: LinhaImprensa[];
  relatorios: { data: string; foraEpoca: boolean; pausa: boolean; tom: Tom; itens: { cat: string; titulo: string; texto: string; ligacao: Ligacao | null }[] }[];
  resultados: {
    comps: { id: string; nome: string; grupo: string; minha: boolean }[]; comp: string; compNome: string; rondas: number[]; ronda: number;
    jogos: { casa: string; fora: string; idCasa: string; idFora: string; coresCasa: [string, string]; coresFora: [string, string]; res: string; data: string; meu: boolean; pub: [number, number] | null }[];
    destaques: { cat: string; titulo: string; texto: string; ligacao: Ligacao | null }[];
  };
  conferencias: { disponivel: false; texto: string };
  /** Jornalista de mercado (Bloco D). Os rumores errados só se sabem quando caem. */
  mercado: { jornalista: string; real: boolean; novos: number; herewego: number;
    itens: { id: number; data: string; fase: FaseRomano; texto: string; jogador: string; nome: string; pos: string; idade: number; ovr: string; para: string; idPara: string; coresPara: [string, string]; caiu: boolean; img: 0 | 1 | 2; novo: boolean }[] };
  top50: { janelas: { chave: string; nome: string; epoca: string }[]; janela: string; nomeJanela: string; recorde: LinhaTop | null; linhas: LinhaTop[]; emprestimos: LinhaTop[] };
  deadline: { existe: boolean; data: string; aberta: boolean; diasPara: number; linhas: { hora: string; tipo: string; panico: boolean; texto: string; jogador: string | null; meu: boolean }[];
    resumo: { negocios: number; comPreco: number; totalJanela: number; fatia: number; panico: number; emprestimos: number; livres: number; caidos: number; maior: string; meus: number } };
}
export interface LinhaTop { pos: number; jogador: string; nome: string; idade: number; posicao: string; fee: number; valor: number; de: string; para: string; idDe: string; idPara: string; anos: number; info: string; data: string; janela: string }

export function vistaImprensa(w: World, c: number, temporadas: Temporada[], lido: number, sel?: { comp?: string; ronda?: number; janela?: string }, lidoRomano = 0, dia = 0): VistaImprensa {
  const im = w.imprensa;
  const linha = (x: ItemImprensa): LinhaImprensa => ({ id: x.id, data: dataPt(x.dia), tipo: x.tipo, cat: x.cat, titulo: x.titulo, texto: x.texto, ligacao: x.ligacao, novo: x.id > lido, fin: x.fin ?? null });
  const itens = (im?.itens ?? []).slice().reverse();
  // Resultados da jornada: competições com jogos já jogados, em todas as temporadas em curso.
  const ligaMinha = w.liga[c] >= 0 ? w.ligas[w.liga[c]].regras.id : '';
  const comps: VistaImprensa['resultados']['comps'] = [];
  const jogosDe = new Map<string, JogoR[]>();
  for (const t of temporadas) for (const cp of t.comps) {
    const js = t.jogos.filter((j) => j.comp === cp.id && j.r);
    if (!js.length || jogosDe.has(cp.id)) continue;
    jogosDe.set(cp.id, js);
    const grupo = cp.tipo === 'continental' || cp.id === 'UESC' ? 'Continentais' : w.pacotes.find((pk) => pk.manifest.piramide?.some((l) => cp.id.startsWith(l)) || pk.manifest.tacas?.includes(cp.id) || pk.ligas.some((li) => w.ligas[li].regras.id === cp.id || w.ligas[li].regras.id === cfgSupertaca(cp.id)?.liga))?.manifest.nome ?? 'Outras';
    comps.push({ id: cp.id, nome: cp.nome, grupo, minha: js.some((j) => j.casa === c || j.fora === c) });
  }
  const id = sel?.comp && jogosDe.has(sel.comp) ? sel.comp : jogosDe.has(ligaMinha) ? ligaMinha : comps[0]?.id ?? '';
  const js = jogosDe.get(id) ?? [];
  const rondas = [...new Set(js.map((j) => j.ronda))].sort((a, b) => a - b);
  const ronda = sel?.ronda !== undefined && rondas.includes(sel.ronda) ? sel.ronda : rondas[rondas.length - 1] ?? 0;
  const daRonda = js.filter((j) => j.ronda === ronda);
  const dias = daRonda.map((j) => j.diaAbs ?? 0);
  const clubes = new Set(js.flatMap((j) => [j.casa, j.fora]));
  const compNome = comps.find((x) => x.id === id)?.nome ?? id;
  const res = (j: JogoR) => `${j.r!.gc}–${j.r!.gf}${j.r!.prol ? ' (a.p.)' : ''}${j.r!.pen ? ` (${j.r!.pen[0]}–${j.r!.pen[1]} g.p.)` : ''}`;
  return {
    novos: itens.filter((x) => x.id > lido).length,
    nacionais: itens.filter((x) => x.tipo !== 'rumor' && ambitoDe(x) === 'nac').slice(0, 150).map(linha),
    internacionais: itens.filter((x) => ambitoDe(x) === 'int').slice(0, 120).map(linha),
    mercadoNoticias: itens.filter((x) => ambitoDe(x) === 'merc').slice(0, 120).map(linha),
    relatorios: (im?.relatorios ?? []).slice().reverse().map((r) => ({ data: dataPt(r.segunda), foraEpoca: r.foraEpoca, pausa: r.pausa, tom: r.tom, itens: r.itens })),
    resultados: {
      comps, comp: id, compNome, rondas, ronda,
      jogos: daRonda.map((j) => ({ casa: w.clubes[j.casa].nome, fora: w.clubes[j.fora].nome, idCasa: w.clubes[j.casa].id, idFora: w.clubes[j.fora].id, coresCasa: w.clubes[j.casa].cores, coresFora: w.clubes[j.fora].cores, res: res(j), pub: j.pub ?? null, data: dataPt(j.diaAbs ?? 0), meu: j.casa === c || j.fora === c })),
      destaques: daRonda.length ? destaquesJogos(w, daRonda, compNome, js.filter((j) => j.ronda < ronda), [Math.min(...dias), Math.max(...dias)], clubes) : [],
    },
    conferencias: { disponivel: false, texto: 'Conferências de imprensa: ainda não disponíveis. Os guiões já existem (data/imprensa/guioes.md) e vão ligar-se aqui.' },
    ...mercadoDirecto(w, c, lidoRomano, dia, sel?.janela),
  };
}

/** Mercado em directo: feed do jornalista, Top 50 da janela e Deadline Day (Prompt 16, Bloco D). */
export function mercadoDirecto(w: World, c: number, lidoRomano: number, dia: number, janelaSel?: string): Pick<VistaImprensa, 'mercado' | 'top50' | 'deadline'> {
  const st = w.jogadores, ro = w.romano, sc = w.mercado?.scouting;
  const nc = (k: number) => (k >= 0 ? w.clubes[k].nome : 'sem clube');
  // O que o utilizador sabe (nevoeiro): a estimativa dos seus olheiros, ou o real se o jogador é dele.
  const info = (j: number) => { if (!sc || !st) return '—'; const e = sc.estimarOVR(c, j, dia); return e.min === e.max ? `${e.estimado}` : `${e.min}–${e.max}`; };
  const visiveis = (ro?.itens ?? []).filter((x) => !x.errado || x.caiu).slice().sort((a, b) => b.dia - a.dia || b.id - a.id);
  const mercado: VistaImprensa['mercado'] = {
    jornalista: ro?.nome() ?? '', real: w.fonte === 'fm27',
    novos: visiveis.filter((x) => x.id > lidoRomano).length, herewego: visiveis.filter((x) => x.id > lidoRomano && x.fase === 'here_we_go').length,
    itens: st ? visiveis.slice(0, ROMANO.guardar).map((x) => ({ id: x.id, data: dataPt(x.dia), fase: x.fase, texto: x.texto, jogador: st.ids[x.jogador], nome: st.nomes[x.jogador], pos: POSICOES[st.posNat[x.jogador]], idade: Math.floor(st.idade(x.jogador, x.dia)),
      ovr: info(x.jogador), para: nc(x.para), idPara: x.para >= 0 ? w.clubes[x.para].id : '', coresPara: x.para >= 0 ? w.clubes[x.para].cores : ['#555', '#999'], caiu: !!x.caiu, img: x.img ?? 0, novo: x.id > lidoRomano })) : [],
  };
  // Top 50.
  const { janelas, recorde } = janelasComRegisto(w);
  const actual = janelaDe(dia);
  const chave = janelaSel && janelas.some((x) => x.chave === janelaSel) ? janelaSel : actual && janelas.some((x) => x.chave === actual.chave) ? actual.chave : janelas[0]?.chave ?? '';
  const linhaTop = (r: Registo, i: number): LinhaTop => ({ pos: i + 1, jogador: st!.ids[r.jogador], nome: st!.nomes[r.jogador], idade: r.idade, posicao: POSICOES[st!.posNat[r.jogador]], fee: r.fee, valor: r.valor,
    de: nc(r.de), para: nc(r.para), idDe: r.de >= 0 ? w.clubes[r.de].id : '', idPara: w.clubes[r.para].id, anos: r.anos ?? 0, info: info(r.jogador), data: dataPt(r.dia), janela: janelaDe(r.dia)?.nome ?? '' });
  const tj = st && chave ? topJanela(w, chave) : { top: [], emprestimos: [] };
  const top50: VistaImprensa['top50'] = {
    janelas: janelas.map((x) => ({ chave: x.chave, nome: x.nome, epoca: x.epoca })), janela: chave, nomeJanela: janelas.find((x) => x.chave === chave)?.nome ?? '',
    recorde: recorde && st ? linhaTop(recorde, 0) : null, linhas: tj.top.map(linhaTop), emprestimos: tj.emprestimos.map(linhaTop),
  };
  // Deadline Day.
  const dd = st ? deadlineDay(w, c, dia) : null;
  const M = (x: number) => `${(x / 1e6).toFixed(1).replace('.', ',')} M€`;
  const deadline: VistaImprensa['deadline'] = dd ? (() => {
    const meu = (r?: Registo) => !!r && (r.para === c || r.de === c);
    const precos = dd.linhas.filter((l) => l.tipo === 'contratacao');
    const maior = precos.slice().sort((a, b) => b.r!.fee - a.r!.fee)[0];
    return {
      existe: true, data: dataPt(dd.dia), aberta: dd.dia >= dia, diasPara: Math.max(0, dd.dia - dia),
      linhas: dd.dia > dia ? [] : dd.linhas.map((l) => ({ hora: l.hora, tipo: l.tipo, panico: l.panico, texto: l.texto, jogador: l.r ? st!.ids[l.r.jogador] : null, meu: meu(l.r) })),
      resumo: { negocios: dd.noDia, comPreco: precos.length, totalJanela: dd.totalJanela, fatia: Math.round(dd.fatia * 1000) / 10, panico: dd.linhas.filter((l) => l.panico).length,
        emprestimos: dd.linhas.filter((l) => l.tipo === 'emprestimo').length, livres: dd.linhas.filter((l) => l.tipo === 'livre').length, caidos: dd.linhas.filter((l) => l.tipo === 'caiu').length,
        maior: maior ? `${st!.nomes[maior.r!.jogador]} (${M(maior.r!.fee)})` : '—', meus: dd.linhas.filter((l) => meu(l.r)).length },
    };
  })() : { existe: false, data: '', aberta: false, diasPara: 0, linhas: [], resumo: { negocios: 0, comPreco: 0, totalJanela: 0, fatia: 0, panico: 0, emprestimos: 0, livres: 0, caidos: 0, maior: '—', meus: 0 } };
  return { mercado, top50, deadline };
}

// Vista da Imprensa (Prompt 16, Bloco C): feed (notícias, rumores, destaques), relatórios semanais e resultados da
// jornada de qualquer liga ou taça (com os destaques dessa jornada). As conferências ficam só como gancho.
import { destaquesJogos, type ItemImprensa, type Ligacao, type Tom } from '../imprensa/imprensa.ts';
import type { World } from '../engine/world.ts';
import type { Temporada } from '../engine/season/temporada.ts';
import type { JogoR } from '../engine/competitions/base.ts';

const DIA_MS = 864e5;
const dataPt = (dia: number) => { const d = new Date(dia * DIA_MS); return `${d.getUTCDate()} ${['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][d.getUTCMonth()]} ${d.getUTCFullYear()}`; };

export interface LinhaImprensa { id: number; data: string; tipo: ItemImprensa['tipo']; cat: string; titulo: string; texto: string; ligacao: Ligacao | null; novo: boolean }
export interface VistaImprensa {
  novos: number;
  noticias: LinhaImprensa[]; rumores: LinhaImprensa[]; destaques: LinhaImprensa[];
  relatorios: { data: string; foraEpoca: boolean; pausa: boolean; tom: Tom; itens: { cat: string; titulo: string; texto: string; ligacao: Ligacao | null }[] }[];
  resultados: {
    comps: { id: string; nome: string; grupo: string; minha: boolean }[]; comp: string; compNome: string; rondas: number[]; ronda: number;
    jogos: { casa: string; fora: string; idCasa: string; idFora: string; coresCasa: [string, string]; coresFora: [string, string]; res: string; data: string; meu: boolean }[];
    destaques: { cat: string; titulo: string; texto: string; ligacao: Ligacao | null }[];
  };
  conferencias: { disponivel: false; texto: string };
}

export function vistaImprensa(w: World, c: number, temporadas: Temporada[], lido: number, sel?: { comp?: string; ronda?: number }): VistaImprensa {
  const im = w.imprensa;
  const linha = (x: ItemImprensa): LinhaImprensa => ({ id: x.id, data: dataPt(x.dia), tipo: x.tipo, cat: x.cat, titulo: x.titulo, texto: x.texto, ligacao: x.ligacao, novo: x.id > lido });
  const itens = (im?.itens ?? []).slice().reverse();
  // Resultados da jornada: competições com jogos já jogados, em todas as temporadas em curso.
  const ligaMinha = w.liga[c] >= 0 ? w.ligas[w.liga[c]].regras.id : '';
  const comps: VistaImprensa['resultados']['comps'] = [];
  const jogosDe = new Map<string, JogoR[]>();
  for (const t of temporadas) for (const cp of t.comps) {
    const js = t.jogos.filter((j) => j.comp === cp.id && j.r);
    if (!js.length || jogosDe.has(cp.id)) continue;
    jogosDe.set(cp.id, js);
    const grupo = cp.tipo === 'continental' ? 'Continentais' : w.pacotes.find((pk) => pk.manifest.piramide?.some((l) => cp.id.startsWith(l)) || pk.manifest.tacas?.includes(cp.id) || pk.ligas.some((li) => w.ligas[li].regras.id === cp.id))?.manifest.nome ?? 'Outras';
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
    noticias: itens.filter((x) => x.tipo === 'noticia').slice(0, 120).map(linha),
    rumores: itens.filter((x) => x.tipo === 'rumor').slice(0, 60).map(linha),
    destaques: itens.filter((x) => x.tipo === 'destaque').slice(0, 120).map(linha),
    relatorios: (im?.relatorios ?? []).slice().reverse().map((r) => ({ data: dataPt(r.segunda), foraEpoca: r.foraEpoca, pausa: r.pausa, tom: r.tom, itens: r.itens })),
    resultados: {
      comps, comp: id, compNome, rondas, ronda,
      jogos: daRonda.map((j) => ({ casa: w.clubes[j.casa].nome, fora: w.clubes[j.fora].nome, idCasa: w.clubes[j.casa].id, idFora: w.clubes[j.fora].id, coresCasa: w.clubes[j.casa].cores, coresFora: w.clubes[j.fora].cores, res: res(j), data: dataPt(j.diaAbs ?? 0), meu: j.casa === c || j.fora === c })),
      destaques: daRonda.length ? destaquesJogos(w, daRonda, compNome, js.filter((j) => j.ronda < ronda), [Math.min(...dias), Math.max(...dias)], clubes) : [],
    },
    conferencias: { disponivel: false, texto: 'Conferências de imprensa: ainda não disponíveis. Os guiões já existem (data/imprensa/guioes.md) e vão ligar-se aqui.' },
  };
}

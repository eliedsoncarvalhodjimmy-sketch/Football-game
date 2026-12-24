// Prompt 28 §8: "Caminho para [cidade]" — percurso de cada finalista (dados dos jogos da época), estatísticas, momento
// chave, figura e linha de comentador, história das finais entre os dois. Puro e determinístico.
import type { World } from '../../engine/world.ts';
import type { JogoR } from '../../engine/competitions/base.ts';
import type { CompFinal } from '../../config/finais_uefa.ts';
import type { CaminhoFinal, JogoCaminho } from './estado.ts';
import { nomeCanonico } from '../../historico/historico.ts';

const NOME_KO = ['Oitavos de final', 'Quartos de final', 'Meias-finais', 'Final'];

/** Nome da fase de um jogo continental (sem importar a cutscene). */
export function faseJogo(j: JogoR, nRondasKo = 4): string {
  if (j.comp.endsWith('_ko')) return NOME_KO[j.ronda - 1 + (4 - nRondasKo)] ?? `Eliminatória ${j.ronda}`;
  if (j.comp.endsWith('_PO')) return 'Play-off de acesso';
  if (j.comp.endsWith('_pe')) return 'Play-off';
  return `Fase de liga · J${j.ronda}`;
}

const pertence = (comp: string, id: string) => comp === id || comp === `${id}_pe` || comp === `${id}_ko` || comp === `${id}_PO`;

/** Caminho de um clube na competição `id`, a partir dos jogos já jogados da época. */
export function construirCaminho(w: World, jogos: JogoR[], id: CompFinal, ano: number, c: number, finais: { campeao: string; vice: string; epoca: string }[]): CaminhoFinal {
  const st = w.jogadores, k = w.clubes[c];
  const meus = jogos.filter((j) => j.r && pertence(j.comp, id) && (j.casa === c || j.fora === c)).sort((a, b) => (a.diaAbs ?? 0) - (b.diaAbs ?? 0));
  const nKo = Math.max(1, ...jogos.filter((j) => j.comp === `${id}_ko`).map((j) => j.ronda)) >= 3 ? 4 : 3;
  const golos = new Map<number, number>();
  const out: JogoCaminho[] = [];
  const s = { j: 0, v: 0, e: 0, d: 0, gm: 0, gs: 0 };
  let momento = '', melhorMargem = -1;
  for (const j of meus) {
    const casa = j.casa === c, gm = casa ? j.r!.gc : j.r!.gf, gs = casa ? j.r!.gf : j.r!.gc;
    const marc = j.ev ? j.ev.m[casa ? 0 : 1] : [];
    for (const x of marc) golos.set(x, (golos.get(x) ?? 0) + 1);
    const pen = j.r!.pen ? (casa ? j.r!.pen : [j.r!.pen[1], j.r!.pen[0]]) as [number, number] : undefined;
    const adv = w.clubes[casa ? j.fora : j.casa].nome;
    out.push({ f: faseJogo(j, nKo), adv, l: j.neutro ? 'n' : casa ? 'c' : 'f', gm, gs, ...(pen ? { pen } : {}), ...(j.r!.prol ? { prol: true } : {}), m: st ? marc.map((x) => st.nomes[x]) : [] });
    s.j++; s.gm += gm; s.gs += gs;
    if (gm > gs) s.v++; else if (gm < gs) s.d++; else s.e++;
    // Momento chave: desempate nos penáltis ou no prolongamento das eliminatórias; senão a maior vitória a eliminar.
    if (j.decisivo && pen && pen[0] > pen[1]) momento = `Passou ${faseJogo(j, nKo).toLowerCase()} nos penáltis (${pen[0]}–${pen[1]}) frente ao ${adv}.`;
    else if (j.decisivo && j.r!.prol && gm > gs && !momento.includes('penáltis')) momento = `Decidiu ${({ O: 'os', Q: 'os', M: 'as' } as Record<string, string>)[faseJogo(j, nKo)[0]] ?? 'a'} ${faseJogo(j, nKo).toLowerCase()} no prolongamento frente ao ${adv}.`;
    else if (!momento && j.comp.endsWith('_ko') && gm - gs > melhorMargem) { melhorMargem = gm - gs; if (gm > gs) momento = `${gm}–${gs} ao ${adv} (${faseJogo(j, nKo).toLowerCase()}).`; }
  }
  if (!momento && out.length) { const b = [...out].sort((a, b) => b.gm - b.gs - (a.gm - a.gs))[0]; momento = `A maior vitória: ${b.gm}–${b.gs} ao ${b.adv} (${b.f.toLowerCase()}).`; }
  const top = [...golos].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
  const destaque = top && st ? { nome: st.nomes[top[0]], golos: top[1] } : null;
  const tr = w.motor?.treinadores[c]?.nome ?? null;
  const linha = destaque
    ? `«${destaque.nome} leva ${destaque.golos} golo${destaque.golos === 1 ? '' : 's'} nesta campanha — é dele que o ${k.nome} espera a noite grande.»`
    : `«Uma campanha de equipa, sem uma figura acima das outras${tr ? `: o mérito é de ${tr}` : ''}.»`;
  const n = nomeCanonico(k.nome);
  const ganhas = finais.filter((f) => nomeCanonico(f.campeao) === n).length, perdidas = finais.filter((f) => nomeCanonico(f.vice) === n).length;
  const historia = ganhas + perdidas ? `${ganhas + perdidas}.ª final ganha? Já esteve em ${ganhas + perdidas} final${ganhas + perdidas === 1 ? '' : 'es'} (${ganhas} ganha${ganhas === 1 ? '' : 's'}).` : 'Primeira final da história do clube nesta competição.';
  return { comp: id, ano, clube: k.id, jogos: out, stats: s, destaque, treinador: tr, momento: momento || 'Chegou à final sem sobressaltos.', linha, historia: historia.replace(/^\d+\.ª final ganha\? /, '') };
}

/** Finais anteriores entre dois clubes (nomes canónicos) numa competição. */
export function finaisEntre(finais: { campeao: string; vice: string; epoca: string }[], a: string, b: string): { epoca: string; campeao: string }[] {
  const x = nomeCanonico(a), y = nomeCanonico(b);
  return finais.filter((f) => { const c = nomeCanonico(f.campeao), v = nomeCanonico(f.vice); return (c === x && v === y) || (c === y && v === x); }).map((f) => ({ epoca: f.epoca, campeao: f.campeao }));
}

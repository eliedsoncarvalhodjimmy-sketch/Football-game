// Prompt 28: vista "Sedes das finais" (calendário, concurso em curso, candidatura do utilizador, Caminho para ___,
// finais recebidas por estádio). Só lê o mundo.
import type { World } from '../engine/world.ts';
import { COMPS_FINAL, NOME_COMP_FINAL, PERFIS, type CompFinal } from '../config/finais_uefa.ts';
import { chaveEstadioClube, diaFinal, infoEstadio, type CaminhoFinal } from '../competicoes/finaisUefa/estado.ts';
import { opcoesCandidatura } from '../competicoes/finaisUefa/motor.ts';

const dataCurta = (d: number) => new Date(d * 864e5).toISOString().slice(0, 10).split('-').reverse().join('/');

export interface SedeVista { comp: CompFinal; nomeComp: string; ano: number; data: string; nome: string; cidade: string; pais: string; capacidade: number; estado: string; origem: string; fonte: string | null; motivo: string | null; inspeccao: string | null; organizacao: number | null; vencedor: string | null; nossa: boolean }
export interface CaminhoVista extends CaminhoFinal { nome: string; cores: [string, string]; idx: number }
export interface VistaFinais {
  sedes: SedeVista[];
  concurso: { id: number; fase: string; abertura: string; interesse: string; dossiers: string; decisao: string; finais: string[] } | null;
  candidatura: { escolha: string | null; resultado: string | null; opcoes: { comp: CompFinal; ano: number; nome: string; elegivel: boolean; falta: string | null }[]; prioridade: string | null } | null;
  estadio: { nome: string; capacidade: number; categoria: number; estado: number; perfis: { comp: string; ok: boolean }[]; recebidas: { comp: string; ano: number; organizacao: number | null }[] } | null;
  caminhos: { comp: string; ano: number; cidade: string; estadio: string; a: CaminhoVista; b: CaminhoVista | null }[];
}

export function vistaFinais(w: World, c: number, dia: number): VistaFinais {
  const st = w.finais;
  if (!st) return { sedes: [], concurso: null, candidatura: null, estadio: null, caminhos: [] };
  const meu = c >= 0 ? chaveEstadioClube(w, c) : '';
  const sedes = st.sedes.filter((s) => s.estado !== 'retirada' || diaFinal(s.comp, s.ano) >= dia - 365)
    .sort((a, b) => a.ano - b.ano || COMPS_FINAL.indexOf(a.comp) - COMPS_FINAL.indexOf(b.comp))
    .map((s): SedeVista => ({ comp: s.comp, nomeComp: NOME_COMP_FINAL[s.comp], ano: s.ano, data: dataCurta(diaFinal(s.comp, s.ano)), nome: s.nome, cidade: s.cidade, pais: s.pais, capacidade: s.capacidade, estado: s.estado, origem: s.origem,
      fonte: s.fonte ?? null, motivo: s.motivo ?? null, inspeccao: s.inspeccao ?? null, organizacao: s.organizacao ?? null, vencedor: s.vencedor ? (w.clubes.find((x) => x.id === s.vencedor)?.nome ?? s.vencedor) : null, nossa: s.estadio === meu }));
  const cc = [...st.concursos].reverse().find((x) => x.fase !== 'decidido' && !x.reaberto) ?? [...st.concursos].reverse().find((x) => x.fase !== 'decidido') ?? null;
  const concurso = cc ? { id: cc.id, fase: cc.fase, abertura: dataCurta(cc.abertura), interesse: dataCurta(cc.interesse), dossiers: dataCurta(cc.dossiers), decisao: dataCurta(cc.decisao), finais: cc.finais.map((f) => `${NOME_COMP_FINAL[f.comp]} ${f.ano}`) } : null;
  const u = st.util;
  const candidatura = cc && u && u.concurso === cc.id ? {
    escolha: u.escolha, resultado: u.resultado ?? null,
    opcoes: opcoesCandidatura(w, st, cc).map((o) => ({ ...o, nome: `${NOME_COMP_FINAL[o.comp]} ${o.ano}` })),
    prioridade: 'A federação só apresenta à UEFA o melhor candidato nacional por final; os estádios da selecção e de outros clubes podem passar à frente.',
  } : null;
  const i = c >= 0 ? infoEstadio(w, meu) : null;
  const estadio = i ? { nome: i.nome, capacidade: i.capacidade, categoria: i.categoria, estado: Math.round(i.estado),
    perfis: COMPS_FINAL.map((k) => ({ comp: NOME_COMP_FINAL[k], ok: i.capacidade >= PERFIS[k].min && i.categoria >= 4 })),
    recebidas: st.sedes.filter((s) => s.estadio === meu && s.estado === 'realizada').map((s) => ({ comp: NOME_COMP_FINAL[s.comp], ano: s.ano, organizacao: s.organizacao ?? null })) } : null;
  const cv = (x: CaminhoFinal): CaminhoVista => { const k = w.clubes.findIndex((y) => y.id === x.clube); return { ...x, nome: k >= 0 ? w.clubes[k].nome : x.clube, cores: (k >= 0 ? w.clubes[k].cores : undefined) ?? ['#555', '#ddd'], idx: k }; };
  const grupos = new Map<string, CaminhoFinal[]>();
  for (const x of st.caminhos) grupos.set(`${x.comp}:${x.ano}`, [...(grupos.get(`${x.comp}:${x.ano}`) ?? []), x]);
  const caminhos = [...grupos.values()].reverse().slice(0, 6).flatMap((g) => {
    const s = st.sedes.find((y) => y.comp === g[0].comp && y.ano === g[0].ano && y.estado !== 'retirada');
    // Só os dois finalistas (os últimos guardados por clube); com 3–4 (desde os quartos/meias) mostra-se aos pares.
    const pares: { comp: string; ano: number; cidade: string; estadio: string; a: CaminhoVista; b: CaminhoVista | null }[] = [];
    for (let k = 0; k < g.length; k += 2) pares.push({ comp: NOME_COMP_FINAL[g[0].comp], ano: g[0].ano, cidade: s?.cidade ?? '', estadio: s?.nome ?? '', a: cv(g[k]), b: g[k + 1] ? cv(g[k + 1]) : null });
    return pares;
  });
  return { sedes, concurso, candidatura, estadio, caminhos };
}

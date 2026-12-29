// Vistas do editor (Prompt 17): lista com pesquisa e filtros, e a ficha editável de um jogador (valores da base, o que está
// editado, OVR por posição, valor de mercado só de leitura e avisos). Só lêem; quem aplica é `aplicar.ts`.
import { ATRIBUTOS, OCULTOS, N_ATR, IDX, type GrupoAtributo } from '../config/atributos.ts';
import { POSICOES, NOME_POSICAO, N_POS } from '../config/papeis.ts';
import { OVR_FM } from '../config/fm27.ts';
import { EDITOR } from '../config/editor.ts';
import { ATRIBUTOS_DERIVADOS } from '../fm27/jogador.ts';
import { corpoJogador } from '../academia/academia.ts';
import { fotoJogador } from '../players/fotosEditadas.ts';
import { caminhoAvatar } from '../players/rostosPacote2.ts';
import { valorMercado } from '../mercado/valor.ts';
import type { World } from '../engine/world.ts';
import { avisosJogador, type CamadaEdicoes, type EdicaoJogador } from './camada.ts';
import { aplicarJogador, previaJogador, lerResultado, valoresJogador } from './aplicar.ts';

export interface FiltrosEditor {
  tipo: 'jogador';
  q?: string; pais?: string; liga?: string; clube?: string; pos?: string; idadeMin?: number; idadeMax?: number; pagina?: number;
}
export interface LinhaEditor { id: string; nome: string; pos: string; idade: number; ovr: number; clube: string; pais: string; editado: boolean; foto: boolean }
export interface VistaEditorLista {
  total: number; pagina: number; paginas: number; linhas: LinhaEditor[];
  /** Opções dos filtros. */
  paises: string[]; ligas: { id: string; nome: string }[];
}

const semAcentos = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function vistaEditorLista(w: World, f: FiltrosEditor, dia: number, camada: CamadaEdicoes | null): VistaEditorLista {
  const st = w.jogadores!;
  const q = semAcentos(f.q ?? '').trim();
  const clubeQ = semAcentos(f.clube ?? '').trim();
  const liga = f.liga ? w.ligas.findIndex((l) => l.regras.id === f.liga) : -1;
  const achados: number[] = [];
  for (let j = 0; j < st.n; j++) {
    if (q && !semAcentos(st.nomes[j]).includes(q)) continue;
    if (f.pais && st.paises[st.pais[j]] !== f.pais) continue;
    if (f.pos && POSICOES[st.posNat[j]] !== f.pos) continue;
    const c = st.clube[j];
    if (liga >= 0 && (c < 0 || w.liga[c] !== liga)) continue;
    if (clubeQ && (c < 0 || !semAcentos(w.clubes[c].nome).includes(clubeQ))) continue;
    if (f.idadeMin !== undefined || f.idadeMax !== undefined) {
      const i = st.idade(j, dia);
      if (f.idadeMin !== undefined && i < f.idadeMin) continue;
      if (f.idadeMax !== undefined && i >= f.idadeMax + 1) continue;
    }
    achados.push(j);
  }
  achados.sort((a, b) => st.ovrNat(b) - st.ovrNat(a) || a - b);
  const por = EDITOR.porPagina, paginas = Math.max(1, Math.ceil(achados.length / por)), pagina = Math.min(Math.max(0, f.pagina ?? 0), paginas - 1);
  const linhas = achados.slice(pagina * por, (pagina + 1) * por).map((j) => ({
    id: st.ids[j], nome: st.nomes[j], pos: POSICOES[st.posNat[j]], idade: Math.floor(st.idade(j, dia)), ovr: st.ovrNat(j),
    clube: st.clube[j] >= 0 ? w.clubes[st.clube[j]].nome : st.clube[j] === -3 ? 'Livre' : '—', pais: st.paises[st.pais[j]] ?? '',
    editado: !!camada?.jogador[st.ids[j]], foto: fotoJogador(st.ids[j]) !== null,
  }));
  return { total: achados.length, pagina, paginas, linhas, paises: [...st.paises].sort(), ligas: w.ligas.map((l) => ({ id: l.regras.id, nome: l.regras.nome })) };
}

export interface VistaEditorJogador {
  id: string; nome: string; clube: string; idade: number;
  /** Valores actuais (já com as edições aplicadas) e o que está editado na camada. */
  valores: ReturnType<typeof valoresJogador> & { altura_cm: number; peso_kg: number };
  editado: EdicaoJogador | null;
  /** Só leitura. */
  leitura: { contrato: string | null; salario: number; valor: number };
  resultado: ReturnType<typeof lerResultado>;
  avisos: string[];
  foto: string | null;
  atributos: { id: string; nome: string; grupo: GrupoAtributo; derivado: boolean }[];
  ocultos: { id: string; nome: string }[];
  posicoes: { id: string; nome: string }[];
  paises: string[];
  /** Em carreira o potencial só se edita depois de desbloquear. */
  potencialBloqueado: boolean;
  fonte: 'gerado' | 'fm27';
}

export function vistaEditorJogador(w: World, id: string, dia: number, camada: CamadaEdicoes | null, previa: EdicaoJogador | null, emCarreira: boolean): VistaEditorJogador {
  const st = w.jogadores!, j = st.idx(id);
  if (j === undefined) throw new Error(`Jogador desconhecido: ${id}.`);
  const base = valoresJogador(w, j);
  const corpo = corpoJogador(id, POSICOES[st.posNat[j]], st.idade(j, dia), st.atr[j * N_ATR + IDX.imp]);
  const valores = { ...base, altura_cm: corpo.altura, peso_kg: corpo.peso };
  const res = previa ? previaJogador(w, id, previa, dia) : lerResultado(w, j, dia);
  // Valores do formulário com a prévia por cima (sem a aplicar).
  const f = previa ? { ...valores, ...previa, atr: { ...valores.atr, ...previa.atr }, ocu: { ...valores.ocu, ...previa.ocu }, fam: { ...valores.fam, ...previa.fam } } : valores;
  const c = st.clube[j];
  const derivados = new Set<string>(OVR_FM ? ATRIBUTOS_DERIVADOS : []);
  return {
    id, nome: f.nome ?? st.nomes[j], clube: c >= 0 ? w.clubes[c].nome : c === -3 ? 'Sem clube' : '—', idade: res.idade,
    valores: f as VistaEditorJogador['valores'], editado: camada?.jogador[id] ?? null,
    leitura: { contrato: st.fimContrato[j] > 0 ? new Date(st.fimContrato[j] * 86400000).toISOString().slice(0, 10) : null, salario: st.salario[j], valor: Math.round(valorMercado(w, j, dia)) },
    resultado: res,
    avisos: avisosJogador({ altura_cm: f.altura_cm, peso_kg: f.peso_kg, idade: res.idade }),
    foto: fotoJogador(id) ?? caminhoAvatar(id),
    atributos: ATRIBUTOS.map((a) => ({ id: a.id, nome: a.nome as string, grupo: a.grupo, derivado: derivados.has(a.id) })),
    ocultos: OCULTOS.map((o) => ({ id: o.id, nome: o.nome as string })),
    posicoes: POSICOES.map((p) => ({ id: p, nome: NOME_POSICAO[p] })),
    paises: [...st.paises].sort(),
    potencialBloqueado: emCarreira && EDITOR.potencialBloqueadoEmCarreira,
    fonte: w.fonte,
  };
}

export { aplicarJogador, N_POS };

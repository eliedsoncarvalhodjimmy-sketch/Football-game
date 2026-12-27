// Gravações anteriores ao Prompt 30: cada treinador, membro do staff e director ganha a ficha (22 atributos, OVR e POT). Liga-se
// às pessoas do save pelo fm_uid (ou pelo nome e função) e usa os valores delas; sem correspondência, ou se o utilizador as
// editou à mão, a ficha sai do nível e dos atributos que tinham (OVR = 35 + 3 × (nível − 1)).
import { FichasStaff } from './fichas.ts';
import { QuadroStaff } from './quadro.ts';
import { fichar, ficharEstimado, ficharReal, porAtributosDoJogo, sincDD, sincMembro, sincTreinador } from './ligacao.ts';
import { fichaEdicao } from '../coaches/mercado.ts';
import { fichaFmPorNome, fichasFm } from '../fm27/fichasStaff.ts';
import { seleccionadoresFm27 } from '../players/selecoesNacionais.ts';
import { treinadoresLivresEdicoes } from '../players/fotosEditadas.ts';
import { ATRIBUTOS_TREINADOR } from '../config/treinadores.ts';
import { ATRIBUTOS_DD } from '../config/direccao.ts';
import { STAFF } from '../config/staff.ts';
import { DERIVA_DD, GRUPO_DO_CARGO, type GrupoStaff } from '../config/staffOvr.ts';
import { Rng } from '../core/rng.ts';
import type { World } from '../engine/world.ts';
import type { Treinador } from '../coaches/store.ts';

const media = (v: number[]) => v.reduce((s, x) => s + x, 0) / Math.max(1, v.length);

/** `editados`: ids com edições do utilizador no editor (os valores deles ganham sempre). */
export function garantirFichas(w: World, dia: number, editados: Set<string>) {
  if (w.fichas) return;
  w.fichas = new FichasStaff(w.semente);
  w.quadro = new QuadroStaff(w);
  const e = w.economia, sm = e?.staff, usados = new Set<number>();
  const real = (id: string, nome: string, g: GrupoStaff, clube: number, origem: string, idade: number): boolean => {
    if (origem === 'gerado' || editados.has(id)) return false;
    const m = /^fm(\d+)$/.exec(id), f = (m && fichasFm().get(Number(m[1]))) || fichaFmPorNome(nome, g, clube >= 0 ? w.clubes[clube].id : undefined);
    if (!f || usados.has(f.uid)) return false;
    usados.add(f.uid); ficharReal(w, id, f, idade);
    return true;
  };
  const rep = (c: number) => (c >= 0 ? w.reputacao[c] : 45);
  const ca = new Map(seleccionadoresFm27().map((s) => [s.nome, s.CA ?? s.CA_estimado])), livres = new Map(treinadoresLivresEdicoes());
  const treinador = (t: Treinador | null | undefined) => {
    if (!t || w.fichas.tem(t.id)) return;
    const x = livres.get(t.id);
    if (x && !editados.has(t.id)) fichaEdicao(w, t, x);
    else if (!real(t.id, t.nome, 'treinador', t.clube, t.origem, t.idade ?? 50)) {
      const v = t.id.startsWith('sel_') && t.origem === 'real' ? ca.get(t.nome) : undefined;
      if (v) ficharEstimado(w, t.id, t.nome, v, t.idade ?? 55);
      else fichar(w, t.id, 'treinador', { rep: rep(t.clube), idade: t.idade ?? 50, antigo: true, nivel: media(ATRIBUTOS_TREINADOR.map((a) => t.atributos[a])), jogo: { ...t.atributos } });
    }
    sincTreinador(w, t);
  };
  for (const t of w.motor?.treinadores ?? []) treinador(t);
  for (const t of e?.mercadoT.livres ?? []) treinador(t);
  for (const t of w.selecoes?.treinadores.values() ?? []) treinador(t);
  for (const m of [...(sm?.porClube ?? []).flat(), ...(sm?.livres ?? [])]) {
    if (!m || w.fichas.tem(m.id)) continue;
    const g = GRUPO_DO_CARGO[m.cargo];
    if (g === 'gestao' || !real(m.id, m.nome, g, m.clube, m.origem, m.idade)) fichar(w, m.id, g, { rep: rep(m.clube), idade: m.idade, antigo: true, nivel: m.nivel, jogo: { ...m.atributos } });
    sincMembro(w, m);
  }
  for (const d of [...(e?.direccao.dds ?? []), ...(e?.direccao.livres ?? [])]) {
    if (!d || w.fichas.tem(d.id)) continue;
    const c = e!.direccao.dds.indexOf(d);
    if (!real(d.id, d.nome, 'dd', c, d.origem, d.idade)) {
      const i = fichar(w, d.id, 'dd', { rep: rep(c), idade: d.idade, antigo: true, nivel: media(ATRIBUTOS_DD.map((a) => d.atributos[a])) }), ovr = w.fichas.ovr[i];
      w.fichas.editar(i, { atr: Object.fromEntries(ATRIBUTOS_DD.flatMap((a) => DERIVA_DD[a].map((k) => [k, d.atributos[a]]))), ovr });
      w.fichas.marca[i] &= ~2;
    }
    sincDD(w, d);
  }
  if (!e || !sm) { w.fichas.registar(w.epoca - 1); return; }
  const anos = Math.max(0, new Date(dia * 864e5).getUTCFullYear() - 2026);
  w.quadro.iniciar(dia, anos);
  for (let c = 0; c < w.clubes.length; c++) if (w.liga[c] >= 0) sm.completarCargosNovos(c, dia);
  sm.gerarLivresNovos(Rng.de(w.semente, 'livres-novos'), STAFF.livres_novos, dia);
  w.fichas.registar(w.epoca - 1);
}

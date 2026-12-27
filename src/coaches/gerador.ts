// Gera um treinador fictício por clube, com perfil e qualidade coerentes com a reputação.
import { Rng } from '../core/rng.ts';
import { ATRIBUTOS_TREINADOR, PERFIS, PESO_ESTILO_REPUTACAO } from '../config/treinadores.ts';
import type { IdEstilo } from '../config/estilos.ts';
import { MERCADO_TREINADORES as MT } from '../config/mercadoTreinadores.ts';
import { fichasFm } from '../fm27/fichasStaff.ts';
import { ficharReal, ficharTreinador, porAtributosDoJogo, sincTreinador } from '../staff/ligacao.ts';
import { nomePessoa } from '../players/nomesPessoas.ts';
import type { Treinador } from './store.ts';
import type { World } from '../engine/world.ts';

const clamp = (x: number) => Math.max(1, Math.min(20, Math.round(x)));

/** Treinador inventado: perfil táctico coerente com a reputação do clube; os 22 atributos, o OVR e o POT ficam na ficha. */
export function gerarTreinador(w: World, c: number, rng: Rng, id = `${w.clubes[c].id}_t`, idade = Rng.de(w.semente, 'idade-treinador', id).int(MT.idade[0], MT.idade[1]), livre = 0): Treinador {
  const rep = w.reputacao[c];
  // Clubes grandes: mais perfis ofensivos e de pressão; pequenos: mais pragmáticos e de contra-ataque.
  const pesos = PERFIS.map((p) => Math.max(0.05, PESO_ESTILO_REPUTACAO[p.id as IdEstilo](rep)));
  let r = rng.next() * pesos.reduce((s, x) => s + x, 0);
  let perfil = PERFIS[0];
  for (let k = 0; k < PERFIS.length; k++) if ((r -= pesos[k]) < 0) { perfil = PERFIS[k]; break; }
  const t: Treinador = {
    id, nome: nomePessoa(w.clubes[c].pais, rng), pais: w.clubes[c].pais, clube: c, perfil: perfil.id, atributos: {} as Treinador['atributos'], idade,
    formacoes: [...perfil.formacoes], instrucoes: { ...perfil.instrucoes }, papeis: { ...perfil.papeis }, origem: 'gerado',
  };
  ficharTreinador(w, t, rep, { livre });
  return t;
}

/** treinadores.csv (importação do FM27, DECISIONS 263): o treinador principal real substitui o gerado — nome, país, idade,
 *  atributos e contrato; o perfil táctico (estilo, formações, instruções) continua o gerado. */
export function aplicarTreinadoresCsv(w: World, ts: Treinador[], linhas: Record<string, string>[]) {
  const idx = new Map(w.clubes.map((c, i) => [c.id, i]));
  for (const l of linhas) {
    const c = idx.get(l.clube);
    if (c === undefined || !ts[c]) continue;
    const t = ts[c];
    t.nome = l.nome || t.nome;
    if (l.pais) t.pais = l.pais;
    if (Number(l.idade) > 0) t.idade = Number(l.idade);
    // Com ficha no save: os 22 atributos, o OVR e o POT dela; senão, os atributos da linha.
    const f = Number(l.fm_uid) ? fichasFm().get(Number(l.fm_uid)) : undefined;
    if (f) ficharReal(w, t.id, f, t.idade);
    else porAtributosDoJogo(w, w.fichas.linha(t.id), Object.fromEntries(ATRIBUTOS_TREINADOR.filter((a) => Number(l[a]) > 0).map((a) => [a, clamp(Number(l[a]))])));
    sincTreinador(w, t);
    const fim = l.contrato_fim ? Math.floor(Date.parse(`${l.contrato_fim}T00:00:00Z`) / 864e5) : NaN;
    t.contratoReal = { ...(Number(l.salario) > 0 ? { salario: Number(l.salario) } : {}), ...(Number.isFinite(fim) ? { fim } : {}) };
    t.origem = l.origem === 'manual' ? 'manual' : 'real';
    t.confirmados = [...(l.nome ? ['nome'] : []), ...(l.pais ? ['pais'] : []), ...(Number(l.idade) > 0 ? ['nascimento'] : []), ...(Number(l.salario) > 0 ? ['salario'] : []), ...(Number.isFinite(fim) ? ['contratoFim'] : []),
      ...ATRIBUTOS_TREINADOR.filter((a) => Number(l[a]) > 0).map((a) => `atr:${a}`)];
  }
}

export function gerarTreinadores(w: World): Treinador[] {
  return w.clubes.map((c, i) => gerarTreinador(w, i, Rng.de(w.semente, 'treinador', c.id)));
}

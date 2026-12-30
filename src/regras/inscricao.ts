// Prompt 20, Bloco 5: regras de inscrição por liga e lista das provas europeias (versão simplificada do utilizador).
// Puro: recebe os jogadores já classificados (nacional, estrangeiro, formado…) e devolve avisos. Nunca bloqueia em
// silêncio: quem chama mostra os avisos (o mercado da IA respeita os limites ao contratar).
import INSC_JSON from '../config/regras_inscricao.json';

export interface RegrasInscricao {
  max_plantel_lista: number | null; max_nao_UE?: number | null; max_nao_formados?: number | null; max_estrangeiros_lista?: number | null;
  max_estrangeiros_jogo?: number | null; max_estrangeiros_jogo_por_ano?: Record<string, number>; max_estrangeiros_lista_desde?: Record<string, number>;
  min_nacionais_lista?: number; min_formados_localmente?: number; min_formados_clube?: number; min_estrangeiros_jovens?: number; nascidos_depois_de?: string;
  isencao_sub21?: boolean; excecoes?: string[]; nota_fonte: string; confianca: string;
}
export const REGRAS_INSCRICAO = INSC_JSON as unknown as { defeito: RegrasInscricao; ligas: Record<string, Partial<RegrasInscricao>>; europa: { max_lista: number; min_guarda_redes: number; min_formados_localmente: number; min_formados_clube: number; trocas_apos_fase_liga: number; competicoes: string[] } };

/** Regras do país da liga (defeito do Prompt 20 para os países sem regra própria). */
export function regrasDoPais(pais: string): RegrasInscricao {
  let r = POR_PAIS.get(pais);
  if (!r) POR_PAIS.set(pais, (r = Object.freeze({ ...REGRAS_INSCRICAO.defeito, ...(REGRAS_INSCRICAO.ligas[pais] ?? {}) } as RegrasInscricao)));
  return r;
}
/** Regras já juntas de cada país (a config não muda durante o jogo). */
const POR_PAIS = new Map<string, RegrasInscricao>();

/** Limite de estrangeiros por jogo num ano (Brasil desce 9 → 5 de 2026 a 2030; depois fica no último). */
export function maxEstrangeirosJogo(r: RegrasInscricao, ano: number): number | null {
  const t = r.max_estrangeiros_jogo_por_ano;
  if (t) { const anos = Object.keys(t).map(Number).sort((a, b) => a - b); let v = t[String(anos[0])]; for (const a of anos) if (ano >= a) v = t[String(a)]; return v; }
  return r.max_estrangeiros_jogo ?? null;
}

/** Limite de estrangeiros na lista num ano (Arábia: 10, 16 a partir de 2028/29). */
export function maxEstrangeirosLista(r: RegrasInscricao, ano: number): number | null {
  let v = r.max_estrangeiros_lista ?? null;
  for (const [a, x] of Object.entries(r.max_estrangeiros_lista_desde ?? {})) if (ano >= Number(a)) v = x;
  return v;
}

export interface JogadorInscricao { id: number; gr: boolean; idade: number; nascimento?: string; nacional: boolean; estrangeiro: boolean; naoUE: boolean; formadoLocal: boolean; formadoClube: boolean }

/** Avisos de uma lista de inscrição na liga (vazio = válida). */
export function validarLista(js: JogadorInscricao[], r: RegrasInscricao, ano: number): string[] {
  const av: string[] = [];
  const lista = r.isencao_sub21 ? js.filter((j) => j.idade >= 21) : js;
  if (r.max_plantel_lista && lista.length > r.max_plantel_lista) av.push(`lista com ${lista.length} jogadores (máximo ${r.max_plantel_lista}${r.isencao_sub21 ? ', sub-21 fora da lista' : ''})`);
  const nf = lista.filter((j) => !j.formadoLocal).length;
  if (r.max_nao_formados != null && nf > r.max_nao_formados) av.push(`${nf} não formados localmente (máximo ${r.max_nao_formados})`);
  const fl = lista.filter((j) => j.formadoLocal).length;
  if (r.min_formados_localmente && fl < r.min_formados_localmente) av.push(`${fl} formados localmente (mínimo ${r.min_formados_localmente})`);
  const fc = lista.filter((j) => j.formadoClube).length;
  if (r.min_formados_clube && fc < r.min_formados_clube) av.push(`${fc} formados no clube (mínimo ${r.min_formados_clube})`);
  const nac = lista.filter((j) => j.nacional).length;
  if (r.min_nacionais_lista && nac < r.min_nacionais_lista) av.push(`${nac} nacionais na lista (mínimo ${r.min_nacionais_lista})`);
  const nue = lista.filter((j) => j.naoUE).length;
  if (r.max_nao_UE != null && nue > r.max_nao_UE) av.push(`${nue} extracomunitários (máximo ${r.max_nao_UE})`);
  const est = lista.filter((j) => j.estrangeiro);
  const me = maxEstrangeirosLista(r, ano);
  if (me != null && est.length > me) av.push(`${est.length} estrangeiros na lista (máximo ${me})`);
  if (r.min_estrangeiros_jovens && r.nascidos_depois_de && est.length > me! - r.min_estrangeiros_jovens) {
    const jovens = est.filter((j) => (j.nascimento ?? '') > r.nascidos_depois_de!).length;
    const seniores = est.length - jovens;
    if (seniores > me! - r.min_estrangeiros_jovens) av.push(`${seniores} estrangeiros nascidos antes de ${r.nascidos_depois_de.slice(0, 4)} (máximo ${me! - r.min_estrangeiros_jovens}: regra ${me! - r.min_estrangeiros_jovens}+${r.min_estrangeiros_jovens})`);
  }
  return av;
}

/**
 * Lista de inscrição na liga: os melhores até ao máximo, respeitando os limites (não formados, extracomunitários,
 * estrangeiros, regra 10+4) e reservando primeiro 2 guarda-redes e os mínimos (formados no clube, formados localmente,
 * nacionais). Os sub-21 isentos (Inglaterra) ficam fora da contagem e jogam sempre. `ordenados`: do melhor para o pior.
 */
export function escolherListaLiga(ordenados: JogadorInscricao[], r: RegrasInscricao, ano: number): { lista: JogadorInscricao[]; isentos: JogadorInscricao[] } {
  const isentos = r.isencao_sub21 ? ordenados.filter((j) => j.idade < 21) : [];
  const cand = r.isencao_sub21 ? ordenados.filter((j) => j.idade >= 21) : ordenados;
  const max = r.max_plantel_lista ?? Infinity, me = maxEstrangeirosLista(r, ano);
  const maxVelhos = me != null && r.min_estrangeiros_jovens && r.nascidos_depois_de ? me - r.min_estrangeiros_jovens : null;
  const escolha: JogadorInscricao[] = [], tem = new Set<number>();
  // Contagens dos que já entraram, para não voltar a percorrer a lista a cada candidato.
  let naoFormados = 0, naoUE = 0, estrangeiros = 0, velhos = 0;
  const velho = (x: JogadorInscricao) => x.estrangeiro && (x.nascimento ?? '') <= r.nascidos_depois_de!;
  const cabe = (j: JogadorInscricao) => {
    if (tem.has(j.id) || escolha.length >= max) return false;
    if (r.max_nao_formados != null && !j.formadoLocal && naoFormados >= r.max_nao_formados) return false;
    if (r.max_nao_UE != null && j.naoUE && naoUE >= r.max_nao_UE) return false;
    if (me != null && j.estrangeiro && estrangeiros >= me) return false;
    if (maxVelhos != null && velho(j) && velhos >= maxVelhos) return false;
    return true;
  };
  const pega = (j: JogadorInscricao) => {
    if (!cabe(j)) return false;
    tem.add(j.id); escolha.push(j);
    if (!j.formadoLocal) naoFormados++; if (j.naoUE) naoUE++; if (j.estrangeiro) estrangeiros++; if (maxVelhos != null && velho(j)) velhos++;
    return true;
  };
  const minimo = (f: (j: JogadorInscricao) => boolean, n: number) => { let k = 0; for (const j of escolha) if (f(j)) k++; for (const j of cand) { if (k >= n) break; if (f(j) && pega(j)) k++; } };
  minimo((j) => j.gr, 2);
  minimo((j) => j.formadoClube, r.min_formados_clube ?? 0);
  minimo((j) => j.formadoLocal, r.min_formados_localmente ?? 0);
  minimo((j) => j.nacional, r.min_nacionais_lista ?? 0);
  for (const j of cand) { if (escolha.length >= max) break; pega(j); }
  return { lista: escolha, isentos };
}

/** Avisos de uma convocatória (estrangeiros por jogo). */
export function validarConvocatoria(js: JogadorInscricao[], r: RegrasInscricao, ano: number): string[] {
  const m = maxEstrangeirosJogo(r, ano);
  const n = js.filter((j) => j.estrangeiro).length;
  return m != null && n > m ? [`${n} estrangeiros relacionados (máximo ${m} em ${ano})`] : [];
}

// ---------------------------------------------------------------- lista europeia (Bloco 5.1)

/** Tamanho máximo da lista europeia: 25 − (8 − formados localmente), e −(4 − formados no clube) se faltarem do clube. */
export function limiteListaEuropeia(formadosLocal: number, formadosClube: number, maxLista = REGRAS_INSCRICAO.europa.max_lista): number {
  const E = REGRAS_INSCRICAO.europa;
  const fl = Math.min(formadosLocal, E.min_formados_localmente);
  // Dos 8, pelo menos 4 do próprio clube: sem eles, as vagas de "formado localmente" contam só até 4 + formados do clube.
  const validos = Math.min(fl, E.min_formados_localmente - E.min_formados_clube + Math.min(formadosClube, E.min_formados_clube));
  return maxLista - (E.min_formados_localmente - validos);
}

/** Avisos de uma lista europeia (vazio = válida). */
export function validarListaEuropeia(lista: JogadorInscricao[], maxLista = REGRAS_INSCRICAO.europa.max_lista): string[] {
  const E = REGRAS_INSCRICAO.europa, av: string[] = [];
  const fl = lista.filter((j) => j.formadoLocal).length, fc = lista.filter((j) => j.formadoClube).length;
  const lim = limiteListaEuropeia(fl, fc, maxLista);
  if (lista.length > lim) av.push(`lista europeia com ${lista.length} jogadores; o máximo é ${lim} (${fl} formados localmente, ${fc} no clube)`);
  if (lista.filter((j) => j.gr).length < E.min_guarda_redes) av.push(`menos de ${E.min_guarda_redes} guarda-redes na lista europeia`);
  if (new Set(lista.map((j) => j.id)).size !== lista.length) av.push('jogador repetido na lista europeia');
  return av;
}

/**
 * Lista europeia escolhida pela IA: os melhores (ordem dada) respeitando 2 guarda-redes e o limite pelos formados
 * localmente (os formados entram primeiro até ao mínimo, para não encolher a lista).
 */
export function escolherListaEuropeia(ordenados: JogadorInscricao[], maxLista = REGRAS_INSCRICAO.europa.max_lista): JogadorInscricao[] {
  const E = REGRAS_INSCRICAO.europa;
  const escolha: JogadorInscricao[] = [];
  const tem = new Set<number>();
  const pega = (j: JogadorInscricao) => { if (!tem.has(j.id)) { tem.add(j.id); escolha.push(j); } };
  ordenados.filter((j) => j.gr).slice(0, E.min_guarda_redes).forEach(pega);
  ordenados.filter((j) => j.formadoClube).slice(0, E.min_formados_clube).forEach(pega);
  ordenados.filter((j) => j.formadoLocal).forEach((j) => { if (escolha.filter((x) => x.formadoLocal).length < E.min_formados_localmente) pega(j); });
  const fl = escolha.filter((j) => j.formadoLocal).length, fc = escolha.filter((j) => j.formadoClube).length;
  const lim = limiteListaEuropeia(fl, fc, maxLista);
  for (const j of ordenados) { if (escolha.length >= lim) break; pega(j); }
  return escolha.slice(0, lim);
}

/** Trocas na lista europeia depois da fase de liga: até 3. */
export function trocarListaEuropeia(lista: JogadorInscricao[], sai: number[], entra: JogadorInscricao[], trocasFeitas: number, maxLista = REGRAS_INSCRICAO.europa.max_lista): { lista: JogadorInscricao[]; avisos: string[] } {
  const E = REGRAS_INSCRICAO.europa;
  if (trocasFeitas + entra.length > E.trocas_apos_fase_liga) return { lista, avisos: [`só são permitidas ${E.trocas_apos_fase_liga} trocas depois da fase de liga`] };
  const nova = [...lista.filter((j) => !sai.includes(j.id)), ...entra];
  const av = validarListaEuropeia(nova, maxLista);
  return av.length ? { lista, avisos: av } : { lista: nova, avisos: [] };
}

// Carregamento dos pacotes através de uma DataSource.
import type { IndiceRostosTreinadores } from '../players/rostosTreinadores.ts';
import type { IndiceRostosFm27 } from '../players/rostosFm27.ts';
import type { IndiceAvatares } from '../players/rostosPacote2.ts';
import type { DadosArranque } from '../engine/arranqueReal.ts';
import type { IndiceTitulos } from '../fm27/titulos.ts';
import type { IndiceEdicoes } from '../players/fotosEditadas.ts';
import type { DataSource } from './DataSource.ts';
import type { Clube, Manifest, Pacote, RegrasLiga, RegrasTaca, Origem } from './types.ts';
import { parseCsv } from './csv.ts';
import { definirGeo } from '../viagens/geo.ts';
import { lerSeleccionadoresFm27, lerTreinadoresLivresFm27, type DadosSelecoesFm27 } from '../players/selecoesNacionais.ts';

export interface CompContinental {
  id: string;
  nome: string;
  tipo: 'fase_liga' | 'grupos';
  confederacao: string;
  equipas: number;
  /** Modelo de calendário (calendário único: "ago_mai"). */
  calendario?: string;
  [k: string]: unknown;
}

export interface Vagas {
  /** Ordem de atribuição por confederação (ex.: UCL, UCL_PO, UEL, UEL_PO, UECL). "X_PO" = play-off de acesso a X. */
  ordem_competicoes: Record<string, string[]>;
  /** Por liga de origem (ex.: "ENG1") e competição: vagas pela liga e pela taça. */
  vagas: Record<string, Record<string, { liga?: number; taca?: number }>>;
  especiais: {
    /** Campeões em título: o vencedor de `de` entra em `para`. */
    detentores: { de: string; para: string }[];
    /** Bónus do ranking UEFA: +1 vaga em `para` para as `paises` melhores associações da época anterior. */
    bonus_ranking: { para: string; paises: number } | null;
    /** Perdedores do play-off de acesso `de` entram em `para`. */
    perdedores_po: { de: string; para: string }[];
  };
  primeira_epoca?: { detentores: string; bonus_ranking: { valor: string[]; origem: string } };
}

export interface Continental {
  competicoes: CompContinental[];
  vagas: Vagas;
}


export interface Dados {
  pacotes: Pacote[];
  continental: Continental | null;
  /** Erros de leitura (JSON inválido, ficheiros em falta). */
  erros: string[];
  /** Histórico real (antes do início do jogo), por competição ou prémio: ficheiros `historico/<ID>.csv` dos pacotes
   *  (ex.: ENG1, UCL, premio_melhor_do_mundo). */
  historico: Record<string, Record<string, string>[]>;
  /** Contagens de registos por pacote e origem, para o validate-pack. */
  contagens: Record<string, Record<string, Record<Origem | 'sem_origem', number>>>;
  /** Importação do FM27 (Prompt 13): assinatura dos ficheiros e clubes donos fora do mundo (empréstimos). */
  fm27?: { rostosTreinadores?: IndiceRostosTreinadores | null; staff?: { fichas: string; topo: string } | null; assinatura: string; externos: { id: string; nome: string }[]; edicoes?: IndiceEdicoes | null; selecoes?: DadosSelecoesFm27 | null; rostos?: IndiceRostosFm27 | null; avatares?: IndiceAvatares | null; arranque?: DadosArranque | null; titulos?: IndiceTitulos | null } | null;
}

const ORIGENS: Origem[] = ['real', 'gerado', 'teste', 'manual'];

function json<T>(texto: string | null, onde: string, erros: string[]): T | null {
  if (texto == null) { erros.push(`${onde}: ficheiro em falta`); return null; }
  try { return JSON.parse(texto) as T; } catch (e) { erros.push(`${onde}: JSON inválido (${(e as Error).message})`); return null; }
}

function contar(linhas: Record<string, string>[]) {
  const c: Record<Origem | 'sem_origem', number> = { real: 0, gerado: 0, teste: 0, manual: 0, sem_origem: 0 };
  for (const l of linhas) {
    const o = l.origem as Origem;
    if (ORIGENS.includes(o)) c[o]++; else c.sem_origem++;
  }
  return c;
}

function clubeDeCsv(l: Record<string, string>, pais: string): Clube {
  return {
    id: l.id, nome: l.nome, nome_curto: l.nome_curto || l.nome.slice(0, 3).toUpperCase(),
    pais: l.pais || pais, cidade: l.cidade, cores: [l.cor1 || '#888888', l.cor2 || '#ffffff'],
    reputacao: Number(l.reputacao) || 0, estadio: l.estadio || '', capacidade: Number(l.capacidade) || 0,
    liga: l.liga, rivais: [], origem: (ORIGENS.includes(l.origem as Origem) ? l.origem : 'real') as Origem,
    ...(l.folhas_id ? { folhas_id: l.folhas_id } : {}),
  };
}

export async function carregarDados(ds: DataSource): Promise<Dados> {
  const erros: string[] = [];
  const pacotes: Pacote[] = [];
  const contagens: Dados['contagens'] = {};
  let continental: Continental | null = null;
  const historico: Dados['historico'] = {};
  let fm27: Dados['fm27'] = null;
  // Prompt 32: pontos de referência dos países (data/geo/paises.csv); a tabela de distâncias calcula-se aqui, uma vez.
  const geo = await ds.lerTexto('_geo', 'paises.csv');
  if (geo) definirGeo(parseCsv(geo));

  for (const id of await ds.listarPacotes()) {
    for (const f of await ds.listarFicheiros(id, 'historico')) {
      if (!f.endsWith('.csv')) continue;
      const t = await ds.lerTexto(id, `historico/${f}`);
      if (t) historico[f.replace(/\.csv$/, '')] = parseCsv(t);
    }
    if (id === '_continental') {
      const comps: CompContinental[] = [];
      for (const f of await ds.listarFicheiros(id, 'competicoes')) {
        const c = json<CompContinental>(await ds.lerTexto(id, `competicoes/${f}`), `${id}/competicoes/${f}`, erros);
        if (c) comps.push(c);
      }
      const vagas = json<Vagas>(await ds.lerTexto(id, 'vagas.json'), `${id}/vagas.json`, erros);
      if (vagas) continental = { competicoes: comps, vagas };
      continue;
    }
    if (id === '_fm27') {
      const a = json<{ assinatura: string }>(await ds.lerTexto(id, 'assinatura.json'), `${id}/assinatura.json`, erros);
      const ext = await ds.lerTexto(id, 'externos.csv');
      // Edições do Editor de base de dados (DECISIONS 273; uso pessoal, só no fm27).
      const edTxt = await ds.lerTexto(id, 'edicoes.json');
      // Seleccionadores e treinadores livres (DECISIONS 282; privados, só no fm27).
      const selTxt = await ds.lerTexto(id, 'selecoes.json'), livTxt = await ds.lerTexto(id, 'livres.json');
      let selecoes: DadosSelecoesFm27 | null = null;
      try {
        if (selTxt || livTxt) selecoes = { seleccionadores: selTxt ? lerSeleccionadoresFm27(selTxt) : [], treinadoresLivres: livTxt ? lerTreinadoresLivresFm27(livTxt) : [] };
      } catch (e) { erros.push(`${id}/selecoes.json ou livres.json: ${(e as Error).message}`); }
      // Caras fotográficas do pack FM27 (uso pessoal; src/players/rostosFm27.ts).
      const rosTxt = await ds.lerTexto(id, 'rostos.json');
      // Avatares próprios dos principais jogadores (Prompt 34; privado).
      const avaTxt = await ds.lerTexto(id, 'avatares.json');
      // Rostos parecidos dos treinadores conhecidos (01/01/2027; privado).
      const rtrTxt = await ds.lerTexto(id, 'rostos_treinadores.json');
      // Arranque realista da 1.ª época (relatório do utilizador; privado).
      const arrTxt = await ds.lerTexto(id, 'arranque.json');
      // Títulos reais dos clubes (Prompt 29; privados): fora do mundo e das gravações.
      const titTxt = await ds.lerTexto(id, 'titulos.json');
      // Fichas do staff e treinadores de topo (Prompt 30; privados): lidas só quando o mundo precisa delas.
      const ficTxt = await ds.lerTexto(id, 'staff.csv'), topoTxt = await ds.lerTexto(id, 'staff_topo.csv');
      if (a) fm27 = { rostosTreinadores: rtrTxt ? json<IndiceRostosTreinadores>(rtrTxt, `${id}/rostos_treinadores.json`, erros) : null, staff: ficTxt ? { fichas: ficTxt, topo: topoTxt ?? '' } : null, assinatura: a.assinatura, externos: ext ? parseCsv(ext).map((l) => ({ id: l.id, nome: l.nome })) : [], edicoes: edTxt ? json<IndiceEdicoes>(edTxt, `${id}/edicoes.json`, erros) : null, selecoes, rostos: rosTxt ? json<IndiceRostosFm27>(rosTxt, `${id}/rostos.json`, erros) : null, avatares: avaTxt ? json<IndiceAvatares>(avaTxt, `${id}/avatares.json`, erros) : null, arranque: arrTxt ? json<DadosArranque>(arrTxt, `${id}/arranque.json`, erros) : null, titulos: titTxt ? json<IndiceTitulos>(titTxt, `${id}/titulos.json`, erros) : null };
      continue;
    }
    if (id.startsWith('_')) continue;
    const manifest = json<Manifest>(await ds.lerTexto(id, 'manifest.json'), `${id}/manifest.json`, erros);
    if (!manifest) continue;
    const ligas: RegrasLiga[] = [];
    const tacas: RegrasTaca[] = [];
    for (const f of await ds.listarFicheiros(id, 'competicoes')) {
      const c = json<RegrasLiga | RegrasTaca>(await ds.lerTexto(id, `competicoes/${f}`), `${id}/competicoes/${f}`, erros);
      if (!c) continue;
      if (c.tipo === 'liga') ligas.push(c);
      else if (c.tipo === 'taca') tacas.push(c);
      else erros.push(`${id}/competicoes/${f}: tipo desconhecido`);
    }
    ligas.sort((a, b) => a.nivel - b.nivel);
    contagens[id] = {};
    let clubes: Clube[] = [];
    let jogadores: Record<string, string>[] = [];
    const extra: Record<string, Record<string, string>[]> = {};
    for (const f of ['financas', 'estadios', 'rivalidades', 'donos', 'arquetipos', 'staff', 'treinadores', 'clausulas', 'dividas', 'direccao']) { const t = await ds.lerTexto(id, `${f}.csv`); extra[f] = t ? parseCsv(t) : []; }
    for (const f of ['clubes', 'players', 'treinadores', 'staff', 'donos']) {
      const t = await ds.lerTexto(id, `${f}.csv`);
      const linhas = t ? parseCsv(t) : [];
      contagens[id][f] = contar(linhas);
      if (f === 'clubes') clubes = linhas.map((l) => clubeDeCsv(l, manifest.pais ?? ''));
      if (f === 'players') jogadores = linhas;
    }
    const overrides = json<Record<string, Partial<Clube>>>(await ds.lerTexto(id, 'overrides.json') ?? '{}', `${id}/overrides.json`, erros) ?? {};
    tacas.sort((a, b) => manifest.tacas.indexOf(a.id) - manifest.tacas.indexOf(b.id));
    pacotes.push({ manifest, ligas, tacas, clubes, overrides, jogadores, financas: extra.financas, estadios: extra.estadios, rivalidades: extra.rivalidades, donos: extra.donos, arquetipos: extra.arquetipos, staffCsv: extra.staff, treinadoresCsv: extra.treinadores, clausulas: extra.clausulas, dividas: extra.dividas, direccao: extra.direccao });
  }
  // Mudanças de nome do staff (Editor de base de dados): treinadores principais pelo nome original, staff pelo id fm<uid>.
  for (const [uid, e] of Object.entries(fm27?.edicoes?.staff ?? {})) {
    if (typeof e.nome !== 'string' || !e.nome || e.nome === e.nome_original) continue;
    for (const pk of pacotes) {
      for (const r of pk.treinadoresCsv ?? []) if (e.nome_original && r.nome === e.nome_original) r.nome = e.nome;
      for (const r of pk.staffCsv ?? []) if (r.id === `fm${uid}`) r.nome = e.nome;
    }
  }
  // Jogadores novos do Editor de base de dados (DECISIONS 274), no pacote do clube; não substituem ids existentes.
  for (const n of Object.values(fm27?.edicoes?.novos ?? {})) {
    const pk = pacotes.find((p) => p.manifest.id === n.pacote);
    const id = String(n.linha.id);
    if (!pk) continue;
    pk.jogadores ??= [];
    if (pk.jogadores.some((r) => r.id === id)) continue;
    pk.jogadores.push(Object.fromEntries(Object.entries(n.linha).map(([k, v]) => [k, String(v)])));
  }
  return { pacotes, continental, historico, erros, contagens, fm27 };
}

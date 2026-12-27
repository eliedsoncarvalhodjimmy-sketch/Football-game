// Importador do FM27 (Prompt 13, Bloco 2): CSV dos jogadores + mapa de clubes + clubes reais → ficheiros de pacote
// (packs-fm27/<pacote>/clubes.csv, players.csv, financas.csv, ...). Puro: recebe os textos e devolve os ficheiros e o
// relatório; a CLI (src/cli/fm27-importar.ts) lê e escreve. Nada daqui vai para o repositório (uso pessoal).
import { parseCsv, toCsv } from '../data/csv.ts';
import { converterStaffFm, ficheirosStaff, type RelatorioStaff } from './staff.ts';
import { converterFichasFm, type RelatorioFichas } from './fichasStaff.ts';
import { converterDireccaoFm } from './direccao.ts';
import { lerLivresFm27, jogadorLivre, filtrarStaffLivre, uidsJogadoresLivres, ficheiroLivres, foraNaExtracao, type RetiradosLivres } from './livres.ts';
import type { Pacote } from '../data/types.ts';
import { ATRIBUTOS, OCULTOS, N_ATR } from '../config/atributos.ts';
import { POSICOES } from '../config/papeis.ts';
import { PAIS_FM, PAIS_NOME_PT, PAIS_CIDADE_REGIONAL } from '../config/paisesFm.ts';
import {
  ESPERADO_FM27, SEMANAS_ANO, ESTATUTO_FM, ARQUETIPO_TEXTO, TIPO_DONO_TEXTO, MAPA_ATRIBUTOS, MAPA_OCULTOS,
} from '../config/fm27.ts';
import { converterJogadorFm, ovrFm, potencialDePa, colunasSemCorrespondencia } from './jogador.ts';
import { coresDeTexto } from '../data/escudos.ts';

/** Correspondências aprovadas mas por confirmar (respostas à PARAGEM 0). */

/** Colunas do players.csv do overlay: as do jogo + as do contrato e da origem FM27. */
export const CABECALHO_FM = [
  'id', 'nome', 'data_nascimento', 'pais_formacao', 'clube', 'posicao', 'secundarias', 'pe', 'potencial',
  ...ATRIBUTOS.map((a) => a.id), ...OCULTOS.map((o) => o.id), 'pe_esquerdo', 'pe_direito',
  'equipa', 'emprestado_de', 'salario', 'contrato_inicio', 'contrato_fim', 'estatuto', 'estatuto_fm', 'valor', 'marcas', 'fm_uid', 'origem', 'pais2',
];
const CAB_CLUBES = ['id', 'nome', 'nome_curto', 'cidade', 'pais', 'cor1', 'cor2', 'reputacao', 'estadio', 'capacidade', 'liga', 'origem', 'folhas_id', 'fm27'];

export interface Ficheiros { [caminho: string]: string }

export interface RelatorioImportacao {
  assinatura: string;
  data: string;
  leitura: Record<string, number>;
  avisos: string[];
  clubes: { reais: number; porLiga: Record<string, number>; gerados: Record<string, number>; semFm: string[]; porConfirmar: string[]; ignoradosFm: string[] };
  jogadores: { importados: number; principal: number; secundarios: number; ignorados: number; porConfirmarNac: number; estimados: { salario: number; valor: number; contrato: number }; semPosicao: number };
  emprestimos: { total: number; donoNoJogo: number; donoExterno: number; externosCriados: number; naPrincipal: number; nosSecundarios: number };
  rivais: { ligados: number; semClube: number; foraDoJogo: number };
  staff?: RelatorioStaff;
  direccao?: { presidentes: number; dds: number; ddTecnico: number };
  fichas?: RelatorioFichas;
  /** Livres retirados da camada de jogo, por tipo, e tamanho da lista própria (só consulta e mercado de livres). */
  livres: { retirados: RetiradosLivres; lista: RetiradosLivres; foraNaExtracao?: RetiradosLivres };
}

/** Nacionalidade basca: a extração do FM27 traz-na sem nome (só o número). Marca os elegíveis (config/politicaClube.ts). */
const BASCO_FM = /(^|[;,\s])id 200($|[;,\s])/;
const PES = ['direito', 'esquerdo', 'ambos'];
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Assinatura (FNV-1a 64 bits, em hex) dos três ficheiros: identifica a versão dos dados num save. */
/** Jogador novo do Editor de base de dados (DECISIONS 274): linha de players.csv a partir das colunas do FM27, sem empréstimo. */
export function linhaJogadorNovoFm(r: Record<string, string>, clube: string, paisClube: string): Record<string, string | number> | null {
  const j = converterJogadorFm(r);
  if (!j) return null;
  const marcas = ['editor_novo'];
  let pais = PAIS_FM[r.nacionalidade?.trim() ?? ''];
  if (!pais) { pais = paisClube; marcas.push('nacionalidade_por_confirmar'); }
  const sal = num(r.salario_semanal);
  if (!sal) marcas.push('salario_estimado');
  const valor = (r.valor_transferencia ?? '').trim();
  if (!valor) marcas.push('valor_estimado');
  const v: (string | number)[] = [
    `fm${r.fm_uid}`, r.nome, r.data_nascimento, pais, clube, j.posNat, j.secundarias.join(';'), PES[j.pe], potencialDePa(j.pa, ovrFm(j)),
    ...Array.from(j.atr.subarray(0, N_ATR)), ...Array.from(j.ocu), j.peEsq, j.peDir,
    r.equipa === 'principal' ? 'principal' : 'secundaria', '', sal ? Math.round(sal * SEMANAS_ANO) : '', r.contrato_inicio ?? '', r.contrato_fim ?? '',
    ESTATUTO_FM[r.estatuto_plantel] ?? 'suplente', r.estatuto_plantel ?? '', valor ? Math.round(num(valor)) : '', marcas.join(';'), r.fm_uid, 'editor',
  ];
  return Object.fromEntries(CABECALHO_FM.map((k, i) => [k, v[i]]));
}

export function assinatura(textos: string[]): string {
  let h1 = 0x811c9dc5 >>> 0, h2 = 0x01000193 >>> 0;
  for (const t of textos) for (let i = 0; i < t.length; i++) {
    const c = t.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x01000193 ^ 0x5bd1e995) >>> 0;
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}

const cores = coresDeTexto; // Prompt 15: sem cor conhecida, azul-escuro e branco (ESCUDOS.padrao)

function paisRegional(cidade: string): string | null {
  const m = cidade.match(/\(([^)]+)\)\s*$/);
  if (m) return PAIS_NOME_PT[m[1].trim()] ?? null;
  return PAIS_CIDADE_REGIONAL[cidade.trim()] ?? null;
}

function curto(nome: string, usados: Set<string>): string {
  const pal = norm(nome).split(' ').filter((p) => p.length > 2 && !['club', 'clube', 'futebol', 'football', 'fc', 'sport', 'sporting'].includes(p));
  const base = (pal[0] ?? norm(nome).replace(/ /g, '')).toUpperCase();
  const cands = [base.slice(0, 3), (pal.length > 1 ? base[0] + pal[1].slice(0, 2).toUpperCase() : base.slice(0, 2) + base.slice(-1)), base.slice(0, 2) + (base[3] ?? 'X')];
  for (const c of cands) if (c.length === 3 && !usados.has(c)) { usados.add(c); return c; }
  for (let k = 1; ; k++) { const c = base.slice(0, 2) + k; if (!usados.has(c)) { usados.add(c); return c; } }
}

const num = (s: string | undefined) => { const v = Number((s ?? '').replace(/[^0-9.\-]/g, '')); return Number.isFinite(v) ? v : 0; };

/**
 * Converte os três ficheiros do FM27 nos ficheiros do overlay. `pacotes` são os pacotes base (packs/), para as ligas e o
 * tamanho de cada uma. Devolve os ficheiros (caminho relativo ao overlay) e o relatório.
 */
export function importarFm27(txtJogadores: string, txtMapa: string, txtClubes: string, pacotes: Pacote[], dataInicio: string, porConfirmarLista: [string, string][] = [], txtStaff = '', txtLivres = ''): { ficheiros: Ficheiros; relatorio: RelatorioImportacao } {
  const limpar = (t: string) => t.replace(/^﻿/, '');
  const linhas = parseCsv(limpar(txtJogadores));
  const mapa = parseCsv(limpar(txtMapa));
  const reais = parseCsv(limpar(txtClubes));
  const avisos: string[] = [];
  const ficheiros: Ficheiros = {};
  const listaLivres = lerLivresFm27(txtLivres);
  const jogLivres = uidsJogadoresLivres(listaLivres);
  const retirados: RetiradosLivres = { jogadores: 0, treinadores: 0, staff: 0 };
  const cab = limpar(txtJogadores).split(/\r?\n/, 1)[0].split(',');

  // ---- Validação da leitura (números do enunciado).
  const leitura: Record<string, number> = {
    jogadores: linhas.length, colunas: cab.length,
    ligas: new Set(linhas.map((r) => r.liga_futceo)).size, clubes: new Set(linhas.map((r) => `${r.liga_futceo}|${r.clube}`)).size,
    principal: linhas.filter((r) => r.equipa === 'principal').length,
    secundarios: linhas.filter((r) => r.equipa.startsWith('secundária')).length,
    emprestimos: linhas.filter((r) => r.emprestado === 'true').length,
  };
  for (const [k, v] of Object.entries(ESPERADO_FM27)) if (leitura[k] !== v) avisos.push(`leitura: ${k} = ${leitura[k]} (esperado ${v})`);
  const uids = new Set(linhas.map((r) => r.fm_uid));
  if (uids.size !== linhas.length) avisos.push(`fm_uid repetidos: ${linhas.length - uids.size}`);
  const falta = colunasSemCorrespondencia(cab);
  if (falta.length) avisos.push(`colunas sem correspondência: ${falta.join(', ')}`);
  for (const c of [...Object.keys(MAPA_ATRIBUTOS), ...Object.keys(MAPA_OCULTOS)]) if (!cab.includes(c)) avisos.push(`coluna em falta no CSV: ${c}`);

  // ---- Ligas do jogo → pacote e tamanho.
  const ligaPacote = new Map<string, { pacote: Pacote; equipas: number; ordem: number }>();
  for (const pk of pacotes) {
    if (!pk.manifest.activo || pk.manifest.id.startsWith('_')) continue;
    pk.manifest.piramide.forEach((id, k) => { const l = pk.ligas.find((x) => x.id === id); if (l) ligaPacote.set(id, { pacote: pk, equipas: l.formato.equipas, ordem: k }); });
  }

  // ---- Clubes reais: por pacote, pela ordem da pirâmide e, em cada liga, por reputação (como os gerados).
  const porId = new Map<string, string>(); // chave liga|nome → id do jogo
  const porNome = new Map<string, string[]>(); // nome normalizado → ids
  const ligaDe = new Map<string, string>(); // id → liga
  const clubesPorPacote = new Map<string, Record<string, string>[]>();
  const porLiga: Record<string, number> = {}, gerados: Record<string, number> = {};
  const curtos = new Map<string, Set<string>>();
  const coresFalta: string[] = [];
  for (const pk of pacotes) {
    if (!pk.manifest.activo || pk.manifest.id.startsWith('_')) continue;
    const m = pk.manifest;
    let seq = 0;
    const out: Record<string, string>[] = [];
    const usados = curtos.get(m.pais ?? m.id) ?? new Set<string>();
    curtos.set(m.pais ?? m.id, usados);
    for (const liga of m.piramide) {
      const lp = ligaPacote.get(liga)!;
      const daLiga = reais.filter((r) => r.id_liga === liga).sort((a, b) => num(b.reputacao_1a100) - num(a.reputacao_1a100) || a.nome.localeCompare(b.nome));
      if (daLiga.length > lp.equipas) avisos.push(`${liga}: ${daLiga.length} clubes reais para ${lp.equipas} lugares (ficam os de maior reputação)`);
      porLiga[liga] = Math.min(daLiga.length, lp.equipas);
      if (daLiga.length < lp.equipas) gerados[liga] = lp.equipas - daLiga.length;
      for (const r of daLiga.slice(0, lp.equipas)) {
        const id = `${m.id}_${String(++seq).padStart(3, '0')}`;
        const pais = m.quotas_paises ? paisRegional(r.cidade) : m.pais;
        if (!pais) avisos.push(`${r.nome} (${liga}): país não reconhecido pela cidade "${r.cidade}" (fica o do pacote)`);
        const [c1, c2, falta] = cores(r.cores);
        if (falta) coresFalta.push(`${r.nome}: "${r.cores}"`);
        out.push({
          id, nome: r.nome, nome_curto: curto(r.nome, usados), cidade: r.cidade.replace(/\s*\([^)]*\)\s*$/, ''), pais: pais ?? (m.pais ?? ''),
          cor1: c1, cor2: c2, reputacao: String(Math.round(num(r.reputacao_1a100))), estadio: r.estadio_nome, capacidade: String(Math.round(num(r.estadio_capacidade))),
          liga, origem: 'real', folhas_id: r.id_clube_folhas, fm27: r.clube_fm27 ?? '',
        });
        porId.set(`${liga}|${r.nome}`, id);
        ligaDe.set(id, liga);
        const k = norm(r.nome);
        porNome.set(k, [...(porNome.get(k) ?? []), id]);
      }
    }
    clubesPorPacote.set(m.id, out);
  }
  if (coresFalta.length) avisos.push(`cores por confirmar ou desconhecidas em ${coresFalta.length} clubes (ficam azul-escuro e branco)`);

  // ---- Finanças, donos, arquétipos e rivalidades por pacote.
  const reaisPorId = new Map<string, Record<string, string>>();
  for (const r of reais) { const id = porId.get(`${r.id_liga}|${r.nome}`); if (id) reaisPorId.set(id, r); }
  let rivLig = 0, rivSem = 0, rivFora = 0;
  const pares = new Set<string>(); // cada rivalidade uma vez, mesmo que só um dos lados a liste

  for (const [pid, clubes] of clubesPorPacote) {
    const fin: (string | number)[][] = [], donos: (string | number)[][] = [], arq: (string | number)[][] = [], riv: (string | number)[][] = [];
    for (const c of clubes) {
      const r = reaisPorId.get(c.id)!;
      const patro = num((r.patrocinio_contrato ?? '').split('|')[0]);
      fin.push([c.id, c.nome, num(r.caixa_inicial_eur), num(r.divida_inicial_eur), '', Math.round(num(r.base_adeptos) / 1000), '', c.capacidade, patro || '',
        num(r.estadio_nivel_1a10) || '', num(r.ct_nivel_1a10) || '', num(r.academia_nivel_1a10) || '', '', num(r.recrutamento_nivel_1a10) || '', 'real', num(r.orcamento_salarios_eur) || '']);
      const tipo = TIPO_DONO_TEXTO[r.tipo_dono?.trim() ?? ''];
      if (tipo) donos.push([`${c.id}_d`, r.dono || c.nome, tipo, c.id, 'real']);
      const a = ARQUETIPO_TEXTO[(r.arquetipo ?? '').split(' e ')[0].trim()];
      if (a) arq.push([c.id, a, 'real']);
      for (const bruto of (r.rivais ?? '').split(';').map((x) => x.trim()).filter(Boolean)) {
        // Marcados "(fora do jogo)" nas folhas: rival real que não está no mundo; não se liga.
        if (/\(fora do jogo\)/i.test(bruto)) { rivFora++; continue; }
        // Primeiro o nome completo (o parêntese pode fazer parte do nome: "Estudiantes (LP)"), depois sem ele.
        const nome = bruto.replace(/\(.*\)/, '').trim();
        if (!nome) continue;
        let ids = porNome.get(norm(bruto)) ?? [];
        if (!ids.length) ids = porNome.get(norm(nome)) ?? [];
        // Homónimos noutros países (Liverpool, Racing, Fortaleza): o da mesma liga e, depois, o do mesmo país.
        if (ids.length > 1) {
          const liga = ids.filter((i) => ligaDe.get(i) === c.liga);
          ids = liga.length ? liga : ids.filter((i) => i.split('_')[0] === c.id.split('_')[0]);
        }
        // Só rivais dentro do mundo e sem ambiguidade; cada par uma vez.
        if (ids.length === 1 && ids[0] !== c.id) {
          const [a, b] = c.id < ids[0] ? [c.id, ids[0]] : [ids[0], c.id];
          if (!pares.has(`${a}|${b}`)) { pares.add(`${a}|${b}`); riv.push([a, b, 2, 'real']); }
          rivLig++;
        } else rivSem++;
      }
    }
    ficheiros[`${pid}/clubes.csv`] = toCsv(CAB_CLUBES, clubes.map((c) => CAB_CLUBES.map((h) => c[h] ?? '')));
    ficheiros[`${pid}/financas.csv`] = toCsv(['clube', 'nome', 'caixa', 'divida_banco', 'divida_dono', 'adeptos', 'fidelidade', 'capacidade', 'patrocinio', 'infra_estadio', 'infra_treino', 'infra_academia', 'infra_medico', 'infra_recrutamento', 'origem', 'orcamento_salarios_folha'], fin);
    ficheiros[`${pid}/donos.csv`] = toCsv(['id', 'nome', 'tipo', 'clube', 'origem'], donos);
    ficheiros[`${pid}/arquetipos.csv`] = toCsv(['clube', 'arquetipo', 'origem'], arq);
    ficheiros[`${pid}/rivalidades.csv`] = toCsv(['clube_a', 'clube_b', 'intensidade', 'origem'], riv);
  }

  // ---- Clubes do FM27 → clubes do jogo (pelo mapa: liga + nome; nunca pelos ids das folhas).
  const fmParaJogo = new Map<string, string>(); // liga|clube_fm27 → id
  const fmNome = new Map<string, string>(); // clube_fm27 → id (para os donos)
  const ignoradosFm: string[] = [], semFm: string[] = [], porConfirmar: string[] = [];
  for (const m of mapa) {
    if (m.estado.startsWith('clube FM27 SEM')) { ignoradosFm.push(`${m.liga} ${m.clube_fm27}`); continue; }
    if (m.estado.startsWith('SEM clube')) { semFm.push(`${m.liga} ${m.nome_no_jogo}`); continue; }
    if (!m.clube_fm27 || !m.nome_no_jogo) continue;
    const id = porId.get(`${m.liga}|${m.nome_no_jogo}`);
    if (!id) { avisos.push(`mapa: ${m.liga} "${m.nome_no_jogo}" não existe nos clubes reais`); continue; }
    fmParaJogo.set(`${m.liga}|${m.clube_fm27}`, id);
    fmNome.set(m.clube_fm27, id);
    if (porConfirmarLista.some(([l, n]) => l === m.liga && n === m.nome_no_jogo)) porConfirmar.push(`${m.liga} ${m.nome_no_jogo} ← FM27 "${m.clube_fm27}"`);
  }

  // ---- Jogadores.
  const externos = new Map<string, string>(); // nome FM → id externo
  const porPacoteJog = new Map<string, (string | number)[][]>();
  const pacoteDoClube = new Map<string, string>();
  for (const [pid, cs] of clubesPorPacote) for (const c of cs) pacoteDoClube.set(c.id, pid);
  const paisDoClube = new Map<string, string>();
  for (const cs of clubesPorPacote.values()) for (const c of cs) paisDoClube.set(c.id, c.pais);
  const est = { salario: 0, valor: 0, contrato: 0 };
  const emp = { total: 0, donoNoJogo: 0, donoExterno: 0, externosCriados: 0, naPrincipal: 0, nosSecundarios: 0 };
  let importados = 0, principal = 0, secundarios = 0, ignorados = 0, porConfirmarNac = 0, semPosicao = 0;
  for (const r of linhas) {
    if (jogadorLivre(r, jogLivres)) { retirados.jogadores++; continue; }
    const clube = fmParaJogo.get(`${r.liga_futceo}|${r.clube}`);
    if (!clube) { ignorados++; continue; }
    const j = converterJogadorFm(r);
    if (!j) { semPosicao++; continue; }
    const marcas: string[] = [];
    let pais = PAIS_FM[r.nacionalidade?.trim() ?? ''];
    if (!pais) { pais = paisDoClube.get(clube)!; marcas.push('nacionalidade_por_confirmar'); porConfirmarNac++; }
    const ovr = ovrFm(j);
    const sal = num(r.salario_semanal);
    if (!sal) { marcas.push('salario_estimado'); est.salario++; }
    const valor = (r.valor_transferencia ?? '').trim();
    if (!valor) { marcas.push('valor_estimado'); est.valor++; }
    if (!r.contrato_fim) { marcas.push('contrato_estimado'); est.contrato++; }
    let dono = '';
    const equipa = r.equipa === 'principal' ? 'principal' : 'secundaria';
    if (r.emprestado === 'true') {
      emp.total++;
      if (equipa === 'principal') emp.naPrincipal++; else emp.nosSecundarios++;
      dono = fmNome.get(r.clube_dono) ?? '';
      if (dono === clube) dono = '';
      else if (dono) emp.donoNoJogo++;
      else {
        emp.donoExterno++;
        if (!externos.has(r.clube_dono)) externos.set(r.clube_dono, `ext_${String(externos.size + 1).padStart(4, '0')}`);
        dono = externos.get(r.clube_dono)!;
      }
    }
    if (BASCO_FM.test(r.outras_nacionalidades ?? '')) marcas.push('basco');
    const linha: (string | number)[] = [
      `fm${r.fm_uid}`, r.nome, r.data_nascimento, pais, clube, j.posNat, j.secundarias.join(';'), PES[j.pe], potencialDePa(j.pa, ovr),
      ...Array.from(j.atr.subarray(0, N_ATR)), ...Array.from(j.ocu), j.peEsq, j.peDir,
      equipa, dono, sal ? Math.round(sal * SEMANAS_ANO) : '', r.contrato_inicio ?? '', r.contrato_fim ?? '', ESTATUTO_FM[r.estatuto_plantel] ?? 'suplente', r.estatuto_plantel ?? '',
      valor ? Math.round(num(valor)) : '', marcas.join(';'), r.fm_uid, 'real',
      // Outras nacionalidades (18/12/2026): contam na inscrição (dupla nacionalidade comunitária).
      (r.outras_nacionalidades ?? '').split(/[;,]/).map((x) => PAIS_FM[x.trim()]).filter((x) => x && x !== pais).join(';'),
    ];
    const pid = pacoteDoClube.get(clube)!;
    porPacoteJog.set(pid, [...(porPacoteJog.get(pid) ?? []), linha]);
    importados++;
    if (equipa === 'principal') principal++; else secundarios++;
  }
  emp.externosCriados = externos.size;
  for (const [pid] of clubesPorPacote) ficheiros[`${pid}/players.csv`] = toCsv(CABECALHO_FM, porPacoteJog.get(pid) ?? []);
  ficheiros['_fm27/externos.csv'] = toCsv(['id', 'nome'], [...externos].map(([n, id]) => [id, n]));
  if (POSICOES.length !== 12) avisos.push('posições do jogo mudaram');

  // Staff real (DECISIONS 263): staff.csv e treinadores.csv por pacote.
  let staff: RelatorioStaff | undefined;
  let fichas: RelatorioFichas | undefined;
  let direccao: ReturnType<typeof converterDireccaoFm>['relatorio'] | undefined;
  if (txtStaff) {
    const fs = filtrarStaffLivre(txtStaff, listaLivres);
    retirados.treinadores = fs.retirados.treinadores; retirados.staff = fs.retirados.staff;
    const txtStaffJogo = fs.txt;
    const idPorFolhas = new Map<string, string>(), pacoteDe = new Map<string, string>();
    for (const [pid, cs] of clubesPorPacote) for (const c of cs) { pacoteDe.set(c.id, pid); if (c.folhas_id) idPorFolhas.set(c.folhas_id, c.id); }
    const conv = converterStaffFm(txtStaffJogo, idPorFolhas, pacoteDe);
    Object.assign(ficheiros, ficheirosStaff(conv));
    staff = conv.relatorio;
    // Prompt 16: presidente e director desportivo reais (direccao.csv).
    const presFolhas = new Map(reais.filter((r) => r.presidente_fm27).map((r) => [r.id_clube_folhas, r.presidente_fm27.trim()]));
    const dir = converterDireccaoFm(txtStaffJogo, idPorFolhas, pacoteDe, presFolhas);
    Object.assign(ficheiros, dir.ficheiros);
    direccao = dir.relatorio;
    // Prompt 30: todas as funções técnicas, com os 22 atributos (inclui quem não tem equipa no save).
    const fic = converterFichasFm(txtStaff, idPorFolhas, pacoteDe);
    ficheiros['_fm27/staff.csv'] = fic.csv;
    fichas = fic.relatorio;
  }

  const ass = assinatura(txtStaff ? [txtJogadores, txtMapa, txtClubes, txtStaff] : [txtJogadores, txtMapa, txtClubes]);
  const relatorio: RelatorioImportacao = {
    assinatura: ass, data: dataInicio, leitura, avisos,
    clubes: { reais: [...clubesPorPacote.values()].reduce((s, c) => s + c.length, 0), porLiga, gerados, semFm, porConfirmar, ignoradosFm },
    jogadores: { importados, principal, secundarios, ignorados, porConfirmarNac, estimados: est, semPosicao },
    emprestimos: emp,
    rivais: { ligados: rivLig, semClube: rivSem, foraDoJogo: rivFora },
    ...(staff ? { staff } : {}),
    ...(direccao ? { direccao } : {}),
    ...(fichas ? { fichas } : {}),
    livres: { retirados, lista: { jogadores: listaLivres.jogadores.length, treinadores: listaLivres.treinadores.length, staff: listaLivres.staff.length }, ...(foraNaExtracao(listaLivres) ? { foraNaExtracao: foraNaExtracao(listaLivres) } : {}) },
  };
  if (txtLivres) ficheiros['_fm27/livres.json'] = ficheiroLivres(listaLivres);
  ficheiros['_fm27/assinatura.json'] = JSON.stringify({ fonte: 'fm27', assinatura: ass, jogadores: importados, clubes: relatorio.clubes.reais }, null, 2);
  ficheiros['_fm27/relatorio.json'] = JSON.stringify(relatorio, null, 2);
  return { ficheiros, relatorio };
}

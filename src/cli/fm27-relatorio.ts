// Prompt 13, PARAGEM 2: relatório da importação do FM27 (plantéis, academia, empréstimos, totais e benchmark).
// Uso: FUTCEO_FONTE=fm27 npx tsx src/cli/fm27-relatorio.ts [--semanas 52]
// Privado (gitignored): docs/relatorios/privado/bloco2_importacao.md (clubes, jogadores, listas).
// Público: secção "Bloco 2" de docs/relatorios/dados_fm27.md (só totais, sem nomes).
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { LocalFileSource } from '../data/LocalFileSource.ts';
import { carregarDados } from '../data/load.ts';
import { fontePacotes, temImportacaoFm27, RAIZ_REPO } from '../data/fonteNode.ts';
import { construirMundo, diaInicioMundo, type World } from '../engine/world.ts';
import { Simulador } from '../engine/simulador.ts';
import { serializarHistorico } from '../storage/serializar.ts';
import { verificarIntegridade, verificarVagas } from '../engine/verificacoes.ts';
import { DATA_SOURCE, FICHEIROS_FM27, PLANTEL_FM, ACADEMIA_FM } from '../config/fm27.ts';
import { POSICOES } from '../config/papeis.ts';
import { ESTATUTOS } from '../config/contratosJogador.ts';
import { MARCA_FM } from '../players/store.ts';
import { ESC } from '../academia/academia.ts';
import type { RelatorioImportacao } from '../fm27/importador.ts';
import { args } from './args.ts';

if (DATA_SOURCE !== 'fm27' || !temImportacaoFm27()) { console.error('Precisa do modo fm27 e da importação (npm run fm27:importar).'); process.exit(1); }
const a = args();
const SEMANAS = Number(a.semanas ?? 52);
const rel = JSON.parse(readFileSync(join(RAIZ_REPO, FICHEIROS_FM27.overlay, FICHEIROS_FM27.meta, 'relatorio.json'), 'utf8')) as RelatorioImportacao;
const mb = (b: number) => (b / 1024 / 1024).toFixed(1).replace('.', ',');
const n = (x: number) => x.toLocaleString('pt-PT');
const pct = (x: number) => `${(100 * x).toFixed(1).replace('.', ',')} %`;
const M = (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(1).replace('.', ',')} M€` : `${Math.round(v / 1e3)} k€`);

// ---- Mundo FM27: carregamento e construção.
const heap0 = process.memoryUsage().heapUsed;
const t0 = performance.now();
const dados = await carregarDados(fontePacotes());
const t1 = performance.now();
const w = construirMundo(dados, { semente: 2026, modo: 'teste' });
const t2 = performance.now();
const heapMundo = process.memoryUsage().heapUsed - heap0;
const st = w.jogadores!, ac = w.academia!, fm = w.fm27!, mk = w.mercado!;
const dia = diaInicioMundo();
const snapshot = st.exportar();
const snapGz = gzipSync(snapshot).length;

// ---- Mundo gerado (só clubes), para as diferenças.
const base = await carregarDados(new LocalFileSource(join(RAIZ_REPO, 'packs')));
const wg = construirMundo(base, { semente: 2026, modo: 'teste', jogadores: false });

// ---- Contagens.
const activos = w.clubes.map((_, c) => c).filter((c) => w.liga[c] >= 0);
const comDados = activos.filter((c) => fm.comDados[c]);
const semDados = activos.filter((c) => !fm.comDados[c]);
const conta = (f: (j: number) => boolean) => { let k = 0; for (let j = 0; j < st.n; j++) if (f(j)) k++; return k; };
const real = (j: number) => st.origem[j] === 1;
const gerado = (j: number) => !!(st.marcaFm[j] & MARCA_FM.gerado);
const tot = {
  principalReal: activos.reduce((s, c) => s + w.plantel[c].filter(real).length, 0),
  principalGerado: activos.reduce((s, c) => s + w.plantel[c].filter((j) => !real(j)).length, 0),
  sub18Real: ac.sub18.reduce((s, L) => s + L.filter(real).length, 0), sub18Ger: ac.sub18.reduce((s, L) => s + L.filter((j) => !real(j)).length, 0),
  sub21Real: ac.sub21.reduce((s, L) => s + L.filter(real).length, 0), sub21Ger: ac.sub21.reduce((s, L) => s + L.filter((j) => !real(j)).length, 0),
  reserva: ac.reserva.reduce((s, L) => s + L.length, 0),
  geradosFm: conta(gerado),
};
const totalJog = st.n;

// ---- Clubes para o relatório privado: grande, médio, pequeno, poucos e muitos juniores reais.
const reaisJun = (c: number) => [...ac.sub18[c], ...ac.sub21[c], ...ac.reserva[c]].filter(real).length;
const porRep = [...comDados].sort((x, y) => w.reputacao[y] - w.reputacao[x]);
const grande = porRep[0], medio = porRep[Math.floor(porRep.length / 2)], pequeno = porRep[porRep.length - 1];
const porJun = [...comDados].filter((c) => ![grande, medio, pequeno].includes(c)).sort((x, y) => reaisJun(x) - reaisJun(y));
const poucos = porJun[0], muitos = porJun[porJun.length - 1];

const idade = (j: number) => Math.floor(st.idade(j, dia));
const linhaJ = (j: number) => {
  const em = mk.contratos.emprestimo.get(j);
  const marcas = Object.entries(MARCA_FM).filter(([, b]) => st.marcaFm[j] & b).map(([k]) => k.replace(/_/g, ' '));
  const fim = st.fimContrato[j] ? new Date(st.fimContrato[j] * 86400000).toISOString().slice(0, 10) : '—';
  return `| ${st.nomes[j]} | ${POSICOES[st.posNat[j]]} | ${idade(j)} | ${st.ovrNat(j)} | ${st.pot[j]} | ${st.salario[j] ? M(st.salario[j]) : '—'} | ${fim} | ${ESTATUTOS[mk.contratos.estatuto[j]] ?? ''} | ${em ? `de ${w.clubes[em.dono].nome}` : ''} | ${st.origem[j] === 1 ? 'FM27' : 'gerado'}${marcas.length ? ` (${marcas.join(', ')})` : ''} |`;
};
const tabela = (js: number[]) => ['| Jogador | Pos | Idade | OVR | Pot | Salário/ano | Contrato até | Estatuto | Empréstimo | Origem |', '|---|---|---:|---:|---:|---:|---|---|---|---|', ...[...js].sort((x, y) => st.ovrNat(y) - st.ovrNat(x)).map(linhaJ)];

const P: string[] = [];
const p = (...s: string[]) => P.push(...(s.length ? s : ['']));
p('# Prompt 13 — PARAGEM 2: importação do FM27 (PRIVADO)', '');
p(`> Uso pessoal: listas de clubes e jogadores do FM27. Fora do repositório. Assinatura dos ficheiros: \`${rel.assinatura}\`.`, '');
p('## Correspondências por confirmar', '');
for (const x of rel.clubes.porConfirmar) p(`- ${x}`);
p('', `Clubes do jogo sem clube no FM27 (ficam reais, com jogadores gerados): ${rel.clubes.semFm.join('; ')}.`, '');
p(`Clubes do FM27 sem clube no jogo (ignorados, ${rel.jogadores.ignorados} jogadores): ${rel.clubes.ignoradosFm.join('; ')}.`, '');
p('## Plantel principal: clubes ajustados (2.2)', '');
p(`Menos de ${PLANTEL_FM.minimo}: completados com os melhores secundários de ${PLANTEL_FM.idade_completar}+. Mais de ${PLANTEL_FM.maximo}: os de ${PLANTEL_FM.idade_descer} ou menos com menor pontuação descem ao sub-21; os restantes ficam listados (excedentes).`, '');
p('| Clube | Liga | Antes | Completados | Desceram ao sub-21 | Excedentes listados | Depois |', '|---|---|---:|---:|---:|---:|---:|');
for (const x of [...fm.ajustes].sort((x, y) => y.antes - x.antes)) p(`| ${w.clubes[x.clube].nome} | ${w.clubes[x.clube].liga} | ${x.antes} | ${x.completados} | ${x.desceram} | ${x.excedentes} | ${w.plantel[x.clube].length} |`);
p('', '## Cinco clubes completos', '');
for (const [rot, c] of [['Grande', grande], ['Médio', medio], ['Pequeno', pequeno], ['Poucos juniores reais', poucos], ['Muitos juniores reais', muitos]] as [string, number][]) {
  p(`### ${rot}: ${w.clubes[c].nome} (${w.clubes[c].liga}, reputação ${Math.round(w.reputacao[c])})`, '');
  p(`Plantel ${w.plantel[c].length} · Sub-21 ${ac.sub21[c].length} (${ac.sub21[c].filter(gerado).length} gerados) · Sub-18 ${ac.sub18[c].length} (${ac.sub18[c].filter(gerado).length} gerados) · Reserva ${ac.reserva[c].length} · juniores reais ${reaisJun(c)}`, '');
  for (const [nome, js] of [['Equipa principal', w.plantel[c]], ['Sub-21', ac.sub21[c]], ['Sub-18', ac.sub18[c]], ['Reserva', ac.reserva[c]]] as [string, number[]][]) {
    if (!js.length) continue;
    p(`**${nome}**`, '', ...tabela(js), '');
  }
}
p('## Empréstimos com dono fora do mundo (donos externos criados)', '');
const ext = new Map<number, number>();
for (const [, em] of mk.contratos.emprestimo) if (w.liga[em.dono] < 0) ext.set(em.dono, (ext.get(em.dono) ?? 0) + 1);
p([...ext].sort((x, y) => y[1] - x[1]).map(([c, k]) => `${w.clubes[c].nome} (${k})`).join('; '), '');
const dirP = join(RAIZ_REPO, 'docs/relatorios/privado');
mkdirSync(dirP, { recursive: true });
writeFileSync(join(dirP, 'bloco2_importacao.md'), P.join('\n') + '\n');

const emprestimosInicio = mk.contratos.emprestimo.size;
const duplicadosInicio = duplicados(w);
// ---- Benchmark: uma época (semanas) a partir do início.
const sim = new Simulador(w, true);
const semanas: number[] = [];
for (let s = 0; s < SEMANAS; s++) { const ts = performance.now(); sim.simularSemana(); semanas.push(performance.now() - ts); }
const ord = [...semanas].sort((x, y) => x - y);
const media = semanas.reduce((s, x) => s + x, 0) / semanas.length;
const problemas = verificarIntegridade(w).length + verificarVagas(w).length;
const histGz = sim.historico.length ? gzipSync(serializarHistorico(sim.historico.slice(-1))).length : 0;
const snapGz2 = gzipSync(st.exportar()).length;
const heapFim = process.memoryUsage().heapUsed;

// ---- Público: só totais.
const L: string[] = [];
const q = (...s: string[]) => L.push(...(s.length ? s : ['']));
q('## Bloco 2 — importação e plantéis', '');
q(`Gerado por \`src/cli/fm27-relatorio.ts\`. As listas (clubes ajustados, cinco clubes completos, donos externos) estão no relatório privado.`, '');
q('### Leitura do CSV', '');
q('| Medida | Lido | Esperado |', '|---|---:|---:|');
const esp: Record<string, number> = { jogadores: 46297, colunas: 76, ligas: 46, clubes: 818, principal: 21425, secundarios: 24872, emprestimos: 2614 };
for (const [k, v] of Object.entries(rel.leitura)) q(`| ${k} | ${n(v)} | ${esp[k] !== undefined ? n(esp[k]) : '—'} |`);
q('', `Avisos: ${rel.avisos.length ? rel.avisos.join('; ') : 'nenhum'}.`, '');
q('### Clubes', '');
const gerLigas = Object.entries(rel.clubes.gerados).map(([l, k]) => `${l} ${k}`).join(', ') || 'nenhum';
q(`- ${n(activos.length)} clubes nas ligas (antes 872; BEL1 18, BEL2 12, FRA3 18, TUR1 18): ${n(rel.clubes.reais)} reais das folhas e ${activos.length - rel.clubes.reais} gerados (${gerLigas}).`);
q(`- Com jogadores do FM27: ${n(comDados.length)}. Reais sem jogadores do FM27 (plantéis gerados): ${semDados.length - (activos.length - rel.clubes.reais)} (${rel.clubes.semFm.length} "sem clube no FM27" e os da EUR1/AFR1, fora do save). Clubes do FM27 sem clube no jogo, ignorados: ${rel.clubes.ignoradosFm.length} (${n(rel.jogadores.ignorados)} jogadores).`);
q(`- Correspondências por confirmar: ${rel.clubes.porConfirmar.length} (${Object.entries(rel.clubes.porConfirmar.reduce((o: Record<string, number>, x) => ((o[x.split(' ')[0]] = (o[x.split(' ')[0]] ?? 0) + 1), o), {})).map(([l, k]) => `${l} ×${k}`).join(', ')}; lista no relatório privado). Rivalidades ligadas pelos nomes: ${n(rel.rivais.ligados)}; marcados "(fora do jogo)" nas folhas, sem ligação: ${n(rel.rivais.foraDoJogo)}; sem nome exacto no mundo: ${n(rel.rivais.semClube)}.`);
q(`- Diferenças face ao mundo gerado (872 clubes): a reputação média das ligas fica assim (reais → gerados):`, '');
q('| Liga | Clubes | Reputação média real | Gerada | Máx. real | Máx. gerada |', '|---|---:|---:|---:|---:|---:|');
for (const L2 of w.ligas) {
  const r = L2.clubes.map((c) => w.reputacao[c]), g = wg.ligaPorId(L2.regras.id).clubes.map((c) => wg.reputacao[c]);
  const md = (xs: number[]) => (xs.length ? (xs.reduce((s, x) => s + x, 0) / xs.length).toFixed(0) : '—');
  q(`| ${L2.regras.id} | ${r.length}${g.length !== r.length ? ` (antes ${g.length})` : ''} | ${md(r)} | ${md(g)} | ${Math.round(Math.max(...r))} | ${g.length ? Math.round(Math.max(...g)) : '—'} |`);
}
q('', '### Jogadores', '');
q('| Grupo | Jogadores |', '|---|---:|');
q(`| Equipas principais (FM27) | ${n(tot.principalReal)} |`);
q(`| Equipas principais geradas (clubes sem dados) | ${n(tot.principalGerado)} |`);
q(`| Sub-21 reais / gerados | ${n(tot.sub21Real)} / ${n(tot.sub21Ger)} |`);
q(`| Sub-18 reais / gerados | ${n(tot.sub18Real)} / ${n(tot.sub18Ger)} |`);
q(`| Reserva compacta (reais) | ${n(tot.reserva)} |`);
q(`| **Total no mundo** | **${n(totalJog)}** |`, '');
q(`Estimativa do prompt: ~53 000 (21 400 principais + 18 400 juniores reais + 13 200 gerados), antes dos clubes fora do CSV e da reserva. Juniores gerados nos clubes com dados (abaixo do mínimo de ${ACADEMIA_FM.minimo}): ${n(tot.geradosFm)}.`, '');
q(`- Plantel principal ajustado em ${fm.ajustes.length} clubes: ${fm.ajustes.filter((x) => x.completados).length} completados (menos de ${PLANTEL_FM.minimo}), ${fm.ajustes.filter((x) => x.antes > PLANTEL_FM.maximo).length} acima de ${PLANTEL_FM.maximo} (${fm.ajustes.reduce((s, x) => s + x.desceram, 0)} desceram ao sub-21, ${fm.ajustes.reduce((s, x) => s + x.excedentes, 0)} ficaram listados).`);
q(`- Nacionalidade por confirmar ("id N"): ${rel.jogadores.porConfirmarNac}. Estimados pelas fórmulas do jogo: salário ${n(rel.jogadores.estimados.salario)}, valor ${n(rel.jogadores.estimados.valor)}, contrato ${n(rel.jogadores.estimados.contrato)}.`);
q(`- Empréstimos: ${n(rel.emprestimos.total)} (${n(rel.emprestimos.naPrincipal)} na principal, ${n(rel.emprestimos.nosSecundarios)} nos secundários); dono no jogo ${n(rel.emprestimos.donoNoJogo)}, dono fora do mundo ${n(rel.emprestimos.donoExterno)} → ${rel.emprestimos.externosCriados} donos externos criados ("clube fora do mundo", sem liga nem plantel). No mundo, no início: ${n(emprestimosInicio)} empréstimos activos. Nenhum jogador em dois plantéis: ${duplicadosInicio === 0 ? 'verificado' : `${duplicadosInicio} casos!`}.`, '');
q('### Memória, gravação e tempo', '');
q('| Medida | Valor | Orçamento |', '|---|---:|---|');
q(`| Ler os pacotes (com packs-fm27) | ${(t1 - t0).toFixed(0)} ms | — |`);
q(`| Construir o mundo (clubes, jogadores, academia, economia) | ${(t2 - t1).toFixed(0)} ms | — |`);
q(`| Heap depois de construir | ${mb(heapMundo)} MB | — |`);
q(`| Jogadores (arrays tipados, capacidade) | ${mb(st.bytes())} MB | — |`);
q(`| Fotografia dos jogadores (binário / gzip) | ${mb(snapshot.length)} MB / ${mb(snapGz)} MB | ~20 MB por época |`);
q(`| Fotografia depois de ${SEMANAS} semanas (gzip) | ${mb(snapGz2)} MB | — |`);
q(`| Histórico de uma época (gzip) | ${(histGz / 1024).toFixed(0)} KB | — |`);
q(`| Semana do mundo (média / p99 / máx., ${SEMANAS} semanas) | ${media.toFixed(0)} / ${ord[Math.floor(ord.length * 0.99)].toFixed(0)} / ${ord[ord.length - 1].toFixed(0)} ms | < 2 s |`);
q(`| Heap no fim | ${mb(heapFim)} MB | — |`);
q(`| Problemas de integridade e vagas | ${problemas} | 0 |`, '');
q('A gravação do jogo é o registo (semente, clube, comandos), de poucos KB; a fotografia binária dos jogadores mede o que custaria guardar o estado completo. Em 25 épocas, com o histórico podado e uma fotografia por época, fica bem abaixo de 500 MB.', '');
const pub = join(RAIZ_REPO, 'docs/relatorios/dados_fm27.md');
const antes = existsSync(pub) ? readFileSync(pub, 'utf8') : '# Dados do FM27 — relatório\n';
const i = antes.indexOf('## Bloco 2');
writeFileSync(pub, (i >= 0 ? antes.slice(0, i) : antes.trimEnd() + '\n\n') + L.join('\n') + '\n');
console.log(L.join('\n'));

function duplicados(w: World): number {
  const visto = new Uint8Array(w.jogadores!.n);
  let k = 0;
  const marcar = (j: number) => { if (visto[j]) k++; visto[j] = 1; };
  w.plantel.forEach((pl, c) => { for (const j of pl) if (w.jogadores!.clube[j] === c) marcar(j); });
  for (const L of [w.academia!.sub18, w.academia!.sub21, w.academia!.reserva]) for (const a of L) for (const j of a) marcar(j);
  return k;
}
void ESC;

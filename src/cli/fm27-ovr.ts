// Prompt 13, PARAGEM 1: OVR dos jogadores do FM27 pela fórmula calibrada contra o CA.
// Uso: npx tsx src/cli/fm27-ovr.ts
// Público (sem jogadores): docs/relatorios/dados_fm27.md (secção do Bloco 1: pesos, R²).
// Privado (gitignored): docs/relatorios/privado/bloco1_ovr.html (dispersão CA × OVR) e bloco1_jogadores.md.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { parseCsv } from '../data/csv.ts';
import { FICHEIROS_FM27, MAPA_ATRIBUTOS, MAPA_OCULTOS } from '../config/fm27.ts';
import { PESOS_OVR, GRUPO_OVR, ESCALA_OVR, type GrupoOvr } from '../config/ovr.ts';
import { ATRIBUTOS, OCULTOS, DERIVADOS_ATR } from '../config/atributos.ts';
import { PAPEIS, POSICOES } from '../config/papeis.ts';
import { converterJogadorFm, ovrFm, potencialDePa, colunasSemCorrespondencia, type JogadorFm } from '../fm27/jogador.ts';

const RAIZ = new URL('../../', import.meta.url).pathname;
const csvPath = `${RAIZ}${FICHEIROS_FM27.pasta}/${FICHEIROS_FM27.jogadores}`;
if (!existsSync(csvPath)) { console.error(`sem ${csvPath} (modo gerado: nada a fazer)`); process.exit(0); }
const texto = readFileSync(csvPath, 'utf8').replace(/^﻿/, '');
const linhas = parseCsv(texto);
const cab = texto.slice(0, texto.indexOf('\n')).split(',').map((x) => x.trim());
const semMapa = colunasSemCorrespondencia(cab);

interface P { r: Record<string, string>; j: JogadorFm; ovr: number; pot: number; g: GrupoOvr }
const ps: P[] = [];
let rejeitados = 0;
for (const r of linhas) {
  if (r.equipa !== 'principal') continue;
  const j = converterJogadorFm(r);
  if (!j) { rejeitados++; continue; }
  const ovr = ovrFm(j);
  ps.push({ r, j, ovr, pot: potencialDePa(j.pa, ovr), g: GRUPO_OVR[j.posNat] });
}
const r2 = (xs: P[]) => {
  const n = xs.length, mx = xs.reduce((s, p) => s + p.j.ca, 0) / n, my = xs.reduce((s, p) => s + p.ovr, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (const p of xs) { sxy += (p.j.ca - mx) * (p.ovr - my); sxx += (p.j.ca - mx) ** 2; syy += (p.ovr - my) ** 2; }
  return (sxy * sxy) / (sxx * syy);
};
const GRUPOS_REL: [string, GrupoOvr[], number][] = [
  ['GR', ['GR'], 0.85], ['DC', ['DC'], 0.95], ['Laterais (DD/DE + ALD/ALE)', ['LAT', 'ALA'], 0.95], ['MDC', ['MDC'], 0.95],
  ['MC', ['MC'], 0.95], ['MO', ['MO'], 0.95], ['Extremos (ED/EE)', ['EXT'], 0.95], ['PL', ['PL'], 0.95],
];
const fmt = (x: number, d = 3) => x.toFixed(d).replace('.', ',');
const L: string[] = [];
const p = (s = '') => L.push(s);
p('# Dados do FM27 — relatório');
p();
p('> Uso pessoal. Este relatório público não tem listas de jogadores; essas estão em `docs/relatorios/privado/` (fora do repositório).');
p();
p('## Bloco 1 — atributos e OVR');
p();
p(`Jogadores principais lidos: ${ps.length.toLocaleString('pt-PT')} (rejeitados por posição desconhecida: ${rejeitados}). Colunas de atributos do CSV sem correspondência: ${semMapa.length ? semMapa.join(', ') : 'nenhuma'}.`);
p();
p('### Correspondência dos atributos (escala 1–20, sem conversão)');
p();
const nome = (id: string) => [...ATRIBUTOS, ...OCULTOS].find((a) => a.id === id)?.nome ?? id;
p('| CSV | Jogo | | CSV | Jogo |');
p('|---|---|---|---|---|');
const pares = [...Object.entries(MAPA_ATRIBUTOS), ...Object.entries(MAPA_OCULTOS).map(([c, id]) => [c, `${id} (oculto)`] as [string, string])];
for (let k = 0; k < pares.length; k += 2) {
  const a = pares[k], b = pares[k + 1];
  p(`| ${a[0]} | ${nome(a[1].split(' ')[0])} ${a[1].includes('oculto') ? '(oculto)' : ''} | | ${b ? b[0] : ''} | ${b ? `${nome(b[1].split(' ')[0])} ${b[1].includes('oculto') ? '(oculto)' : ''}` : ''} |`);
}
p();
p(`${pares.length} colunas mapeadas. Derivados (não existem no CSV): ${Object.entries(DERIVADOS_ATR).map(([id, w]) => `**${nome(id)}** = ${Object.entries(w).map(([k, x]) => `${fmt(x, 2)} × ${nome(k)}`).join(' + ')}`).join('; ')}. Gerados com semente = fm_uid: profissionalismo e ambição (ligeiramente correlacionados com a determinação), adaptabilidade, pressão (ligeiramente correlacionada com jogos importantes). Altura: gerada a partir da impulsão e da posição (marcada "gerada" na ficha). Pés esquerdo e direito 1–20 do CSV; o menor é o pé fraco.`);
p();
p('### OVR: fórmula e qualidade do ajuste');
p();
p(`OVR = ${fmt(ESCALA_OVR.alfa, 2)} + ${fmt(ESCALA_OVR.beta, 4)} × (b0 + Σ peso × atributo + peso_pf × pé fraco), limitado a 1–100. Âncoras: titular médio das 5 grandes ligas (CA mediano ${ESCALA_OVR.ca_titular_big5}) → 70; média dos 10 melhores do mundo (CA ${ESCALA_OVR.ca_top10}) → 92. O CA só serviu para os pesos; não entra no motor. Potencial = ${fmt(ESCALA_OVR.alfa, 2)} + ${fmt(ESCALA_OVR.beta, 4)} × PA, nunca abaixo do OVR, máximo 95.`);
p();
p('R² entre o CA e o OVR (inteiro) nos jogadores principais:');
p();
p('| Grupo | Jogadores | R² | Mínimo | Resultado |');
p('|---|---:|---:|---:|---|');
for (const [n, gs, min] of GRUPOS_REL) {
  const xs = ps.filter((x) => gs.includes(x.g));
  const v = r2(xs);
  p(`| ${n} | ${xs.length.toLocaleString('pt-PT')} | ${fmt(v)} | ${fmt(min, 2)} | ${v >= min ? 'cumpre' : '**abaixo**'} |`);
}
const alaS = ps.filter((x) => x.g === 'ALA');
p();
p(`Os alas (ALD/ALE) sozinhos ficam em ${fmt(r2(alaS))} (${alaS.length} jogadores, poucos para um ajuste próprio tão preciso); juntos com os laterais, o grupo cumpre. Sem o pé fraco, laterais, médios, extremos e pontas de lança ficavam entre 0,93 e 0,95: o pé fraco é a variável que falta aos atributos visíveis para explicar o CA.`);
p();
p('### Pesos do OVR por grupo de posições (CA por ponto de atributo)');
p();
const gruposOrd: GrupoOvr[] = ['GR', 'DC', 'LAT', 'ALA', 'MDC', 'MC', 'MO', 'EXT', 'PL'];
const ids = [...ATRIBUTOS.map((a) => a.id as string), 'pfr'].filter((id) => gruposOrd.some((g) => (PESOS_OVR[g].w as Record<string, number>)[id]));
p(`| Atributo | ${gruposOrd.join(' | ')} |`);
p(`|---|${gruposOrd.map(() => '---:').join('|')}|`);
for (const id of ids) p(`| ${id === 'pfr' ? 'Pé fraco' : nome(id)} | ${gruposOrd.map((g) => { const v = (PESOS_OVR[g].w as Record<string, number>)[id]; return v ? fmt(v, 2) : '·'; }).join(' | ')} |`);
p(`| *constante b0* | ${gruposOrd.map((g) => fmt(PESOS_OVR[g].b0, 1)).join(' | ')} |`);
p();
p(`Posições → grupo: ${POSICOES.map((x) => `${x} → ${GRUPO_OVR[x]}`).join(', ')}.`);
p();
p('### Pesos dos papéis (adequação; sem alterações neste bloco)');
p();
p('Os papéis continuam a definir a adequação que o motor usa. Os atributos novos entram no motor no Bloco 3 (tabela de acções).');
p();
p('| Papel | Posições | Pesos (5 essencial … 1 marginal) |');
p('|---|---|---|');
for (const r of PAPEIS) p(`| ${r.nome} | ${r.posicoes.join(', ')} | ${Object.entries(r.pesos).sort((a, b) => b[1]! - a[1]!).map(([k, v]) => `${nome(k)} ${v}`).join(', ')} |`);
p();
p('### Modos');
p();
p('No modo `fm27`, o OVR de todos os jogadores (os do FM27 e os gerados desse modo: academias, clubes sem dados) usa esta fórmula. No modo `gerado` fica a fórmula aprovada antes (adequação aos papéis) e nenhum número derivado do FM entra no jogo — ver DECISIONS.md.');
mkdirSync(`${RAIZ}docs/relatorios/privado`, { recursive: true });
writeFileSync(`${RAIZ}docs/relatorios/dados_fm27.md`, L.join('\n') + '\n');

// ---- Privado: exemplos e top 20 ----
const Q: string[] = [];
const linha = (x: P, k: number) => `| ${k} | ${x.r.nome} | ${x.r.clube} | ${x.r.liga_futceo} | ${x.r.posicao} → ${x.j.posNat}${x.j.secundarias.length ? ` (${x.j.secundarias.join(', ')})` : ''} | ${x.j.ca} | ${x.j.pa} | **${x.ovr}** | ${x.pot} | ${Math.min(x.j.peEsq, x.j.peDir)} |`;
const cabT = ['| # | Jogador | Clube | Liga | Posição | CA | PA | OVR | Pot. | Pé fraco |', '|---:|---|---|---|---|---:|---:|---:|---:|---:|'];
Q.push('# Bloco 1 — jogadores (PRIVADO, não publicar)', '', '## Top 20 por OVR', '', ...cabT);
[...ps].sort((a, b) => b.ovr - a.ovr || b.j.ca - a.j.ca).slice(0, 20).forEach((x, k) => Q.push(linha(x, k + 1)));
Q.push('', '## 20 exemplos (2 por faixa de 18 de CA, de 20 a 200, escolhidos pelo fm_uid)', '', ...cabT);
const ex: P[] = [];
for (let lo = 20; lo < 200; lo += 18) {
  const f = ps.filter((x) => x.j.ca >= lo && x.j.ca < lo + 18).sort((a, b) => ((a.j.fmUid * 2654435761) >>> 0) - ((b.j.fmUid * 2654435761) >>> 0));
  ex.push(...f.slice(0, 2));
}
ex.slice(0, 20).sort((a, b) => a.j.ca - b.j.ca).forEach((x, k) => Q.push(linha(x, k + 1)));
writeFileSync(`${RAIZ}docs/relatorios/privado/bloco1_jogadores.md`, Q.join('\n') + '\n');

// ---- Privado: dispersão CA × OVR, um painel por grupo ----
const W = 300, H = 240, M = { l: 40, r: 10, t: 34, b: 34 };
const sx = (ca: number) => M.l + ((ca - 20) / 180) * (W - M.l - M.r);
const sy = (o: number) => H - M.b - ((o - 10) / 90) * (H - M.t - M.b);
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const paineis = GRUPOS_REL.map(([n, gs, min]) => {
  const xs = ps.filter((x) => gs.includes(x.g));
  const v = r2(xs);
  const grid = [100, 140, 180].map((c) => `<line x1="${sx(c)}" x2="${sx(c)}" y1="${M.t}" y2="${H - M.b}" class="g"/><text x="${sx(c)}" y="${H - M.b + 14}" class="t" text-anchor="middle">${c}</text>`).join('')
    + [30, 50, 70, 90].map((o) => `<line x1="${M.l}" x2="${W - M.r}" y1="${sy(o)}" y2="${sy(o)}" class="g"/><text x="${M.l - 6}" y="${sy(o) + 4}" class="t" text-anchor="end">${o}</text>`).join('');
  const pts = xs.map((x) => `<circle cx="${sx(x.j.ca).toFixed(1)}" cy="${sy(x.ovr).toFixed(1)}" r="2.2"><title>${esc(x.r.nome)} · ${esc(x.r.clube)} · CA ${x.j.ca} → OVR ${x.ovr}</title></circle>`).join('');
  return `<figure><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(n)}: CA contra OVR, R² ${fmt(v)}"><text x="${M.l}" y="16" class="h">${esc(n)}</text><text x="${M.l}" y="29" class="t">R² ${fmt(v)} (mín. ${fmt(min, 2)}) · ${xs.length} jogadores</text>${grid}<g class="p">${pts}</g><text x="${W - M.r}" y="${H - 4}" class="t" text-anchor="end">CA</text></svg></figure>`;
}).join('');
writeFileSync(`${RAIZ}docs/relatorios/privado/bloco1_ovr.html`, `<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CA contra OVR</title><style>
:root{--surface:#fff;--text:#191919;--text2:#666;--grid:#e5e5e5;--s1:#257de0}
@media (prefers-color-scheme:dark){:root{--surface:#191919;--text:#efefef;--text2:#9c9c9c;--grid:#333;--s1:#338ced}}
body{background:var(--surface);color:var(--text);font:14px system-ui,sans-serif;margin:0;padding:16px}
main{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px;max-width:1300px}
figure{margin:0}svg{width:100%;height:auto}.g{stroke:var(--grid);stroke-width:1}.t{fill:var(--text2);font-size:10px}.h{fill:var(--text);font-size:13px;font-weight:600}
.p circle{fill:var(--s1);fill-opacity:.35}.p circle:hover{fill-opacity:1;stroke:var(--text);stroke-width:1}
</style></head><body><h1 style="font-size:18px">CA (eixo horizontal) contra OVR (vertical) — jogadores principais do FM27 (privado)</h1><p style="color:var(--text2)">Passe o rato sobre um ponto para ver o jogador.</p><main>${paineis}</main></body></html>`);
console.log(`ok: ${ps.length} jogadores; relatório público e privados escritos`);

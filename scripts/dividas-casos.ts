import { pastaRelatorio } from '../src/data/fonteNode.ts';
// Prompt 12, PARAGEM B: seis casos (um por credor) a −15 % e −40 %, com as taxas de aceitação em 1000 tentativas.
// Uso: npx tsx scripts/dividas-casos.ts [nivel do director, 0 = sem] → docs/relatorios/dividas_paragemB.md
import { writeFileSync } from 'node:fs';
import { Rng } from '../src/core/rng.ts';
import { novoContrato, prestacao, totalAPagar, type ContratoDivida } from '../src/economia/dividas.ts';
import { formasDeReduzir, aceitacao, responder, type ContextoReneg } from '../src/economia/renegociacao.ts';
import { DEF_CREDOR, type Credor } from '../src/config/dividas.ts';

const nivel = Number(process.argv[2] ?? 10);
const M = (x: number) => `${(x / 1e6).toFixed(1)} M€`;
const pc = (x: number) => `${(100 * x).toFixed(2)}%`;
// Casos à escala do exemplo do enunciado (clube em crise).
const CASOS: [Credor, number, number, number][] = [
  ['dono', 30e6, 0.001, 60], ['banco', 89.6e6, 0.009, 108], ['clubes', 78.7e6, 0.008, 48],
  ['laboral', 99.6e6, 0.005, 108], ['fisco', 179.6e6, 0.004, 227], ['camara', 51.8e6, 0.003, 167],
];
const ctx: ContextoReneg = { saude: 2, avisos: 0, reputacaoGestor: 50, director: nivel ? { nivel, contactos: 10 } : null, programaFisco: false };
const caixa = 30e6;
const L: string[] = [`# Renegociação — PARAGEM B`, '', `Clube em crise, sem garantias, Director Financeiro ${nivel ? `de nível ${nivel}` : 'inexistente'}; caixa disponível para entrada ${M(caixa)}. Aceitação = probabilidade (%) de aceitar; "1000 tentativas" = taxa medida com 1000 sementes.`, ''];
// Resumo: a forma sem entrada (mais prazo ou pagamento final), 1000 tentativas.
const resumo = ['| Credor | Contrato | −15 %: aceitação | −15 %: aceites/1000 | −40 %: aceitação | −40 %: aceites/1000 |', '|---|---|---|---|---|---|'];
for (const [cr, C, i, n] of CASOS) {
  const k = novoContrato('x', cr, C, i, n, 0, 'gerado');
  const cel: string[] = [];
  for (const r of [0.15, 0.40]) {
    const f = formasDeReduzir(k, r, ctx, 0).find((x) => x.proposta.entrada === 0)!;
    let ok = 0;
    for (let s = 0; s < 1000; s++) if (responder(k, f.proposta, ctx, Rng.de(s, 'caso', cr, r)).tipo === 'aceita') ok++;
    cel.push(aceitacao(k, f.proposta, f.termos, ctx).valor.toFixed(0), String(ok));
  }
  resumo.push(`| ${DEF_CREDOR[cr].nome} | ${M(C)} a ${pc(i)}, ${n} meses | ${cel.join(' | ')} |`);
}
L.push('## Resumo (sem entrada nem garantia)', '', ...resumo, '');
for (const [cr, C, i, n] of CASOS) {
  const k: ContratoDivida = novoContrato('x', cr, C, i, n, 0, 'gerado');
  L.push(`## ${DEF_CREDOR[cr].nome}: ${M(C)}, ${pc(i)}/mês, ${n} meses — prestação ${M(k.prestacao)}, total ${M(totalAPagar(k))}`, '');
  L.push('| Redução | Forma | Prazo | Juro | Entrada | Pagamento final | Prestação | Total | Δ total | Aceitação | Aceites/1000 | Contrapropostas |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const r of [0.15, 0.40]) {
    for (const f of formasDeReduzir(k, r, ctx, caixa)) {
      const a = aceitacao(k, f.proposta, f.termos, ctx).valor;
      let ok = 0, cp = 0;
      for (let s = 0; s < 1000; s++) { const resp = responder(k, f.proposta, ctx, Rng.de(s, 'caso', cr, r)); if (resp.tipo === 'aceita') ok++; else if (resp.tipo === 'contraproposta') cp++; }
      const t = f.termos;
      L.push(`| −${Math.round(100 * r)}% | ${f.nome}${f.nota ? ` (${f.nota})` : ''} | ${t.meses} | ${pc(t.juro)} | ${M(t.entrada)} | ${M(t.final)} | ${M(t.prestacao)} | ${M(t.total)} | ${M(t.total - totalAPagar(k))} | ${a.toFixed(0)} | ${ok} | ${cp} |`);
    }
  }
  L.push('');
}
L.push('## Estabilidade (6 épocas, mundo completo, semente 2026)', '', 'Medido com `npx tsx scripts/estabilidade-dividas.ts 6` (com contratos) contra o mesmo script no motor anterior (só saldos de banco e dono).', '',
  '| | Antes | Com contratos |', '|---|---|---|',
  '| Dívida/receita mediana (início → época 6) | 0,19 → 0,11 | 0,22 → 0,15 |', '| Clubes em crise na época 6 (de 872) | 82 | 116 |',
  '| Caixa negativa na época 6 | 86 | 97 |', '| Administrações acumuladas | 12 | 17 |', '| Recuperações judiciais acumuladas | 27 | 23 |', '| Valores negativos ou NaN | 0 | 0 |', '',
  'O aperto vem sobretudo do juro bancário do enunciado (0,7–1,2 %/mês ≈ 9–15 %/ano, contra 5–10 %/ano antes). Fica para o Bloco 6 (a IA também renegoceia; teste de 10 épocas).', '');
writeFileSync(pastaRelatorio(new URL('../docs/relatorios/dividas_paragemB.md', import.meta.url).pathname), L.join('\n'));
console.log(L.join('\n'));
void prestacao;

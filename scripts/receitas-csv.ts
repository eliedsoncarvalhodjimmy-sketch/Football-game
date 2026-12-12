// Prompt 20, Bloco 1.2: gera src/config/receitasReaisDados.ts a partir de src/config/receitas_reais.csv (o CSV é a fonte;
// o módulo existe para o motor o ler igual no browser e no node). Uso: npx tsx scripts/receitas-csv.ts
import { readFileSync, writeFileSync } from 'node:fs';
const csv = readFileSync(new URL('../src/config/receitas_reais.csv', import.meta.url), 'utf8');
writeFileSync(new URL('../src/config/receitasReaisDados.ts', import.meta.url), `// GERADO por scripts/receitas-csv.ts a partir de receitas_reais.csv (não editar à mão).\nexport const RECEITAS_REAIS_CSV = ${JSON.stringify(csv)};\n`);

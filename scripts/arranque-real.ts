// Calibração do arranque realista da 1.ª época (config/arranqueReal.ts; só no modo fm27).
// Lê o ficheiro privado data/fm27/arranque_real.json (relatório do utilizador: pontos, jogos e goleadores à data),
// simula o mundo desde o início até essa data com várias sementes e acerta:
//   · o momento de cada clube listado: momento += passo × (pontos por jogo reais − simulados);
//   · o multiplicador de cada goleador: × (golos por jogo reais ÷ simulados)^expoente.
// Escreve a calibração no próprio ficheiro privado e na cópia do overlay (packs-fm27/_fm27/arranque.json).
// Nada disto vai para o repositório: o script só tem a regra, os dados ficam no aparelho.
// Uso: FUTCEO_FONTE=fm27 npx tsx scripts/arranque-real.ts [iterações=3] [sementes=2026,7,99]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { ARRANQUE_REAL as A } from '../src/config/arranqueReal.ts';
import { FICHEIROS_FM27 as F } from '../src/config/fm27.ts';
import type { DadosArranque } from '../src/engine/arranqueReal.ts';

const RAIZ = join(import.meta.dirname, '..');
const PRIV = join(RAIZ, F.pasta, F.arranque), CARR = join(RAIZ, F.pasta, F.carreiras), COPIA = join(RAIZ, F.overlay, F.meta, 'arranque.json');
type Res = { clubes: Record<string, { pts: number; j: number }>; marcadores: Record<string, { g: number; j: number }> };

async function uma(semente: number): Promise<Res> {
  const { fontePacotes } = await import('../src/data/fonteNode.ts');
  const { Sessao } = await import('../src/jogo/sessao.ts');
  const { normNome } = await import('../src/engine/arranqueReal.ts');
  const d = JSON.parse(readFileSync(COPIA, 'utf8')) as DadosArranque;
  const s = new Sessao(fontePacotes());
  const paises = await s.novoMundo(semente);
  // O clube do utilizador fica fora das ligas do relatório (2.ª divisão portuguesa).
  s.comecar(paises.find((p: { id: string }) => p.id === 'por')!.ligas[1].clubes[0].id, { nome: 'Calibração', perfilDono: 'dono-banca' });
  const fim = Math.round(Date.parse(`${d.data}T00:00:00Z`) / 864e5);
  while (s.hoje < fim) s.avancar();
  const w = s.w!, st = w.jogadores!;
  const r: Res = { clubes: {}, marcadores: {} };
  for (const id of Object.keys(d.ligas)) {
    const v = s.vista({ ecra: 'competicoes', comp: id }) as { dados: { tabela: unknown } };
    const t = v.dados.tabela as { linhas?: unknown[] } | { linhas: unknown[] }[] | unknown[];
    const linhas = ((t as { linhas?: unknown[] }).linhas ?? (t as { linhas: unknown[] }[])[0]?.linhas ?? t) as { nome?: string; clube?: string; pts: number; j?: number; jogos?: number }[];
    for (const l of linhas) r.clubes[(l.nome ?? l.clube)!] = { pts: l.pts, j: l.j ?? l.jogos ?? 0 };
  }
  for (const [j, ] of w.arranqueReal?.marcador ?? []) {
    const m = d.marcadores.find((x) => normNome(x.clube) === normNome(w.clubes[st.clube[j]]?.nome ?? '') && normNome(st.nomes[j]).includes(normNome(x.nome)));
    if (m) r.marcadores[`${m.nome}|${m.clube}`] = { g: st.eGolos[j], j: st.eJogos[j] };
  }
  return r;
}

function correr(semente: number): Promise<Res> {
  return new Promise((ok, falha) => {
    const p = spawn(process.execPath, [...process.execArgv, import.meta.filename, '--uma', String(semente)], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, FUTCEO_FONTE: 'fm27' } });
    let out = '';
    p.stdout.on('data', (b) => (out += b));
    p.on('exit', (c) => { const l = out.split('\n').find((x) => x.startsWith('RES ')); return c === 0 && l ? ok(JSON.parse(l.slice(4))) : falha(new Error(`semente ${semente}: saída ${c}`)); });
  });
}

if (process.argv[2] === '--uma') {
  console.log('RES ' + JSON.stringify(await uma(Number(process.argv[3]))));
  process.exit(0);
}

if (!existsSync(PRIV)) { console.error(`Falta ${F.pasta}/${F.arranque} (privado).`); process.exit(1); }
const iter = Number(process.argv[2] ?? 3), sementes = (process.argv[3] ?? '2026,7,99').split(',').map(Number);
const d = JSON.parse(readFileSync(PRIV, 'utf8')) as DadosArranque;
d.calibracao ??= { clubes: {}, marcadores: {} };
const gravar = () => { writeFileSync(PRIV, JSON.stringify(d, null, 1)); writeFileSync(COPIA, JSON.stringify({ ...d, ...(existsSync(CARR) ? { carreiras: JSON.parse(readFileSync(CARR, 'utf8')) } : {}) })); };
for (let it = 0; it <= iter; it++) {
  gravar();
  const t0 = Date.now();
  const rs = await Promise.all(sementes.map(correr));
  let erro = 0, n = 0;
  console.log(`\n== iteração ${it} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  for (const [liga, linhas] of Object.entries(d.ligas)) {
    const partes: string[] = [];
    for (const l of linhas) {
      const sim = rs.map((r) => r.clubes[l.clube]).filter(Boolean);
      if (!sim.length) { partes.push(`${l.clube}: ?`); continue; }
      const ppg = sim.reduce((a, x) => a + x.pts / Math.max(1, x.j), 0) / sim.length, real = l.pts / l.j;
      erro += Math.abs(real - ppg); n++;
      partes.push(`${l.clube} ${(ppg * l.j).toFixed(0)}/${l.pts}`);
      if (it < iter) d.calibracao.clubes[l.clube] = Math.max(-A.limite, Math.min(A.limite, (d.calibracao.clubes[l.clube] ?? 0) + A.calib_passo * (real - ppg)));
    }
    console.log(`${liga}: ${partes.join(' · ')}`);
  }
  const pm: string[] = [];
  for (const m of d.marcadores) {
    const k = `${m.nome}|${m.clube}`, sim = rs.map((r) => r.marcadores[k]).filter(Boolean);
    if (!sim.length) { pm.push(`${m.nome}: ?`); continue; }
    const taxa = sim.reduce((a, x) => a + x.g / Math.max(1, x.j), 0) / sim.length, real = m.golos / m.j;
    pm.push(`${m.nome} ${(taxa * m.j).toFixed(1)}/${m.golos}`);
    const atual = d.calibracao.marcadores[k] ?? 1 + A.marcador_por_golo_jogo * real;
    if (it < iter) d.calibracao.marcadores[k] = Math.max(A.marcador_min, Math.min(A.marcador_max, atual * Math.pow(real / Math.max(0.05, taxa), A.calib_expoente_marcador)));
  }
  console.log(`Goleadores (simulado/real, ritmo por jogo): ${pm.join(' · ')}`);
  console.log(`Erro médio: ${(erro / Math.max(1, n)).toFixed(3)} pontos por jogo`);
}

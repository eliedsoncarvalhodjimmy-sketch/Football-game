// Prompt 18, Bloco 4: motion graphics das negociações (DECISIONS 286). Dados reais de uma negociação do utilizador,
// momentos detectados, definições, cenas, imagens WebP e a regra de que o motor não importa nada de src/ui/motion.
import { DECISAO } from '../src/config/decisaoJogador.ts';
import { naoVende } from '../src/mercado/bomSenso.ts';
import { describe, expect, it, beforeAll } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import type { VistaNegociacao } from '../src/jogo/vistasA3.ts';
import type { DadosMotionNeg } from '../src/jogo/motionNeg.ts';
import { MOTION } from '../src/config/motion.ts';
import { detectarMomentos, instantaneo, type Momento } from '../src/ui/motion/momentos.ts';
import { lerModoMotion, gravarModoMotion, deveMostrarMotion } from '../src/ui/motion/definicoes.ts';
import { cenaNegociacao, cenaDivida, htmlCena } from '../src/ui/motion/cenas.ts';
import { corDestaque } from '../src/ui/motion/leitor.ts';
import { ateJulho } from './helpers.ts';

let a: Sessao;
const vistas: DadosMotionNeg[] = [];
const vistaNeg = (id: number) => (a.vista({ ecra: 'negociacao', id }) as { ecra: 'negociacao'; dados: VistaNegociacao }).dados;

beforeAll(async () => {
  a = new Sessao(fontePacotes());
  const paises = await a.novoMundo(2026);
  const clube = paises.find((p) => p.id === 'por')!.ligas[0].clubes[2];
  a.comecar(clube.id, { nome: 'Teste', perfilDono: 'dono-banca' });
  ateJulho(a); // janela de Verão
  const w = a.w!, st = w.jogadores!, m = w.mercado!, c = a.clube;
  const outro = w.ligas[w.liga[c]].clubes.find((x) => x !== c)!;
  // O 5.º melhor ou o seguinte que o clube aceite vender (as figuras e quem não quer vir são recusados à partida).
  const alvo = m.plantel(outro).sort((x, y) => st.ovrNat(y) - st.ovrNat(x)).slice(4).find((x) => !naoVende(w, m, x, c, a.hoje) && m.interesseJogador(x, c, a.hoje, 'transferencia').total >= DECISAO.limiar)!;
  a.comando({ tipo: 'negociar', jogador: st.ids[alvo], negocio: 'transferencia' });
  const n = m.util!.negs[0];
  vistas.push(vistaNeg(n.id).motion);
  a.comando({ tipo: 'propostaClube', id: n.id, valor: Math.round(n.pedido * 0.8), vendaFutura: 0, parcelas: 'vista', troca: null });
  vistas.push(vistaNeg(n.id).motion);
  a.comando({ tipo: 'propostaClube', id: n.id, valor: Math.ceil(n.pedido * 0.97), vendaFutura: 10, parcelas: 'vista', troca: null });
  vistas.push(vistaNeg(n.id).motion);
  const boa = { papel: n.pede!.papel, anos: 3, salario: n.pede!.salario, premio: n.pede!.premio, agente: n.pede!.agente, clausula: n.sugereClausula || 0, bonus: null };
  a.comando({ tipo: 'propostaJogador', id: n.id, proposta: boa });
  vistas.push(vistaNeg(n.id).motion);
}, 120000);

describe('dados reais da negociação', () => {
  it('clubes, jogador, valor, parcelas, venda futura, contrato e a barra de interesse ligada à tensão real', () => {
    const [abre, contra, aceita, fecha] = vistas;
    const w = a.w!;
    expect(abre.meu.nome).toBe(w.clubes[a.clube].nome);
    expect(abre.outro?.nome).toBeTruthy();
    expect(abre.jogador.nome).toBe(w.jogadores!.nomes[w.mercado!.util!.negs[0].jogador]);
    expect(abre.valor).toBeGreaterThan(0);
    expect(abre.interesse).toBeGreaterThanOrEqual(0);
    expect(abre.interesse).toBeLessThanOrEqual(100);
    // A recusa sobe a tensão real: o interesse do outro lado desce.
    expect(contra.ronda).toBe(2);
    expect(contra.interesse).toBeLessThan(abre.interesse);
    expect(contra.resposta).not.toBe('À espera da primeira proposta');
    expect(aceita.fase).toBe('jogador');
    expect(aceita.vendaFutura).toBe(10);
    expect(fecha.fase).toBe('registo');
    expect(fecha.anos).toBe(3);
  });
});

describe('momentos', () => {
  it('abrir → mesa; nova ronda → contraproposta; clube aceita → mesa com o agente; acordo → assinatura e fechado', () => {
    const [abre, contra, aceita, fecha] = vistas;
    expect(detectarMomentos(undefined, abre)).toEqual(abre.rivais.length ? ['mesa', 'leilao'] : ['mesa']);
    expect(detectarMomentos(instantaneo(abre), contra)).toContain('contraproposta');
    expect(detectarMomentos(instantaneo(contra), aceita)[0]).toBe('mesa');
    const fim = detectarMomentos(instantaneo(aceita), fecha);
    expect(fim.slice(0, 2)).toEqual(['assinatura', 'fechado']);
    expect(fim.includes('apresentacao')).toBe(fecha.grande);
    // Redesenhar sem mudança (rascunhos) não repete a animação.
    expect(detectarMomentos(instantaneo(contra), contra)).toEqual([]);
  });
  it('leilão só com concorrência real; apresentação só em grandes contratações', () => {
    const base = vistas[1];
    expect(detectarMomentos(instantaneo(base), { ...base, rivais: [] })).not.toContain('leilao');
    expect(detectarMomentos(instantaneo(base), { ...base, rivais: ['Rival FC'] })).toContain('leilao');
    const fim = { ...vistas[3], grande: true };
    expect(detectarMomentos(instantaneo(vistas[2]), fim)).toContain('apresentacao');
    expect(detectarMomentos(instantaneo(vistas[2]), { ...fim, tipo: 'renovacao' })).not.toContain('apresentacao');
  });
});

describe('definições', () => {
  it('por omissão só negócios importantes; a dívida conta sempre; Nunca desliga tudo', () => {
    const mem = new Map<string, string>(), arm = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    expect(lerModoMotion(arm)).toBe('importantes');
    expect(deveMostrarMotion('importantes', false)).toBe(false);
    expect(deveMostrarMotion('importantes', true)).toBe(true);
    expect(deveMostrarMotion('importantes', false, true)).toBe(true);
    expect(deveMostrarMotion('sempre', false)).toBe(true);
    expect(deveMostrarMotion('nunca', true, true)).toBe(false);
    gravarModoMotion('sempre', arm);
    expect(lerModoMotion(arm)).toBe('sempre');
    expect(lerModoMotion({ getItem: () => { throw new Error('bloqueado'); }, setItem: () => {} })).toBe('importantes');
  });
});

describe('cenas', () => {
  it('cada momento tem a sua cena com dados reais e a estrutura do protótipo', () => {
    const d = { ...vistas[1], rivais: ['Rival FC'], grande: true };
    for (const m of ['mesa', 'contraproposta', 'leilao', 'assinatura', 'fechado', 'apresentacao'] as Momento[]) {
      const c = cenaNegociacao(m, m === 'assinatura' || m === 'fechado' || m === 'apresentacao' ? { ...vistas[3], grande: true } : d);
      const h = htmlCena(c);
      expect(c.img).toBe(`./img/motion/${m}.webp`);
      for (const k of ['mo-s', 'mo-k', 'mo-l', 'mo-r', '<h2>']) expect(h).toContain(k);
    }
    expect(htmlCena(cenaNegociacao('mesa', d))).toContain(`data-mo-n="${d.interesse}"`);
    expect(htmlCena(cenaNegociacao('leilao', d))).toContain('Rival FC');
    expect(htmlCena(cenaNegociacao('apresentacao', { ...vistas[3], grande: true }))).toContain(vistas[3].jogador.nome);
    const dv = htmlCena(cenaDivida({ credor: 'Banco Central', director: 'Ana Reis', prestacaoAntes: 2e6, prestacao: 1.6e6, meses: 48, juro: 0.06, prob: 62, meu: vistas[0].meu }));
    expect(dv).toContain('Director Financeiro: Ana Reis');
    expect(dv).toContain('data-mo-n="62"');
  });
  it('cor de destaque: a cor principal do clube do utilizador, nunca outra paleta', () => {
    expect(corDestaque(['#c8102e', '#ffffff'])).toBe('#c8102e');
    expect(corDestaque(['#0a0a0a', '#1e90ff'])).toBe('#1e90ff');
    expect(corDestaque(['#000000', '#ffffff'])).toBe('#c9a86a');
  });
});

describe('imagens e arquitectura', () => {
  it('uma fotografia WebP por momento, cada uma até 120 KB', () => {
    for (const m of ['mesa', 'contraproposta', 'leilao', 'assinatura', 'fechado', 'apresentacao', 'divida']) {
      const f = join('public/img/motion', `${m}.webp`);
      expect(statSync(f).size).toBeLessThanOrEqual(MOTION.webp_max);
      expect(readFileSync(f).subarray(8, 12).toString()).toBe('WEBP');
    }
  });
  it('o motor de simulação não importa nada de src/ui/motion', () => {
    const ficheiros = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? ficheiros(join(d, e.name)) : e.name.endsWith('.ts') ? [join(d, e.name)] : []);
    const fora = ficheiros('src').filter((f) => !f.startsWith(join('src', 'ui')) && /(from|import\()\s*['"][^'"]*ui\/motion/.test(readFileSync(f, 'utf8')));
    expect(fora).toEqual([]);
  });
});

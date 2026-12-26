// Prompt 27: cerimónia dos prémios — data e janela (com torneio de selecções depois de 19 de Julho), ordem decrescente,
// sem spoilers, menos de 30 nomeados, saltar, retomar, gravação antiga sem a fotografia, dados em falta e determinismo.
import { describe, expect, it, beforeAll } from 'vitest';
import { mundo } from './helpers.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { diaCerimonia } from '../src/premios/premios.ts';
import { bandeira, vistaCerimonia, type VistaCerimonia, type NomeadoVista } from '../src/jogo/vistaCerimonia.ts';
import { guiao, inicioDoBloco, proximoBloco, type Passo } from '../src/cutscene/cerimonia/guiao.ts';
import { htmlPasso } from '../src/cutscene/cerimonia/html.ts';
import { passoGuardado, guardarPasso, marcarVista, cerimoniaVista, esquecerCerimonias, type Armazenamento } from '../src/cutscene/cerimonia/progresso.ts';
import { nomeacoesJogador } from '../src/jogo/vistas.ts';
import type { World } from '../src/engine/world.ts';
import dadosJuventude from '../src/config/juventude/dados.json';

const DIA = (a: number, m: number, d: number) => Math.floor(Date.UTC(a, m - 1, d) / 864e5);
const iso = (d: number) => new Date(d * 864e5).toISOString().slice(0, 10);

function nomeado(k: number, lugar: number): NomeadoVista {
  return { k: `p${k}`, lugar, nome: `Jogador ${String.fromCharCode(90 - (k % 26))}${k}`, idade: 20 + (k % 10), clube: `Clube ${k % 7}`, cores: ['#123456', '#ffffff'], pos: 'MC', pais: 'POR', bandeira: '🇵🇹', rosto: '', j: 30, g: k, a: 5, titulos: k % 3 ? [] : ['Liga'], gr: null, me: k === 2 };
}
function vistaFalsa(n: { guarda_redes: number; golden_boy: number; melhor_do_mundo: number }): VistaCerimonia {
  const lista = (q: number, o: number) => Array.from({ length: q }, (_, i) => nomeado(o + i, i + 1));
  return { ano: 2027, data: '20 de Julho de 2027', chave: 's|2027', premios: [
    { id: 'guarda_redes', nome: 'Troféu Lev Yashin', cor: '#cfd8e6', lista: lista(n.guarda_redes, 100) },
    { id: 'golden_boy', nome: 'Golden Boy', cor: '#f0d488', lista: lista(n.golden_boy, 200) },
    { id: 'melhor_do_mundo', nome: 'Bola de Ouro', cor: '#e8b83e', lista: lista(n.melhor_do_mundo, 300) },
  ] };
}
const memoria = (): Armazenamento => { const m = new Map<string, string>(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) }; };

describe('cerimónia: guião (puro)', () => {
  const v = vistaFalsa({ guarda_redes: 5, golden_boy: 30, melhor_do_mundo: 30 });
  const S = guiao(v);

  it('ordem fixa: abertura, Lev Yashin, Golden Boy, transição, Bola de Ouro, resumo', () => {
    const blocos = S.map((p) => p.bloco).filter((b, i, a) => a[i - 1] !== b);
    expect(blocos).toEqual(['Abertura', 'Troféu Lev Yashin', 'Golden Boy', 'Bola de Ouro', 'Resumo']);
    expect(S[0].t).toBe('titulo');
    expect((S[0] as Extract<Passo, { t: 'titulo' }>).titulo).toContain('2027');
    const tr = S.findIndex((p) => p.t === 'transicao');
    expect(S[tr].premio).toBe('melhor_do_mundo');
    expect(S.slice(0, tr).every((p) => p.premio !== 'melhor_do_mundo')).toBe(true);
    expect(S.at(-1)!.t).toBe('resumo');
  });

  it('em cada prémio: nomeados antes de qualquer classificação; revelação do pior para o melhor; vencedor no fim', () => {
    for (const p of v.premios) {
      const P = S.filter((x) => x.premio === p.id);
      const iNom = P.findIndex((x) => x.t === 'nomeados');
      const iRank = P.findIndex((x) => x.t === 'lista' || x.t === 'cartao' || x.t === 'vence');
      expect(iNom).toBeGreaterThanOrEqual(0);
      expect(iNom).toBeLessThan(iRank);
      // Lugares revelados por ordem decrescente (30 → 1).
      const lugares: number[] = [];
      for (const x of P) {
        if (x.t === 'lista') for (let l = x.ate; l >= x.de; l--) lugares.push(l);
        if (x.t === 'cartao') lugares.push(x.lugar);
        if (x.t === 'vence') lugares.push(2, 1);
      }
      expect(lugares).toEqual(Array.from({ length: p.lista.length }, (_, i) => p.lista.length - i));
      expect(P.at(-1)!.t).toBe('vence');
    }
    // Golden Boy: 30–21, 20–11, top 10 um a um até ao 4.º, suspense entre três, 3.º, suspense entre dois.
    const gb = S.filter((x) => x.premio === 'golden_boy').map((x) => (x.t === 'lista' ? `L${x.ate}-${x.de}` : x.t === 'cartao' ? `C${x.lugar}` : x.t === 'suspense' ? `S${x.lugares.length}` : x.t));
    expect(gb).toEqual(['titulo', 'nomeados', 'L30-21', 'L20-11', 'titulo', 'C10', 'C9', 'C8', 'C7', 'C6', 'C5', 'C4', 'S3', 'S3', 'C3', 'S2', 'S2', 'vence']);
    const ly = S.filter((x) => x.premio === 'guarda_redes').map((x) => (x.t === 'cartao' ? `C${x.lugar}` : x.t === 'suspense' ? `S${x.lugares.length}` : x.t));
    expect(ly).toEqual(['titulo', 'nomeados', 'C5', 'C4', 'S3', 'S3', 'C3', 'S2', 'S2', 'vence']);
  });

  it('sem spoilers: nomeados por ordem alfabética e sem posições; suspense entre três sem nomes; entre dois com rosto e nome', () => {
    const p = v.premios[2];
    const nom = S.find((x) => x.premio === p.id && x.t === 'nomeados')!;
    const h = htmlPasso(nom, v);
    expect(h).not.toMatch(/class="p"/);
    const ordem = [...h.matchAll(/data-k="(p\d+)"/g)].map((m) => m[1]);
    const esperado = [...p.lista].sort((a, b) => a.nome.localeCompare(b.nome, 'pt')).map((x) => x.k);
    expect(ordem).toEqual(esperado);
    expect(ordem).not.toEqual(p.lista.map((x) => x.k));
    const tres = S.find((x) => x.premio === p.id && x.t === 'suspense' && x.lugares.length === 3)!;
    const h3 = htmlPasso(tres, v);
    for (const x of p.lista.slice(0, 3)) expect(h3).not.toContain(x.nome);
    const dois = S.find((x) => x.premio === p.id && x.t === 'suspense' && x.lugares.length === 2)!;
    const h2 = htmlPasso(dois, v);
    expect(h2).toContain(p.lista[0].nome);
    expect(h2).toContain(p.lista[1].nome);
    expect(h2).not.toMatch(/vencedor|★/i);
    // O 1.º não fica sempre do mesmo lado (ordem pelos nomes, não pela posição).
    expect(h2.indexOf(p.lista[0].nome) < h2.indexOf(p.lista[1].nome)).toBe(p.lista[0].nome < p.lista[1].nome);
    // Antes do anúncio, nenhum passo diz quem ganhou.
    const iVence = S.findIndex((x) => x.premio === p.id && x.t === 'vence');
    for (const x of S.slice(0, iVence)) if (x.t !== 'nomeados' && !(x.t === 'suspense' && x.lugares.length === 2)) expect(htmlPasso(x, v)).not.toContain(`data-k="${p.lista[0].k}"`);
  });

  it('menos de 30 (ou de 5) nomeados: mostra os que houver, sem ecrãs vazios', () => {
    for (const n of [{ guarda_redes: 2, golden_boy: 14, melhor_do_mundo: 23 }, { guarda_redes: 1, golden_boy: 7, melhor_do_mundo: 3 }, { guarda_redes: 0, golden_boy: 0, melhor_do_mundo: 1 }]) {
      const w = vistaFalsa(n), G = guiao(w);
      for (const p of w.premios) {
        const P = G.filter((x) => x.premio === p.id);
        const lugares: number[] = [];
        for (const x of P) {
          if (x.t === 'lista') { expect(x.ate).toBeLessThanOrEqual(p.lista.length); for (let l = x.ate; l >= x.de; l--) lugares.push(l); }
          if (x.t === 'cartao') lugares.push(x.lugar);
          if (x.t === 'vence') { if (p.lista.length >= 2) lugares.push(2); if (p.lista.length >= 1) lugares.push(1); }
        }
        expect(lugares).toEqual(Array.from({ length: p.lista.length }, (_, i) => p.lista.length - i));
        for (const x of P) expect(() => htmlPasso(x, w)).not.toThrow();
      }
      expect(G.at(-1)!.t).toBe('resumo');
    }
  });

  it('saltar bloco e saltar cerimónia; retomar no início do mesmo bloco; vista ao chegar ao resumo', () => {
    const iGB = S.findIndex((x) => x.premio === 'golden_boy');
    const meio = iGB + 5;
    expect(inicioDoBloco(S, meio)).toBe(iGB);
    expect(S[proximoBloco(S, meio)].bloco).toBe('Bola de Ouro');
    expect(S[proximoBloco(S, S.length - 2)].t).toBe('resumo');
    expect(S[proximoBloco(S, S.length - 1)].t).toBe('resumo');
    const a = memoria();
    expect(passoGuardado(v.chave, a)).toBe(0);
    guardarPasso(v.chave, meio, a);
    expect(inicioDoBloco(S, passoGuardado(v.chave, a))).toBe(iGB);
    expect(passoGuardado('outra|2028', a)).toBe(0);
    expect(cerimoniaVista(v.chave, a)).toBe(false);
    marcarVista(v.chave, a);
    expect(cerimoniaVista(v.chave, a)).toBe(true);
    expect(passoGuardado(v.chave, a)).toBe(0);
    // Armazenamento estragado: começa do zero, sem erro.
    const b = memoria(); b.setItem('futceo:cerimonia', '{x');
    expect(passoGuardado(v.chave, b)).toBe(0);
    expect(cerimoniaVista(v.chave, b)).toBe(false);
    b.setItem('futceo:cerimonia', '{"chave":3,"passo":"x","vistas":[null,"a"]}');
    expect(passoGuardado('3', b)).toBe(0);
    expect(cerimoniaVista('a', b)).toBe(true);
  });

  it('carreira nova na mesma ranhura: esquece as cerimónias vistas da anterior, sem mexer nas das outras ranhuras', () => {
    const a = memoria();
    marcarVista('conta/1|x', a); marcarVista('conta/2|x', a); guardarPasso('conta/1|y', 9, a);
    esquecerCerimonias('conta/1|', a);
    expect(cerimoniaVista('conta/1|x', a)).toBe(false);
    expect(passoGuardado('conta/1|y', a)).toBe(0);
    expect(cerimoniaVista('conta/2|x', a)).toBe(true);
  });

  it('determinismo: a mesma vista dá o mesmo guião e o mesmo HTML; tempos dentro do pedido', () => {
    const v2 = vistaFalsa({ guarda_redes: 5, golden_boy: 30, melhor_do_mundo: 30 });
    expect(JSON.stringify(guiao(v2))).toBe(JSON.stringify(S));
    expect(guiao(v2).map((x) => htmlPasso(x, v2)).join('')).toBe(S.map((x) => htmlPasso(x, v)).join(''));
    for (const x of S) {
      if (x.t === 'lista') expect(x.d).toBeGreaterThanOrEqual(5);
      if (x.t === 'cartao') expect(x.d).toBeGreaterThanOrEqual(4);
      if (x.t === 'suspense') { expect(x.d).toBeGreaterThanOrEqual(3.5); expect(x.d).toBeLessThanOrEqual(7); }
    }
  });
});

describe('cerimónia: data, janela e dados do jogo', () => {
  let w: World, sim: Simulador, ano = 0;
  const marcas: { dia: number; premios: number }[] = [];
  const hoje = () => sim.segunda + sim.diaSemana;
  beforeAll(async () => {
    w = await mundo();
    sim = new Simulador(w, true);
    // Até ao dia seguinte à cerimónia (20 de Julho do 1.º ano), dia a dia nas últimas semanas.
    ano = w.epoca + 1;
    const cer = diaCerimonia(w, ano);
    while (hoje() < cer - 10) sim.simularSemana();
    while (hoje() <= cer) { marcas.push({ dia: hoje(), premios: w.historico!.premiosJogo.length }); sim.simularDia(); }
    marcas.push({ dia: hoje(), premios: w.historico!.premiosJogo.length });
  }, 1_800_000);

  it('20 de Julho sem finais de selecções depois de 19 de Julho; um torneio que acaba a 19 ou depois adia para 3 dias após a final', () => {
    const sel = w.selecoes;
    const fins = (sel?.comps ?? []).filter((c) => c.fim >= DIA(ano, 7, 19) && c.fim < DIA(ano, 8, 15)).length;
    if (!fins) expect(iso(diaCerimonia(w, ano))).toBe(`${ano}-07-20`);
    // Torneio falso a acabar a 24 de Julho: cerimónia a 27.
    const falso = { selecoes: { comps: [{ tipo: 'MUNDIAL', fim: DIA(ano, 7, 24) }] } } as unknown as World;
    expect(iso(diaCerimonia(falso, ano))).toBe(`${ano}-07-27`);
    const a19 = { selecoes: { comps: [{ tipo: 'MUNDIAL', fim: DIA(ano, 7, 19) }] } } as unknown as World;
    expect(iso(diaCerimonia(a19, ano))).toBe(`${ano}-07-22`);
    const antes = { selecoes: { comps: [{ tipo: 'MUNDIAL', fim: DIA(ano, 7, 12) }] } } as unknown as World;
    expect(iso(diaCerimonia(antes, ano))).toBe(`${ano}-07-20`);
  });

  it('sem spoilers no jogo: nada no histórico antes do dia da cerimónia; no dia, os três prémios com o dia gravado', () => {
    const cer = diaCerimonia(w, ano);
    for (const m of marcas) if (m.dia < cer) expect(m.premios).toBe(0);
    const h = w.historico!.premiosJogo.filter((p) => p.ano === ano);
    expect(h.map((p) => p.premio).sort()).toEqual(['golden_boy', 'guarda_redes', 'melhor_do_mundo']);
    for (const p of h) expect(p.dia).toBe(cer);
    // A janela seguinte só reabre a 1 de Agosto (depois da cerimónia), nunca em Junho ou Julho.
    const ini = w.janelaPremios!.inicio;
    expect(ini >= DIA(ano, 6, 1) && ini < DIA(ano, 8, 1)).toBe(false);
  });

  it('ordem decrescente de pontos; top 30 (5 no Lev Yashin) com a fotografia das estatísticas e idade à data', () => {
    for (const p of w.historico!.premiosJogo.filter((x) => x.ano === ano)) {
      const f = p.finalistas!;
      expect(f.length).toBeLessThanOrEqual(p.premio === 'guarda_redes' ? 5 : 30);
      for (let i = 1; i < f.length; i++) expect(f[i - 1].pontos).toBeGreaterThanOrEqual(f[i].pontos);
      for (const x of f) {
        expect(x.f).toBeDefined();
        expect(x.f!.j).toBeGreaterThanOrEqual(0);
        expect(x.f!.g).toBeGreaterThanOrEqual(0);
        if (p.premio === 'golden_boy') expect(x.f!.i).toBeLessThanOrEqual(21);
        if (p.premio === 'guarda_redes') { expect(x.f!.p).toBe('GR'); expect(x.f!.gr).toBeDefined(); }
      }
    }
    const v = vistaCerimonia(w, ano, 0)!;
    expect(v.premios.map((p) => p.id)).toEqual(['guarda_redes', 'golden_boy', 'melhor_do_mundo']);
    expect(v.premios[2].lista[0].nome).toBe(w.historico!.premiosJogo.find((p) => p.ano === ano && p.premio === 'melhor_do_mundo')!.jogador);
    expect(JSON.stringify(vistaCerimonia(w, ano, 0))).toBe(JSON.stringify(v));
    // Chave por carreira: a semente é igual em todas; outro clube ou outros resultados dão outra chave.
    expect(vistaCerimonia(w, ano, 1)!.chave).not.toBe(v.chave);
    const f0 = w.historico!.premiosJogo.find((p) => p.ano === ano && p.premio === 'melhor_do_mundo')!.finalistas![0];
    f0.pontos++;
    try { expect(vistaCerimonia(w, ano, 0)!.chave).not.toBe(v.chave); } finally { f0.pontos--; }
    // Perfil do jogador: o vencedor da Bola de Ouro tem a nomeação com o 1.º lugar e o ano.
    const idx = w.historico!.premiosJogo.find((p) => p.ano === ano && p.premio === 'melhor_do_mundo')!.finalistas![0].idx;
    expect(nomeacoesJogador(w, idx)).toContainEqual(expect.objectContaining({ premio: 'melhor_do_mundo', ano, lugar: 1 }));
  });

  it('todos os países dos jogadores têm bandeira, e a certa (Chipre não é a Grécia)', () => {
    const st = w.jogadores!;
    expect(st.paises.filter((p) => !bandeira(p))).toEqual([]);
    expect(dadosJuventude.paises.filter((p) => !bandeira(p.codigo)).map((p) => p.codigo)).toEqual([]);
    expect(bandeira('CYP')).toBe('\u{1F1E8}\u{1F1FE}');
    expect(bandeira('GEO')).toBe('\u{1F1EC}\u{1F1EA}');
  });

  it('gravação antiga sem a fotografia e dados em falta: a cerimónia abre sem erro (ou não abre se não houver prémios)', () => {
    const copia = w.historico!.premiosJogo.map((p) => ({ ...p, finalistas: p.finalistas?.map((x) => ({ ...x })) }));
    try {
      for (const p of w.historico!.premiosJogo) { delete p.dia; for (const x of p.finalistas ?? []) delete x.f; }
      const v = vistaCerimonia(w, ano, 0)!;
      expect(v.premios.every((p) => p.lista.length > 0)).toBe(true);
      for (const P of guiao(v)) expect(() => htmlPasso(P, v)).not.toThrow();
      for (const p of w.historico!.premiosJogo) p.finalistas = undefined;
      const v2 = vistaCerimonia(w, ano, 0);
      if (v2) for (const P of guiao(v2)) expect(() => htmlPasso(P, v2)).not.toThrow();
      expect(vistaCerimonia(w, ano + 5, 0)).toBeNull();
    } finally {
      w.historico!.premiosJogo.splice(0, w.historico!.premiosJogo.length, ...copia);
    }
  });
});

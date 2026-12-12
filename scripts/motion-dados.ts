// Prompt 18, Bloco 4 (PARAGEM E): dados reais para as capturas dos motion graphics. Joga uma sessão no modo gerado,
// negocia um jogador disputado por outros clubes (leilão real), fecha o negócio e prepara uma renegociação de dívida.
// Escreve as cenas em JSON (argumento 1; por omissão no stdout). Só modo gerado.
import { writeFileSync } from 'node:fs';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import type { VistaNegociacao } from '../src/jogo/vistasA3.ts';
import { cenaNegociacao, cenaDivida, type Cena } from '../src/ui/motion/cenas.ts';

const a = new Sessao(fontePacotes());
const paises = await a.novoMundo(2026);
// O clube do utilizador: o primeiro da liga portuguesa com dívida (para a renegociação ter dados reais).
const lig = paises.find((p) => p.id === 'por')!.ligas[0].clubes;
const clube = lig.find((x) => (a.w!.economia!.dividas.de(a.w!.clubes.findIndex((k) => k.id === x.id)).length ?? 0) > 0) ?? lig[0];
a.comecar(clube.id, { nome: 'Capturas', perfilDono: 'dono-banca' });
a.avancar();
const w = a.w!, st = w.jogadores!, m = w.mercado!, c = a.clube;
// Jogador com negócios activos de outros clubes (concorrência real), de preferência caro.
let alvo = -1;
for (let k = 0; k < 6 && alvo < 0; k++) {
  const disp = [...new Set(m.negocios.filter((n) => n.tipo === 'transferencia' && n.estado === 'oferta' && n.vendedor >= 0 && n.vendedor !== c && n.comprador !== c).map((n) => n.jogador))]
    .filter((j) => !m.podeInscrever(j, c)).sort((x, y) => st.ovrNat(y) - st.ovrNat(x));
  if (disp.length) alvo = disp[0]; else a.avancar();
}
if (alvo < 0) throw new Error('Sem jogador disputado na janela.');
const vista = (id: number) => (a.vista({ ecra: 'negociacao', id }) as { dados: VistaNegociacao }).dados.motion;
a.comando({ tipo: 'negociar', jogador: st.ids[alvo], negocio: 'transferencia' });
const n = m.util!.negs.at(-1)!;
const abre = vista(n.id);
a.comando({ tipo: 'propostaClube', id: n.id, valor: Math.round(n.pedido * 0.85), vendaFutura: 0, parcelas: 'vista', troca: null });
const contra = vista(n.id);
a.comando({ tipo: 'propostaClube', id: n.id, valor: Math.ceil(n.pedido * 1.08), vendaFutura: 15, parcelas: 'parcelado', troca: null });
if (n.fase === 'clube') a.comando({ tipo: 'propostaClube', id: n.id, valor: Math.ceil(n.pedido * 1.1), vendaFutura: 15, parcelas: 'vista', troca: null });
const pe = n.pede!;
a.comando({ tipo: 'propostaJogador', id: n.id, proposta: { papel: pe.papel, anos: 4, salario: pe.salario, premio: pe.premio, agente: pe.agente, clausula: 0, bonus: null } });
const fecha = vista(n.id);
// Dívida: o primeiro contrato com uma forma viável.
const f = (a.vista({ ecra: 'financas' }) as { dados: { p12: any } }).dados.p12;
let divida: Cena | null = null;
for (const k of f.dividas.contratos) for (const fs of Object.values(k.formas) as any[]) for (const x of fs) if (!divida && x.viavel)
  divida = cenaDivida({ credor: k.nome, director: f.geral.director?.nome ?? null, prestacaoAntes: k.prestacao, prestacao: x.prestacao, meses: x.meses, juro: x.juro, prob: x.prob ? (x.prob[0] + x.prob[1]) / 2 : null, meu: fecha.meu });
const cenas: Cena[] = [cenaNegociacao('mesa', abre), cenaNegociacao('contraproposta', contra), cenaNegociacao('leilao', contra.rivais.length ? contra : abre),
  cenaNegociacao('assinatura', fecha), cenaNegociacao('fechado', fecha), cenaNegociacao('apresentacao', fecha), ...(divida ? [divida] : [])];
const out = JSON.stringify({ cores: fecha.meu.cores, resumo: { clube: fecha.meu.nome, outro: fecha.outro?.nome, jogador: fecha.jogador, valor: fecha.valor, rivais: abre.rivais, interesse: [abre.interesse, contra.interesse], resposta: contra.resposta, fase: fecha.fase, importante: abre.importante, grande: fecha.grande, divida: !!divida }, cenas }, null, 1);
if (process.argv[2]) writeFileSync(process.argv[2], out); else console.log(out);

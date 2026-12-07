// Variedade de frases (Prompt 16, Bloco C item 6, feito no Bloco D; DECISIONS 272). Cada categoria tem várias formas;
// a forma escolhida roda com a semana (ou a jornada) e com a posição do item, por isso a mesma categoria nunca usa
// a mesma frase duas semanas seguidas (n ≥ 2). Determinístico e sem estado.
import { hash32 } from '../core/rng.ts';

type P = Record<string, string | number>;
type F = (p: P) => string;

const pl = (n: number | string, s: string, pS = `${s}s`) => `${n} ${Number(n) === 1 ? s : pS}`;

export const FRASES: Record<string, F[]> = {
  goleada: [
    (p) => `${p.placar} (${p.comp}).`,
    (p) => `Chapa ${p.margem}: ${p.placar}, na ${p.comp}.`,
    (p) => `Noite de goleada na ${p.comp}: ${p.placar}.`,
  ],
  recorde: [
    (p) => `${p.placar} é a maior vitória da época na ${p.comp} (${p.margem} golos de diferença).`,
    (p) => `Novo máximo da época na ${p.comp}: ${p.placar}, ${p.margem} golos de diferença.`,
  ],
  hat_trick: [
    (p) => `${p.nome} marca ${p.n} golos no ${p.placar}.`,
    (p) => `${p.n} golos de ${p.nome}: ${p.placar}.`,
    (p) => `${p.nome} leva a bola para casa: ${p.n} golos no ${p.placar}.`,
  ],
  expulsao: [
    (p) => `${p.nome} (${p.clube}) é expulso no ${p.placar}.`,
    (p) => `Vermelho para ${p.nome} (${p.clube}) no ${p.placar}.`,
    (p) => `${p.clube} fica com menos um: ${p.nome} vê o vermelho no ${p.placar}.`,
  ],
  derbi: [
    (p) => `${p.placar}${p.vence ? `: o ${p.vence} fica com o derbi.` : ': o derbi acaba empatado.'}`,
    (p) => (p.vence ? `O derbi é do ${p.vence}: ${p.placar}.` : `Derbi sem vencedor: ${p.placar}.`),
    (p) => (p.vence ? `Festa do ${p.vence} no derbi (${p.placar}).` : `Tudo igual no derbi: ${p.placar}.`),
  ],
  surpresa: [
    (p) => `O ${p.vence} vence o ${p.perde}: ${p.placar}.`,
    (p) => `Ninguém esperava: ${p.placar}, o ${p.vence} derruba o ${p.perde}.`,
    (p) => `Tomba-gigantes: o ${p.vence} bate o ${p.perde} (${p.placar}).`,
  ],
  decisivo: [
    (p) => `${p.nome} marca no ${p.placar} e põe o ${p.vence} na ronda seguinte.`,
    (p) => `O golo de ${p.nome} vale a passagem ao ${p.vence} (${p.placar}).`,
  ],
  despedido: [
    (p) => `${p.clube}: ${p.texto}.`,
    (p) => `Chicotada no ${p.clube}: ${p.texto}.`,
  ],
  equipa: [
    (p) => `${p.clube}: ${p.placar}.`,
    (p) => `O ${p.clube} é a equipa da semana depois do ${p.placar}.`,
    (p) => `Ninguém jogou melhor do que o ${p.clube}: ${p.placar}.`,
  ],
  jogador: [
    (p) => `${p.nome} (${p.clube}) marca ${p.n} golos na jornada.`,
    (p) => `${p.n} golos de ${p.nome} (${p.clube}) fazem dele o jogador da semana.`,
    (p) => `${p.nome} esteve imparável pelo ${p.clube}: ${p.n} golos.`,
  ],
  titulo_empate: [
    (p) => `${p.a} e ${p.b} empatados em pontos no topo.`,
    (p) => `Topo sem dono: ${p.a} e ${p.b} com os mesmos pontos.`,
  ],
  titulo_perto: [
    (p) => `${p.a} e ${p.b} separados por ${pl(p.d, 'ponto')}.`,
    (p) => `O ${p.a} lidera, mas o ${p.b} está a ${pl(p.d, 'ponto')}.`,
    (p) => `Corrida ao título: ${pl(p.d, 'ponto')} entre ${p.a} e ${p.b}.`,
  ],
  titulo_longe: [
    (p) => `${p.a} lidera com ${pl(p.d, 'ponto')} de vantagem.`,
    (p) => `O ${p.a} vai isolado: ${pl(p.d, 'ponto')} de avanço sobre o ${p.b}.`,
    (p) => `${pl(p.d, 'ponto')} de folga para o ${p.a} na frente.`,
  ],
  descida: [
    (p) => `${p.ult} está na zona de descida, a ${pl(p.d, 'ponto')} do ${p.salvo}.`,
    (p) => `Aflição no ${p.ult}: ${pl(p.d, 'ponto')} para sair da zona de descida (${p.salvo} logo acima).`,
    (p) => `A linha de água passa entre o ${p.salvo} e o ${p.ult} (${pl(p.d, 'ponto')} de diferença).`,
  ],
  crise: [
    (p) => `${p.derrotas} derrotas nos últimos 5 jogos: ${p.tr} em risco no ${p.clube}.`,
    (p) => `${p.clube} em queda (${p.derrotas} derrotas em 5): o lugar de ${p.tr} treme.`,
    (p) => `Pressão máxima no ${p.clube}: ${p.derrotas} derrotas em 5 jogos e ${p.tr} na corda bamba.`,
  ],
  presidente: [
    (p) => `${p.clube}: ${p.texto}.`,
    (p) => `Na direcção do ${p.clube}: ${p.texto}.`,
  ],
  mercado: [
    (p) => `${p.nome} troca o ${p.de} pelo ${p.para} (${p.fee}).`,
    (p) => `${p.nome} é reforço do ${p.para}: sai do ${p.de} por ${p.fee}.`,
    (p) => `O ${p.para} garante ${p.nome} (${p.de}, ${p.fee}).`,
  ],
  lesao: [
    (p) => `${p.nome} (${p.clube}) fica de fora cerca de ${pl(p.sem, 'semana')}.`,
    (p) => `Baixa no ${p.clube}: ${p.nome} parado cerca de ${pl(p.sem, 'semana')}.`,
    (p) => `${p.nome} lesiona-se e o ${p.clube} perde-o por ${pl(p.sem, 'semana')}.`,
  ],
  rumor: [
    (p) => `Rumor: o ${p.para} estará interessado em ${p.nome}${p.de ? ` (${p.de})` : ' (livre)'}. Nada confirmado.`,
    (p) => `Fala-se de ${p.nome}${p.de ? ` (${p.de})` : ''} no ${p.para}. Por agora, só conversa. Nada confirmado.`,
    (p) => `O nome de ${p.nome} circula no ${p.para}${p.de ? `; o ${p.de} não comenta` : ''}. Nada confirmado.`,
  ],
  tom_elogio: [
    (p) => `A imprensa elogia o ${p.nome}: ${p.forma}, ${p.lugar}.`,
    (p) => `Boa fase do ${p.nome}, aplaudida nos jornais: ${p.forma}, ${p.lugar}.`,
    (p) => `O ${p.nome} está em alta: ${p.forma}, ${p.lugar}.`,
  ],
  tom_neutro: [
    (p) => `O ${p.nome} segue dentro do esperado: ${p.forma}, ${p.lugar}.`,
    (p) => `Nada de alarmes no ${p.nome}: ${p.forma}, ${p.lugar}.`,
    (p) => `Época tranquila para o ${p.nome}: ${p.forma}, ${p.lugar}.`,
  ],
  tom_critica: [
    (p) => `A imprensa critica o ${p.nome}: ${p.forma}, ${p.lugar}, abaixo do esperado.`,
    (p) => `Os jornais não poupam o ${p.nome}: ${p.forma}, ${p.lugar}. Esperava-se mais.`,
    (p) => `Dúvidas sobre o ${p.nome}: ${p.forma}, ${p.lugar}, aquém do objectivo.`,
  ],
  tom_pressao: [
    (p) => `Pressão sobre o ${p.nome}${p.tr}: ${p.forma}, ${p.lugar}. Pede-se uma reacção já.`,
    (p) => `Ambiente pesado no ${p.nome}${p.tr}: ${p.forma}, ${p.lugar}. Exige-se uma resposta.`,
    (p) => `O ${p.nome} está sob fogo${p.tr}: ${p.forma}, ${p.lugar}.`,
  ],
  // Jornalista de mercado.
  r_interesse: [
    (p) => `O ${p.para} está interessado em ${p.nome}${p.de ? ` (${p.de})` : ''}. Primeiros contactos.`,
    (p) => `${p.nome}${p.de ? ` (${p.de})` : ''} está na lista do ${p.para}. Contactos iniciados.`,
    (p) => `Exclusivo: o ${p.para} pergunta por ${p.nome}${p.de ? ` ao ${p.de}` : ''}.`,
  ],
  r_interesse_outro: [
    (p) => `O ${p.para} também está interessado em ${p.nome}. Primeiros contactos.`,
    (p) => `Mais um na corrida: o ${p.para} pergunta por ${p.nome}.`,
  ],
  r_conversas: [
    (p) => `Conversas avançadas entre o ${p.para} e o ${p.de} por ${p.nome}.`,
    (p) => `${p.para} e ${p.de} já negoceiam ${p.nome}. Conversas a sério.`,
  ],
  r_acordo_clubes: [
    (p) => `Acordo entre clubes: ${p.para} e ${p.de} acertam ${p.preco} por ${p.nome}. Faltam os termos pessoais.`,
    (p) => `${p.de} aceita: ${p.preco} por ${p.nome}. O ${p.para} passa aos termos com o jogador.`,
  ],
  r_acordo_total: [
    (p) => `Acordo total: ${p.nome} vai para o ${p.para}${p.emp ? ' por empréstimo' : ''}. Falta só anunciar.`,
    (p) => `Está tudo fechado: ${p.nome} é do ${p.para}${p.emp ? ' (empréstimo)' : ''}. Anúncio para breve.`,
  ],
  r_hwg: [
    (p) => `${p.nome} para o ${p.para}, HERE WE GO! ${p.de ? `Acordo com o ${p.de} por ${p.preco}` : 'Chega livre'}; contrato fechado com o jogador.`,
    (p) => `HERE WE GO! ${p.nome} vai para o ${p.para}. ${p.de ? `${p.preco} ao ${p.de}` : 'A custo zero'}, termos pessoais assinados.`,
  ],
  r_caiu: [
    (p) => `Caiu: ${p.nome} já não vai para o ${p.para}${p.motivo ? ` (${p.motivo})` : ''}.`,
    (p) => `Negócio morto: ${p.nome} já não muda para o ${p.para}${p.motivo ? ` (${p.motivo})` : ''}.`,
  ],
  r_caiu_errado: [
    (p) => `Caiu: o ${p.para} não avança por ${p.nome}. Não há negócio.`,
    (p) => `O ${p.para} desiste de ${p.nome}. Fica por aqui.`,
  ],
  r_fuga: [
    (p) => `Informação: o ${p.para} está em conversações com o ${p.de} por ${p.nome}.`,
    (p) => `Sei que o ${p.para} já falou com o ${p.de} sobre ${p.nome}.`,
  ],
};

/** Forma `k` da categoria: roda com o período (semana ou jornada) e o índice do item nesse período. */
export function forma(cat: string, periodo: number, i = 0): number {
  const n = FRASES[cat].length;
  return (periodo + i + (hash32('frase', cat) % n)) % n;
}

export function frase(cat: string, periodo: number, p: P, i = 0): string {
  return FRASES[cat][forma(cat, periodo, i)](p);
}

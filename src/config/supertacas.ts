// Supertaças (pedido do utilizador, 18/12/2026): no início da época, o campeão da liga contra o vencedor da taça
// principal da época anterior (se for o mesmo clube, entra o vice da liga). Excepções com o formato a quatro (Espanha,
// Itália, Turquia, Grécia, Arábia Saudita): campeão e vice da liga, vencedor e finalista da taça, meias-finais e final em
// campo neutro, noutra altura da época. A UEFA Super Cup (Supertaça Europeia) junta os vencedores da Liga dos Campeões e da Liga Europa.
// Semanas contadas desde a segunda-feira da semana de 1 de Julho (calendário "ago_mai"; 1.ª jornada na semana 5).
// Prémios em euros por ronda jogada (a última é a final) e o extra do vencedor; pagos no dia do jogo. Valores
// "estimado" quando não há fonte pública fiável (a receita destas provas é sobretudo bilheteira e direitos do
// organizador); a da Community Shield vai para instituições de caridade.

export interface CfgSupertaca {
  id: string;
  nome: string;
  /** Liga principal do país (onde se lê o campeão, o vice e a taça principal). */
  liga: string;
  /** 'final': jogo único entre dois; 'quatro': meias-finais (campeão × finalista da taça, vencedor da taça × vice) e final. */
  formato: 'final' | 'quatro';
  /** Semana e dias (0 = segunda) de cada ronda: uma entrada no formato 'final', duas no 'quatro'. */
  rondas: { semana: number; dias: number[] }[];
  /** Campo neutro (senão joga em casa do campeão da liga). */
  neutra: boolean;
  premios: { rondas_eur: number[]; campeao_extra_eur: number; confianca: 'A' | 'B' | 'estimado'; fonte: string };
}

/** Rondas típicas: final a abrir a época (quarta-feira antes da 1.ª jornada, já dentro da janela dos prémios, que abre a 1
 *  de Agosto no fim da semana 4) e o formato a quatro de Inverno (quartas). */
const AGOSTO = [{ semana: 5, dias: [2] }];
const INVERNO_4 = [{ semana: 27, dias: [2] }, { semana: 28, dias: [2] }];

export const SUPERTACAS: { nacionais: CfgSupertaca[]; europeia: CfgSupertaca & { de: [string, string] }; reputacao: { vencedor: number } } = {
  nacionais: [
    { id: 'POR-SUP', nome: 'Supertaça Cândido de Oliveira', liga: 'POR1', formato: 'final', rondas: AGOSTO, neutra: true,
      premios: { rondas_eur: [300000], campeao_extra_eur: 200000, confianca: 'estimado', fonte: 'FPF: receita de bilheteira e TV repartida; sem tabela pública' } },
    { id: 'ENG-SUP', nome: 'Community Shield', liga: 'ENG1', formato: 'final', rondas: AGOSTO, neutra: true,
      premios: { rondas_eur: [0], campeao_extra_eur: 0, confianca: 'A', fonte: 'FA: a receita do jogo vai para instituições de caridade' } },
    { id: 'ESP-SUP', nome: 'Supercopa de España', liga: 'ESP1', formato: 'quatro', rondas: INVERNO_4, neutra: true,
      premios: { rondas_eur: [2500000, 2000000], campeao_extra_eur: 1500000, confianca: 'estimado', fonte: 'Supercopa na Arábia Saudita (≈ €40 M por edição, parte para a federação); repartição por clube estimada' } },
    { id: 'ITA-SUP', nome: 'Supercoppa Italiana', liga: 'ITA1', formato: 'quatro', rondas: [{ semana: 24, dias: [2] }, { semana: 25, dias: [2] }], neutra: true,
      premios: { rondas_eur: [1600000, 1500000], campeao_extra_eur: 1500000, confianca: 'estimado', fonte: 'Supercoppa em Riade (≈ €23 M por edição); repartição por clube estimada' } },
    { id: 'GER-SUP', nome: 'DFL-Supercup', liga: 'GER1', formato: 'final', rondas: AGOSTO, neutra: false,
      premios: { rondas_eur: [300000], campeao_extra_eur: 0, confianca: 'estimado', fonte: 'DFL: no estádio do campeão (bilheteira para o anfitrião); parte da TV estimada' } },
    { id: 'FRA-SUP', nome: 'Trophée des Champions', liga: 'FRA1', formato: 'final', rondas: [{ semana: 27, dias: [3] }], neutra: true,
      premios: { rondas_eur: [800000], campeao_extra_eur: 400000, confianca: 'estimado', fonte: 'LFP: jogado no estrangeiro em Janeiro (taxa do anfitrião); repartição estimada' } },
    { id: 'NED-SUP', nome: 'Johan Cruijff Schaal', liga: 'NED1', formato: 'final', rondas: AGOSTO, neutra: false,
      premios: { rondas_eur: [150000], campeao_extra_eur: 100000, confianca: 'estimado', fonte: 'KNVB; estimado' } },
    { id: 'TUR-SUP', nome: 'Süper Kupa', liga: 'TUR1', formato: 'quatro', rondas: INVERNO_4, neutra: true,
      premios: { rondas_eur: [500000, 500000], campeao_extra_eur: 500000, confianca: 'estimado', fonte: 'TFF (formato a quatro em Janeiro); estimado' } },
    { id: 'GRE-SUP', nome: 'Supertaça da Grécia', liga: 'GRE1', formato: 'quatro', rondas: INVERNO_4, neutra: true,
      premios: { rondas_eur: [150000, 150000], campeao_extra_eur: 150000, confianca: 'estimado', fonte: 'EPO (formato a quatro em Janeiro); estimado' } },
    { id: 'KSA-SUP', nome: 'Supertaça Saudita', liga: 'KSA1', formato: 'quatro', rondas: [{ semana: 5, dias: [1] }, { semana: 6, dias: [2] }], neutra: true,
      premios: { rondas_eur: [1000000, 1000000], campeao_extra_eur: 1000000, confianca: 'estimado', fonte: 'SAFF (formato a quatro em Agosto, no estrangeiro); estimado' } },
    { id: 'POL-SUP', nome: 'Superpuchar Polski', liga: 'POL1', formato: 'final', rondas: AGOSTO, neutra: false,
      premios: { rondas_eur: [100000], campeao_extra_eur: 50000, confianca: 'estimado', fonte: 'PZPN; estimado' } },
    { id: 'BRA-SUP', nome: 'Supercopa do Brasil', liga: 'BRA1', formato: 'final', rondas: AGOSTO, neutra: true,
      premios: { rondas_eur: [800000], campeao_extra_eur: 800000, confianca: 'B', fonte: 'CBF: campeão R$ 10 M, vice R$ 5 M' } },
    { id: 'ARG-SUP', nome: 'Supercopa Argentina', liga: 'ARG1', formato: 'final', rondas: AGOSTO, neutra: true,
      premios: { rondas_eur: [200000], campeao_extra_eur: 200000, confianca: 'estimado', fonte: 'AFA; estimado' } },
    { id: 'JPN-SUP', nome: 'Supertaça do Japão', liga: 'JPN1', formato: 'final', rondas: AGOSTO, neutra: true,
      premios: { rondas_eur: [120000], campeao_extra_eur: 60000, confianca: 'B', fonte: 'JFA: vencedor ¥30 M, vencido ¥20 M' } },
    { id: 'UAE-SUP', nome: 'Supertaça dos EAU', liga: 'UAE1', formato: 'final', rondas: AGOSTO, neutra: true,
      premios: { rondas_eur: [200000], campeao_extra_eur: 200000, confianca: 'estimado', fonte: 'UAEFA; estimado' } },
    { id: 'URU-SUP', nome: 'Supercopa Uruguaya', liga: 'URU1', formato: 'final', rondas: AGOSTO, neutra: true,
      premios: { rondas_eur: [100000], campeao_extra_eur: 100000, confianca: 'estimado', fonte: 'AUF; estimado' } },
    { id: 'COL-SUP', nome: 'Superliga de Colombia', liga: 'COL1', formato: 'final', rondas: AGOSTO, neutra: false,
      premios: { rondas_eur: [100000], campeao_extra_eur: 100000, confianca: 'estimado', fonte: 'Dimayor; estimado' } },
    { id: 'ECU-SUP', nome: 'Supercopa Ecuador', liga: 'ECU1', formato: 'final', rondas: AGOSTO, neutra: true,
      premios: { rondas_eur: [150000], campeao_extra_eur: 150000, confianca: 'estimado', fonte: 'FEF; estimado' } },
  ],
  europeia: { id: 'UESC', nome: 'UEFA Super Cup', liga: '', de: ['UCL', 'UEL'], formato: 'final', rondas: [{ semana: 6, dias: [2] }], neutra: true,
    premios: { rondas_eur: [4000000], campeao_extra_eur: 1000000, confianca: 'A', fonte: 'UEFA: €4 M por participante, +€1 M ao vencedor' } },
  /** Bónus no alvo da reputação do vencedor (a taça vale 2, o título 2). O peso do título nos prémios individuais está em
   *  config/premios.ts (titulos.supertaca). */
  reputacao: { vencedor: 0.5 },
};

export const IDS_SUPERTACAS = new Set([...SUPERTACAS.nacionais.map((s) => s.id), SUPERTACAS.europeia.id]);
export const cfgSupertaca = (id: string): CfgSupertaca | undefined => (id === SUPERTACAS.europeia.id ? SUPERTACAS.europeia : SUPERTACAS.nacionais.find((s) => s.id === id));

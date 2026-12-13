import { CONFEDERACAO_FM } from './paisesFm.ts';
// Confederação de cada país (nacionalidade = país de formação). Estrangeiro = fora da confederação do clube.
export const CONFEDERACAO_PAIS: Record<string, string> = {
  ENG: 'UEFA', FRA: 'UEFA', GER: 'UEFA', NED: 'UEFA', ESP: 'UEFA', POR: 'UEFA', TUR: 'UEFA', ITA: 'UEFA', BEL: 'UEFA', SCO: 'UEFA', POL: 'UEFA', NOR: 'UEFA', CZE: 'UEFA',
  GRE: 'UEFA', CRO: 'UEFA', AUT: 'UEFA', SUI: 'UEFA', DEN: 'UEFA', SWE: 'UEFA', CYP: 'UEFA', ISR: 'UEFA', UKR: 'UEFA', HUN: 'UEFA', ROU: 'UEFA', SRB: 'UEFA', AZE: 'UEFA',
  BRA: 'CONMEBOL', ARG: 'CONMEBOL', COL: 'CONMEBOL', URU: 'CONMEBOL', ECU: 'CONMEBOL',
  JPN: 'AFC', KSA: 'AFC', KOR: 'AFC', UAE: 'AFC',
  USA: 'CONCACAF', MEX: 'CONCACAF',
  MAR: 'CAF', NGA: 'CAF', CIV: 'CAF', SEN: 'CAF', EGY: 'CAF', GHA: 'CAF', RSA: 'CAF', COD: 'CAF', TUN: 'CAF', ALG: 'CAF',
  // Países elegíveis para o olheiro de jovens (plano juvenil).
  IRL: 'UEFA', LUX: 'UEFA', FIN: 'UEFA', ISL: 'UEFA', BIH: 'UEFA', MNE: 'UEFA', MKD: 'UEFA', ALB: 'UEFA', KOS: 'UEFA', SVN: 'UEFA', SVK: 'UEFA', BUL: 'UEFA',
  RUS: 'UEFA', MDA: 'UEFA', LTU: 'UEFA', LVA: 'UEFA', EST: 'UEFA',
  CHI: 'CONMEBOL', PER: 'CONMEBOL', BOL: 'CONMEBOL', PAR: 'CONMEBOL', VEN: 'CONMEBOL', CAN: 'CONCACAF',
  CMR: 'CAF', ANG: 'CAF', CHN: 'AFC', IND: 'AFC', AUS: 'AFC', NZL: 'OFC',
};
// Países que só aparecem pelas nacionalidades do FM27 (Prompt 13): confederação, sem mexer nos de cima.
for (const [p, c] of Object.entries(CONFEDERACAO_FM)) CONFEDERACAO_PAIS[p] ??= c;

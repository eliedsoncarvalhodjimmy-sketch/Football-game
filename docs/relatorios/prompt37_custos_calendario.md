# Prompt 37: custos realistas e calendário de pagamentos

Mundo gerado, 5 épocas simuladas, sementes 2026 e 7. Percentagens sobre a receita sem vendas de jogadores (mediana dos clubes). «O+M+V» = operacionais + manutenção + viagens.
## Antes e depois, por divisão (semente 2026 / semente 7)
| Divisão | Época | Salários antes | Salários depois | O+M+V antes | O+M+V depois | Encargos depois | Prejuízo antes | Prejuízo depois |
|---|---|---|---|---|---|---|---|---|
| 1.ª | 1.ª | 59 / 58% | 58 / 57% | 21,3 / 21,1% | 29,1 / 29,0% | 3,7 / 3,6% | 41 / 39% | 57 / 58% |
| 1.ª | 5.ª | 66 / 67% | 48 / 47% | 21,9 / 21,5% | 29,6 / 29,2% | 4,0 / 4,1% | 62 / 57% | 51 / 46% |
| 2.ª | 5.ª | 72 / 73% | 55 / 53% | 22,7 / 21,9% | 28,7 / 27,8% | 7,6 / 7,0% | 83 / 84% | 78 / 73% |
| 3.ª e abaixo | 5.ª | 80 / 68% | 61 / 55% | 24,6 / 23,7% | 31,7 / 30,4% | 9,9 / 9,8% | 94 / 94% | 86 / 92% |

## Metas
| Meta | Resultado | |
|---|---|---|
| O+M+V na 1.ª divisão 29–35% | 29,6 / 29,2% na 5.ª época | cumprida |
| O+M+V nas outras 26–36% | 27,8–33,3% | cumprida |
| Salários 45–58% após 5 épocas (1.ª div.) | 48 / 47% | cumprida |
| Clubes com prejuízo 35–55% (1.ª div.) | 51 / 46% | cumprida |
| Crise até +5 pontos (1.ª div., 5.ª época) | 1,1 / 1,3% (antes 2,6 / 2,4%) | cumprida |
| Administrações + recuperações até 1,5× | 4 contra 9; 3 contra 4 | cumprida |
| Semana do mundo abaixo de 2 s | mediana 0,9 s (antes 0,7 s), com quatro processos ao mesmo tempo | cumprida |

Nas 2.as divisões e abaixo a maioria dos clubes continua com prejuízo, como já acontecia antes; cobrem-no com vendas, dono e reservas. Em 10 épocas (semente 2026) as crises na 1.ª divisão ficam entre 0 e 1,6%, sem espiral. Com os dados reais, duas carreiras de 4 épocas (um clube grande e um pequeno), a gravar e a reabrir todos os anos, acabaram sem erros. Na aplicação montada, também com os dados reais, jogou-se uma época e a mudança para a seguinte (44 partidas), fechando a aplicação à força duas vezes: reabriu no mesmo dia em menos de 2 s e sem erros.

## O que foi ajustado (pela ordem pedida)
1. Funcionamento 2 pontos abaixo: 12 / 17 / 13 / 11% conforme a receita-base.
2. Comercial e marketing de 18% para 15% (o mínimo permitido era 14%).
3. Salários sustentáveis: margem de 5% para 14%, mínimo de 42% para 33%. O ajuste anual dos salários da IA passa a respeitar este valor e as renovações sem folga sobem no máximo 5%. Os clubes da IA passam também a antecipar a falta de dinheiro: compram menos e vendem mais cedo (perdas de pontos por caixa negativa em 3 épocas: cerca de 280 sem isto, 157 com isto; limite do teste antigo 209).

Receitas, taxas de encargos, imposto sobre o lucro, fair play e contratos existentes não mudaram. Com os valores originais do documento, os salários ficavam em 63% e os clubes com prejuízo em 78 e 79% na 5.ª época.

## Oito clubes, 1.ª época, M€ (% da receita sem vendas)
| Clube | | Receita | Salários | Equipa técnica | Encargos | Outros salários | Operacionais | Manutenção | Viagens | Resultado |
|---|---|---|---|---|---|---|---|---|---|---|
| Brackcombe Town (ENG, 1.ª) | antes | 889.7 | 433.5 (49%) | 39.0 (4%) | 0.0 (0%) | 35.6 (4%) | 188.3 (21%) | 16.9 (2%) | 4.8 (1%) | -35.0 |
| Brackcombe Town (ENG, 1.ª) | depois | 827.3 | 427.3 (52%) | 39.0 (5%) | 70.0 (8%) | 52.7 (6%) | 160.8 (19%) | 16.9 (2%) | 3.9 (0%) | -165.6 |
| Oakholt City (ENG, 1.ª) | antes | 188.0 | 116.1 (62%) | 8.1 (4%) | 0.0 (0%) | 8.4 (4%) | 28.8 (15%) | 2.9 (2%) | 1.1 (1%) | -17.3 |
| Oakholt City (ENG, 1.ª) | depois | 179.6 | 105.7 (59%) | 8.2 (5%) | 17.1 (10%) | 13.8 (8%) | 40.9 (23%) | 2.9 (2%) | 1.0 (1%) | +11.6 |
| Real Riberrada (ESP, 1.ª) | antes | 282.5 | 135.8 (48%) | 10.7 (4%) | 0.0 (0%) | 11.4 (4%) | 46.5 (16%) | 4.2 (1%) | 2.9 (1%) | -30.3 |
| Real Riberrada (ESP, 1.ª) | depois | 267.5 | 127.9 (48%) | 10.9 (4%) | 2.3 (1%) | 16.1 (6%) | 57.4 (21%) | 4.2 (2%) | 2.9 (1%) | -26.2 |
| TSV Tannau (GER, 1.ª) | antes | 128.6 | 88.2 (69%) | 6.9 (5%) | 0.0 (0%) | 6.0 (5%) | 19.3 (15%) | 3.1 (2%) | 0.7 (1%) | +2.6 |
| TSV Tannau (GER, 1.ª) | depois | 127.5 | 96.5 (76%) | 6.9 (5%) | 0.8 (1%) | 10.2 (8%) | 32.4 (25%) | 3.1 (2%) | 0.7 (1%) | -29.6 |
| AC Castelchiaro (ITA, 2.ª) | antes | 12.8 | 6.6 (51%) | 0.5 (4%) | 0.0 (0%) | 0.6 (5%) | 2.1 (17%) | 0.4 (3%) | 0.1 (1%) | +1.5 |
| AC Castelchiaro (ITA, 2.ª) | depois | 12.7 | 5.9 (46%) | 0.5 (4%) | 0.7 (6%) | 0.9 (7%) | 2.6 (20%) | 0.4 (3%) | 0.1 (1%) | -1.0 |
| AS Verfort (FRA, 1.ª) | antes | 81.4 | 51.7 (64%) | 3.5 (4%) | 0.0 (0%) | 4.1 (5%) | 14.7 (18%) | 1.3 (2%) | 0.5 (1%) | -12.2 |
| AS Verfort (FRA, 1.ª) | depois | 80.3 | 49.0 (61%) | 3.5 (4%) | 14.7 (18%) | 6.4 (8%) | 20.6 (26%) | 1.3 (2%) | 0.5 (1%) | -47.2 |
| União de Quinta das Lajes (POR, 1.ª) | antes | 25.0 | 16.0 (64%) | 1.0 (4%) | 0.0 (0%) | 1.1 (4%) | 3.7 (15%) | 0.9 (4%) | 0.2 (1%) | +0.0 |
| União de Quinta das Lajes (POR, 1.ª) | depois | 24.9 | 15.7 (63%) | 1.0 (4%) | 0.9 (4%) | 1.8 (7%) | 5.0 (20%) | 0.9 (4%) | 0.2 (1%) | -1.6 |
| Clube Atlético Pouso das Pedras (BRA, 1.ª) | antes | 95.8 | 38.3 (40%) | 3.7 (4%) | 0.0 (0%) | 4.3 (4%) | 16.5 (17%) | 2.4 (2%) | 1.8 (2%) | +33.4 |
| Clube Atlético Pouso das Pedras (BRA, 1.ª) | depois | 85.4 | 35.9 (42%) | 3.7 (4%) | 4.3 (5%) | 6.2 (7%) | 20.6 (24%) | 2.4 (3%) | 1.4 (2%) | +34.3 |

Os clubes são inventados. O resultado inclui vendas e compras de jogadores, por isso não muda só pelos custos.

## Gravações antigas
Uma gravação da versão anterior, com o mundo gerado e com os dados reais, abriu com a caixa igual ao cêntimo e jogou 300 dias até Agosto seguinte. O calendário começou no dia 1 do mês seguinte, a mensagem chegou e os custos novos entraram a 1 de Julho com 60%. Pior dia: 2,3 s e 3,5 s.

## A confirmar
Encargos sociais de Espanha acima do tecto, Alemanha, Países Baixos, EUA, Arábia Saudita, Argentina e «Resto».

Capturas a 390 px: `prompt37/balanco.png`, `prompt37/proximos_pagamentos.png`, `prompt37/aviso_director.png`.

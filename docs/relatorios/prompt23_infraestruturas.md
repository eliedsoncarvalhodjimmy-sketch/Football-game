# Prompt 23 — Infraestruturas realistas: relatório

Dados: modo `gerado` (o mundo fictício do repositório), 874 clubes em ligas, 50 épocas aceleradas
(`tests/infra23Acelerado.ts`). Sementes: 2026, 7, 101, 555, 9001 e 31337.

A simulação acelerada corre só o motor das infraestruturas:

- 52 semanas de custos, obras e projectos;
- 12 meses de licenciamento e da IA das instalações;
- a procura de metade dos jogos pelo modelo do Prompt 22 (adversário médio);
- subidas e descidas simplificadas entre o 1.º e o 2.º escalão de cada país (2 por ano, ao acaso, entre o quarto de baixo e o de cima);
- o fecho da época.

A caixa recebe de volta a manutenção, que no jogo é paga pela receita corrente, mais 3% da receita por ano.

## 50 épocas: projectos de estádio (total do mundo, por década)

| Semente | Estádios novos | Ampliações | Renovações | Fechos de sectores | Avisos de licença | Licenças perdidas | Sanções | Cancelados | Atrasados |
|---|---|---|---|---|---|---|---|---|---|
| 2026 | 4 / 7 / 5 / 2 / 0 | 62 / 15 / 17 / 18 / 9 | 134 / 303 / 467 / 180 / 398 | 261 | 527 | 4 | 0 | 1 | 5 |
| 7 | 5 / 8 / 7 / 2 / 0 | 54 / 18 / 20 / 13 / 17 | 116 / 321 / 457 / 177 / 414 | 272 | 547 | 5 | 0 | 0 | 7 |
| 101 | 4 / 8 / 5 / 1 / 2 | 56 / 19 / 24 / 12 / 4 | 137 / 312 / 469 / 192 / 406 | 256 | 556 | 8 | 0 | 0 | 9 |
| 555 | 5 / 8 / 8 / 0 / 1 | 61 / 10 / 26 / 13 / 13 | 128 / 306 / 476 / 182 / 421 | 256 | 580 | 7 | 0 | 4 | 7 |
| 9001 | 7 / 9 / 3 / 1 / 2 | 55 / 16 / 22 / 10 / 12 | 140 / 256 / 508 / 180 / 379 | 265 | 565 | 2 | 0 | 1 | 10 |
| 31337 | 8 / 6 / 5 / 3 / 1 | 65 / 13 / 21 / 7 / 8 | 136 / 290 / 472 / 186 / 394 | 270 | 509 | 7 | 0 | 0 | 3 |

**Projectos.** Cerca de 1 600 projectos por semente: 72% decididos pela IA e 28% pela licença. A licença
lança-os sobretudo pelo estado do estádio (cerca de 90% dos avisos); seguem-se a capacidade e as instalações.

**Ampliações.** As da 1.ª década são o acerto inicial: estádios do gerador mais pequenos do que a procura nas
ligas grandes, e clubes que sobem abaixo do mínimo da liga. Depois ficam em 10 a 25 por década no mundo, com
no máximo um quarto dos clubes de cada liga por década. Ligas com mais obras (semente 2026, por década):

| Liga | Por década |
|---|---|
| GER1 | 7 / 1 / 6 / 1 / 4 |
| ENG1 | 7 / 0 / 2 / 3 / 1 |
| ITA1 | 5 / 2 / 2 / 2 / 1 |

**Estádios novos.** Só nas ligas ricas (ENG1, ESP1, GER1, BRA1, FRA1, ITA1).

**Renovações.** Cerca de 1,7 por clube em 50 anos, ou seja uma a cada 29 anos. O desgaste é de 1,5 a 3 pontos
de estado por ano. A IA renova abaixo de 45 (com probabilidade de 20% ao ano) ou abaixo do mínimo da licença
mais 5. O pico da 3.ª década é o envelhecimento sincronizado dos estádios do arranque.

**Fechos de sectores.** No máximo um por clube, até nova obra de lotação, e com várias condições:

- ocupação abaixo de 50% em 3 épocas;
- ocupação abaixo de 85% da média da liga;
- probabilidade de 15% ao ano;
- capacidade final acima do piso;
- 12 anos sem outra obra de lotação.

**Licenças perdidas.** São raras: 2 a 8 por semente em 50 anos. Acontecem quando um clube sobe com um estádio
abaixo de 80% do mínimo e joga noutro estádio durante a ampliação.

**Cancelados e atrasados.** Também raros (0,2% a 0,6% dos projectos). Vêm da descida, de uma crise financeira
ou de uma mudança de dono.

## Ocupação, pressão, clubes pequenos, Qualidade e Condição

**Ocupação por liga.** Arranque (calibrado pelo Prompt 22) contra o fim, com os mesmos clubes, semente 2026:

| Liga | Arranque | Fim |
|---|---|---|
| ENG1 | 0,966 | 0,964 |
| ESP1 | 0,804 | 0,798 |
| GER1 | 0,958 | 0,958 |
| POR1 | 0,597 | 0,639 |
| BRA1 | 0,592 | 0,634 |
| USA1 | 0,750 | 0,741 |
| KSA1 | 0,340 | 0,363 |
| AFR1 | 0,353 | 0,381 |
| UAE1 | 0,252 | 0,265 |

O desvio máximo em qualquer liga e semente é de 4,7 pontos percentuais.

**Pressão de lotação.** O máximo de 3 anos é de 4,4 a 5,6: um clube grande num estádio pequeno, à espera
de licença e de condições para obra.

**Clubes pequenos.** Os clubes com reputação abaixo de 55 nunca passam a maior capacidade de um clube pequeno
no arranque (25 900–31 100 lugares).

**Qualidade e Condição.** Médias dos 6 blocos por escalão, ao fim de cada década (semente 2026):

| Escalão | Década 1 | Década 2 | Década 3 | Década 4 | Década 5 |
|---|---|---|---|---|---|
| 1 | 4,15 / 81 | 5,10 / 69 | 5,20 / 65 | 5,20 / 63 | 5,22 / 61 |
| 2 | 2,95 / 77 | 3,49 / 66 | 3,57 / 62 | 3,60 / 61 | 3,58 / 61 |
| 3 | 2,32 / 77 | 2,83 / 67 | 2,89 / 63 | 2,90 / 63 | 2,90 / 64 |
| 4 | 2,20 / 75 | 2,52 / 68 | 2,54 / 68 | 2,54 / 66 | 2,54 / 67 |

A Qualidade sobe na 1.ª década, até ao tecto da reputação, e depois estabiliza. A Condição fica entre 55 e 70
porque a IA renova os blocos abaixo de 50.

**Desempenho.** 50 épocas do mundo inteiro demoram cerca de 4 s, ou seja 1,6 ms por semana do mundo.

**Gravação.** O `p23` ocupa n × 82 × 8 bytes, cerca de 0,6 MB com os clubes do modo gerado.

## Efeitos por instalação (Qualidade com Condição 85; entre parênteses, com Condição 50)

O nível efectivo de cada bloco é 1 + 9·f(Q)·g(C), com:

- f(Q) = (1 − e^(−0,25Q)) / (1 − e^(−2,5)), o que dá retorno decrescente;
- g(C) = min(1; 0,4 + 0,6·C/85).

O efeito é (nível − 5)/5, de −1 a +1: um bloco médio no nível 5 é neutro. O efeito de cada instalação no
máximo (Q 10, C ≥ 85) é este:

- **Campos de treino:** +2 pontos de desenvolvimento, cerca de +8% de evolução.
- **Ginásio:** recuperação +10%.
- **Clínica:** lesões −20%.
- **Reabilitação:** recaídas −25%. As recaídas contam como 20% das lesões, por isso a taxa total desce 5%.
- **Campos juvenis:** desenvolvimento das camadas jovens +10%.
- **Residência:** jovens de fora entre 0% e 20%; um clube típico fica nos 10%.

O teto combinado das lesões é de max(15%, 20%), igual ao da clínica.

| Q | Nível | Campos de treino | Ginásio | Clínica (lesões) | Reabilitação (recaídas) | Campos juvenis | Residência (jovens de fora) |
|---|---|---|---|---|---|---|---|
| 1 | 3,2 (2,6) | −0,7 pts (−1,0) | −3,7% | +7,3% (+9,5%) | +9,2% | −3,7% | 6,3% (5,3%) |
| 3 | 6,2 (4,9) | +0,5 pts (0,0) | +2,3% | −4,7% (+0,4%) | −5,9% | +2,3% | 12,3% (9,8%) |
| 5 | 8,0 (6,3) | +1,2 pts (+0,5) | +6,0% | −12,0% (−5,1%) | −15,0% | +6,0% | 16,0% (12,5%) |
| 7 | 9,1 (7,1) | +1,6 pts (+0,8) | +8,2% | −16,4% (−8,4%) | −20,5% | +8,2% | 18,2% (14,2%) |
| 9 | 9,8 (7,6) | +1,9 pts (+1,0) | +9,5% | −19,1% (−10,4%) | −23,9% | +9,5% | 19,5% (15,2%) |
| 10 | 10,0 (7,8) | +2,0 pts (+1,1) | +10,0% | −20,0% (−11,1%) | −25,0% | +10,0% | 20,0% (15,6%) |

## Departamento de Scouting

| Q | Máximo de olheiros (3 + 1,1Q) | Tecto do olheiro (4 + 1,5Q, ±2) | Cobertura (0,30 + 0,07Q) | Ganho de conhecimento, jovens | Ganho de conhecimento, seniores |
|---|---|---|---|---|---|
| 1 | 4 | 6 | 0,37 | 0,82 | 0,92 |
| 3 | 6 | 9 | 0,51 | 0,91 | 0,96 |
| 5 | 9 | 12 | 0,65 | 1,00 | 1,00 |
| 7 | 11 | 15 | 0,79 | 1,09 | 1,04 |
| 9 | 13 | 18 | 0,93 | 1,18 | 1,08 |
| 10 | 14 | 19 | 1,00 | 1,23 | 1,09 |

A precisão do olheiro é igual a a·(nível/20) + b·(cobertura × familiaridade):

- nos jovens, a = 0,25 e b = 0,75;
- nos seniores, a = 0,70 e b = 0,30.

O ganho diário de conhecimento é multiplicado por (0,5 + precisão) / (0,5 + precisão de referência com Q 5).
Os valores da tabela são para um olheiro de nível 12 com familiaridade 1.

**Q 3 contra Q 9:** +30% de conhecimento por dia nos jovens e +12% nos seniores. O teste
`tests/infra23.test.ts` exige mais de 30% nos jovens, mais de 5% nos seniores, e que a diferença seja maior nos jovens.

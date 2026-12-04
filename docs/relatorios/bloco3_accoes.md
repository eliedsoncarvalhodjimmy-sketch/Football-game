# Prompt 13, Bloco 3 — acções e atributos (PARAGEM 3)

Gerado no modo `gerado` (mundo fictício: nomes de clubes e jogadores inventados). Scripts: auditoria pelo código (`grep` dos leitores de cada atributo) e relatos do modo detalhado com os valores das acções.

## 1. Cada atributo e onde é lido

"Acções": entram nos três motores (o detalhado e o 2D resolvem-nas; o rápido através dos ratings). "Lido directamente": efeitos que não são duelos, evolução, geração, estilos.

| Atributo | Acções (lado) | Ratings do rápido | Lido directamente em |
|---|---|---|---|
| Cruzamento | cruzamento.at, cruzamento_gr.at | criacao | 2D, estilos/jogadas |
| Drible | drible.at, isolado.at | criacao, finalizacao | 2D, estilos/jogadas |
| Finalização | finalizacao.at, isolado.at | finalizacao | rápido, estilos/falso 9, estilos/jogadas |
| Primeiro toque | recepcao.at, pressao.def | construcao | estilos/falso 9, estilos/jogadas |
| Cabeceamento | aereo.at, aereo.def | finalizacao, defesa_area, aereo | estilos/falso 9, 2D, estilos/jogadas |
| Passe | passe_curto.at | construcao, criacao | estilos/falso 9, 2D, estilos/jogadas |
| Passe longo | passe_longo.at | construcao, criacao | 2D, estilos/jogadas |
| Remate de longe | remate_longe.at | finalizacao | 2D, estilos/jogadas |
| Desarme | drible.def, choque.def | defesa_area, transicao | rápido, estilos/falso 9, detalhado, 2D, estilos/jogadas |
| Marcação | recepcao.def, corrida.def, cruzamento.def, aereo.def | pressao, defesa_area, transicao, aereo | estilos/jogadas |
| Técnica | passe_curto.at, passe_longo.at, drible.at, cruzamento.at, finalizacao.at, remate_longe.at, livre.at, canto.at, cruzamento_gr.at | construcao, criacao, finalizacao | estilos/falso 9, 2D, estilos/jogadas |
| Bolas paradas | — | — | geração, estilos/jogadas |
| Antecipação | passe_curto.def, passe_longo.def, drible.def, corrida.at, cruzamento.def, penalti.def, saida_gr.at | criacao, defesa_area, transicao | estilos/falso 9, 2D, estilos/jogadas |
| Compostura | recepcao.at, finalizacao.at, isolado.at, penalti.at, livre.at, pressao.def | construcao, finalizacao | rápido, estilos/jogadas |
| Concentração | passe_curto.def, corrida.def, finalizacao.def | defesa_area, transicao, gr | estilos/falso 9, detalhado, 2D, estilos/jogadas |
| Decisões | passe_curto.at, cruzamento.at, isolado.at, isolado.def, cruzamento_gr.at, saida_gr.def, reposicao_longa.at, reposicao_curta.at, pressao.def | construcao, criacao, finalizacao, gr | estilos/falso 9, detalhado, 2D, estilos/jogadas |
| Determinação | — | — | estilos/falso 9, detalhado, 2D, estilos/jogadas |
| Liderança | — | — | rápido, detalhado, estilos/jogadas |
| Movimentação sem bola | corrida.at, finalizacao.at, saida_gr.at | criacao, finalizacao | estilos/falso 9, 2D, estilos/jogadas |
| Posicionamento | passe_curto.def, passe_longo.def, drible.def, corrida.def, cruzamento.def, finalizacao.def, remate_longe.def, livre.def | defesa_area, transicao, gr | estilos/falso 9, 2D, estilos/jogadas |
| Trabalho de equipa | passe_curto.at, reposicao_longa.def, reposicao_curta.def, pressao.at | construcao, criacao, pressao | estilos/falso 9, 2D, estilos/jogadas |
| Visão | passe_curto.at, passe_longo.at | construcao, criacao | estilos/falso 9, 2D, estilos/jogadas |
| Agressividade | recepcao.def, choque.def, reposicao_longa.def, reposicao_curta.def, pressao.at | pressao, transicao | rápido, detalhado, 2D, estilos/jogadas |
| Capacidade de trabalho | recepcao.def, reposicao_longa.def, reposicao_curta.def, pressao.at | pressao | rápido, 2D, estilos/jogadas |
| Aceleração | drible.at, corrida.at, saida_gr.at, saida_gr.def | criacao, gr | 2D, geração, estilos/jogadas |
| Agilidade | drible.at, drible.def, penalti.def | criacao, defesa_area | 2D, geração, estilos/jogadas |
| Equilíbrio | recepcao.at, drible.at, choque.at | construcao, criacao | 2D, geração, estilos/jogadas |
| Impulsão | passe_longo.def, aereo.at, aereo.def | finalizacao, defesa_area, aereo | 2D, evolução/academia, estilos/jogadas |
| Resistência | reposicao_longa.def, reposicao_curta.def, pressao.at | pressao | rápido, estilos/falso 9, 2D, estilos/jogadas |
| Velocidade | corrida.at, corrida.def, saida_gr.at | criacao, defesa_area, transicao | estilos/falso 9, 2D, geração, estilos/jogadas |
| Força | drible.def, aereo.at, aereo.def, choque.at, choque.def, lancamento_longo.at | finalizacao, defesa_area, transicao, aereo | estilos/falso 9, 2D, geração, estilos/jogadas |
| Reflexos | finalizacao.def, remate_longe.def, isolado.def, penalti.def, livre.def | gr | 2D |
| Jogo aéreo | cruzamento_gr.def | gr | — |
| Comando da área | cruzamento_gr.def | gr | — |
| Pega | finalizacao.def, remate_longe.def | gr | detalhado, 2D |
| Um-contra-um | finalizacao.def, isolado.def | gr | — |
| Jogo com os pés | — | — | 2D, estilos/jogadas |
| Pontapé | reposicao_longa.at | gr | 2D, estilos/jogadas |
| Comunicação | livre.def, cruzamento_gr.def | gr | detalhado, 2D |
| Cantos | canto.at | — | geração |
| Livres | livre.at | — | geração |
| Penáltis | penalti.at | — | — |
| Lançamentos longos | lancamento_longo.at | — | estilos/jogadas |
| Criatividade | drible.at, remate_longe.at | criacao, finalizacao | detalhado, 2D |
| Coragem | aereo.at, aereo.def, choque.at, cruzamento_gr.def | finalizacao, defesa_area, aereo, gr | — |
| Forma física natural | — | — | rápido |
| Excentricidade | — | — | detalhado, 2D |
| Saídas | isolado.def, saida_gr.def | gr | — |
| Socar | — | — | detalhado, 2D |
| Lançamento com a mão | reposicao_curta.at | gr | — |
| Profissionalismo (oculto) | — | — | evolução/academia |
| Ambição (oculto) | — | — | evolução/academia |
| Consistência (oculto) | — | — | rápido, detalhado |
| Propensão a lesões (oculto) | — | — | rápido |
| Adaptabilidade (oculto) | — | — | rápido |
| Pressão (oculto) | penalti.at | — | detalhado |
| Jogo sujo (oculto) | — | — | rápido, detalhado, 2D, geração |
| Jogos importantes (oculto) | — | — | rápido, detalhado, geração |
| Versatilidade (oculto) | — | — | rápido, geração |

Sem uso: 0

## 2. Dois jogos com os lances explicados

Valores das acções na escala 1–20, sem o factor do dia (consistência, forma, moral). Duelo: P = 0,5 + K × (ataque − defesa).

### Jogo 1 (equilibrado): Stourmercombe City 4–2 Hathercombe United

- Stourmercombe City: 4-4-2; capitão Can Taşhan (DD) (liderança 16 → moral 2%); determinação média 13.9 (em desvantagem 2% no ataque); jogos importantes 11.3; GR Felipe Camado (GR), comunicação 20 (erros colectivos ×0.9).
- Hathercombe United: 4-3-3; capitão Lewis Kemby (DE) (liderança 16 → moral 2%); determinação média 13.1 (em desvantagem 2% no ataque); jogos importantes 10.1; GR Arnaud Trabi (GR), comunicação 17 (erros colectivos ×0.9).

| Min | Lance | Explicação |
|---:|---|---|
| 1' | Remate de Julian Mülke (MC) (finalização), xG 0.06 | acção finalizacao.at 11.8 contra finalizacao.def do GR 19.4 → duelo 31% → ajusta o xG da ocasião até ±30% |
| 1' | Thomas Holton (DC) corta a criação de Ibrahima Kouoré (DD) | criação (passes, cruzamento, corrida; criatividade 10) 16.4 contra marcação 18.5 |
| 2' | Can Taşhan (DD) perde a bola para Christos Georakis (MDC) | progressão (passe curto, recepção, drible) 16.9 contra pressão 17.7 |
| 2' | Remate de Andreas Stavpoulos (PL) (finalização), xG 0.08 | acção finalizacao.at 17.2 contra finalizacao.def do GR 17.1 → duelo 50% → ajusta o xG da ocasião até ±30% |
| 2' | **GOLO** de Andreas Stavpoulos (PL), assistência de Thabo Asamoah (EE) | ver o remate acima (normal) |
| 3' | Remate de Thabo Asamoah (EE) (finalização), xG 0.1 | acção finalizacao.at 15.4 contra finalizacao.def do GR 17.1 → duelo 46% → ajusta o xG da ocasião até ±30% |
| 4' | Ibrahima Kouoré (DD) perde a bola para Christos Georakis (MDC) | progressão (passe curto, recepção, drible) 16.0 contra pressão 17.7 |
| 4' | Remate de Daniel Holley (PL) (finalização), xG 0.09 | acção finalizacao.at 17.9 contra finalizacao.def do GR 19.4 → duelo 46% → ajusta o xG da ocasião até ±30% |
| 5' | Remate de Daniel Penwell (ED) (remate de longe), xG 0.03 | acção remate_longe.at 14.6 contra remate_longe.def do GR 19.3 → duelo 38% → ajusta o xG da ocasião até ±30% |
| 5' | Christos Georakis (MDC) perde a bola para Arnaud Mbeoré (PL) | progressão (passe curto, recepção, drible) 14.8 contra pressão 16.0 |
| 5' | Remate de Daniel Holley (PL) (remate de longe), xG 0.04 | acção remate_longe.at 11.6 contra remate_longe.def do GR 19.3 → duelo 31% → ajusta o xG da ocasião até ±30% |
| 6' | Karim BouDawsari (DC) trava Can Taşhan (DD) | penetração (drible, corrida) 18.2 contra marcação 16.0 → 55% para o atacante |
| 7' | Karim BouDawsari (DC) trava Luis Benudo (MDC) | penetração (drible, corrida) 13.4 contra marcação 16.0 → 43% para o atacante |
| 8' | Remate de Luis Benudo (MDC) (finalização), xG 0.11 | acção finalizacao.at 12.5 contra finalizacao.def do GR 17.1 → duelo 39% → ajusta o xG da ocasião até ±30% |
| 8' | Ivan Petinić (EE) trava Chukwuemeka Mbani (DD) | penetração (drible, corrida) 16.8 contra marcação 15.9 → 52% para o atacante |
| 12' | Remate de Daniel Penwell (ED) (finalização), xG 0.08 | acção finalizacao.at 16.5 contra finalizacao.def do GR 19.4 → duelo 43% → ajusta o xG da ocasião até ±30% |
| 12' | **GOLO** de Daniel Penwell (ED), assistência de Thomas Holton (DC) | ver o remate acima (normal) |
| 13' | Karim BouDawsari (DC) corta a criação de Ibrahima Kouoré (DD) | criação (passes, cruzamento, corrida; criatividade 10) 16.4 contra marcação 16.0 |
| 13' | Canto | marcador pela acção "canto" (cantos .75, técnica .25), segue para o duelo aéreo |
| 13' | Daniel Penwell (ED) ganha de cabeça a Andreas Stavpoulos (PL) | aéreo.at 15.8 contra aéreo.def 11.6 → 61% para o atacante |
| 14' | Remate de Luis Benudo (MDC) (finalização), xG 0.09 | acção finalizacao.at 12.5 contra finalizacao.def do GR 17.1 → duelo 39% → ajusta o xG da ocasião até ±30% |
| 16' | Remate de Oliver Bradby (MO) (finalização), xG 0.11 | acção finalizacao.at 18.7 contra finalizacao.def do GR 19.4 → duelo 48% → ajusta o xG da ocasião até ±30% |
| 17' | Ibrahima Kouoré (DD) corta a criação de Oliver Bradby (MO) | criação (passes, cruzamento, corrida; criatividade 18) 15.5 contra marcação 19.2 |
| 22' | Remate de Emiliano Benero (MO) (remate de longe), xG 0.04 | acção remate_longe.at 17.6 contra remate_longe.def do GR 19.3 → duelo 46% → ajusta o xG da ocasião até ±30% |
| 23' | Remate de Andreas Stavpoulos (PL) (finalização), xG 0.09 | acção finalizacao.at 17.2 contra finalizacao.def do GR 17.1 → duelo 50% → ajusta o xG da ocasião até ±30% |
| 23' | Remate de Daniel Holley (PL) (finalização), xG 0.11 | acção finalizacao.at 17.9 contra finalizacao.def do GR 19.4 → duelo 46% → ajusta o xG da ocasião até ±30% |
| 25' | Remate de Arnaud Mbeoré (PL) (remate de longe), xG 0.03 | acção remate_longe.at 11.0 contra remate_longe.def do GR 16.6 → duelo 36% → ajusta o xG da ocasião até ±30% |
| 25' | Remate de Arnaud Mbeoré (PL) (remate de longe), xG 0.04 | acção remate_longe.at 11.0 contra remate_longe.def do GR 16.6 → duelo 36% → ajusta o xG da ocasião até ±30% |
| 27' | Remate de Oliver Kemby (MC) (remate de longe), xG 0.04 | acção remate_longe.at 16.2 contra remate_longe.def do GR 16.6 → duelo 49% → ajusta o xG da ocasião até ±30% |
| 27' | **GOLO** de Oliver Kemby (MC), assistência de Arnaud Mbeoré (PL) | ver o remate acima (longe) |
| 30' | Remate de Daniel Holley (PL) (finalização), xG 0.1 | acção finalizacao.at 17.9 contra finalizacao.def do GR 19.4 → duelo 46% → ajusta o xG da ocasião até ±30% |
| 31' | Remate de Arnaud Mbeoré (PL) (isolado (grande ocasião)), xG 0.36 | acção isolado.at 16.1 contra isolado.def do GR 18.1 → duelo 45% → ajusta o xG da ocasião até ±30% |
| 31' | **GOLO** de Arnaud Mbeoré (PL), assistência de Can Taşhan (DD) | ver o remate acima (grande) |
| 31' | Remate de Lewis Kemby (DE) (remate de longe), xG 0.04 | acção remate_longe.at 14.6 contra remate_longe.def do GR 19.3 → duelo 38% → ajusta o xG da ocasião até ±30% |
| 37' | Remate de Daniel Holley (PL) (finalização), xG 0.12 | acção finalizacao.at 17.9 contra finalizacao.def do GR 19.4 → duelo 46% → ajusta o xG da ocasião até ±30% |
| 38' | Remate de Lewis Kemby (DE) (remate de longe), xG 0.03 | acção remate_longe.at 14.6 contra remate_longe.def do GR 19.3 → duelo 38% → ajusta o xG da ocasião até ±30% |
| 41' | Remate de Arnaud Mbeoré (PL) (isolado (grande ocasião)), xG 0.35 | acção isolado.at 16.1 contra isolado.def do GR 18.1 → duelo 45% → ajusta o xG da ocasião até ±30% |
| 42' | Remate de Arnaud Mbeoré (PL) (isolado (grande ocasião)), xG 0.4 | acção isolado.at 16.1 contra isolado.def do GR 18.1 → duelo 45% → ajusta o xG da ocasião até ±30% |
| 42' | **GOLO** de Arnaud Mbeoré (PL), assistência de Can Taşhan (DD) | ver o remate acima (grande) |
| 52' | Remate de Emiliano Benero (MO) (remate de longe), xG 0.03 | acção remate_longe.at 17.6 contra remate_longe.def do GR 19.3 → duelo 46% → ajusta o xG da ocasião até ±30% |
| 55' | Canto | marcador pela acção "canto" (cantos .75, técnica .25), segue para o duelo aéreo |
| 55' | Felipe Camado (GR): gr agarra o canto (marcador Chukwuemeka Mbani (DD)) | cruzamento_gr.def 19.4 contra canto 16.3; socar 20 / pega 20 → P(socar) 30% |
| 66' | Remate de Daniel Holley (PL) (finalização), xG 0.09 | acção finalizacao.at 17.9 contra finalizacao.def do GR 19.4 → duelo 46% → ajusta o xG da ocasião até ±30% |
| 69' | Entra Daniel Fairham (DE), sai Lewis Kemby (DE) | cansaço: resistência e capacidade de trabalho |
| 70' | Remate de Emiliano Benero (MO) (isolado (grande ocasião)), xG 0.35 | acção isolado.at 15.6 contra isolado.def do GR 19.6 → duelo 40% → ajusta o xG da ocasião até ±30% |
| 70' | **GOLO** de Emiliano Benero (MO), assistência de Oliver Bradby (MO) | ver o remate acima (grande) |
| 73' | Entra Ben Morwell (EE), sai Christos Georakis (MDC) | cansaço: resistência e capacidade de trabalho |
| 84' | Remate de Daniel Penwell (ED) (finalização), xG 0.11 | acção finalizacao.at 16.5 contra finalizacao.def do GR 19.4 → duelo 43% → ajusta o xG da ocasião até ±30% |

(67 duelos de meio-campo do mesmo tipo omitidos: progressão, penetração e criação mostram-se só os 3 primeiros de cada.)

Estatística: remates 11–16, xG 1.7–1.4, amarelos 0–0.

### Jogo 2 (jogo importante, como num derby): Brackcombe Town 2–1 Carnley Albion (jogo importante: entra "jogos importantes")

- Brackcombe Town: 4-3-3; capitão Callum Hartstone (MDC) (liderança 18 → moral 3%); determinação média 15.4 (em desvantagem 3% no ataque); jogos importantes 11.2 (1%); GR Callum Radham (GR), comunicação 18 (erros colectivos ×0.9).
- Carnley Albion: 5-3-2; capitão Ryan Bradby (MDC) (liderança 18 → moral 3%); determinação média 15.1 (em desvantagem 3% no ataque); jogos importantes 10.8 (0%); GR Javier Casados (GR), comunicação 20 (erros colectivos ×0.9).

| Min | Lance | Explicação |
|---:|---|---|
| 1' | Jack Dalwood (MC) perde a bola para Youssef Al-Masri (MC) | progressão (passe curto, recepção, drible) 17.7 contra pressão 19.1 |
| 1' | Ryan Penley (DD) perde a bola para Pablo Garilla (ED) | progressão (passe curto, recepção, drible) 15.7 contra pressão 15.7 |
| 2' | Wout Mulder (DC) perde a bola para Ryan Holley (ED) | progressão (passe curto, recepção, drible) 18.7 contra pressão 15.7 |
| 3' | Ryan Penley (DD) trava Sebastián Casudo (MC) | penetração (drible, corrida) 16.4 contra marcação 17.5 → 47% para o atacante |
| 4' | Remate de Jack Fairstone (PL) (remate de longe), xG 0.04 | acção remate_longe.at 14.5 contra remate_longe.def do GR 20.0 → duelo 36% → ajusta o xG da ocasião até ±30% |
| 5' | Sebastián Casudo (MC) trava Jack Fairstone (PL) | penetração (drible, corrida) 17.6 contra marcação 18.6 → 47% para o atacante |
| 7' | Ryan Bradby (MDC) trava Ryan Holley (ED) | penetração (drible, corrida) 18.9 contra marcação 19.7 → 48% para o atacante |
| 10' | Falta de Oliver Fairford (MC) sobre Ryan Thornwood (DE) | agressividade 14, jogo sujo 7, desarme 20 → faltas ×0.73 |
| 10' | Remate de Raúl Benega (PL) (remate de longe), xG 0.04 | acção remate_longe.at 15.1 contra remate_longe.def do GR 20.0 → duelo 38% → ajusta o xG da ocasião até ±30% |
| 11' | Remate de Chee Ji-ho (MO) (finalização), xG 0.11 | acção finalizacao.at 17.7 contra finalizacao.def do GR 20.0 → duelo 44% → ajusta o xG da ocasião até ±30% |
| 12' | Brayan Feroya (DE) corta a criação de Sebastián Casudo (MC) | criação (passes, cruzamento, corrida; criatividade 18) 16.1 contra marcação 18.5 |
| 12' | Canto | marcador pela acção "canto" (cantos .75, técnica .25), segue para o duelo aéreo |
| 12' | Brayan Feroya (DE) ganha de cabeça a Raúl Benega (PL) | aéreo.at 18.9 contra aéreo.def 16.8 → 55% para o atacante |
| 14' | Ryan Thornwood (DE) corta a criação de Callum Hartstone (MDC) | criação (passes, cruzamento, corrida; criatividade 18) 18.2 contra marcação 19.8 |
| 15' | Wout Mulder (DC) corta a criação de Jack Dalwood (MC) | criação (passes, cruzamento, corrida; criatividade 15) 17.5 contra marcação 19.6 |
| 15' | Canto | marcador pela acção "canto" (cantos .75, técnica .25), segue para o duelo aéreo |
| 15' | Remate de Ryan Holley (ED) (cabeceamento de canto), xG 0.04 | acção aereo.at 14.0 contra cruzamento_gr.def do GR 17.9 → duelo 40% → ajusta o xG da ocasião até ±30% |
| 17' | Remate de Raúl Benega (PL) (remate de longe), xG 0.03 | acção remate_longe.at 15.1 contra remate_longe.def do GR 20.0 → duelo 38% → ajusta o xG da ocasião até ±30% |
| 17' | Remate de Jack Fairstone (PL) (finalização), xG 0.08 | acção finalizacao.at 18.9 contra finalizacao.def do GR 20.0 → duelo 47% → ajusta o xG da ocasião até ±30% |
| 20' | Remate de Jack Fairstone (PL) (remate de longe), xG 0.03 | acção remate_longe.at 14.5 contra remate_longe.def do GR 20.0 → duelo 36% → ajusta o xG da ocasião até ±30% |
| 21' | Remate de Oliver Fairford (MC) (remate de longe), xG 0.03 | acção remate_longe.at 15.5 contra remate_longe.def do GR 20.0 → duelo 39% → ajusta o xG da ocasião até ±30% |
| 22' | Remate de Chee Ji-ho (MO) (finalização), xG 0.07 | acção finalizacao.at 17.7 contra finalizacao.def do GR 20.0 → duelo 44% → ajusta o xG da ocasião até ±30% |
| 25' | Remate de Jack Fairstone (PL) (finalização), xG 0.09 | acção finalizacao.at 18.9 contra finalizacao.def do GR 20.0 → duelo 47% → ajusta o xG da ocasião até ±30% |
| 25' | **GOLO** de Jack Fairstone (PL), assistência de Oliver Fairford (MC) | ver o remate acima (normal) |
| 27' | Remate de Chee Ji-ho (MO) (finalização), xG 0.1 | acção finalizacao.at 17.7 contra finalizacao.def do GR 20.0 → duelo 44% → ajusta o xG da ocasião até ±30% |
| 28' | Remate de Chee Ji-ho (MO) (isolado (grande ocasião)), xG 0.37 | acção isolado.at 18.0 contra isolado.def do GR 19.6 → duelo 46% → ajusta o xG da ocasião até ±30% |
| 30' | Remate de Raúl Benega (PL) (isolado (grande ocasião)), xG 0.36 | acção isolado.at 18.5 contra isolado.def do GR 19.6 → duelo 47% → ajusta o xG da ocasião até ±30% |
| 32' | Remate de Jack Fairstone (PL) (finalização), xG 0.12 | acção finalizacao.at 18.9 contra finalizacao.def do GR 20.0 → duelo 47% → ajusta o xG da ocasião até ±30% |
| 34' | Canto | marcador pela acção "canto" (cantos .75, técnica .25), segue para o duelo aéreo |
| 34' | Remate de Oliver Fairford (MC) (cabeceamento de canto), xG 0.07 | acção aereo.at 15.6 contra cruzamento_gr.def do GR 17.9 → duelo 44% → ajusta o xG da ocasião até ±30% |
| 35' | Remate de Raúl Benega (PL) (remate de longe), xG 0.04 | acção remate_longe.at 15.1 contra remate_longe.def do GR 20.0 → duelo 38% → ajusta o xG da ocasião até ±30% |
| 37' | Remate de Pablo Garilla (ED) (remate de longe), xG 0.04 | acção remate_longe.at 13.8 contra remate_longe.def do GR 20.0 → duelo 35% → ajusta o xG da ocasião até ±30% |
| 37' | **GOLO** de Pablo Garilla (ED) | ver o remate acima (longe) |
| 40' | Remate de Pablo Garilla (ED) (remate de longe), xG 0.04 | acção remate_longe.at 13.8 contra remate_longe.def do GR 20.0 → duelo 35% → ajusta o xG da ocasião até ±30% |
| 41' | Canto | marcador pela acção "canto" (cantos .75, técnica .25), segue para o duelo aéreo |
| 41' | Remate de Ryan Holley (ED) (cabeceamento de canto), xG 0.04 | acção aereo.at 14.0 contra cruzamento_gr.def do GR 17.9 → duelo 40% → ajusta o xG da ocasião até ±30% |
| 44' | Remate de Ryan Penley (DD) (finalização), xG 0.1 | acção finalizacao.at 11.8 contra finalizacao.def do GR 20.0 → duelo 29% → ajusta o xG da ocasião até ±30% |
| 45' | Remate de Oliver Fairford (MC) (finalização), xG 0.11 | acção finalizacao.at 16.9 contra finalizacao.def do GR 20.0 → duelo 42% → ajusta o xG da ocasião até ±30% |
| 47' | Remate de Chee Ji-ho (MO) (finalização), xG 0.09 | acção finalizacao.at 17.7 contra finalizacao.def do GR 20.0 → duelo 44% → ajusta o xG da ocasião até ±30% |
| 48' | Remate de Chee Ji-ho (MO) (finalização), xG 0.11 | acção finalizacao.at 17.7 contra finalizacao.def do GR 20.0 → duelo 44% → ajusta o xG da ocasião até ±30% |
| 50' | Remate de Jack Fairstone (PL) (remate de longe), xG 0.03 | acção remate_longe.at 14.5 contra remate_longe.def do GR 20.0 → duelo 36% → ajusta o xG da ocasião até ±30% |
| 52' | Remate de Ryan Holley (ED) (finalização), xG 0.07 | acção finalizacao.at 17.4 contra finalizacao.def do GR 20.0 → duelo 43% → ajusta o xG da ocasião até ±30% |
| 55' | Remate de Ryan Holley (ED) (finalização), xG 0.11 | acção finalizacao.at 17.4 contra finalizacao.def do GR 20.0 → duelo 43% → ajusta o xG da ocasião até ±30% |
| 55' | Remate de Chee Ji-ho (MO) (remate de longe), xG 0.04 | acção remate_longe.at 17.2 contra remate_longe.def do GR 20.0 → duelo 43% → ajusta o xG da ocasião até ±30% |
| 65' | Entra Niklas Bauberg (DD), sai Brayan Feroya (DE) | cansaço: resistência e capacidade de trabalho |
| 67' | Remate de Jack Fairstone (PL) (finalização), xG 0.11 | acção finalizacao.at 18.9 contra finalizacao.def do GR 20.0 → duelo 47% → ajusta o xG da ocasião até ±30% |
| 69' | Entra Lorenzo Dellone (PL), sai Oliver Fairford (MC) | cansaço: resistência e capacidade de trabalho |
| 73' | Entra Jordan Dalley (MC), sai Youssef Al-Masri (MC) | cansaço: resistência e capacidade de trabalho |
| 74' | Remate de Raúl Benega (PL) (remate de longe), xG 0.03 | acção remate_longe.at 15.1 contra remate_longe.def do GR 20.0 → duelo 38% → ajusta o xG da ocasião até ±30% |
| 76' | Remate de Callum Hartstone (MDC) (finalização), xG 0.08 | acção finalizacao.at 16.6 contra finalizacao.def do GR 20.0 → duelo 41% → ajusta o xG da ocasião até ±30% |
| 76' | Entra Kyle Holwell (MO), sai Chee Ji-ho (MO) | cansaço: resistência e capacidade de trabalho |
| 77' | Remate de Jack Fairstone (PL) (finalização), xG 0.08 | acção finalizacao.at 18.9 contra finalizacao.def do GR 20.0 → duelo 47% → ajusta o xG da ocasião até ±30% |
| 79' | Remate de Ryan Holley (ED) (remate de longe), xG 0.04 | acção remate_longe.at 18.5 contra remate_longe.def do GR 20.0 → duelo 46% → ajusta o xG da ocasião até ±30% |
| 80' | Remate de Ryan Holley (ED) (isolado (grande ocasião)), xG 0.39 | acção isolado.at 17.5 contra isolado.def do GR 19.6 → duelo 45% → ajusta o xG da ocasião até ±30% |
| 80' | **GOLO** de Ryan Holley (ED), assistência de Jack Dalwood (MC) | ver o remate acima (grande) |
| 80' | Remate de Wout Mulder (DC) (remate de longe), xG 0.04 | acção remate_longe.at 16.9 contra remate_longe.def do GR 20.0 → duelo 42% → ajusta o xG da ocasião até ±30% |
| 81' | Canto | marcador pela acção "canto" (cantos .75, técnica .25), segue para o duelo aéreo |
| 81' | Remate de Stefan Marašević (DC) (cabeceamento de canto), xG 0.04 | acção aereo.at 13.6 contra cruzamento_gr.def do GR 17.9 → duelo 39% → ajusta o xG da ocasião até ±30% |
| 85' | Remate de Ryan Holley (ED) (remate de longe), xG 0.05 | acção remate_longe.at 18.5 contra remate_longe.def do GR 20.0 → duelo 46% → ajusta o xG da ocasião até ±30% |
| 89' | Remate de Jack Fairstone (PL) (finalização), xG 0.11 | acção finalizacao.at 18.9 contra finalizacao.def do GR 20.0 → duelo 47% → ajusta o xG da ocasião até ±30% |
| 90' | Remate de Jack Fairstone (PL) (finalização), xG 0.1 | acção finalizacao.at 18.9 contra finalizacao.def do GR 20.0 → duelo 47% → ajusta o xG da ocasião até ±30% |

(96 duelos de meio-campo do mesmo tipo omitidos: progressão, penetração e criação mostram-se só os 3 primeiros de cada.)

Estatística: remates 30–8, xG 2.8–0.6, amarelos 0–0.


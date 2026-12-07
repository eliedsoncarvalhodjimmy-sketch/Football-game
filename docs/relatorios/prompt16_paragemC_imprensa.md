# Prompt 16, PARAGEM C: Imprensa

## O que funciona
- **Botão Imprensa** ao lado do Calendário, com contador de itens novos. Dentro há cinco separadores: Notícias, Rumores, Relatório semanal, Resultados da jornada e Destaques. Cada item liga ao jogador, ao clube, à classificação ou ao mercado.
- **Relatório semanal** da liga do utilizador:
  - equipa e jogador da semana;
  - resultado surpresa;
  - luta pelo título e manutenção;
  - treinadores em risco;
  - direcção, mercado e lesões graves;
  - como a imprensa vê o meu clube.

  Fora de época e nas paragens o relatório é curto.
- **Resultados da jornada:** todos os jogos de qualquer liga, taça ou competição continental, com selector de competição e de jornada. Os destaques da jornada são goleada, hat-trick, expulsões, derbis, surpresa, golo decisivo, recorde da época e treinadores despedidos.
- **Factos, não invenções:** os testes confirmam no motor cada hat-trick, cada expulsão e cada transferência noticiada. Os rumores são negócios em curso e vêm marcados "Rumor: … Nada confirmado."
- **Tom:** depende da forma, da posição e do objectivo da época, e o texto cita os números.
- **Conferências:** só o gancho, uma secção no ecrã à espera dos guiões.

## Números
- Custo: 0,65 ms por semana (gerado) e 0,70 ms (fm27).
- Em 16 semanas (gerado): 128 itens, dos quais 64 notícias, 39 destaques e 25 rumores.
- Num teste de 11 semanas (gerado): 7 hat-tricks, 11 expulsões e 19 transferências noticiadas, todas confirmadas no motor.

## Pendente
- Conferências de imprensa (por decisão do utilizador).
- O Romano e o "Here we go!" entram no Bloco D.

---

## Exemplos (semente 2026, modo gerado, clube Atlético de Torre de Carvide, 16 semanas)

Custo médio da imprensa por semana: 0.65 ms. Itens no feed: 128 (notícias 64, destaques 39, rumores 25).

## Relatórios semanais (os 4 últimos)

### Semana de 2026-09-21: tom neutro

- **Equipa da semana**: Sporting Clube de Barca das Lajes: Académico de Póvoa da Fonteira 0–5 Sporting Clube de Barca das Lajes.
- **Jogador da semana**: André Valeira (Sporting Clube de Barca das Lajes) marca 3 golos na jornada.
- **Surpresa**: O Académico de Azenha de Alvarim vence o Clube Desportivo de Serra de Marvila: Académico de Azenha de Alvarim 3–1 Clube Desportivo de Serra de Marvila.
- **Luta pelo título**: Futebol Clube de Azenha de Alvarim e Clube Desportivo de Serra do Freixo separados por 2 pontos.
- **Manutenção**: Futebol Clube de Lugar do Freixo está na zona de descida, a 2 pontos do Grupo Desportivo de Póvoa da Fonteira.
- **Treinador em risco**: 4 derrotas nos últimos 5 jogos: Tiago Valota está em risco no Clube Desportivo de Serra de Marvila.
- **Treinador em risco**: 4 derrotas nos últimos 5 jogos: Pedro Morares está em risco no União de Póvoa do Penedo.
- **Lesão grave**: Diogo Baredo (Académico de Azenha de Alvarim) fica de fora cerca de 7 semanas.
- **O teu clube na imprensa**: O Atlético de Torre de Carvide segue dentro do esperado: 4V 0E 1D nos últimos 5, 3.º lugar (objectivo: título).

### Semana de 2026-09-28: tom neutro

- **Equipa da semana**: Atlético de Torre de Carvide: Atlético de Torre de Carvide 5–0 Académico de Póvoa da Fonteira.
- **Jogador da semana**: Vasco Gouança (Atlético de Torre de Carvide) marca 3 golos na jornada.
- **Surpresa**: O Grupo Desportivo de Quinta do Vale vence o Clube Desportivo de Vila do Vale: Grupo Desportivo de Quinta do Vale 1–0 Clube Desportivo de Vila do Vale.
- **Luta pelo título**: Futebol Clube de Azenha de Alvarim e Clube Desportivo de Serra do Freixo separados por 2 pontos.
- **Manutenção**: Futebol Clube de Lugar do Freixo está na zona de descida, a 2 pontos do Grupo Desportivo de Póvoa da Fonteira.
- **Treinador em risco**: 5 derrotas nos últimos 5 jogos: Rui Corelo está em risco no Futebol Clube de Vila de Marvila.
- **Treinador em risco**: 4 derrotas nos últimos 5 jogos: Tiago Valota está em risco no Clube Desportivo de Serra de Marvila.
- **O teu clube na imprensa**: O Atlético de Torre de Carvide segue dentro do esperado: 4V 0E 1D nos últimos 5, 3.º lugar (objectivo: título).

### Semana de 2026-10-05: tom neutro

- **Luta pelo título**: Futebol Clube de Azenha de Alvarim e Clube Desportivo de Serra do Freixo separados por 2 pontos.
- **Manutenção**: Futebol Clube de Lugar do Freixo está na zona de descida, a 2 pontos do Grupo Desportivo de Póvoa da Fonteira.
- **O teu clube na imprensa**: O Atlético de Torre de Carvide segue dentro do esperado: 4V 0E 1D nos últimos 5, 3.º lugar (objectivo: título).

### Semana de 2026-10-12: tom elogio

- **Equipa da semana**: União de Casal das Lajes: Atlético de Serra do Freixo 0–4 União de Casal das Lajes.
- **Jogador da semana**: Hugo Valado (União de Quinta das Lajes) marca 2 golos na jornada.
- **Luta pelo título**: Futebol Clube de Azenha de Alvarim e Atlético de Torre de Carvide separados por 3 pontos.
- **Manutenção**: Futebol Clube de Vila de Marvila está na zona de descida, a 2 pontos do Grupo Desportivo de Póvoa da Fonteira.
- **Lesão grave**: João Pinado (Futebol Clube de Lugar do Freixo) fica de fora cerca de 7 semanas.
- **O teu clube na imprensa**: A imprensa elogia o Atlético de Torre de Carvide: 4V 0E 1D nos últimos 5, 2.º lugar (objectivo: título).

## Um exemplo de cada tipo no feed

- **mercado** (noticia): Lucas Tavança troca o Clube Atlético Pouso das Pedras pelo Grupo Desportivo de Lugar de Rebordelo (a custo zero).
- **meu_clube** (noticia): A época do Atlético de Torre de Carvide ainda não começou (objectivo: título).
- **rumor** (rumor): Rumor: o Clube Desportivo de Vila do Vale estará interessado em Juan Ferilla (Real Cerro Rosario Alto). Nada confirmado.
- **equipa** (noticia): Atlético de Torre de Carvide: Atlético de Torre de Carvide 3–0 Grupo Desportivo de Azenha de Rebordelo.
- **jogador** (noticia): Vasco Valança (Clube Desportivo de Vila do Vale) marca 3 golos na jornada.
- **hat_trick** (destaque): Vasco Valança marca 3 golos no Futebol Clube de Vila de Marvila 1–4 Clube Desportivo de Vila do Vale.
- **expulsao** (destaque): André Salança (União de Quinta das Lajes) é expulso no Clube Desportivo de Serra de Marvila 1–0 União de Quinta das Lajes.
- **surpresa** (noticia): O Académico de Póvoa da Fonteira vence o Clube Desportivo de Serra de Marvila: Académico de Póvoa da Fonteira 1–0 Clube Desportivo de Serra de Marvila.
- **lesao** (noticia): Tiago Amarado (Futebol Clube de Azenha de Alvarim) fica de fora cerca de 6 semanas.
- **goleada** (destaque): Grupo Desportivo de Lugar de Rebordelo 0–7 Atlético de Torre de Carvide (Liga Portugal).
- **recorde** (destaque): Grupo Desportivo de Lugar de Rebordelo 0–7 Atlético de Torre de Carvide é a maior vitória da época na Liga Portugal (7 golos de diferença).
- **derbi** (destaque): Grupo Desportivo de Póvoa da Fonteira 0–1 Sporting Clube de Barca das Lajes: o Sporting Clube de Barca das Lajes fica com o derbi.
- **crise** (noticia): 4 derrotas nos últimos 5 jogos: Rui Corelo está em risco no Futebol Clube de Vila de Marvila.

## Tom nas 16 semanas

neutro 13, elogio 3

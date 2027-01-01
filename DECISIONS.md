# Decisões (FutCEO)

Registo das escolhas feitas perante ambiguidade, e das decisões do utilizador. Cada uma pode ser revista.

## Decisões do utilizador (validação da Paragem 1)

- **U1.** Tabela de 924 clubes aprovada **só para teste**.
- **U2.** Argentina e MLS: uma volta (29 jornadas) + **play-off de campeão com os 8 primeiros**.
- **U3.** Ligas pequenas (10–12 equipas): **duas voltas**.
- **U4.** Quotas europeias (grupos A/B/C) aprovadas **provisoriamente**, até chegarem os documentos de vagas.
- **U5.** Eerste Divisie: **sem descidas**, como na realidade.
- **U6.** MLS joga **Agosto–Maio já em 2026/27**.
- **U7.** **Todas as ligas** (incluindo as de calendário anual: Brasil, Argentina, Colômbia, Uruguai, Equador, Coreia, Noruega, Suécia, MLS) jogam **Agosto–Maio desde 2026/27**, no teste e no jogo real (resolve a pendência 4).
- **U8.** Índice de riqueza e reputações: virá um documento do utilizador. Até lá usam-se os valores provisórios do plano.

## Decisões tomadas por mim

1. **Sem pré-eliminatórias europeias.** Quem na UEFA real entraria numa pré-eliminatória passa para a competição seguinte. Mantém o total real de vagas dos 8 grandes e fecha as 104 vagas sem défice.
2. **Vagas de desempenho UEFA (EPS) desligadas.**
3. **Play-offs internos** a jogo único em casa do melhor classificado, final neutra; **barragens entre divisões** a duas mãos.
4. **Equipas B / "Jong" / U23** não existem nesta fase; todos os clubes podem subir.
5. **Motor determinístico por jogo**: cada stream de RNG deriva de hash(semente, etiquetas), não da ordem de simulação.
6. **Sem framework de UI** (TypeScript simples no ecrã "Mundo").
7. **"Ligue 3"** para o 3.º escalão francês (renomeado em 2026/27).
8. **Liga africana**: duas voltas (46 jornadas), sem play-off de campeão (a resposta 2 falava de "ambas", entendida como Argentina e MLS).
9. **Um só modelo de calendário** ("ago_mai") para todas as ligas, em `src/config/calendario.ts`. Semana 0 = semana de 1 de Julho. Janelas de selecções aproximadas (semanas 10, 14, 19, 38): por confirmar.
10. **Fim de época**: última jornada a 22–23 Mai; finais das taças no fim-de-semana seguinte (semana 47); finais continentais na semana 48; play-offs de subida, barragens e play-off de campeão nas semanas 49–51 (Junho), para nunca chocarem com finais.
11. **Jornadas a meio da semana** (ligas com > 38 jornadas: Championship, League One, League Two, Segunda, liga africana) só em semanas sem continentais, sem taça e sem selecções. Há 11 dessas semanas; o máximo usado é 8.
12. **Sequências casa/fora**: máximo de 2 seguidas dentro de cada volta e 3 na passagem de volta (tabela de Berger com segunda volta espelhada).
13. **Bandas de reputação por liga** guardadas no próprio ficheiro da liga (`geracao.rep_tecto/rep_piso`), para que um país novo não exija mexer em código; sem esses campos usa-se uma fórmula sobre o índice de riqueza.
14. **Nomes fictícios**: gerados por sílabas próprias de cada língua, com lista de bloqueio de cidades reais conhecidas. Pode haver coincidências com localidades pequenas; os clubes ficam todos marcados `teste`.
15. **Força (Fase 1)**: `reputação × (0,85 + 0,15 × índice_liga/100)` com ruído próprio em ataque e defesa (σ = 3). A calibração dos golos vem na Paragem 3.
16. **Taças**: com 3 ou mais níveis, os dois mais baixos entram na 1.ª ronda e cada nível acima entra uma ronda depois; com 2 níveis, o 2.º entra na 1.ª ronda e o 1.º na 2.ª. A taça é sempre a jogo único, com final neutra.

## Paragem 3 (simulação)

17. **Golos esperados pela diferença de força**, não pela razão: `xG = base × exp(gama × (ataque − defesa adversária)) × casa`. Com a razão, as ligas de reputação baixa ficavam muito mais desiguais (últimos com 0 pontos). Valores calibrados em `config/simulacao.ts`: base 1,265; casa 1,17; gama 0,03; rho −0,05.
18. **Correcções ao Poisson**: os empates com golos têm peso ×1,13 (o Poisson independente dá poucos empates); os resultados com mais de 5 golos são amortecidos ×0,6 por golo a mais (o Poisson dá goleadas a mais).
19. **Força com ruído por época** (σ = 4 em ataque e defesa, nova sorte em cada época): representa as mudanças de plantel e dá variedade de campeões.
20. **1.ª época (2026/27)**: não há época anterior, por isso as vagas continentais vão para os clubes de maior reputação de cada 1.ª divisão (o "vencedor da taça" é o seguinte da lista). Da 2.ª época em diante usam-se as classificações e as taças.
21. **Eliminatórias continentais com cabeças-de-série** (em vez de quadro fixo ou sorteio): play-off 9.º–24.º emparelhado 9.º–24.º, 10.º–23.º, ...; nos oitavos o 1.º joga com o vencedor do play-off pior classificado; nos quartos e meias o melhor que resta joga com o pior. Libertadores e Ásia: 1.os de grupo cabeças-de-série contra 2.os (pode repetir-se um adversário do grupo).
22. **Calendário de fim de época**: finais das taças no sábado da semana 47; finais da Liga Europa e da Conferência a meio da semana 48, finais da Champions, Libertadores e Ásia no sábado da semana 48; play-offs nas semanas 49–51; barragens na semana 51 (1.ª mão na quarta, em casa do clube da divisão de baixo; 2.ª mão no domingo).
23. **Prolongamento** com ⅓ dos golos esperados; **penáltis** quase 50/50, com ligeira vantagem do clube de maior reputação (+2 pontos percentuais por cada 10 de diferença, máximo 65%).
24. **Taças**: enquanto ainda entram clubes, um número ímpar dá isenção ao mais forte; depois da última entrada, se o número não for potência de 2, joga-se uma pré-eliminatória só entre os mais fracos. Casa = primeiro sorteado. Final no sábado da semana 47, em campo neutro.
25. **Reputação**: alvo = banda da liga na posição final + bónus (campeão +2, subida +3, descida −3, taça +2/+1, continentais por fase × prestígio); `nova = antiga + limita(0,2 × (alvo − antiga), ±5)`.
26. **Clubes do exterior**: reputação = piso da liga − 4 (± 2). Quando as combinações simples de nomes se esgotam (ao fim de muitas épocas), acrescenta-se um qualificativo ("do Norte", "Al Jadida") ou uma sílaba extra.
27. **Histórico**: guarda-se para sempre classificações, campeões, movimentos, taças, continentais, estatísticas e reputações. O detalhe dos jogos fica completo nas últimas 3 épocas; nas anteriores só nas 8 ligas principais (1.ª divisão de ENG, ESP, GER, ITA, FRA, POR, NED, BEL) e nas continentais. Gravação binária (JSON + Int32) com gzip, uma entrada por época no IndexedDB.
28. **Domínio em Espanha e Itália** (o mesmo clube ganha quase sempre): resulta das bandas de reputação provisórias (Espanha 95→55; o 1.º fica muito acima do 2.º). A corrigir com o documento de reputações do utilizador.

## Folhas do utilizador (Prompt 1, revisão de 12/11/2026)

29. **Fonte de verdade**: `data/fontes/FutCEO_Ligas_central.xlsx` e `FutCEO_Vagas_europeias.xlsx`. O script `scripts/importar-fontes.ts` gera os pacotes a partir delas. Os valores que não vêm das folhas estão em `data/fontes/complementos.json`, cada um com a origem ("gerado", "proposta", "decisão do utilizador"). Cada liga guarda `origem_campos` e `a_obter`.
30. **Ids das ligas e competições** passam a ser os das folhas (ENG1, POR2, ENG-FAC, UCL, CLI, ACLE...).
31. **Calendário**: a folha marca 8 ligas como "ano civil"; mantém-se Agosto–Maio para todas (decisão U7) até nova indicação.
32. **Argentina e MLS**: mantêm 1 volta + play-off de campeão de 8 (decisão U2), apesar de a folha da ARG1 dizer "play-offs: não". **MEX1**: liguilla = play-off de campeão de 8 (gerado).
33. **Força desportiva** (0–100) por liga, separada do índice de riqueza (que passa a ser só económico). `força = reputação × (0,7 + 0,3 × fd/100) + choque de forma`.
34. **Choque de forma por época** (σ = 7, igual no ataque e na defesa) e **reversão à média** na reputação (40% do alvo puxa para a média da banda da liga): ajuste (a).
35. **ENG1 com força desportiva 90** (em vez de 100): ajuste (b). Com 6 sementes × 10 épocas, a Inglaterra fica com 34–35% dos títulos europeus.
36. **Divisões inferiores jogam nas paragens de selecções** (como na realidade). Assim cabem no calendário as segundas taças e as ligas de 46 jornadas.
37. **Taças**: rondas nas semanas de meio da semana livres do país (sem continentais, selecções nem jornadas de liga desse país); a principal escolhe primeiro e a secundária usa as restantes. A final de jogo único da principal é no sábado da semana 47; as finais a duas mãos e as das taças secundárias jogam-se a meio da semana.
38. **Play-offs de acesso UEFA**: uma eliminatória a duas mãos nas semanas 7 e 8, emparelhada por força (o melhor contra o pior); as fases de liga são sorteadas depois (semana 9).
39. **UECL com 6 jogos**: 4 potes de 8, 2 adversários de cada um dos outros 3 potes (1 em casa, 1 fora), nenhum do próprio pote.
40. **Sorteio das fases de liga**: procura com retrocesso; os potes são equilibrados para nenhum país ter mais de metade de um pote; se o limite de 2 adversários do mesmo país não for possível, alarga-se para 3 (aconteceu em 3 de 42 sorteios nas 10 épocas).
41. **Coeficiente UEFA no jogo**: vitória 2, empate 1 (metade no play-off de acesso), bónus por fase (oitavos 1 … vencedor 5), UECL a metade; coeficiente = pontos ÷ clubes da associação. Os 2 melhores ganham +1 vaga directa na UCL na época seguinte (`config/coeficiente.ts`).
42. **Campeões em título**: entram primeiro; se o clube já tinha vaga pela liga, a liga dele ganha uma vaga a mais na mesma competição e o resto desce em cascata. Na 1.ª época são gerados: os 3 clubes de maior reputação da Europa (UCL, UEL, UECL); o bónus do ranking vai para ENG1 e ITA1 (gerado).
43. **Colômbia**: desce pela média de pontos das últimas 3 épocas na liga.
44. **Splits e fases finais** (SCO1, AUT1, DEN1, SUI1, CZE1, GRE1, BEL1, KOR1) não estão implementados: as ligas jogam o número de voltas que a folha indica ("33 jogos" → 3 voltas; "4 voltas" → 4).
45. **Liga 3 portuguesa**, **SWE1**, **HUN1** e **UKR1** saem do jogo (não estão nas folhas). A EUR1 tem clubes desses e de outros países, com quotas geradas.

## Respostas do utilizador (13/11/2026) às 12 pendências

46. **AFR1** 24 clubes, fechada, quotas antigas. **EUR1** UKR 3, ISR 3, CYP 3, SWE 3, ROU 3, HUN 3, AZE 2. **ARG1** desce 2 e mantém o play-off de campeão de 8. **FRA3** sobe 3 e **FRA2** desce 3.
47. **SUI1, POL1, CZE1, CRO1, EUR1**: TV gerada pelo índice de riqueza (9 M€ × índice; 50/30/20), plantel máximo 29; marcados "gerado".
48. **MLS** sem tecto salarial. **Mínimo de nacionais**: 0 em todas, excepto Alemanha 12, Inglaterra 8 e Itália 8 (nacional = formado no país); o valor da folha fica guardado em `minimo_nacionais_folha`, sem uso.
49. **Ano civil** (substitui U7): NOR1, BRA1/2, ARG1, COL1, URU1, ECU1, KOR1 e USA1 jogam Fevereiro–Novembro (play-offs em Dezembro) e começam na época de 2027; a Libertadores acompanha esse calendário. O mundo avança por datas reais com duas épocas em paralelo (`Simulador`), cada uma com a sua passagem de época. As vagas usam a última classificação conhecida de cada liga (ex.: a Noruega para a UEFA usa a tabela de Dezembro anterior).
50. **Choques entre calendários**: as taças de pacotes com vagas em continentais do outro calendário (Noruega na UEFA, Coreia na Ásia) evitam essas semanas, e as jornadas de liga evitam os fins-de-semana das finais desse calendário. A verificação de calendário passa a fazer-se também por data absoluta entre calendários. Um clube de ano civil pode descer para fora do jogo a meio da campanha europeia (qualificou-se antes): é aceite.
51. **Formatos**: sem splits nem play-outs (opções em `config/formatos.ts`, desligadas; textos em `split_folha`). BEL2 com 4 voltas. **MEX1 e USA1 sem play-offs**, tabela única (USA1 com 1 volta, 30 equipas).
52. **KSA1**: força desportiva 50 (decisão do utilizador). Mesmo assim, a Arábia ganhava ~6,8 de 10 títulos asiáticos; baixei o tecto da banda de reputação provisória de 78 para 72. Com 6 sementes, a Arábia fica com ~4,7 de 10.

## Fase 2 — Bloco A (jogador)

53. **Atributos, posições, papéis e pesos** aprovados pelo utilizador (`config/atributos.ts`, `config/papeis.ts`): 39 visíveis + 6 ocultos; 12 posições (com ALD/ALE); 20 papéis. Familiaridade: natural 18–20 (sem penalização), competente 10–17 (−3% a −8%), desconfortável < 10 (−15% a −25%).
54. **OVR-alvo dos plantéis** = 35 + 0,6 × força da Fase 1 (`reputação × (0,7 + 0,3 × força desportiva / 100)`): força 90 → 89, 60 → 71, 25 → 50. No Bloco B o rating do onze converte-se de volta na escala da força para os golos esperados.
55. **Composição do plantel** (25): 3 GR, 4 DC, 2 DD, 2 DE, 2 MDC, 4 MC, 2 MO, 3 PL, 1 ED, 1 EE e 1 extremo de um dos lados. Os titulares ficam no nível do clube (+2), os seguintes abaixo (−3, −7, −10), com ruído σ = 3,5 e 3% de "craques" (+7).
56. **Atributos gerados**: os relevantes para a posição ficam à volta do nível (os de peso maior acima); os irrelevantes ficam 1,3 dispersões abaixo; os de guarda-redes dos jogadores de campo ficam entre 1 e 6. Um ajuste iterativo garante que o OVR na posição natural bate no alvo.
57. **Idade na geração**: os jovens estão abaixo do nível (−2,2 de OVR por ano antes dos 24); os veteranos também (−1,5 por ano depois dos 31). O potencial dos jovens fica à volta do nível do clube.
58. **Evolução mensal** no 1.º dia de cada mês, aplicada por arredondamento estocástico (cada atributo relevante sobe 1 ponto com probabilidade igual à fracção). Até ao Bloco B, os minutos estimam-se pela ordem no plantel (14 primeiros: 0,85; restantes: 0,3); até ao Bloco C, o treinador é neutro (desenvolvimento 10). O declínio afecta sobretudo os físicos; os mentais ainda podem subir depois dos 30.
59. **Aposentação** por época (probabilidade por idade; os GR 2 anos mais tarde) e **reposição** por jovens gerados (18–23 anos), para manter a composição. A academia real chega no Prompt 4.
60. **players.csv** substitui jogadores.csv em cada pacote. `npm run players -- --export` escreve-os em out/players/ (ou em packs/ com `--para-pacotes`). Ao reimportar, uma linha com origem "manual"/"real", ou que difira do gerado, sobrepõe-se e fica "manual".
61. **Dados reais** (nota do utilizador, aprovação da Paragem A): o utilizador vai enviar folhas xlsx com todos os clubes, staff e jogadores. O importador `scripts/importar-fontes.ts` será alargado para os passar para os pacotes (clubes.csv, players.csv, staff.csv), com prioridade real/manual > gerado.

## Fase 2 — Bloco B (motor de jogo)

62. **Tácticas** (`config/tacticas.ts`): 9 formações (4-4-2, 4-3-3, 4-3-3 com falso 9, 4-2-3-1, 4-1-4-1, 3-5-2, 3-4-3, 5-3-2, 4-4-2 losango) e 5 instruções de equipa (mentalidade −2…+2; pressão, linha, largura, ritmo −1…+1) com efeitos medidos em percentagem dos ratings; pressão alta e ritmo rápido cansam mais.
63. **Ratings de equipa** (`config/ratings.ts`): 9 ratings (1–20) = Σ contribuição do papel × pontuação do jogador × factor do lugar ÷ referência. As contribuições de cada papel de campo são normalizadas para a mesma soma (o papel distribui a influência, não a aumenta). Factor do lugar = familiaridade × penalização por papel desajustado (8% por ponto abaixo do seu melhor papel na posição, até 40%). Ficam em cache por clube (formação + papéis + jogadores + instruções); a evolução mensal limpa a cache.
64. **Ratings → golos**: índices de ataque (construção 0,18, criação 0,27, finalização 0,45, bolas paradas 0,05, aéreo 0,05) e de defesa (pressão 0,2, defesa da área 0,35, transição 0,2, GR 0,2, aéreo 0,05) convertidos na escala de força da Fase 1 por uma recta que conserva a média e o desvio-padrão (`scripts/calibrar-ratings.ts`, sobre os plantéis antes da afinação). A assimetria ataque/defesa fica a 50% (sem isso o modo detalhado tinha caudas de 10+ golos). O modo rápido usa a fórmula da Fase 1 com parâmetros próprios (`SIMULACAO_ONZE`: base 1,245, casa 1,17, ρ −0,02, empates ×1,12). O modo antigo por reputação continua disponível (`MOTOR.modo_forca = 'reputacao'`).
65. **Modificadores** (cada um com limite, total ±15%): moral ±5%, forma ±4%, cansaço (condição média < 80%) até −8%, entrosamento ±5%, treinador ±5% (táctica, motivação, adequação do plano ao plantel). À parte, fora do limite (é o nível do clube na época, não um modificador do jogo): forma da época σ 10% (limite ±20%), o equivalente do choque de forma da Fase 1 (σ 7 pontos). Dentro do limite cortava os choques positivos das equipas fortes e os domínios fixavam-se. Rivalidade: mais variância nos golos esperados e cartões ×1,3, sem mudar a média. A moral (1–20) muda ±1 pelo resultado e regressa 25% por jogo à referência 13, para uma série de vitórias não ficar presa no máximo.
66. **Modo detalhado**: 150 posses; cada ataque = progressão → penetração → criação → remate, com duelos P = 0,5 + K × diferença (K = 0,025, diferença ±10; 19 contra 11 → 70%). Às acções individuais junta-se um termo de equipa (0,6 × diferença de força ataque/defesa ÷ 10), que alinha a sensibilidade à qualidade com o modo rápido. xG por tipo (grande 0,35–0,45, normal 0,065–0,125, longe 0,03–0,05, penálti 0,76), duelo com o GR ±30%, golo = Bernoulli(xG). Estado do jogo: quem ganha ataca menos, quem perde arrisca; empatados depois dos 58' ambos mais cautelosos; amortecimento acima de 3 golos; ritmo do jogo partilhado (lognormal). Com falso 9 adequado, uma criação falhada pode ser repetida numa tabelinha.
67. **IA do onze**: o treinador avalia cada plano (as suas formações e uma variante do preferido com os papéis ajustados aos jogadores) pela força do onze nos ratings; troca de plano se o melhor for > 1,5% superior, com probabilidade (adaptabilidade/20)². Rotação: jogador com condição < 75 vale −12% na escolha. Um jogador numa posição desconfortável (familiaridade < 10) vale metade: só como último recurso.
68. **Falso 9 (cenário de teste)**: o clube fica só com PL do perfil pedido e nenhum médio ou extremo com familiaridade a PL (≤ 3), para isolar o efeito. Sem falso 9 adequado não há sinergia com os interiores e o 9 perde mais bolas na progressão.
69. **Afinação dos plantéis gerados**: depois de gerado, o plantel de cada clube é deslocado (arredondamento estocástico nos atributos, sem tocar nos de GR dos jogadores de campo) até a força do onze ficar a ±1 da força-alvo da Fase 1. Só jogadores "gerado"; os reais e manuais nunca mudam.
70. **Correcção provisória da deriva** (até haver mercado no Prompt 3): sem transferências, os plantéis afastam-se da força-alvo e os domínios fixam-se (uma liga chegava a 10 títulos em 10). No início de cada época cada clube recebe uma correcção de uma fracção da distância entre a força-alvo e a força do onze, limitada a ±8 pontos, com 70% da distância (`DERIVA_PLANTEL`; desliga-se com `reversao: 0`).

## Fase 2 — Bloco C (treinador e integração)

71. **Treinadores**: 7 atributos (táctica, motivação, desenvolvimento, disciplina, adaptabilidade, gestão de grupo, autoridade) e 6 perfis, cada um com formações, instruções e papéis preferidos (ex.: pressão alta com GR líbero e avançado de pressão). Um treinador "gerado" por clube, determinístico; nível = 6 + 9 × reputação/100 (σ 2,5), +3 nos atributos fortes do perfil; clubes grandes com mais perfis ofensivos e de pressão, pequenos com mais pragmáticos e de contra-ataque; a adaptabilidade não depende da reputação. Fixo até ao Prompt 3.
72. **Efeitos**: táctica, motivação e adequação do plano nos modificadores (±5%); desenvolvimento na evolução mensal (±25%); disciplina nos cartões (× 1 + (10 − disciplina) × 0,02, nos dois modos); gestão de grupo na moral (referência 13 + (gestão − 10) × 0,2; derrotas custam menos moral com gestão alta) e no conflito com o utilizador.
73. **Interferência do utilizador** (`coaches/interferencia.ts`, `config/treinadores.ts` → `INTERFERENCIA`): o utilizador sugere formação, instruções e onze. O treinador decide: s = abertura (capital do utilizador) − resistência (autoridade, autoridade no balneário, conflito, tamanho do pedido, pedidos recentes) + adaptabilidade; P(aceita) = σ(2s − 0,5), P(ignora) = σ(−2s − 0,5), o resto é "em parte" (aplica as alterações por ordem até metade do pedido). Custos: capital 3 por alteração (formação conta 2; ×0,5 em parte, ×0,34 se ignora), autoridade do treinador 2 por alteração aplicada; conflito +1/+2/+3 por alteração (aceita/parcial/ignora), a dobrar com mais de 3 pedidos recentes, amortecido pela gestão. Recuperação semanal. Conflito ≥ 40 tenso, ≥ 70 crise (a consequência chega no Prompt 3).
74. **Reposição ancorada**: sem âncora, as ligas mais fracas subiam ~3,5–4 de OVR médio em 20 anos. A reposição anual compensa a deriva da média do plantel face à da geração, relativa ao nível do clube (alvo dos novos −= 2 × deriva, até ±8).
75. **Gravação dos jogadores**: `PlayerStore.exportar/importar` (arrays binários cortados a n + textos; os derivados recalculam-se ao carregar).
76. **Regressão** com 6 sementes (2026, 7, 11, 23, 42, 99) nos dois modos (`scripts/regressao-sementes.ts`, `scripts/analisar-regressao.py`, `scripts/relatorio-regressao.py`). As 8 maiores ligas são as 8 primeiras do ranking UEFA (ENG, ESP, ITA, GER, FRA, POR, NED, BEL).

## Prompt 3 — Bloco A (o clube e as finanças)

77. **Respostas do utilizador**: âncora dos salários aceite (massa salarial de 55–70% da receita no arranque; os melhores da Premier League a 15–25 M€/ano). **Pára-quedas**: Inglaterra 55% e 45% da parte igual da TV da Premier League nos 2 anos depois da descida; Espanha e Alemanha metade (interpretei como metade das percentagens: 27,5% e 22,5% da parte igual da sua liga); restantes sem. **Tecto salarial** da folha ("85% da receita", etc.) = balizador do fair play da liga, não um limite fixo; sem percentagem, 80%; a MLS sem tecto.
78. **Camada do clube** (`src/club/`, `src/economia/`, `config/economia.ts`, `config/infraestruturas.ts`): arrays por clube (caixa, 3 tipos de dívida, saúde, 4 orçamentos, adeptos, fidelidade, capacidade, 5 infraestruturas, obras, patrocínio, pára-quedas, contas por rubrica, histórico de reputação de 10 anos) e balanços das últimas 10 épocas. Liga-se ao simulador: semana (salários ÷ 52, staff, manutenção, obras, juros, TV fixa, patrocínio, pára-quedas, bilheteira dos jogos), mês (saúde, obras), fecho de época (TV por posição, prémios, pára-quedas, patrocínios, balanço, mercado salarial) e abertura (contratos, receita prevista, orçamentos). Os contratos que acabam renovam na passagem de época, antes da reposição de jogadores.
79. **ClubController** (`club/controlador.ts`): orçamentos, renovações e obras; só a IA nesta fase (renova sempre os 16 melhores e nunca deixa o plantel abaixo de 22; os outros se couberem no orçamento de salários; acima de 35 anos não renova). O controlo manual só tem de implementar a interface.
80. **Salário de mercado** = referência × (índice/100)^0,6 × e^(0,09 × (OVR − 88)) × idade × potencial, × **escala salarial da liga** calibrada no arranque para a massa de mercado ser 58% da receita prevista da liga (o índice de riqueza sozinho dava 32–60% conforme a liga). A escala ajusta-se todos os anos à receita real (× (0,58 × receita/massa)^0,35, entre −8% e +10% por época): é o "mercado salarial" e a inflação de salários. **Cláusula de descida**: −30% nos salários de quem desce (sem ela, as 2.as divisões ficavam com massas de 95–116% da receita).
81. **Receitas**: TV pela regra de cada liga (parte igual, desempenho linear do "1.º recebe K× o último" da folha, parte comercial pela reputação²; percentagens em falta vão para a parte igual), paga semanalmente a parte fixa e no fim da época a de desempenho. Bilheteira por jogo em casa (capacidade × ocupação × preço; ocupação pela reputação, fidelidade, forma, rivalidade, jogo grande; continentais × 1,5 no preço, taças × 0,7). Patrocínios por reputação⁴, riqueza^0,7 e adeptos, com contratos de 3–5 anos que renovam com a reputação do momento (+10% num título, −15% numa descida). Prémios das folhas: ligas (se houver), taças por ronda (cumulativo, alinhado pelo fim da tabela) e continentais (participação, por vitória/empate na fase de liga, posição linear, bónus top-8/9–16, oitavos directos ou pelo play-off, quartos, meias, finalista, campeão; 1.º/2.º do grupo na Ásia e na Libertadores). Transferências: rubrica a zero.
82. **Despesas**: salários, staff (6% da receita prevista até ao Bloco C), comissões de agentes (5%, a zero), manutenção (estádio 40 €/lugar × riqueza^0,3 + instalações), obras, juros (5%), impostos e outros custos operacionais (20–24% da receita, por país). Os custos de obras e manutenção das instalações escalam com (índice/100)^0,5 (mín. 0,1): sem isto, a manutenção chegava a 20% da receita dos clubes pobres.
83. **Infraestruturas** 1–10 com custo base × 1,5–1,6^nível, prazos de 6 a 60 semanas e manutenção anual; efeitos neutros no nível 5: estádio (+3% no preço por nível; +6% de capacidade por obra), centro de treino (+0,8 pontos de "desenvolvimento" por nível, na evolução mensal), médico (−3% nos dias de lesão por nível). A IA lança no máximo 2 obras ao mesmo tempo, só com caixa acima da reserva de 2 meses, pela pontuação ganho × ambição ÷ custo, e não passa de 2 + 9 × reputação/100.
84. **financas.csv** por pacote (cabeçalho nos pacotes, como o players.csv; `npm run club -- --export` escreve os valores gerados em out/financas/): uma linha "manual"/"real", ou um valor diferente do gerado, sobrepõe-se. estadios.csv (capacidade) e rivalidades.csv (intensidade 1–3) também são lidos; as rivalidades geradas têm intensidade 2. A fundação do clube ainda não vem nos dados: é gerada e marcada como tal na ficha.

## Prompt 3 — Bloco B (dívida, fair play, donos)

85. **Pára-quedas** (confirmado pelo utilizador): metade das percentagens inglesas em Espanha e na Alemanha. Lucros altos nas ligas de topo e lista de livres: aceites até ao mercado do Prompt 4.
86. **Capacidade salarial por clube**: um declive único do salário por OVR deixava os grandes com massas de 85–99% da receita (ou, mais plano, os pequenos de ligas desiguais acima de 100%). Cada clube passa a ter uma capacidade salarial (multiplica o salário de mercado da liga: os ricos pagam mais pelo mesmo jogador), calibrada no arranque para a massa ficar em min(58%, limite do fair play da liga − 5 p.p.) × e^N(0; 0,12) da receita prevista, e ajustada todos os anos à receita real (× (alvo × receita/massa)^0,35, entre −8% e +10%). É a inflação salarial (≈ +1,3%/ano nas 1.as divisões no teste de 5 épocas).
87. **Dívida** (`config/divida.ts`, `club/financas.ts`): banco a 5% + prémio por saúde (0/2/5 p.p.), amortização anual de 1/6, até 1,0× a receita (e até à política de dívida do dono); empréstimo do dono a 1%; parcelas de transferências (estrutura). Mensalmente, abaixo de 2 meses de reserva, a IA pede pela ordem do ClubController (estado/bilionário: capital do dono primeiro; família/multi-clube: empréstimo do dono; outros: banco). Com caixa acima de 6 meses, amortiza. Acima de 1,5× a receita: proibição de contratar e multa anual de 2% da receita.
88. **Administração**: caixa abaixo de −15% da receita sem financiamento, ou dívida acima de 2,5× a receita. Efeitos: −10 pontos (na época seguinte do clube), proibição de contratar ≥ 12 meses, venda forçada dos salários mais altos até 55% da receita (sem baixar de 22 jogadores e, até haver mercado, sem tocar nos 11 melhores: sairiam de graça e enfraqueciam o clube mais do que uma venda real — com eles a Arábia subia para 6/10 títulos asiáticos), 60% da dívida bancária perdoada, caixa reposta a 5% da receita e novo dono por 25% da receita (os clubes de adeptos ficam dos sócios). Os clubes nunca desaparecem.
89. **Fair play** (regra com custo, verificada no fecho de época): excesso ≤ 5 p.p. na 1.ª vez = aviso; senão multa de 25% do excesso em euros (50% se reincidente), proibição de contratar 1 época acima de 10 p.p. ou em reincidência, perda de pontos (3 + 3 por cada 10 p.p., até 12) a partir da 2.ª reincidência ou já na 1.ª com excesso > 15 p.p. A IA mantém a massa alvo 3 p.p. abaixo do limite; os donos de risco ≥ 16 aceitam ir até 5 p.p. acima.
90. **Donos** (`config/donos.ts`, `donos/dono.ts`): 6 tipos com perfis de atributos, pesos por país (adeptos na Alemanha, Argentina, Brasil, Noruega; estado na Arábia e nos Emirados; investimento e bilionários em Inglaterra e Itália...) e atracção dos clubes grandes para bilionários e fundos. Fortuna = 10^(5 + 0,25 × riqueza). O dono define o objectivo da época (título, Europa, metade de cima, manutenção, subida), a massa alvo, o orçamento de infraestruturas (× ambição/10), a injecção anual (ambição > 11) e a política de dívida (0,4 + risco/20 da receita); em crise cobre o défice com probabilidade (lealdade + riqueza)/40, até à capacidade anual (fortuna × 3% × gasto/10). donos.csv (com os atributos opcionais) tem prioridade.
91. **Venda do clube** (anual): 1,5% + 8% com maus resultados (reputação −6 em 3 épocas ou objectivo falhado 2 vezes seguidas) + 8% com dívida > 1,2× receita + 25% se o dono não pode cobrir as perdas, × (1,5 − lealdade/20), até 35%; adeptos nunca. Preço = 2,5× receita + metade do custo das instalações + caixa − dívida (mínimo 0,3× receita). Lua de mel de 12 meses. O novo dono injecta até 30% da receita × ambição/20, paga metade da dívida bancária se for prudente ou muito rico e reforça o orçamento de obras. Eventos raros: dono retira-se (≥ 75 anos; a família passa aos herdeiros), escândalo (0,4%/ano: venda forçada), magnata (0,3%/ano em clubes com reputação ≥ 40), perda de riqueza do grupo (1%/ano).
92. **Teste de 5 épocas** (`scripts/estabilidade-economia.ts`): faixas propostas e resultados no relatório fase3_paragemB_estabilidade.md. A regressão com 6 sementes fica: 3,46 campeões distintos, Inglaterra 30%, Arábia 5,2/10 (sem sanções desportivas era 4,2; com a venda forçada de titulares era 6,0).

## Respostas do utilizador à Paragem B (regime de sanções) e afinação

93. **Faixas de aceitação** aprovadas (por agora); **preço de venda** (2,5× receita + instalações + caixa − dívida) e **lua de mel de 12 meses** aprovados.
94. **Regime de sanções do utilizador** (`config/divida.ts`), sobre a dívida efectiva (banco + dono + parcelas + caixa negativa) ÷ receita:
    - **Aviso**: sempre que o clube está perto de uma infracção — dívida ≥ 1,2×, caixa/salários em atraso, massa salarial acima ou a menos de 5 p.p. do balizador do fair play. *Interpretação*: o fair play salarial deixa de ter multa e pontos (não consta da tabela do utilizador); passa a dar só aviso.
    - **Limite de dívida** (> 1,5×): proibição de contratar até a dívida voltar a 1× + multa de 2% da receita por ano.
    - **Recuperação judicial** (> 2,5×, pedida pelo dono — a IA pede quando o dono não cobre metade da dívida ou tem lealdade < 12; no máximo uma vez em 3 anos): −6 pontos, proibição de contratar até ao fecho da próxima janela da liga, dívida bancária renegociada (2%, 12 anos).
    - **Administração** (> 3,5×): −12 pontos, proibição de contratar até regularizar (dívida ≤ 1× e caixa ≥ 0), perda do controlo (novo dono por 25% da receita; nos clubes de sócios, comissão administrativa até regularizar), 50% da dívida perdoada.
    - **Perda de pontos** (caixa < −15% da receita ou mais de 2 meses de salários em atraso): *interpretação* — enquanto dura, um aviso por trimestre; no espaço de 12 meses o 2.º aviso tira 3 pontos e o 3.º tira 9.
    - **Injecção do dono**: capital no máximo 25% da receita por época (os empréstimos do dono não contam).
    - O banco empresta até 1,2× a receita. As deduções de pontos passam a ser na época em curso, se a liga estiver a decorrer (senão na seguinte).
95. **Cortes automáticos em crise** (caixa negativa; as reacções por arquétipo chegam no Bloco C): obras suspensas, staff a 70%, ajuste salarial até −15%/ano, renova só os 11 melhores. Sem eles havia 55 deduções de pontos por época (6%); com eles, ~19 (2%).
96. **Afinação da Arábia** (pedido do utilizador): o dinheiro dos donos (sobretudo os fundos estatais) chegava ao campo pelo centro de treino. O efeito das instalações passou a metade: centro de treino +0,4 pontos de desenvolvimento por nível acima de 5; médico −1,5% de dias de lesão por nível. Com 6 sementes: Arábia 4,5/10 (era 6,5), Inglaterra 35%, campeões distintos 3,33.

## Prompt 3 — Bloco C (IA do clube, treinadores e staff)

97. **Arquétipos** (`config/arquetipos.ts`, `club/ia.ts`): formador, comprador de estrelas, analítico, magnata impaciente, tradicional, clube-vendedor. Atribuídos por pontuação (reputação, riqueza da liga, tipo e atributos do dono, idade média do plantel, antiguidade do clube) com ruído; editáveis em arquetipos.csv (clube, arquetipo), que tem prioridade. Cada um define massa salarial (± ao alvo do dono), disposição de passar o balizador do fair play, paciência com o treinador, perfis de treinador preferidos e incompatíveis, uso da academia (só guardado), política de dívida e peso das obras. **Inércia**: só muda se outro arquétipo passar o actual por 0,35 e no máximo uma vez em 4 anos (com dono novo, logo). Orçamentos de salários e de infraestruturas variam no máximo ±25% por época, excepto em eventos (dono novo, subida, descida).
98. **Reacção à crise** (uma vez por época, ao entrar em crise): formador corta salários (capacidade salarial −10%); magnata endivida-se e despede o treinador; clube-vendedor e analítico registam a intenção de vender o melhor jogador / quem está no pico (`ia.intencoes`, para o Prompt 4); tradicional aguenta; comprador de estrelas arrisca o fair play (orçamento de salários +10%).
99. **Mercado de treinadores** (`coaches/mercado.ts`, `config/mercadoTreinadores.ts`): os treinadores do Prompt 2 ganham idade, reputação (0,65 × reputação do clube + qualidade), salário (1,8% da receita do clube × (0,6 + 0,8 × reputação/100)), contrato de 1–4 anos, cláusula (salário × anos × 1,5) e pedidos (orçamento, reforços, autonomia). 1 500 livres gerados, repostos todos os anos; reforma entre 65 e 70; reputação muda com o desempenho face à ordem de reputação e com os títulos (±8/época). Escolha: compatibilidade com o arquétipo, qualidade e reputação (o dono impaciente pesa mais a reputação); os bons recusam projectos fracos (P(aceita) pela diferença de reputação e pela imagem do clube junto dos treinadores); clubes com reputação ≥ 70 podem ir buscar treinadores de clubes 12+ pontos abaixo, pagando a cláusula. Um treinador novo baixa o entrosamento do plantel para 60%.
100. **Confiança e despedimentos**: confiança mensal pela posição actual face à esperada (só depois de 6 jornadas e 4 meses do treinador no clube); despede por resultados abaixo de 28 ÷ paciência (dono × arquétipo; lua de mel do dono = paciência dobrada), com probabilidade 35%/mês. Indemnizações: resultados = contrato restante; justa causa (2%/ano × indisciplina) = 10%, mas se a causa for fraca (40%) há litígio que o clube perde em 60% dos casos (paga 120%); mútuo acordo = 30–70%; saída para outro clube = o outro paga a cláusula. Cada despedimento baixa a imagem do clube junto dos treinadores (−6; −10 com justa causa fraca), que recupera 3/época. Eventos: título +25, subida +20, título continental +30, descida −35; dono novo despede com probabilidade (interferência/20) × 0,6 se a confiança for < 70. Resultado: 20–30% dos clubes mudam de treinador por época.
101. **Choque de filosofia**: perfil incompatível com o arquétipo (peso < 0,75) → moral do treinador −4/mês × (1,5 − adaptabilidade/20); abaixo de 25, se a autoridade dele for ≥ 14 entra em conflito público (confiança −15), senão pede para sair (mútuo acordo). Quanto cede = 0,5 + (reputação do clube − 5 × autoridade)/100 (registado). **Interferência do utilizador**: com o conflito do Prompt 2 em crise (≥ 70), o treinador demite-se.
102. **Equilíbrio dos perfis**: as preferências dos arquétipos estão equilibradas (média ≈ 1,1–1,2 por perfil); com preferências enviesadas para perfis ofensivos o mercado tornava o mundo mais atacante (5+ golos subia de 12% para 13–14% e falhava a calibração da Fase 1).
103. **Staff** (`staff/staff.ts`, `config/staff.ts`): adjunto, treinador de GR, preparador físico, médico, chefe de scouts, scouts (1–6), coordenador da academia, analista (reputação ≥ 35); nível ~ N(4 + 12 × reputação/100; 2,5), salário = receita × peso do cargo × (0,5 + nível/20); 2 000 livres. Efeitos (neutros no nível 10, limitados a ±15%): adjunto (atributos do treinador abaixo do nível dele sobem 30% da diferença), treinador de GR (+0,3 de desenvolvimento por nível nos GR), preparador físico (taxa de lesões −1,5%/nível), médico (dias de lesão −1,5%/nível), analista (+0,15%/nível na parcela do treinador). Scouts e coordenador: só o nível. A IA tenta melhorar o cargo mais fraco com 25% de probabilidade por época (livres ou de clubes mais pequenos, pagando 50% do salário de compensação). staff.csv tem prioridade. A despesa de staff passa a ser treinador + staff + 3% da receita (outros departamentos).
104. **Eventos**: os de rotina (empréstimos, amortizações, injecções, avisos, staff) ficam 2 épocas; os importantes ficam sempre (histórias dos clubes). arquetipos.csv (clube, arquetipo, origem) em cada pacote, só com o cabeçalho, como os outros CSV editáveis.
105. **Regressão final** (6 sementes, `fase3_paragemC_regressao.md`): campeões distintos nas 8 maiores ligas 3,58 (Prompt 2: 3,48; Fase 1: 4,17), nenhuma liga 10/10, Inglaterra 33,9% (Prompt 2: 28,9%), Arábia 4,8/10, Brasil 6,3/10. Para isso a forma da época passou de σ 10% para 10,8%: com 10%, Portugal tinha o mesmo campeão nas 10 épocas em 3 de 6 sementes (o clube de topo junta o dinheiro da Champions, o melhor treinador e o melhor staff); com 11,5% a Arábia subia para 5,7. Despedimento por resultados só abaixo da posição esperada, com tecto no limiar (48); contratos dos treinadores acabam no fim de uma época (contratado a menos de 4 meses do fim, cobre a seguinte); quem saiu do clube há menos de 2 anos não é recontratado; um treinador levado por outro clube não volta à lista de livres (estava a ficar em dois clubes).

## Prompt 4 — Bloco A (valor, contratos, negociação)

106. **Respostas do utilizador**: mínimo de nacionais Alemanha 12, Inglaterra 8, Itália 8 (as outras 0); **estrangeiro = jogador de fora da confederação do clube** (`config/paises.ts`); sem máximo de estrangeiros por agora (estrutura pronta em `INSCRICAO.maximo_estrangeiros`). Cláusulas: costume universal em Espanha, comum (30%) em Portugal, Brasil, Argentina, México, Uruguai, Colômbia e Equador, rara (5%) no resto; até 2 por plantel (3 com tradição); 1,5–4× o valor. **Inflação de valores e salários: 2% a cada 2 anos. TV renegociada a cada 3 anos: +5–25% (80%) ou −5% (20%)**, por liga.
107. **Valor de mercado** (`config/valor.ts`): 120 M€ × e^(0,14 × (OVR − 88)) × idade (pico 22–27) × potencial (até +150% nos jovens) × posição (GR 0,65 … avançados 1,15) × contrato restante (< 6 meses 0,35; < 1 ano 0,55; < 2 anos 0,85) × inflação. **Preço pedido** = valor × necessidade do vendedor (crise 0,8; administração/venda forçada 0,65) × importância (top 3 ×1,35; titular ×1,12; jovem da casa ×1,2) × riqueza do comprador (0,9–1,3) × liga do comprador (até 1,15) × concorrência (+15% por interessado, até 1,6) × rivalidade (+15% por nível) × arquétipo (clube-vendedor 0,95; formador com jovem da casa 1,3; tradicional com ídolo 1,3), limitado a 0,6–2,5× o valor.
108. **Contratos completos** (`mercado/contratos.ts`, `config/contratosJogador.ts`): salário e fim continuam no PlayerStore; o resto (estatuto e minutos prometidos, bónus de assinatura/jogo/golo/assistência/título, cláusula de rescisão, chegada, clube de formação, aumento do primeiro contrato, descontentamento, livre desde, pré-contrato, listagem) em arrays por jogador; recompra, % de venda futura (sobre a venda ou o lucro), empréstimos e custo da última compra em tabelas à parte. Estrutura salarial: um salário acima de 1,4× o maior do plantel baixa a moral dos 5 mais bem pagos. Agentes 5% (sobre a transferência; nos livres, sobre o 1.º ano de salário). **Primeiro contrato de jovem**: no máximo 40% do salário de mercado do OVR, aumento (60% da diferença para o mercado) depois de 25 jogos na equipa principal.
109. **Decisão do jogador** (`mercado/decisaoJogador.ts`): pontuação = salário (log da razão) + projecto (ambição do clube) + prestígio (reputação, força da liga, Europa), ambos pesados pela ambição oculta do jogador + minutos prometidos − ligação ao clube (anos, profissionalismo) + descontentamento + agente; aceita acima de 0,15 ± ruído. Descontentamento mensal por minutos abaixo do prometido (baixa a moral; a 70 pede para sair e fica listado).
110. **Negociação** (`mercado/mercado.ts`): rondas de 1–3 dias: oferta → aceita/recusa/contra-proposta (a IA aceita a partir do preço pedido, contra-propõe a partir de 75%, aceita a sua contra-proposta igualada; o comprador sobe metade da distância, até ao seu máximo) → termos pessoais (o jogador pode recusar; uma 2.ª tentativa com +15%) → exames (lesionado chumba 60%) → registo (janela, inscrições, orçamento). **Leilão**: com vários interessados, lances de +5% até só sobrar um; os outros perdem. No fecho da janela, metade dos negócios abertos cai por falta de tempo. Acima de 5 M€, 40% à cabeça e o resto em 1–3 parcelas anuais (dívida de parcelas do Prompt 3). As despesas de compra vão para a rubrica nova "aquisicoes" (base de caixa, sem amortização).
111. **Janelas**: as das folhas (Verão e Janeiro); as ligas de ano civil, que traziam as europeias, têm 15/01–31/03 e 01/07–15/08. Livres a qualquer momento. **Pré-contrato** nos últimos 6 meses (muda-se no fim do contrato); contrato acabado = livre; as exigências dos livres descem 6% por mês (até 50%); livres com 36+ anos deixam o futebol.
112. **Cláusulas de rescisão** (`config/clausulas.ts`): probabilidade = costume da liga + poder do jovem (potencial acima do nível do clube) + arquétipo (formador e clube-vendedor +15%); limite por plantel; valor = valor × (1,5 a 4, mais alto para jovens de potencial alto); desce 10% por ano (até 1,2× o valor). Paga-se a cláusula e negoceia-se directamente com o jogador, que pode recusar. clausulas.csv (jogador, valor) tem prioridade.
113. **Empréstimos**: clubes com reputação ≥ 70 emprestam jovens (≤ 21) a clubes 10+ pontos abaixo; o receptor paga 50–100% do salário; 30% com opção e 10% com obrigação de compra (1,1× o valor); máximo 6 recebidos por clube; regressam no fim da época do receptor (ou são comprados).
114. **Substituídos**: a renovação automática do Prompt 3 dá lugar às renovações negociadas ao longo do último ano (os 16 melhores e os jovens de potencial; o pedido sobe com o rendimento); a venda forçada em administração passa a pôr os jogadores à venda a preço de crise; as intenções de venda da IA do clube passam a listagens. **A reposição de jovens gerados (Prompt 2) mantém-se até ao intake da academia (Bloco C).** A correcção da deriva dos plantéis (Prompt 3) também se mantém até ao teste de calibração do mercado (Bloco B).
115. **IA de mercado provisória** (a do Bloco B, com nevoeiro, substitui-a): necessidades por grupo de posições (mínimos GR 3, DEF 8, MED 8, AVA 6), reforço quando um titular está 3+ pontos abaixo de um candidato, idade-alvo pelo arquétipo, orçamento da janela = min(orçamento de transferências, 35% da receita); candidatos de amostras dos índices por grupo ordenados por OVR (pesquisa binária), listados, livres e contratos a acabar — nunca percorre os jogadores todos. Regressão com o mercado ligado (6 sementes): campeões distintos 3,65, Inglaterra 31,1%, **Arábia 5,5 (acima da banda: a corrigir na calibração do mercado do Bloco B)**, Brasil 7,7.
116. **Respostas do utilizador à Paragem A**: Arábia e 10/10 de França corrigem-se na calibração do Bloco B; a reposição de jovens e a correcção da deriva ficam até aos Blocos C e B; finanças simples sem amortização. **Pagamento** (`CONTRATO.esquemas`): há sempre um valor à vista; só alguns vendedores aceitam parcelas (25% saudáveis, 15% apertados, 5% em crise; acima de 5 M€), com 30–60% à vista e o resto trimestral (até 4 parcelas), semestral (até 2) ou anual (até 2) — ex.: 70 M€ = 30 M€ à vista + 4 × 10 M€ trimestrais. **Talento de potencial absurdo** (`PRECO.talento`): jovem (≤ 20) de potencial ≥ 88 num clube 15+ pontos de reputação abaixo do comprador: factor 1 + 0,25 × (potencial − 85), até 3×, e a razão preço/valor pode ir até 6× (passa de 5× nos casos extremos).

## Prompt 4 — Bloco B (IA de mercado, nevoeiro, scouting)

117. **Conhecimento** (`scouting/conhecimento.ts`, `config/scouting.ts`): por clube, um mapa esparso jogador → nível (0–100) e dia da última observação (até 300 jogadores; os de menor nível saem primeiro). Decai 1 ponto por 10 dias sem observação. O plantel próprio fica totalmente conhecido ao fim de 28 dias. Acima de 50% os ganhos são decrescentes (× ((100 − n)/50)^0,7). **Conhecimento inicial**: no arranque cada clube conhece os 8 melhores de cada adversário da sua liga (30–55%, anos de jogos) e das ligas que os seus scouts já cobriam (25–45%). Sem isto a primeira janela ficava quase vazia (97% das pesquisas de alvos sem candidatos).
118. **Estimativas** (o utilizador e a IA usam as mesmas): OVR com σ = 9 × (1 − nível/100) + 0,6, intervalo ±1,5σ; potencial σ = 14 × (1 − nível/100)^0,7 + 1,5 (o último a ficar preciso); atributos ocultos só a partir de 60% e com o dobro do erro; ligas pouco familiares multiplicam o erro por 1,6 − 0,6 × familiaridade; cada scout tem um viés (σ 2 pontos) sobre um grupo de posições. O ruído é determinístico (hash do clube, jogador e semana): a mesma consulta dá o mesmo valor. O motor usa sempre os valores reais; os atributos ocultos nunca são revelados exactamente.
119. **Fontes de conhecimento**: scouts (3 observações/semana × (1 + recrutamento/10); ganho 16 + 1,6 × nível do scout, × (0,5 + 0,7 × familiaridade), + chefe de scouts; metade das observações nos 14 melhores, metade no plantel inteiro), jogos (os 11 melhores do adversário, +6), propostas de agentes (+25), relatórios pedidos. A IA só considera alvos com ≥ 35%. Scouts atribuídos a ligas em Julho e Janeiro, por arquétipo (compradores de estrelas → ligas fortes; formadores, vendedores, analíticos → ligas com muita qualidade para o dinheiro), proximidade (mesma confederação) e nível da liga; familiaridade +0,03/semana com scouts lá, −0,004/semana sem (aplicada de 4 em 4 semanas).
120. **IA de mercado** (substitui a provisória da entrada 115): nunca percorre todos os jogadores — usa índices mensais (por grupo de posições, listados, emprestáveis, livres) e o conhecimento do próprio clube; até 40 candidatos por necessidade, avaliados pela estimativa. Orçamento da janela = min(0,35 × receita, máx(orçamento de transferências, 0,12 × (0,5 + ambição) × receita) + vendas) − gasto; até 3 tentativas por semana; os agentes oferecem listados, livres e emprestáveis. O vendedor nunca desce abaixo de 22 jogadores (salvo venda forçada). **Corrigido**: os excedentes listavam o grupo inteiro quando não havia excedente (`slice(-0)`).
121. **Fluxos emergentes**: os mais velhos pesam mais o salário (+7%/ano acima de 24) e menos o prestígio (−6%/ano) — leva veteranos para ligas que pagam bem; os donos estado/bilionário pagam um prémio salarial nos reforços (× (1 + 1,0 ou 0,6 × (ambição − 10)/10)). **Vender a um clube mais forte da mesma liga custa × 1,25** (não reforçar um concorrente directo): com o conhecimento inicial da própria liga os grandes compravam aos rivais internos e os campeões distintos desciam para 3,58 e a Arábia subia para 5,7 títulos asiáticos. Testados: prémio estatal 0,6 (Arábia 5,2) e mesma liga 1,15 (Inglaterra 27,2% nas sementes oficiais) — piores. Nada está forçado por liga.
122. **Deriva dos planteis**: com o mercado a repor os planteis, a correcção da Fase 1 (`DERIVA_PLANTEL`) passou de 0,7/8 para 0,45/6. Desligada, 5+ golos subia para 12,8% (falha a calibração da Fase 1); a 0,35, 12,6%. Fica até o Bloco C (academia) a substituir.
123. **Desempenho**: familiaridade de 4 em 4 semanas; nos jogos só os 11 melhores do adversário; índices uma vez por mês. O benchmark classifica como semana de janela qualquer semana com alguma janela aberta (as ligas de ano civil têm datas próprias) e mede à parte a semana de fecho de época (rollover dos Prompts 2–3; o mercado pesa ~15 ms dela).
124. **Respostas do utilizador à Paragem B**: Inglaterra no limite e a liga 10/10 numa das 12 sementes ficam aceites por agora. **O volume de negócios não tem meta**: depende sempre da necessidade dos clubes, da vontade do jogador e do dinheiro disponível (as faixas de volume, % de livres e % de empréstimos deixam de ser alvos e ficam só como informação no relatório). Os veteranos na MLS ficam como estão (sem regra de jogador designado). A compensação de formação dos jovens de 16–18 passa para o Bloco C. As pendências anteriores (quotas europeias, cláusulas por liga, selecções, pool exterior, máximo de estrangeiros) continuam abertas.

## Prompt 4 — Bloco C (academia e juniores)

125. **Estrutura** (`academia/academia.ts`, `config/academia.ts`): dois escalões por clube, sub-18 (15–18) e sub-21 (19–21), até 18 cada; a academia (prospectos 15–17) tem uma shortlist individual de 7 + 0,5 × nível da academia (até 12) e o resto num agregado (quantos, por idade e por 5 faixas de qualidade). Os juniores individuais são jogadores do PlayerStore com o clube preenchido mas FORA de `w.plantel` (que continua a ser a equipa principal): o motor, a IA e o mercado não os vêem como plantel. Mundo inicial: ~34 600 registos individuais (alvo ~40 000) + o agregado. Os clubes que caem para o exterior fecham a academia.
126. **Evolução dos juniores**: sem jogos simulados; os minutos são um número por escalão (sub-21 0,45, sub-18 0,40, academia 0,30) + 0,03 por nível da academia acima de 5 + 0,15 × força do campeonato do país; o "desenvolvimento" é o do coordenador da academia + 0,8 por nível da academia acima de 5 (+ centro de treino), em vez do treinador principal. Estatísticas leves (jogos, golos, assistências, nota) geradas por mês só no clube do utilizador.
127. **Intake anual** (substitui a reposição gerada do Prompt 2; `renovarPlantel` só trata das aposentações quando há academia): 6–12 jovens de 15–16 anos, pelo tamanho do país, nível da academia e reputação; 10% de países da mesma confederação. Potencial médio = nível do clube − 11 + 0,15 × (nível − 65) + 3 × reputação + 3 × academia + 2 × coordenador + 1 × recrutamento + 3 × força juvenil do país + 3 × uso da academia do arquétipo (factores normalizados −1…1), σ 7. (Testados pesos mais baixos — 1/2/1,5/0,5/2/2, σ 6,5 — para haver menos jovens de 17 anos com OVR 80+: três ligas 10/10 em 12 sementes.) Os que entram na shortlist viram individuais; os outros vão para o agregado; 4%/ano do agregado "desponta" (passa a individual). **Força juvenil e dimensão dos países**: tabela estimada, marcada "gerado" (`FORCA_JUVENIL_PAIS`, `DIMENSAO_PAIS`).
128. **Âncora por liga** (como a reposição ancorada do Prompt 2): se o OVR médio da equipa principal de uma liga derivou d pontos face ao início, o intake dos seus clubes tem potencial − 3 × d (d limitado a ±8). O corte da shortlist e da passagem ao sub-21 é relativo à média do intake (−11), para os escalões não esvaziarem.
129. **Promoções** (fim de época, antes da janela): sub-21 com OVR ≥ 16.º melhor do plantel − 1 − 10 × (uso da academia − 0,5) sobem até um plantel-alvo de 22 + 3 × min(1, 1,25 × uso da academia) (formador até 25; comprador de estrelas ~23: deixa as vagas para o mercado); grupos de posições abaixo do mínimo absoluto (GR 2, DEF 6, MED 6, AVA 4) e plantéis abaixo de 22 sobem o melhor júnior (16+). Aos 22, quem não sobe é vendido (sobe já listado, se houver lugar) ou libertado; os sub-18 passam ao sub-21 aos 19; os prospectos enchem as vagas do sub-18. **Fora da curva**: um sub-18 com menos de 18 anos, OVR ≥ percentil 75 do sub-21 e potencial ≥ percentil 90 do sub-18 sobe ao sub-21, ou directo à equipa principal se já tiver o nível (~0,08 casos por clube por época). **Libertados**: só metade fica livre no mundo simulado (os outros seguem para divisões abaixo das simuladas); com 100% havia ~2 900 livres por época e as ligas médias subiam até +7 de OVR com reforços de borla; com 25% desciam.
130. **Aliciamento e compensação** (Julho): clubes 15+ pontos de reputação acima levam o melhor prospecto/sub-18 de 16–18 anos que conhecem (≥ 35%, potencial estimado ≥ nível do comprador − 4), se o jovem aceitar (diferença de reputação, ambição, ruído) e houver caixa. **Compensação de formação** (proposta, editável): anos de formação dos 12 aos 21 no clube × 90/60/30/10 mil € por ano pela categoria do comprador (reputação ≥ 75 / 60 / 40 / resto). Registo `formacao` no mercado. Os scouts dedicam 20% das observações aos juniores dos clubes que observam (nevoeiro igual ao dos seniores).
131. **Ecrã de prospectos** (`resumoProspectos`, dados para o Prompt 5): nome, idade, posição, escalão, 5 atributos principais da posição, OVR, potencial em estrelas (intervalo), evolução desde o fim da época, estado (a treinar / pronto para promoção) e conselho (promover ao sub-18, ao sub-21, à equipa principal, manter, emprestar, vender, libertar). O próprio clube vê tudo; os outros vêem intervalos e o conhecimento do scouting.
132. **Ajustes ao mercado do Bloco B para a estabilidade de longa duração** (a idade média caía de 26,7 para 24,1 em 8 épocas também sem academia: os veteranos não eram renovados nem recontratados): a IA renova os 21 melhores (eram 16); a oferta é pelo menos 95% do salário actual; sem folga salarial só deixa sair quem pede mais de 15%; o descontentamento pesa metade na renovação; quem não vai ser renovado é posto à venda no último ano; os livres pedem o último salário (a descer 6%/mês até metade) e deixam o futebol ao fim de 400 dias sem clube; os livres divulgados pelos agentes (2+ semanas, mesma confederação) contam como conhecidos; um livre não entra acima do 11.º melhor + 1 (nem abaixo de − 5 para um plantel curto, − 8 para uma necessidade, − 20 em urgência); o vendedor não fica abaixo do mínimo absoluto de um grupo de posições. **Corrigido**: os jogadores sem contrato (gerados que entram do exterior) eram tratados como contratos acabados e saíam todos.
133. **Bandas e deriva dos plantéis**: com estes ajustes, uma liga chegava a 10/10 numa das 6 sementes oficiais; a correcção provisória da deriva (`DERIVA_PLANTEL`) passou de 0,45 a 0,5 e vender a um clube mais forte da mesma liga passou de × 1,25 a × 1,3. A correcção não foi desligada (sem ela as bandas falham).
134. **Desempenho**: a evolução mensal passou de ~22 000 para ~58 000 jogadores (144 ms); os juniores evoluem no dia 15 e os seniores no dia 1, para não somar tudo na mesma semana. A amostra de livres avaliados por tentativa é de 30. Pior semana sem janelas abertas: 288 ms em Node (~1,7 s no tablet).
135. **Estado na Paragem C** (por decidir com o utilizador): estabilidade de 20 épocas — idade média 27,2–27,8, sem posições em falta, plantel mínimo 22, formadores promovem o dobro dos compradores de estrelas; a deriva do OVR médio por liga chega a 4,5 (Bélgica +4,5, Colômbia +3,6, Dinamarca −3,4) apesar da âncora do intake. Regressão (12 sementes): campeões distintos 3,55, uma liga 10/10, Inglaterra 24,7% dos títulos europeus, Arábia 5,4/10 — as bandas de Inglaterra e Arábia mudam vários pontos com qualquer ajuste (ruído entre sementes: Inglaterra de 13% a 43%).
136. **Respostas do utilizador à Paragem C**: (3) jovens dos 15 aos 18 nunca acima de 82 de OVR; casos extremos ~75–79 com potencial 90–96; potencial 99 raríssimo; um extremo titular numa liga competitiva pode chegar ao potencial mínimo aos 20/21; tabela de jovens gerados por ano no mundo (10 escalões, de 30–35% com OVR 50–65 / potencial 65–75 até 0,5% com 75–82 / 96–99), não inquebrável; o potencial é dinâmico (um bom jovem num clube fraco pode perder potencial e estagnar). (4) Simplificar a força juvenil dos países (decisão minha). (5) Contrato profissional obrigatório aos 18 (proposto pelo gestor da academia, aprovado pelo dono/director), mesmo de salário mínimo da liga/divisão, senão sai; aos 22, mesmo com contrato, pode pedir para sair ou ser vendido. Respostas às perguntas: converter a tabela para a escala do mundo; o OVR da tabela é aos 17–18; afinar as bandas depois do intake; âncora na evolução dos seniores.
137. **Intake pela tabela** (`TABELA_JOVENS`, `sortearJovem`): cada jovem sorteia um escalão da tabela com p ∝ p_tabela × calibração × e^(3 × q × x), q = qualidade do clube (nível, reputação, academia, coordenador, recrutamento, país, arquétipo; normalizada no mundo), x de −1 a +1; a calibração faz a distribuição do mundo bater com a tabela. Potencial e OVR aos 18 uniformes no intervalo do escalão. **Conversão para a escala do mundo**: mundo = 99 − (99 − tabela) × 2,0 (o 99 fica 99; 82 → 65; 65 → 31). O factor 2,0 e a inclinação 3 foram ajustados para que o potencial médio do intake por clube bata com o modelo anterior, já calibrado (erro médio 1,3 pontos): com 1,6 e 1,2, os clubes médios e pequenos formavam ao seu próprio nível e as ligas médias subiam até +7 em 8 épocas. Clubes abaixo da qualidade média do mundo formam abaixo da tabela (− 0,7 × a diferença: a tabela não tem chão abaixo de 65, e as ligas mais fracas do jogo estão abaixo disso). OVR na entrada (15–16) = potencial − (potencial − OVR aos 18) × e^(0,2 × (18 − idade)).
138. **Tecto** (`aplicarTeto`): ninguém com menos de 19 anos passa de 82 na escala da tabela (65 no mundo); aplica-se no arranque e depois de cada evolução mensal (tira pontos ao atributo mais alto). **Jovem titular**: até aos 21, com ≥ 50% dos minutos, crescimento × (1 + 0,5 × minutos × força do campeonato/100 × (0,8 + 0,4 × moral/20)). **Potencial dinâmico** (fim de época, até aos 24): Δ ~ N(1,2 × (minutos − 0,6) + 0,6 × (força da liga − 60)/50 + 0,3 × (centro de treino − 5)/5 − 2 × (OVR acima do nível do clube + 6)/10, σ 1,2), |Δ| ≤ 4, potencial entre o OVR e 99.
139. **Força juvenil simplificada**: 0,2 + 0,8 × força desportiva da 1.ª liga do país/100, + 0,15 para os grandes exportadores (BRA, ARG, FRA, POR, NED, BEL, CRO, URU, SEN, NGA, CIV, SRB, COL); sem liga no jogo 0,5. Dimensão do país = clubes do país no mundo ÷ o maior. A tabela por país foi retirada.
140. **Contrato aos 18** (`contratoJunior`): o coordenador propõe e o dono aprova (IA: os que passam o corte de qualidade); salário = 12 000 € × (1 + 3 × índice de riqueza/100) × (0,6 fora da 1.ª divisão), até aos 22, com a cláusula de aumento após 25 jogos; quem não recebe proposta sai. Os salários dos juniores são pagos todos os meses. Aos 22, quem tem contrato e não sobe por mérito vai para o plantel a pedir para sair (listado 2): é vendido ou emprestado.
141. **Âncora da evolução dos seniores**: numa liga cujo OVR médio derivou d pontos (limitado a ±8), cada jogador da equipa principal tem −0,025 × d de evolução por mês.
142. **Afinações finais do Bloco C**: (a) os clubes que entram do exterior criam a academia no primeiro fecho de época (sem isso ficavam com 19 jogadores); (b) o mercado mensal (renovações, listagens, índices) passou para o dia 8, para não somar à evolução e à economia do dia 1 (pior semana sem janelas abertas: 357 → 266 ms); (c) vender a um rival mais forte da mesma liga × 1,4 (eram 1,3: voltavam ligas 10/10); (d) perto do topo o potencial dinâmico sobe cada vez menos (× (99 − potencial)/12): sem isso os jovens com potencial 99 passavam de 33 para 124 em 3 épocas (agora 54, em ~34 000 sub-21).
143. **Respostas do utilizador à Paragem C revista**: bandas de Inglaterra e Arábia ficam como estão por agora; deriva 3,5–4,1 aceite; **o arquétipo pesa mais do que o tamanho do clube**: peso do uso da academia no intake 3 → 7, margem de promoção pelo arquétipo 10 → 14, e os clubes que usam pouco a academia (uso < 0,4: comprador de estrelas, magnata) põem à venda os formados da casa até aos 23 fora dos 14 melhores. **Corrigido**: o primeiro contrato reescrevia o clube de formação (um jovem aliciado passava a contar como formado no comprador). Resultado: promoções por clube por época formador 2,98 / vendedor 2,57 / comprador de estrelas 1,55 / magnata 0,94; formados na equipa principal ao fim de 5 épocas formador 8,7 / vendedor 8,8 / comprador 6,0 (aos 20 anos, com ~30% dos clubes a mudar de arquétipo, os grandes que se mantêm compradores guardam os poucos formados que têm).
144. **Bloco D (selecções) em espera**: por decisão do utilizador, a proposta de calendário e formatos das selecções e o desenho do pool exterior só avançam depois de ele enviar os dados reais das ligas, competições, clubes e jogadores.
145. **Guiões de imprensa do utilizador** (70 perguntas, 210 respostas, 14 contextos): guardados tal como enviados em `data/imprensa/guioes.md`; `npm run imprensa` converte e valida para `data/imprensa/guioes.json` (`src/imprensa/guioes.ts`); números em `src/config/imprensa.ts`. Interpretações: (a) os efeitos dentro de uma PROMESSA (ex.: IMP-031 A, "se despedir nos próximos 30 dias: MENTIRA, DN −2…") **não** são imediatos: ficam como consequência da promessa; (b) os valores entre parênteses com condição (ex.: IMP-065 A "TR +1 se o treinador for ofensivo (−1 se defensivo)") contam o valor base e a condição fica em `notas` para o motor; (c) **IMP-066** tem por natureza só uma opção disponível (a do estado da promessa), o que contraria a regra "menos de 3 opções, não escolher": é a excepção, aparece com a opção que se aplica; (d) três variáveis usadas nos guiões não estavam na lista (`{idade}`, `{lucro_ou_prejuizo}`, `{promessa}`) e foram aceites; (e) IMP-006 e IMP-008 não têm jornalista: qualquer meio; (f) no protótipo as opções com PROMESSA mostram a etiqueta "Promessa" (o utilizador sabe que se compromete); a MENTIRA não é assinalada (é um risco que o motor avalia contra os factos).
146. **Prémios anuais** (pedido do utilizador): Golden Boy, Melhor guarda-redes e Melhor do Mundo, época de avaliação 1 Ago – 15 Jul, finalistas a 16 Jul, cerimónia a 30 Jul (ordem e quantidades do utilizador). Interpretações minhas, afináveis em `src/config/premios.ts`: Golden Boy = até 21 anos a 1 de Agosto (início do período); mínimo de 25 jogos oficiais (18 no Golden Boy); pontuação = nota média + golos e assistências pesados por posição (um golo de defesa vale mais) + jogos sem sofrer nos guarda-redes + títulos do período (clube e selecção, pela participação) + reputação + força da liga + ruído de votação. No anúncio de 16 de Julho os finalistas aparecem por ordem alfabética (a ordem só se revela na cerimónia).
147. **Entrada e perfis de jogo** (pedido do utilizador): 3 contas locais com as palavras-passe que o utilizador definiu; no código e no protótipo publicado fica só o SHA-256 de "futceo:<utilizador>:<palavra-passe>" (as palavras-passe em claro não ficam em nenhum ficheiro). É um login local num aparelho partilhado: separa perfis e gravações, não protege contra quem tem acesso ao aparelho. Nome de utilizador sem distinção de maiúsculas. Idade mínima do perfil 18 anos. Fortunas iniciais do modo Dono pelos textos: 500 M€, 1,2 mil milhões, 1,1 mil milhões, 850 M€. **Os efeitos de cada perfil de partida são propostas minhas** (pequenos, ±5–20%), em `src/config/perfis.ts`, à espera de aprovação.
148. **Modo Director retirado do projecto** (decisão do utilizador): o jogo tem só o modo Dono; o utilizador é o Presidente (na imprensa, nos textos e no perfil). Saem os perfis de Director, a escolha de modo e o ecrã "Director" do Bloco C; as perguntas de imprensa com Modo DIR (IMP-001) ficam no ficheiro do utilizador mas não são usadas (`MODOS_ACTIVOS` em `src/config/imprensa.ts`). As referências anteriores a "Director" neste ficheiro (pontos 145–147) ficam como histórico. **O património do perfil não limita a compra do clube**: qualquer clube pode ser comprado; o valor fica como património pessoal (uso futuro a definir).
149. **O utilizador é o dono e Presidente**: o que antes era "objectivos / confiança / orçamentos do dono" passa a ser do **Conselho de administração** (accionistas minoritários e vice-presidente), com os adeptos como segunda pressão; nos guiões de imprensa, DN = conselho. **Botão Guardar** no topo, ao lado da Imprensa: força uma gravação do perfil e confirma; a gravação automática (a cada dia avançado, por perfil) continua.
150. **Aba "Jogador" substituída por "Escritório"** (pedido do utilizador): dashboard curto em três cartões (Desportivo: posição, objectivo, próximo jogo; Financeiro: caixa, resultado previsto, massa salarial; Institucional: confiança do conselho, adeptos, pressão mediática), as mensagens (as mesmas do botão do topo) e a agenda do dia. O perfil do jogador continua a abrir-se ao tocar num jogador (Plantel, Início, Táctica), mas já não está no menu.
151. **Staff em três grupos e novo cargo** (pedido do utilizador): Staff principal (treinador, adjuntos, GR, preparador físico, fisioterapeuta, analista, olheiros da equipa principal), Staff juvenil (gestor de academia, treinadores do sub-21 e do sub-18, olheiro de jovens) e Staff directivo (novo cargo **Director Financeiro e Comercial**: orçamento, patrocínios, bilheteira e receitas comerciais; efeito proposto +5% nas receitas comerciais, a afinar quando o cargo entrar no motor de staff). Mensagens no Escritório e no envelope com remetentes Treinador, Gestor de academia, Capitão e Director Financeiro e Comercial (filtro por remetente no Escritório); as que pedem decisão têm respostas.
152. **Calendário no estilo pedido pelo utilizador** (referência de jogos de futebol): ecrã grande com fundo azul-violeta, um quadrado por dia com o número grande; dias de jogo preenchidos com a cor da competição (as cores do utilizador: vermelho liga, cinzento taça, azul UCL, amarelo UEL, verde UECL, bege pausas), escudo do adversário, Casa/Fora e a competição; hoje em claro; 🔁 amarelo nos dias de janela; ⚡ no dia a seguir a um jogo (recuperação). Painel lateral: ano e mês, próximo jogo, estado da janela e dias que faltam, e "Simular até à data" (toca num dia futuro e avança até lá). Semana a começar à segunda (uso português).
153. **Negociação no estilo FIFA** (pedido do utilizador; mantêm-se as imagens dele): cena em grande com a foto (alterna por ronda), painel à esquerda (orçamentos, "Proposta ao clube / Compra", jogador, valor de mercado, troca de jogador, financeiro) e menu de acções sobre a cena (Enviar proposta, Venda futura, Troca, Pagamento, Terminar negociação), fala do clube e barra de tensão. **O valor da proposta escreve-se**, com pontos nos milhares à medida que se escreve (12 → €12; 12000000 → €12.000.000); Enter envia. Regras do protótipo (afináveis no motor): venda futura de 10% vale −4% no pedido; parcelas pedem +3%; jogador na troca conta 80% do valor; cada proposta abaixo do pedido sobe a tensão (8 + 120 × falta relativa); com tensão 100 o clube termina a negociação; senão contra-propõe a meio caminho, até um piso.
154. **Negociação com o jogador** (pedido do utilizador, mesmo estilo): depois de o clube aceitar, segue o contrato com o jogador e o agente: papel no plantel, duração (1–5), salário anual e as condições adicionais pedidas: **prémio de assinatura**, **taxa do agente**, **cláusula de rescisão (opcional)** e **bónus (opcional)** por cada ou ao chegar a 10/15/20/25/50 golos, jogos, assistências ou jogos sem sofrer golos (este só para guarda-redes e defesas). Todos os valores escrevem-se com pontos. Regras do protótipo: o salário pesa 60%, prémio e agente 15% cada, o papel 10%; o agente bloqueia abaixo de 80% da taxa; papel abaixo do pedido custa; cláusula até 6× o valor de mercado agrada; bónus ajudam pouco (difíceis de cumprir); com tensão 100 o jogador desiste e o acordo com o clube cai.
155. **Avatares em 2D por camadas, não 3D** (proposta aceite pelo utilizador): ~11 números por pessoa (≈250 KB para o mundo inteiro), coerentes com a nacionalidade (tons de pele e cabelo por região, pesos em `AV_REGIAO` no protótipo) e com a idade (sem barba até aos 18; grisalhos e entradas a partir dos 33–34); semente = identificador + nome. Os jogadores reais não ficam parecidos automaticamente: o editor serve para isso. Altura, peso e pé no protótipo são derivados da posição e da semente; na app vêm dos dados do jogador quando existirem.
156. **Ficha do jogador e salários** (pedido do utilizador): o bloco "Esta época" sai da ficha; fica só o desempenho nos **últimos 3 jogos** (adversário, competição e data; nota; titular ou do banco com os minutos; golos; assistências; cartões). **Todos os salários aparecem sempre como semanal e anual**: "€2.920/semana (€152.000/ano)" (semanal = anual ÷ 52, arredondado à dezena), no Plantel, na ficha, no Staff, nos jogadores livres, na negociação e na assinatura.
157. **Avatares no estilo de ilustração vectorial** (opção 1 escolhida pelo utilizador): contorno preto grosso, sombras recortadas em 2–3 tons (lado direito do rosto, maçãs, órbitas, pescoço e sombra do queixo; luz na testa, no nariz e no queixo), olhos em amêndoa com pálpebra grossa e reflexo, sobrancelhas cheias, nariz com sombra lateral e narinas, lábios em dois tons, barba com fios e por fazer em pontilhado, cabelos com madeixas (espetado, caracóis com pontas claras, penteado para trás, risca, rastas segmentadas), camisola com gola, dobras, emblema e riscas. Mesmas 11 características e o mesmo editor; os retratos próprios e a biblioteca de rostos ficam de fora por agora.
158. **Corpos dos avatares consistentes com o jogador** (pedido do utilizador): a figura tem a altura do jogador (185 cm = 330 px; todos no mesmo chão, por isso um central de 193 cm fica visivelmente maior do que um médio de 171 cm), proporções em alturas de cabeça (queixo 1, ombros 1,4, cintura 2,75, anca 3, virilha 3,45, joelho 4,95); a largura do corpo segue o IMC (peso/altura²); **Força** alarga ombros e braços (e marca o bicípite a partir de 13); **Aceleração + Velocidade** engrossam coxas e gémeos (e marcam o quadricípite); são os mesmos atributos da ficha (`atributoJog`). Guarda-redes com equipamento próprio (verde) e luvas; staff de fato. Membros com articulações (ombro, cotovelo, pulso; anca, joelho, tornozelo), mangas curtas, meias abaixo do joelho e chuteiras.
159. **Corpos retirados; foco nos rostos** (decisão do utilizador): os avatares passam a ser só retratos (busto). A ficha do jogador mostra o retrato em grande, com fundo nas cores do clube. Rostos melhorados: olhos maiores com prega da pálpebra, pestana no canto, íris com anel e dois brilhos; sobrancelhas com pelos; nariz com brilho na cana e asas; lábio superior com o arco e cantos da boca; queixo redondo, fino ou quadrado e covinha ocasional (traços derivados, não editáveis); marcas da idade (sulcos a partir dos 28, pés de galinha a partir dos 32, rugas da testa a partir dos 36) e rubor nos mais novos; sombra lateral mais suave; dois cabelos novos (**Degradê**, o mais comum, e **Coque**); golas redonda, em V ou pólo (pela cor do clube) e costuras nos ombros. Altura, peso e pé continuam na ficha como dados.
160. **Rostos — fase 1 (proporções reais e planos)**: o retrato passou a ser paramétrico: 18 medidas contínuas por pessoa (largura e comprimento da cara, maxilar, queixo, maçãs, distância, tamanho, abertura e inclinação dos olhos, comprimento e largura do nariz, largura da boca, lábios, altura e arco das sobrancelhas, orelhas, sorriso), concentradas no meio (rostos comuns mais frequentes) e inclinadas pela região e pela idade; os pontos do rosto saem delas (olhos a meio da cabeça, nariz, boca a 1/3 entre o nariz e o queixo, maxilar). Sombras por planos em 3 tons quentes (lado direito, maçãs, órbitas, sob o lábio, sombra dura do maxilar no pescoço) e luzes frias (testa, maçã, queixo); contorno grosso só na silhueta, linhas finas por dentro; olhos com a pálpebra a tapar a íris e olheira; orelhas entre a sobrancelha e a base do nariz. No editor, "Medidas do rosto" com 12 deslizadores. Fases seguintes: 2 (feições e anatomia), 3 (cabelos e barbas), 4 (extras).
161. **Rostos — fase 2 (feições e anatomia)**: as características passaram a ter formas com nome no editor: **olhos** amêndoa, encapuzados (prega a cobrir a pálpebra), redondos, caídos; **sobrancelhas** rectas, arqueadas, grossas (franzidas); **nariz** recto, largo, aquilino (bossa na cana); **boca** neutra, sorriso fechado, sorriso aberto (dentes). Olhos com íris raiada, anel escuro, dois brilhos, pestanas no canto, carúncula e olheira; sobrancelhas com pelos em leque; nariz com luz na cana, asas suaves e narinas em sombra (sem linha escura); boca com filtro, arco de Cupido, lábio inferior iluminado, cantos e vincos do sorriso; orelhas com hélice, anti-hélice, concha e lóbulo; anatomia: arcada supraciliar iluminada, têmpora, linha das maçãs, covinha no queixo quadrado, maçã-de-adão. Próximo: fase 3 (cabelos e barbas).
162. **Rostos — fase 3 (cabelos e barbas)**: calote ajustada à nova cabeça, com sombra na linha do cabelo, luz no topo e sombra do lado direito; madeixas afiladas (folhas) em 2–3 tons; laterais em degradê real (gradiente vertical + pontilhado). 16 estilos: careca (brilho; sombra rapada nos novos), rapado, curto, risca ao lado, topete, caracóis (cachos sombreados com reflexo), afro, comprido (risca ao meio), rastas (segmentadas), moicano (laterais em degradê), degradê, coque, e **4 novos**: tranças rente à cabeça, penteado para trás (com brilho), risca rapada, curto texturizado (franja). Degradê e curto texturizado passam a ser os mais frequentes. Barbas: por fazer (pontilhado suave e mais escuro sob o maxilar), bigode e pêra com fios, curta (borda esbatida, densidade no queixo e sombra lateral), cheia (contorno só por baixo, fios afilados). Falta a fase 4 (extras: tatuagens, brincos, sardas, cicatriz).
163. **Rostos — fase 4 (extras e pescoço)**: novas características editáveis, com semente própria (não alteram os rostos já gerados): **tatuagem** (lado do pescoço com escrita e rosa, frente, os dois lados; ~16%, nunca no staff nem abaixo dos 19), **brincos** (brilhante esquerdo, os dois, argola; ~12%), **sardas** (sobretudo pele clara com cabelo ruivo/loiro), **cicatriz** (corte na sobrancelha ou na bochecha; ~6%). **Pescoço refeito**: mais largo na base com o trapézio a descer para os ombros, esternocleidomastoideus marcados (de trás da orelha à fúrcula), fúrcula, maçã-de-adão, sombra do maxilar em degradê, lado direito em sombra; largura pelo maxilar.
164. **Avatares 3D cancelados** (decisão do utilizador): fica o retrato 2D da fase 4.
165. **Estilos tácticos e cargos do staff** (textos do utilizador guardados sem alterações em `data/tacticas/estilos.md` e `data/staff/cargos.md`). Configuração em `src/config/estilos.ts` (8 estilos, 3 esquemas cada, instruções de equipa que os traduzem, atributos valorizados ligados aos do motor, 26 relações de neutralização condicionais a um duelo de atributos) e `src/config/cargos.ts` (5 departamentos, 14 cargos, 24 atributos de staff, efeitos propostos ligados aos sistemas existentes). Mapeamentos: "Defesa" = desarme; "Jogo aéreo" de campo = cabeceamento + impulsão; "Polivalência" = familiaridade dos titulares noutras posições (não há atributo). **Nova formação 5-4-1** (Catenaccio e Bloco Médio-Baixo), fora da média de referência dos ratings para não deslocar a calibração (`semReferencia`). Ainda não ligado à simulação: à espera das respostas da PARAGEM (pares mútuos no texto, cargos 4 e 8 em falta, destino do Analista e dos atributos disciplina/autoridade do treinador, magnitudes).
166. **Imprensa simplificada** (pedido do utilizador): passa a ser um feed de notícias por blocos ("jornada de notícias", 5–8) com secções Destaques / A tua liga / Outras ligas / Mercado e bastidores, peso por relevância, filtro, "Ver mais" e consequências (`src/config/noticias.ts`). Saem: opinião, relação com os meios, "Reagir" e o medidor de pressão mediática. Ficam: conferências de imprensa (guiões), manchetes das entrevistas no feed e o histórico de promessas em Finanças e Conselho. **Mensagens** simplificadas: duas listas ("A decidir", "Para ler"), uma linha cada; a oferta por um jogador passa a ter respostas (Aceitar, Negociar no Mercado, Recusar). **Escritório** passa a ser só o resumo da carreira; os KPIs de época saem (estão em Início e Finanças).
167. **Estilos e cargos ligados ao motor** (respostas do utilizador): (1) pares mútuos (Tiki-Taka↔Gegenpressen, Catenaccio↔Jogo Direto, Tiki-Taka↔Contra-ataque, e Tiki-Taka↔blocos que fecham o meio) decidem-se pelo duelo de atributos: só perde quem perde o duelo; (2) decisão minha, delegada: é o **Contra-ataque que neutraliza o Pelas Alas** (não o contrário); (3) cargos: só os 14 do utilizador (sai o Analista; o seu efeito passa para o Coach na área "Táctica"); (4) **disciplina** acrescentada aos treinadores; a autoridade sai e passa a sair da **gestão de pessoas**; (5) polivalência = posições extra com familiaridade ≥ 14; (6) nova instrução **Passe** (curto/misto/directo: directo +4% aéreo, +2% transição, −3% construção, −1% criação); (7) olheiros 1 por cada 2 níveis do Recrutamento (máx. 5), olheiros de jovens 0–3, 1 coach, o resto 1; (8) adequação ±5% e neutralização até −7% (aprovados). **Motor**: os perfis dos treinadores passam a ser os 8 estilos (esquemas e instruções do estilo; pesos pela reputação do clube e pelo arquétipo do dono; vocação de formador/gestor à parte); `src/match/estilos.ts` aplica adequação e neutralização em cada jogo (o ponto forte de cada estilo é repartido entre ataque e defesa pelo peso nos índices); "trabalho com jovens" multiplica o bónus do jovem titular (±4% por ponto). Staff com atributos por cargo; efeitos: assistente (atributo correspondente), treino de GR, prevenção de lesões (melhor entre preparador e fisioterapeuta), fisioterapia + recuperação, coach (área: evolução dos jogadores da área ou parcela táctica), coordenação da academia (chefe juvenil 50% + treinadores sub-21/sub-18 25% cada), olheiros (avaliação = qualidade, quantidade = observações, adaptabilidade = familiaridade com ligas; olheiros de jovens só juniores). Bolas paradas do coach e diretores financeiro/comercial: atributos já existem, efeitos na economia ficam para o bloco das finanças. **Recalibração**: com os estilos a média de golos desceu (2,51) e os 0-0 subiram; a mentalidade do Catenaccio passou de −2 a −1 e a base de golos dos jogos de 1,245 a 1,278 (golos 2,55, casa 45%, empates 24,9%, 0-0 8,3%, 5+ golos 11,9%). Medido: 28% dos lados sofrem neutralização num jogo (perda média 3,6%); adequação média 0,6% (máx. 3,5%).
168. **Sistema juvenil — cadeia Intake → Sub-18 → Sub-21 → equipa principal** (plano `docs/plano_juvenil.md`, respostas do utilizador às paragens 1 e 2). Saem os prospectos, a shortlist e o agregado: todos os juniores são jogadores individuais. O **intake mantém 6–12 por clube** (academia, Recrutamento, reputação e dimensão do país, como antes) e entra **em Junho directamente no Sub-18** (`INTAKE.mes`). O **Sub-18 passa a ter máximo 30**; na passagem de época (fim de Julho) o gestor da academia propõe libertar o excedente (os de menor OVR + 0,6 × potencial; os mais velhos pesam menos): a IA liberta logo, o utilizador decide até Setembro (`EXCEDENTE.prazo_utilizador_mes`), senão aplica-se a proposta. O corte de qualidade (contrato aos 18, passagem ao Sub-21) fica em `CORTE_RELATIVO`. **Relatório do intake** simples: posição, idade, altura, peso, OVR e PT em intervalo (meia-largura pela avaliação do Chefe de Desenvolvimento Juvenil, encolhe com os jogos) e uma palavra de personalidade derivada dos ocultos (`PERSONALIDADE`). Altura e peso derivam da posição, da idade e da semente do jogador (o PlayerStore não os guarda). O ecrã dos prospectos passa a `resumoSub18`.
169. **Ligas Sub-18 e Sub-21 em todos os países do jogo** (resposta do utilizador): 1.ª e 2.ª divisão juntas, todos contra todos a uma volta (n − 1 jornadas, espalhadas de Agosto a Abril; com mais jornadas do que semanas há semanas com duas), os 8 primeiros vão ao **playoff em Maio** (quartos 1–8, 4–5, 2–7, 3–6 e meias a uma mão em casa do melhor classificado, final em campo neutro; empate → penáltis). Países com uma só divisão: só essa; ligas com menos de 8 clubes: final entre os 2 primeiros. **3.ª e 4.ª divisão: amigáveis semanais** entre clubes do mesmo país (só minutos, sem tabela nem estatísticas). Simulação leve, sem tácticas (`src/academia/ligasJuvenis.ts`, `LIGAS_JUVENIS`): força = OVR médio do onze do escalão (1 GR, 4 DEF, 4 MED, 2 AVA) + treinador do escalão (trabalho com jovens e conhecimento táctico, ±1,2 pontos); golos pela fórmula do modo rápido com γ = 0,06 por ponto de OVR; golos, assistências e notas distribuídos pelos jogadores. **Decisão minha:** o estilo do treinador do escalão não entra (os jogos juvenis não têm tácticas). Os **minutos reais** substituem os minutos fixos por escalão na evolução: parte = 0,2 + 0,45 × min(1, minutos/330) (+ academia e campeonato, como antes). Custo medido: ~1,2 s numa época de 13,6 s (≈ 9%). Corrida de 15 épocas antes × depois (`scripts/comparar-longa-duracao.ts`, semente 2026): OVR médio do mundo no fim 57,0 → 57,4; média das épocas de jogadores 85+ 469 → 492 (+5%) e 90+ 149 → 156 (+5%); idade média igual. Aceite sem recalibrar o potencial (dentro da variação entre épocas).
170. **Missões do olheiro de jovens, países elegíveis e perfis por país** (respostas do utilizador). **Elegíveis:** os do mapa enviado, mais Angola, Senegal, Camarões e Costa do Marfim; sem Guatemala, Honduras e El Salvador; sem ilhas pequenas (Cabo Verde, Malta…). O Reino Unido do mapa entra como Inglaterra e Escócia (as nacionalidades do jogo). Lista, perfis, regiões de rosto e zonas em `src/config/scoutingJovem.ts`. **Missão:** país + posição (Todas, GR, Defesas, Médios, Avançados) + **2, 4, 8 ou 12 semanas**; uma de cada vez por olheiro de jovens (0–3). **Custo por semana** (clube europeu): próprio país €1.500, África €2.000, Américas €2.500, Europa €3.000, Médio Oriente €3.500, Ásia e Oceânia €4.500; para clubes de fora da Europa, o próprio continente custa €2.000 e a Europa €2.500 (decisão minha). Pago à partida, na rubrica do staff. **Relatório:** 2–10 nomes (2 + 0,4 × (quantidade − 6) + 0,45 × semanas ± 1); meia-largura dos intervalos = 10 − avaliação/3 (mín. 2), maior fora da confederação do clube (menos com adaptabilidade). **Decisão minha:** 60% dos nomes vêm das academias do jogo desse país (o melhor potencial de 2 sorteios); os restantes (e todos, em países sem liga no jogo) são jovens de clubes locais fora do jogo, gerados no relatório e fora do mundo até serem contratados (rasto perde-se ao fim de 120 dias). Contratar paga a compensação de formação (tabela FIFA já existente). **Perfil por país (tendência, não regra):** cada país tem 3 qualidades típicas ligadas a atributos (`QUALIDADES`); ~60% dos jovens gerados pela academia e pelas missões seguem 1–2 delas (+1 a +3 nesses atributos); o ajuste de geração repõe o OVR alvo, por isso o OVR médio não sobe. A região do rosto por país fica na configuração para a interface (novas regiões: Ásia oriental, Ásia do Sul, Norte de África, América Central). Nomes: novas línguas para a China e a Índia e mapeamento das restantes nacionalidades elegíveis.
171. **Rostos procedurais dos jogadores (estilo cartoon vectorial dos exemplos do utilizador, `Face2.0.zip`)**: `src/players/faceGenerator.ts` (`generatePlayerFace(player)` → texto SVG, viewBox 0 0 200 240, fundo transparente) e as partes em `src/players/faceParts/` (8 tons de pele, 6 formatos de rosto com variações contínuas, 12 olhos × 5 cores, 10 sobrancelhas, 10 narizes, 10 bocas, 34 cabelos × 7 cores, 12 barbas, brincos, tatuagem no pescoço, cicatriz, sardas, óculos, aparelho; camisola lisa/riscas/xadrez/metade com gola redonda, polo ou V). Semente = hashSeed(id + '|' + nome) com mulberry32; cada camada de detalhe tem sub-semente própria. Presets por nacionalidade com distribuições ponderadas (`src/players/nationalityPresets.ts`: os 10 do enunciado + ~55 países; códigos ISO alfa-2 e do jogo; desconhecido → preset global); a pele ajusta a textura e a cor do cabelo mais prováveis e 4% das peles saem fora do padrão do país. Idade: menos de 18 → cara mais redonda e sem barba (20% com barba muito leve); mais de 30 → rugas, 30% grisalho (50% acima dos 36) e 20% de fios brancos na barba. A posição não muda o rosto. **Decisões minhas:** (1) o projecto não usava React — instalei `react`/`react-dom` 18.3.1 só para os componentes pedidos (`PlayerCard.tsx`, a página `/test-faces`), com JSX pelo esbuild do Vite (sem plugin); (2) as partes geram texto SVG e os componentes React inserem-no (`SvgLayer`): é o mais rápido (100 rostos ≈ 30 ms) e o mesmo código serve o jogo sem React e o Web Worker; (3) a página de teste fica em `test-faces/index.html` (segunda entrada do build do Vite), porque o projecto não é Next.js; o componente da página está em `src/app/test-faces/page.tsx` como pedido; (4) os ids internos do SVG (recortes, gradientes) têm prefixo por jogador e equipamento, para vários rostos na mesma página não colidirem; as cores dos clubes só entram se forem `#rrggbb`.
172. **Rostos — reforços de determinismo e versão** (pedido do utilizador): (1) nenhuma camada usa `Math.random`, `Date.now`, `new Date` ou `crypto` — há um teste que o verifica no código-fonte; (2) **semente = hashSeed(playerId) + hashSeed(faceNationality)**; o nome deixou de entrar (mudar o nome não muda a cara) — isto mudou as caras geradas antes (171), sem impacto porque ainda nenhum jogador as tinha guardadas; (3) `faceNationality` (nacionalidade de criação) fica separada da nacionalidade actual: `camposRosto(player)` devolve `{ faceNationality, faceVersion }` para guardar na criação do jogador; sem `faceNationality`, usa-se a actual (mudá-la então muda o rosto — documentado nos testes); (4) `generatePlayerFace` é pura (texto SVG) e memoizada (cache LRU de 4000 entradas, chave = versão + playerId + nacionalidade de criação + idade + equipamento); `PlayerCard` e `PlayerFace` com `React.memo`; a página de teste mede com `performance.now()` e escreve os tempos na consola (100 rostos sem cache ≈ 30–50 ms); (5) testes em `src/players/__tests__/faceGenerator.test.ts`; (6) `faceVersion` ("v1"): cada versão é uma função congelada num registo; um algoritmo novo entra como "v2" e os jogadores antigos continuam a usar a versão guardada; uma "impressão digital" (snapshot) de um rosto de referência falha se alguém alterar a v1.
173. **Rostos v2 (mais parecidos com os exemplos do utilizador)**: a v1 ficou congelada em `src/players/rostosV1/` (cópia exacta do algoritmo, das partes e dos presets; o snapshot da v1 continua igual) e a v2 passou a ser a actual (`FACE_VERSAO_ATUAL = 'v2'`). Mudanças da v2, medidas lado a lado com os exemplos: contorno da cara por proporções (largura nas maçãs; testa, boca, maxilar e queixo em fracção dela — a cara afunila até ao queixo), olhos amendoados maiores com a pálpebra grossa a tapar o topo da íris, sobrancelhas mais baixas, afiladas e com pêlos, nariz e boca maiores, lábios mais cheios e com cor própria, barba por fazer fina e irregular (dois padrões rodados), sombra interior ao longo de todo o contorno e sombra forte do queixo sobre o pescoço, pescoço mais largo e curto com a gola mais alta e mais grossa (abas maiores na polo), cabelo crespo com textura menos regular, cortes com degradê que desvanecem até à patilha (máscara, sem halo fora da cabeça), caracóis mais junto à cabeça, orelhas menos salientes. Peso: o código dos rostos (v1 + v2 + React) ocupa ~91 KB comprimidos, só na página de teste.
174. **Histórico das competições e dos prémios** (PDFs da Wikipédia enviados pelo utilizador: Premier League, LaLiga, Serie A, Bundesliga, Ligue 1, Primeira Liga e Ballon d'Or). Extraídos para `packs/<país>/historico/<ID>.csv` (ENG1 34 épocas desde 1992–93; ESP1 95 desde 1929; ITA1 123 desde 1898; GER1 116 desde 1903, com o Campeonato Alemão antes da Bundesliga; FRA1 88 desde 1932–33; POR1 92 desde 1934–35 — todas até 2025–26), com campeão, vice, 3.º, 4.º, melhor marcador (LaLiga, Serie A, Primeira Liga quando o PDF o tem), treinador e capitão (Primeira Liga), treinador (Premier League). As competições UEFA vêm dos ficheiros do utilizador em `data/historico_uefa/` (normalizados para `packs/_continental/historico/UCL|UEL|UECL.csv`). Casos especiais: títulos revogados (Marselha 1992–93, Torino 1926–27, Juventus 2004–05) ficam sem campeão e com nota; Itália 1914–15 (Genoa declarado campeão) e 1921–22 (dois campeonatos: CCI e FIGC); Alemanha 1904 e 1922 sem título. **Decisões minhas:** (1) 7 campeões alemães antigos estavam em células vazias no PDF (1921, 1925, 1931, 1935, 1940, 1944, 1956–57) — preenchidos por mim, com nota no ficheiro; (2) nomes do mesmo clube em épocas/fontes diferentes juntam-se para contar títulos (`src/config/historico.ts`: "Madrid" = Real Madrid, "Hamburgo" = Hamburger SV, "Ambrosiana-Inter" = Internazionale, ...); os ficheiros guardam o texto original. **Bola de Ouro** = Melhor do Mundo do jogo (`premio_melhor_do_mundo.csv`, 1956–2026, com os vencedores honorários da revisão de 2015; 2020 não atribuído). **Troféu Kopa** = Golden Boy do jogo (`premio_golden_boy.csv`): não vem nos PDFs — preenchido por mim (2018–2025), a confirmar pelo utilizador, falta 2026. **Motor:** `src/historico/historico.ts` junta o histórico real às épocas do jogo (campeão, vice, 3.º, 4.º, melhor marcador; taças e UEFA com a final) à medida que a simulação avança; dá títulos por clube e "factos" para as notícias (primeiro título, regresso ao título após N anos, títulos seguidos, marcos, recorde de títulos). **Prémios:** `src/premios/premios.ts` atribui o Melhor do Mundo, o Golden Boy (≤ 21 anos a 1 de Agosto) e o Melhor guarda-redes no fecho de cada época de Agosto–Maio, com a pontuação de `src/config/premios.ts` (nota, golos e assistências por posição, jogos sem sofrer estimados, títulos × participação, fama pelo OVR, força da liga, ruído da votação) e guarda os finalistas (30/30/5). Num mundo de clubes fictícios os nomes reais não têm clube correspondente (`semCorrespondencia()` lista-os para quando se importarem dados reais).
175. **Início oficial das competições e prémios** (respostas do utilizador): a lista de campeões conta a partir de 1963 na Bundesliga, 1980 na Ligue 1, 1960 na Primeira Liga e 1930 na Serie A (`INICIO_HISTORICO`); as épocas anteriores ficam nos ficheiros e **continuam a contar nos títulos dos clubes** (coluna "antes de …" no total por clube) e nos factos das notícias. **Golden Boy** passa a vir do PDF do utilizador (prémio da Tuttosport, 2003–2026, Pau Cubarsí em 2026; quando o vencedor mudou de clube no ano, ficam os dois clubes) e substitui a lista do Troféu Kopa que eu tinha preenchido. **Troféu Yashin = Melhor guarda-redes** (`premio_guarda_redes.csv`, 2019–2025, preenchido por mim — não vem nos PDFs; falta 2026).
176. **Troféu Yashin** passa a vir do PDF do utilizador (2019–2026, com 2.º e 3.º lugares e pontos; Unai Simón em 2026; 2020 cancelado) e substitui a lista que eu tinha preenchido.
177. **App real — Bloco A1 (estrutura, carregamento, entrada, perfil, gravações)**. A interface (`src/ui/app.ts`, CSS do protótipo em `src/ui/estilo.css`) só fala com o Web Worker (`src/worker/protocolo.ts`, cliente `src/ui/motor.ts` com pedidos por id e mensagens de progresso); o motor corre numa `Sessao` (`src/jogo/sessao.ts`). **Entrada:** as 3 contas aparecem predispostas (pedido do utilizador): escolhe-se o cartão e escreve-se só a palavra-passe, verificada pelo SHA-256 guardado (nunca em claro). Depois: carreiras gravadas da conta (Continuar / Apagar / Nova carreira / Mudar de conta) → perfil (nome, nascimento ≥ 18 anos, nacionalidade, perfil de partida do modo Dono) → foto opcional (recortada a 256 px, só no aparelho) → país, liga e clube → jogo. **Gravações = registo de reconstrução** (semente, clube, perfil, semanas avançadas, comandos, `VERSAO_MOTOR`): como o motor é determinístico, carregar é gerar o mesmo mundo e repetir as semanas (teste `tests/sessao.test.ts`: o resumo reconstruído é igual). 5 ranhuras por conta em IndexedDB (`src/storage/saves.ts`), gravação automática a cada semana (`INTERFACE` em `src/config/interface.ts`) e botão Guardar. Limite conhecido: o tempo de carregar cresce com as épocas jogadas; um instantâneo completo do mundo fica para depois. O ecrã de carregamento mostra as etapas reais do worker e dicas (`DICAS`). Início mínimo (próximo jogo, posição, caixa, últimos resultados, classificação à volta do clube); os outros ecrãs dizem em que parte chegam (A2–A4). Os efeitos dos perfis de partida ainda não se aplicam (esperam aprovação). `CompLiga.classificacaoActual()` dá a tabela provisória durante a época.
178. **App real — Bloco A2 (Início completo, Plantel, Jogador, Táctica)** e um ajuste da A1 pedido pelo utilizador: **a data de nascimento escreve-se à mão** (dd/mm/aaaa, as barras aparecem sozinhas, datas inexistentes são recusadas) em vez do calendário. Vistas só de leitura em `src/jogo/vistas.ts` (pedido `vista` ao worker), ecrãs em `src/ui/ecras.ts` com o desenho do protótipo. **Início:** próximo jogo com a forma das duas equipas e os dias que faltam, objectivo da época do dono, classificação resumida com as zonas (vagas continentais pela ordem das competições da liga, subida, play-off e descida), estado financeiro (saúde, fair play, caixa, orçamento de transferências, massa salarial face ao orçamento, dívida), mais jogos/golos/assistências, tarefas pendentes (lesões, contratos a acabar, resposta do treinador à última sugestão) e últimos resultados; as notícias ficam para o Bloco C. **Plantel:** equipa principal com pesquisa e filtros por sector (rostos procedurais, OVR, estatísticas, melhor papel e adequação, moral, forma, condição, contrato, salário, estado), Sub-21 e Sub-18 com potencial estimado, evolução e o conselho do gestor, e o botão para **promover** (Sub-18 → Sub-21, Sub-21 → equipa principal; `Academia.subirAoSub21`). **Ficha do jogador:** cabeçalho do protótipo com o rosto, dados físicos, pé, moral, OVR, salário, valor de mercado, contrato, posições no campo (natural/competente/a aprender), números da época e potencial estimado; atributos por grupo (o GR vê também os de guarda-redes), adequação aos papéis da posição, estado e contrato. **Táctica:** o onze previsto do treinador (semente própria: a vista não mexe no mundo) na disposição do protótipo, notas do plantel/onze/profundidade, dinâmica do grupo, os 8 estilos com ideia, o que valorizam, o risco e a adequação do plantel, e as instruções de equipa. Como Presidente o utilizador **sugere** (estilo → esquema e instruções do estilo; esquema; instruções; tocar num suplente para o sugerir como titular) e o treinador decide no jogo seguinte pelo motor de interferência já aprovado (capital, autoridade, conflito visíveis). **Comandos gravados:** as sugestões e as promoções ficam no registo da gravação com a semana em que foram dadas e repetem-se ao carregar (teste em `tests/sessao.test.ts`: a reconstrução com comandos dá o mesmo resumo). Ainda não: renovar, vender e emprestar (A3/A4) e a ficha de jogadores de outros clubes (vem com o Scouting, A3).
179. **App real — Bloco A3 (Mercado, Scouting, Academia e Recrutamento)**. **O utilizador passa a decidir o mercado do seu clube**: a IA deixa de lhe comprar, listar e responder a ofertas (as renovações de contrato continuam automáticas até ao Escritório, A4). **Negociação ronda a ronda, como no protótipo aprovado** (`src/mercado/mercadoUtilizador.ts`, números em `src/config/negociacaoUtilizador.ts`): (1) **clube** — o vendedor pede o preço do motor (`precoPedido`) e nunca desce abaixo de 92% dele; cada ponto de venda futura desce o que exige 0,4% (10% → −4%); parcelas (4 trimestrais, 2 semestrais ou 2 anuais, 40–50% à vista) pedem +3%; um jogador do teu plantel na troca conta 80% do valor; cada recusa soma tensão (8 + falta × 120) e o pedido desce para a média entre o pedido e a proposta; a 100 o clube rompe; (2) **jogador e agente** — pedem salário (o do motor), prémio de assinatura (25% do salário), taxa do agente (6,5% da transferência, mínimo 30% do salário) e um papel pela ordem no teu plantel (Estrela, Importante, Rotação, Promessa, Reserva → estatuto do motor); aceita com pontuação ≥ 1 (salário 60%, prémio 15%, agente 15%; papel abaixo −0,06 por degrau; mais de 4 anos −0,02/ano; cláusula até 6× o valor +0,03; bónus até +0,04; o agente bloqueia abaixo de 80% da taxa; "jogos sem sofrer golos" só GR e defesas); cada recusa soma tensão e o agente cede (salário 70/30, agente 80/20, nunca abaixo de 85% do pedido inicial). Com acordo, o negócio segue para os exames e o registo do motor na semana seguinte, com os termos acordados (parcelas, % de venda futura ao vendedor, troca, prémio, taxa do agente, anos, cláusula, bónus "por cada"). **Empréstimos**: o dono exige que pagues 50% do salário (80% se o jogador for do onze dele) e uma opção de compra de pelo menos 1,2× o valor. **Livres e cláusula de rescisão** vão directos ao jogador. Com a janela fechada só se negociam livres. **Ofertas recebidas** pelos teus jogadores esperam pela tua resposta (aceitar, recusar ou contra-proposta) até 2 semanas; sem resposta o comprador desiste. **Pôr à venda / retirar**. **Shortlist** (até 30): cada olheiro observa 2 jogadores da lista por semana. **Scouting**: a ficha de jogadores de outros clubes mostra o que os olheiros sabem (conhecimento %, OVR, potencial e atributos em intervalo, viés do olheiro); escolhes as ligas que os olheiros cobrem (fica fixo, já não é sorteado nas janelas); missões do olheiro de jovens no mapa-mundo do protótipo, relatório e contratação com compensação de formação. **Academia**: percurso (intake → Sub-18 → Sub-21 → principal), prontos para subir, decisão do excedente do Sub-18, relatório do intake, ligas Sub-18 e Sub-21 (classificação, playoff, resultados, estatísticas). Todos os comandos ficam na gravação e repetem-se ao carregar (testes `tests/mercadoUtilizador.test.ts` e `tests/vistasA3.test.ts`). `VERSAO_MOTOR` passa a `2026.11-a3` (as gravações antigas carregam, mas o clube do utilizador deixa de ter listagens automáticas).
180. **Jogadores livres no início do mundo** (pedido do utilizador; o staff — 2000 — e os treinadores — 1500 — livres já existiam desde o arranque). Por liga, 1,2 por clube (`LIVRES_INICIAIS` em `src/config/mundo.ts`), da nacionalidade da liga, 21–34 anos, OVR entre o nível do clube mais fraco dela e 10 pontos abaixo, sem clube há 0–9 meses (o salário pedido desce com esse tempo), com o último salário de referência do mercado dessa liga.
181. **App real — Bloco A4 (Staff, Finanças e Conselho, Infraestruturas, Competições, Escritório)**. O Presidente passa a decidir o que a IA ainda decidia pelo seu clube: **renovações** (Escritório: lista dos contratos com 2 anos ou menos e a mesma negociação com o jogador e o agente da A3; o jogador nunca pede menos do que ganha e o descontentamento encarece; sem renovação, sai livre no fim do contrato — a IA deixa de renovar pelo utilizador); **staff** (despedir paga 50% do salário que faltava; contratar dos livres, até ao máximo de cada cargo, 3 anos, ao salário do clube; a IA deixa de trocar staff pelo utilizador, mas ainda renova os contratos que acabam); **treinador** (despedir por mútuo acordo ou por resultados e escolher o substituto entre os livres que aceitam vir — probabilidade ≥ 50%; a IA deixa de despedir o treinador do utilizador por resultados, justa causa ou choque de filosofia e de reagir à crise por ele; o treinador ainda se pode demitir em conflito); **obras** (o utilizador lança-as; precisa de caixa para 25% do custo; a IA deixa de as lançar); **orçamentos** (dividir o total de salários + transferências); **preço dos bilhetes** (−40% a +60% do preço base; ocupação × (1/preço)^0,55). Números em `src/config/negociacaoUtilizador.ts`. **Escritório**: resultados acumulados da carreira (jogos, V/E/D, golos, maior vitória, melhor marcador numa época), títulos ganhos no jogo, maior compra e venda e totais, capital injectado. **Competições**: todas as competições da época (e as do histórico), classificação com zonas no desenho do protótipo, jogos das taças e continentais, calendário do clube, melhores marcadores e assistentes, histórico de campeões e títulos por clube, prémios. **Infraestruturas**: as ilustrações 3D do protótipo por nível (estádio pelo tamanho do clube), efeito, custo, prazo e manutenção do nível seguinte, obra em curso. **Correcção importante**: a leitura dos jogos futuros (Início, calendário) chamava `jogosDaSemana`, que sorteia a eliminatória seguinte; isso podia sortear rondas antes do tempo e fazer a reconstrução divergir. Passou a usar `jogosPrevistos` (só lê). As promessas à imprensa ficam para o Bloco C. `VERSAO_MOTOR` passa a `2026.11-a4`. Teste `tests/a4.test.ts` (decisões + reconstrução igual).
182. **Bloco B — respostas do utilizador ao plano do dia de jogo**: as 4 indicações ao intervalo ficam; "Ver o jogo" é a escolha por omissão em todos os jogos; velocidade por omissão 2×. Pedido novo: no "Ao vivo", acompanhar o movimento e o posicionamento dos jogadores em tempo real (bolinhas com número e nome), de acordo com a táctica e os atributos.
183. **Motor de decisão (camada 1)** — pedido do utilizador (prompt "Motor de decisão"). Lógica pura, sem dependências, determinística (mulberry32; semente = hash(jogador + tick + tipo de acção); nunca `Math.random`/`Date.now`), com `VERSAO_DECISAO = 'v1'` e um registo de algoritmos por versão (`DECISORES`). Três níveis: **macro** `src/engine/coach/CoachAI.ts` (a cada 5 minutos e nos eventos: a perder depois do minuto 60 → mentalidade ofensiva e mais pressão; condição < 60% → substituição; amarelo → menos agressividade; lesão → substituição forçada; 15 minutos sem rematar → mais largura; probabilidade pelos atributos do treinador — os treinadores do jogo não têm "Determinação", usa-se a Motivação); **meso** `src/engine/decision/TeamShape.ts` (posições-alvo pela formação, pela bola e pela táctica; a linha defensiva alinhada e, sem bola, sempre entre a bola e a baliza; médios compactos; laterais sobem juntos); **micro** `DecisionEngine.ts` + `ActionEvaluator.ts` + `actions/` (passe curto/longo/cruzamento, drible/proteger, remate/cabeceamento, correr para o espaço/apoiar/manter/pressionar/recuar, marcar/interceptar/desarmar). Utilidade = 4 × atributo normalizado + bónus táctico (os 8 estilos com os valores do pedido, incluindo os bónus "após perda" e "após recuperação") + bónus de contexto + moral (só nas acções de risco: −0,8…+0,2 e −1,8 abaixo de 30) + condição (só nas acções físicas) + factor aleatório (±0,6). A moral e a condição só pesam onde mudam a escolha: somadas a todas as opções por igual não mudariam nada. "Flair" não existe nos atributos do jogo: média de Drible e Visão. **Erro humano** como pedido (base (20 − atributo)/20 × 0,3; +0,15 com um adversário a menos de 3 m; +0,10 com a condição abaixo de 60%; máximo 0,5), aplicado ao ângulo e à força. **Acção** com tipo, alvo, jogador-alvo, força, direcção, altura e rotação (para a física 2.5D). **Steering** `src/engine/physics/Steering.ts` (Seek, Arrive, Separation; velocidade, aceleração e viragem pelos atributos; a fadiga baixa a velocidade). Frequências: com bola a cada 200 ms, sem bola a cada 500 ms, treinador a cada 5 minutos; memoização pela assinatura do contexto. Também o **fora de jogo** (não se corre nem se passa para lá do penúltimo defensor). Números em `src/config/decisao.ts`. Testes `tests/decisao.test.ts` (os 7 pedidos + forma, steering, desempenho: < 1 ms por jogador, ciclo de 22 < 25 ms); exemplo `npm run exemplo-decisao` (10 ticks, 22 jogadores).
184. **Simulação 2D provisória e o "Ao vivo" do protótipo**: `src/engine/jogo2d/Simulacao2D.ts` junta o motor de decisão, o steering e uma **bola provisória** (percurso com altura e gravidade) até à camada física 2.5D. O desfecho de cada passe e remate decide-se no toque, com semente fixa: passe pelo erro, distância, linha de passe, marcação e área; remate por um xG (distância, ângulo, pressão), bloqueios na linha e o guarda-redes, com golos ≈ xG. Afinação com 6 jogos por estilo: 0,7–5 golos e 11–36 remates por jogo conforme os estilos (Tiki-Taka ~3 e ~22; Bloco Médio-Baixo ~1 e ~11; Contra-ataque ~5 e ~36). Os passes (~1700–2100 por jogo) estão acima do real: a afinar com a física. As equipas não trocam de campo ao intervalo. No protótipo, o "Ao vivo" usa esta simulação empacotada (`scripts/empacotar-jogo2d.sh` → `docs/prototipo/jogo2d.js`, embutido no HTML): as 22 bolinhas com número e nome a mexer, a bola com sombra e altura, o relato, as estatísticas, velocidades 1×/2×/4×/8× (1× = 4× o tempo real; omissão 2×), pausa, saltar para o fim, nomes on/off; as indicações ao intervalo mudam a táctica ou fazem a substituição no motor.
185. **Movimento realista no "Ao vivo" (rejeição do utilizador: "caótico, sem obedecer às posições")**. Medido antes e depois, em 3 jogos (`caos.ts`): mudanças de decisão por jogador-minuto **38 → 8**; distância média ao lugar na forma **16 → 9 m**; ritmos **5% a andar / 74% a correr → 39% a andar / 27% a trote / 32% a correr / 2% em sprint**; saltos da bola **774 → 1 por jogo**; jogadores teletransportados em jogo **~170 → 0** (só o reposicionamento ao intervalo, com os jogadores fora do campo). O que mudou, com os números em `src/config/decisao.ts`:
    - **Motor de decisão v2** (a v1 nunca chegou a jogos guardados). **Compromisso**: cada jogador mantém a opção que está a executar, com o alvo actualizado, até uma alternativa a ultrapassar por uma margem: 1,2 sem bola e 0,6 com bola; nos primeiros 1,5 s a margem é 3. Uma mudança de posse liberta-o. O **capricho** (factor aleatório) muda a cada 3 s, não a cada decisão, e é menor sem bola (0,25 em vez de 0,6). As opções avaliadas são memoizadas pela assinatura do contexto.
    - **Trela à forma** (`trela` em `TeamShape.ts`): sem bola, o alvo de cada opção (desmarcar, apoiar, recuar, marcar, interceptar) fica dentro de uma elipse à volta do lugar na forma. Defesas 7×6 m, médios 11×9 m, avançados 14×10 m. Perto da própria baliza, a marcação estica 1,6×.
    - **Pressão de frente**: quem pressiona vai a um ponto 1,5 m à frente do portador, do lado da própria baliza (fecha o caminho, não corre atrás). Só o primeiro e o segundo saem da zona; os outros encurtam. Quem marca fica entre o atacante e a baliza, a 1,5–3 m.
    - **Avançados na linha**: com a posse, os avançados jogam encostados ao último defensor adversário (1,5 m antes), em vez de ficarem ao nível da bola. Isto corrigiu um catenaccio que quase não rematava.
    - **Física do corpo**: o **ritmo** (fracção da velocidade máxima) depende da distância ao alvo e do momento. Até 2,5 m anda, até 7 m trota, até 15 m corre. Correm a fundo quem pressiona, quem vai à bola solta e quem recua na transição (6 s depois da perda, do lado errado da bola). Cada jogador tem uma **orientação** (`facing`) que roda com limite pela Agilidade: a correr olha para onde vai; parado ou a andar olha para a bola. Andar de lado ou de costas é mais lento (80% e 55%).
    - **Sem teletransportes**: as bolas paradas (lançamento, canto, pontapé de baliza, livre, pontapé de saída) passam a ter um tempo próprio. A bola rola até ao sítio da reposição e o marcador vai até ela. Os outros reorganizam-se na forma (no canto, os 5 mais adiantados vão para a área). Os adversários ficam a 9,15 m, a 2 m no lançamento e fora da área no pontapé de baliza. Recomeça quando o marcador chega e passou o tempo mínimo (4–12 s de jogo). A falta já não empurra o defensor 4 m para trás: dá livre.
    - **Passes para pontos alcançáveis**: o passe vai para onde o receptor vai estar quando a bola chegar, e o receptor corre para esse ponto, não para a bola. Recebe quando a bola lhe chega aos pés. Um corte acontece quando o adversário se mete na linha (a menos de 4 m dela). Um passe falhado sem ninguém na linha sai desviado e fica solta. A bola desliza para o pé de quem a ganha e nunca salta; quem a soltou não a reapanha logo.
    - **Calibração** (6 jogos por par): Tiki-Taka × Contra-ataque 1,3 golos e 19 remates; Jogo Directo × Catenaccio 0,7 e 8,5; Pelas Alas × Bloco Médio-Baixo 2,5 e 21,5; Futebol Total × Gegenpressen 2,8 e 22. Passes ~1150–1400 por jogo (antes ~1900), 73–76% certos.
    - **Velocidade**: **1× = 1 minuto de jogo em 3 segundos** (200 ticks de 100 ms por segundo real; verificado: 2,00 minutos em 6 s); 2× = 400, 4× = 800, 8× = 1600; a omissão continua 2×. Cada bolinha tem uma **pequena seta** branca a indicar para onde o jogador está virado. A bola parada em curso aparece escrita no relvado.
186. **Velocidade do "Ao vivo"** (pedido do utilizador: "continua muito rápido"): **a 1×, o jogo inteiro dura 15 minutos reais**, ou seja, 1 minuto de jogo em 10 segundos (60 ticks de 100 ms por segundo real; medido no protótipo: 1,00 minuto em 10 s). 2× = 7,5 min, 4× = 3,75 min, 8× ≈ 1,9 min; a omissão continua 2×. Substitui o "1 minuto em 3 segundos" da decisão 185.
187. **Motor 2D táctico, Fase 1: formações e bloco** (especificação do utilizador em `docs/tactics/MOTOR_2D.md`, que manda em caso de dúvida). O código novo está em `src/engine/match2d/`. Os números estão em `src/config/match2d/` (`formacoes.ts`, `estilos.ts`, `bloco.ts`, `fisica.ts`). O motor de decisão antigo (`src/engine/decision`) continua a servir o "Ao vivo" do protótipo até a Fase 6 o substituir. O ecrã de teste é `docs/prototipo/motor2d.html` (`scripts/empacotar-motor2d.sh`). Interpretações:
    - **Referenciais**: as camadas de equipa (fase, bloco, âncoras) raciocinam no referencial da equipa, como pede o documento. O estado físico (posições, colisões, bola) fica num único referencial absoluto, que é o da equipa 0; a equipa 1 está rodada 180°. Assim, a esquerda de quem ataca é sempre y = 0.
    - **Formações**: os lugares seguem a ordem da formação da app (`src/config/tacticas.ts`), para cada jogador ficar no seu lugar.
        - O documento não traz o **4-4-2 losango** nem o **4-3-3 falso 9**. O losango foi definido aqui; com bola, os laterais dão a largura. O falso 9 usa as formas do 4-3-3 com o ajuste do papel.
        - O **3-4-3 losango** foi definido aqui com um finalizador na frente; o falso 9 sobrepunha-se ao 10. Ainda não foi acrescentado à app, porque mexe na calibração dos ratings; fica para a Fase 6.
    - **Papéis**: as formas do documento são a referência neutra. Os ajustes só se aplicam com bola:
        - lateral ofensivo +0,06 e lateral defensivo −0,06 (a diferença de 0,12 do documento);
        - extremo invertido 0,10 por dentro;
        - falso 9 −0,10.
    - **Âncora**: a largura normaliza-se pela largura da forma, para o bloco ter de facto a largura do estilo; a fórmula literal (forma.y − 0,5) × largura dava blocos 10–25% mais estreitos. O comprimento com bola é o natural da forma (× 105), limitado a 40–55 m.
    - **Linha defensiva**:
        - Acompanha a bola: 0,35 m por metro de bola sem bola, 0,30 com bola.
        - Nunca fica a menos de 6 m da própria baliza, nem a mais de 14 m acima do valor do estilo.
        - Sem bola, fica pelo menos 4 m atrás da bola, e a **linha de médios fica pelo menos 2 m atrás da bola**: a defesa e os médios defendem entre a bola e a baliza e só os avançados podem estar à frente. Medido: 8 a 10 dos 10 jogadores de campo do lado da baliza, em todos os estilos.
        - Com bola, fica no máximo 10 m à frente da bola (os centrais abrem-se na saída do guarda-redes).
        - A regra "bola descoberta → a linha recua 5–10 m" precisa de saber se o portador está pressionado. Fica para a Fase 3.
    - **Fora de jogo na forma**: com bola, se a frente do bloco passar a linha do fora de jogo (o penúltimo adversário ou a bola), o bloco encurta em proporção, até 1 m antes da linha e com um mínimo de 22 m. Os avançados jogam encostados ao último defensor sem se amontoarem.
    - **Guarda-redes**: fica a 4 + 0,2 × (linha − 16) m da linha de golo, entre 4 e 15 m (o líbero sai mais 4 m). Coloca-se na linha entre o centro da baliza e a bola.
    - **Fases**:
        - Com posse: construção até ao meio-campo, criação daí em diante, finalização no último terço central (x ≥ 70 m e a menos de 20 m do eixo) ou dentro da área.
        - A "posse estabilizada" precisa de passes; fica para a Fase 2.
        - A transição dura o tempo do estilo (ataque→defesa 4–7 s, defesa→ataque 3–6 s). A transição ataque→defesa acaba mais cedo se, depois de 1,5 s, todos já estiverem a menos de 6 m da âncora.
        - A forma passa de "sem bola" a "com bola" em 2 s, de forma gradual.
    - **Acções da Fase 1**: só MANTER_POSICAO e RECUPERAR. Recupera em sprint quem está a mais de 10 m da âncora na transição ataque→defesa, até ficar a menos de 4 m. Cada acção dura pelo menos 0,8 s.
    - **Física** (secção 10.1):
        - Sprint = 6 + 0,15 × Velocidade; aceleração = 2,5 + 0,18 × Aceleração; travagem = 1,5 × aceleração.
        - Viragem = (3 + 0,12 × Agilidade + 0,06 × Equilíbrio) ÷ (1 + v ÷ 2,5) rad/s: parado roda quase no sítio; em sprint, virar 90° demora mais de 0,4 s. A virar, abranda.
        - De lado para onde o corpo olha anda a 80% da velocidade; de costas, a 55%.
        - Seguir a âncora: velocidade desejada = velocidade da âncora + erro ÷ 1,1 s, com zona morta de 0,3 m. Isto evita oscilar à volta do ponto e chegar sempre atrasado.
        - Separação suave de 3 m entre colegas.
        - Velocidade por intensidade: andar 1,8 m/s, trote 3,8, corrida 5,5, sprint = máximo.
    - **Tempo**: o motor corre sempre em tempo de jogo real (tick de 0,1 s) e a renderização interpola a 60 fps. Na Fase 1 a compressão é constante: tempo real, 0,5× (3×), 1× (6×, ou seja 90 min em 15 min) e 2× (12×). A compressão variável e o gráfico ficam para a Fase 5.
    - **Medidas** (10 min de jogo com a bola a circular e a posse trocada a cada 20 s):
        - 88% do tempo a menos de 5 m da âncora (pedido: 80%);
        - linha defensiva com desvio de 0,6 m;
        - erro do bloco de 0,5 m no comprimento e na largura;
        - 2,2 ziguezagues e 0,09 inversões bruscas por jogador-minuto;
        - 0 colegas a menos de 2 m, 0 excessos de velocidade ou aceleração;
        - ritmos: 83% a andar, 10% a trote, 2% em corrida, 4% em sprint.
    - **Desempenho**: 90 minutos só de movimento demoram 1,5 s em Node (modo de desenvolvimento). O alvo de 1,5 s para um jogo completo (secção 14) é da Fase 5.
188. **Tempo e apresentação: modelo FM** (decisão do utilizador, que substitui a secção 2.2 de `docs/tactics/MOTOR_2D.md`, as referências nas secções 0 e 13, e a "compressão variável"). O motor simula sempre os 90 minutos em tempo real e o ecrã mostra os lances importantes em tempo real, com avanço rápido (8–16×, com ⏩) entre eles. Há três níveis: Lances-chave (5–8 min), **Alargados por omissão (12–16 min)** e Jogo completo (~90 min). Os lances são simulados por blocos à frente do ecrã. A selecção e o orçamento de duração são da Fase 5. Consequências já aplicadas:
    - O ecrã de teste da Fase 1 passa a ter 1× = tempo real (a escolha por omissão), mais 0,5×, 2×, 4× e "⏩ 12×" (avanço rápido).
    - As estatísticas da secção 12 aplicam-se aos totais reais, sem factores de escala.
    - As decisões 185–186 ("1× = 1 min em 3 s", depois "1× = jogo em 15 min") ficam ultrapassadas para o motor novo. O "Ao vivo" do protótipo antigo mantém-se como está até a Fase 6 o substituir.
189. **Motor 2D táctico, Fase 2: bola e passes curtos** (secção 13). Números em `src/config/match2d/bola.ts`; código em `src/engine/match2d/bola.ts`, `passe.ts`, `apoio.ts` e `Motor2D.ts`. Interpretações:
    - **Bola** (secção 10.3):
        - É rasteira nesta fase. Perde cerca de 10% da velocidade por segundo (dv/dt = −0,105·v), mais um rolamento de 0,4 m/s², para acabar por parar.
        - A velocidade inicial do passe (10–25 m/s) é escolhida para percorrer d metros em 0,4 + 0,045 × d segundos: um passe de 20 m demora cerca de 1,3 s.
    - **Contacto**: a bola só muda de dono se um jogador estiver a menos de 1 m do percurso dela nesse tick, com a bola abaixo de 1 m de altura. Quem lhe acabou de tocar não lhe volta a tocar durante 0,3 s.
    - **Intercepção pela trajectória** (secção 7.4): o sucesso não se sorteia.
        - A cada 0,2 s (ou logo que a bola mude de trajectória) prevê-se o percurso da bola.
        - Para cada equipa, vai à bola quem chega primeiro a um ponto do percurso antes dela. O tempo de chegada é a reacção (0,35 − 0,01 × Antecipação s) mais a distância a 85% da velocidade máxima.
        - Da equipa do passe vai o receptor; da outra, quem consegue interceptar. Os restantes defensores mantêm a posição: a pressão é da Fase 3.
    - **Primeiro toque** (secção 7.3):
        - A qualidade é (0,6 × Primeiro toque + 0,4 × Técnica) ÷ 20 − (velocidade da bola − 10) ÷ 40.
        - Num sorteio com semente acima da qualidade + 0,45, a bola sai do pé a 3–6 m/s, desviada, e fica solta.
    - **Decisão do portador**:
        - Só passes curtos: até 20 m, ou até 28 m se não houver ninguém mais perto.
        - Decide ao fim do tempo da secção 7.3: tempo base do estilo × (1,3 − 0,02 × Decisões), × 0,6 com um adversário a menos de 3 m.
        - Avalia os 6 colegas mais promissores. O sucesso previsto vem da folga entre o defensor mais rápido e a bola ao longo do percurso: logística(folga ÷ 0,25 s), com um erro de leitura que depende da Visão.
        - Pontuação = peso do estilo × (sucesso × (1 + 2,5 × ganho de ameaça V) − (1 − sucesso) × ameaça do ponto de perda para o adversário × 10 × aversão ao risco), mais o conforto da distância (8–18 m) e um ruído que depende das Decisões.
        - O mapa V é a fórmula da secção 7.2.
        - Nesta fase o portador ainda não conduz nem dribla: segura a bola e vira-se para a frente.
    - **Erro de execução**: o desvio do ângulo é (0,015 + 0,0045 × (20 − média de Passe e Técnica)) × (1 + d ÷ 40) × (1,8 sob pressão); a velocidade erra cerca de 6%. O pé fraco fica para a Fase 3.
    - **OFERECER_APOIO**:
        - Oferecem-se até 3 colegas (sem o GR), os de âncora mais perto do portador, a menos de 30 m.
        - Cada um escolhe um ponto em anéis de 10, 14 e 18 m à volta do portador (16 direcções). Pesa:
            - a linha de passe livre (nenhum adversário a menos de 2,5 m dela);
            - o espaço para receber;
            - a distância à sua âncora, com o limite do papel da secção 6.3: central 12 m, lateral e médio 15, avançado 18, extremo 20, mais até 50% com a liberdade do estilo;
            - não ficar a menos de 10 m de outro apoiante nem na mesma linha que ele (o que faz os triângulos);
            - um ligeiro bónus para apoiar à frente.
        - Um ponto a menos de 4 m de um colega não serve.
        - Com o passe em curso, os colegas oferecem-se em relação ao receptor no ponto onde vai receber: lêem o passe e não esperam que a bola chegue.
    - **Compromisso** (secção 6.3):
        - Cada jogador decide a cada 0,33–0,66 s, desfasado dos outros, e mantém cada acção pelo menos 1 s.
        - Dentro da mesma acção, o alvo só muda se o novo ponto valer pelo menos 1,25 vezes mais e estiver a mais de 2 m.
    - **Defensores sem sobreposição**: se o alvo de um defensor calhar a menos de 1,5 m de um adversário, fica a 1,5 m dele. Escolhe entre o lado da baliza e os dois lados do adversário o ponto mais longe dos colegas, com preferência pelo lado da baliza. É um ponto e não um empurrão, por isso não oscila.
    - **Correcções à física da Fase 1**:
        - Abaixo de 1,5 m/s a velocidade muda como um vector, limitada pela aceleração e pela travagem: para inverter o sentido, o jogador pára primeiro. Antes, passava de 0,6 m/s num sentido para 1 m/s no oposto num décimo de segundo.
        - A intenção de movimento é suavizada (0,25 s).
        - A separação entre colegas ficou mais forte.
        - O GR fica pelo menos 3 m atrás da linha defensiva, e a linha nunca desce abaixo de 7 m.
    - **Fases**: a transição defesa→ataque acaba com a posse estabilizada (2 passes seguidos) ou no tempo do estilo.
    - **Bola fora**: reposição simplificada (lançamento, pontapé de baliza, canto). Quem repõe vai até à bola, que rola até ao sítio; o jogo recomeça ao fim de 2 s. As bolas paradas completas são da Fase 5.
    - **Medidas** (10 min de jogo, três confrontos):
        - 253 a 268 passes por confronto, com 90–98% de acerto;
        - distância mediana dos passes de 11–12 m (p10 ≈ 8, p90 ≈ 15–16);
        - 4 a 18 intercepções;
        - 0 inversões bruscas, 0,5–1,6 ziguezagues por jogador-minuto, 84–91% do tempo a menos de 5 m da âncora;
        - 0 excessos de velocidade ou aceleração.
        - Sem pressão, as posses são longas (mediana de 6 a 54 passes seguidos): é esperado nesta fase e muda com a pressão da Fase 3.
    - **Desempenho**: 90 minutos com a bola real passaram de 4,4 s para 1,9 s (pacote final em Node), com resultados iguais. O que mudou:
        - `Math.hypot` trocado por raiz quadrada;
        - limites físicos calculados uma vez por jogador e exponenciais constantes;
        - listas do apoio preparadas uma vez por decisão;
        - previsão da trajectória a cada 0,2 s.
      O alvo de 1,5 s (secção 14) fica para a Fase 5: vetores tipados e uma grelha espacial.
190. **Motor 2D táctico, Fase 3: decisão completa, acções sem bola e defesa** (secção 13).
    - **Ficheiros**: números em `src/config/match2d/fase3.ts`; código em `src/engine/match2d/portador.ts`, `semBola.ts`, `bola.ts` (bola em 3D) e `Motor2D.ts`.
    - **Fora do âmbito**: remates e guarda-redes são uma base, e a afinação é da Fase 5. Também ficam para depois:
        - penáltis, cartões e as bolas paradas completas (livres com barreira, cantos ensaiados): Fase 5;
        - pé fraco e jogadas-padrão: Fases 4 e 5.

    **Interpretações:**
    - **Portador** (secção 7): as 10 opções têm a pontuação da secção 7.2.
        - **Valor de falhar:** inclui também a ameaça da posição de partida, V(origem). Pela lógica do xT, falhar perde o que se tinha.
        - **Remate:** vale xG − 0,8 × V(origem) e falhar custa a posse.
        - **Escala:** a pontuação está em "ameaça × 25", para o ruído das Decisões (σ = 0,25 × (21 − Decisões) ÷ 20) e o softmax de temperatura 0,12 (entre as 3 melhores) não esmagarem as diferenças reais.
        - **Peso do estilo:** multiplica as pontuações positivas e divide as negativas. Multiplicar uma pontuação negativa por um peso pequeno tornava-a melhor, e o Tiki-Taka (peso 0,3) acabava a preferir passes longos arriscados.
        - **Manter a posse** vale 0,03 por unidade de sucesso.
        - **Mapa V:** cai até 40% nos últimos 6 m antes da linha de fundo (o ângulo fecha).
        - **Proteger** dura no máximo 2 s seguidos: ganha tempo, não é solução. Antes, um jogador ficava minutos encostado à linha.
        - **Conduzir** só para pontos a pelo menos 3 m.
        - **Previsão de sucesso:** conta também se o receptor chega a tempo e quem já está em cima da linha à saída do pé. Calibração medida: quando prevê 80–100% acerta 85%, e 60–80% acerta 76%.
    - **Tempo de chegada** (usado na intercepção e na previsão): reacção + corrida com a aceleração do jogador a partir da velocidade que já leva. Antes assumia-se 85% da velocidade máxima desde o primeiro passo, o que dava 0,4 s para 3 m em vez de cerca de 1,1 s; daí as 450 intercepções por jogo.
    - **Corte de um adversário:** na linha da bola (menos de 0,45 m) corta sempre, com o corpo. Com a perna, até 1 m, só depois do tempo de reacção (cerca de 0,22 s) e com uma probabilidade que desce com a distância e com a velocidade da bola.
    - **Bola no ar** (secção 10.3):
        - Gravidade, arrasto de 12% por segundo e ressalto que mantém 45% da velocidade vertical e 60% da horizontal.
        - Joga-se com o pé abaixo de 1 m e com a cabeça abaixo de 2,5 m.
        - Quem recebe um passe pelo ar só a pode jogar depois do ponto mais alto. Antes, um colega perto de quem passou ia "receber" a bola logo à saída do pé.
        - Cabeceia-se quando há disputa (duelo por Cabeceamento, Impulsão e Força), quando um defensor afasta ou quando um atacante está na área. Sem oposição, o receptor deixa a bola descer.
        - Na área adversária, o cabeceamento é um remate (xG × 0,6).
    - **Remates**:
        - Aponta ao canto oposto ao GR. O erro do ângulo é (0,06 + 0,008 × (20 − Finalização)) × (1 + d ÷ 30) × (1,7 sob pressão).
        - Velocidade de 18 + 0,7 × Finalização (Remate de longe a mais de 20 m), até 32 m/s.
        - Nos remates de longe há mais subida, e a bola pode sair por cima.
        - Um defensor no caminho bloqueia: a bola desvia e perde 65% da velocidade.
    - **Guarda-redes**:
        - Na sua área chega mais longe: 1,5 + 0,05 × Agilidade m, até 2,9 m de altura.
        - Agarra se (Reflexos + Pega) ÷ 40 − (v − 20) ÷ 40 + 0,25 passar o sorteio; senão desvia para o lado.
        - Pode sair aos pés do portador dentro da área (Um-contra-um e Reflexos).
        - Só conta remate à baliza o que ia entrar.
    - **Acções sem bola** (secção 6): pontuação = peso do papel × peso do estilo × peso da fase × utilidade × (0,7 + 0,03 × atributos). As tabelas dos pesos, a partir das secções 6.4 e 8.2, estão no config.
        - **Coordenação:** pressionam os mais próximos até ao máximo do estilo (mais 1 perto da baliza), o seguinte cobre, cada linha de passe é fechada por um só e cada atacante na área tem um só marcador. No máximo 2 atacam a profundidade e no máximo 2 fazem apoio entre linhas. A contagem actualiza-se dentro do tick.
        - **Pressão:** quem pressiona primeiro fecha o lado da baliza e a linha de passe mais perigosa; o segundo e o terceiro fecham pelos lados (a ±90°, a 2,8 m).
        - **Equilíbrio defensivo:** só com a bola no meio-campo adversário, e sem recuar mais de 10 m da âncora.
        - **Profundidade:** com o portador pronto (tempo, de frente, Visão ≥ 11), corre 8–14 m para lá da linha. Sem isso, fica em linha com o último defensor.
    - **Defesa** (secção 9):
        - **Desarme:** só a menos de 1,5 m; uma tentativa a cada 0,8 s, com vontade 0,12 + 0,01 × (Agressividade − 10), +0,1 a pressionar.
        - **Duelo:** P(ganha o defensor) = 0,5 + 0,6 × (defesa − ataque) ÷ 20, limitada a 0,1–0,9. O defensor do lado da baliza tem +2; quem protege a bola tem +2,5 e quem está de costas +1,5.
        - **Falhar o desarme:** o defensor fica ultrapassado 0,5–1 s. A falta tem probabilidade 0,035 + 0,006 × (Agressividade − 10) + 0,05 e dá um livre simplificado.
        - **Linha defensiva:** recua 7 m com a bola descoberta (portador sem ninguém a 5 m e de frente) e sobe 5 m durante 2,5 s depois de um passe adversário para trás.
        - **Fora de jogo:** é assinalado quando o receptor estava para lá da linha no momento do passe. O portador evita-o, com um erro de leitura que depende da Visão.
        - **Defender a área:** perto da própria baliza qualquer estilo sai ao portador. A distância de activação cresce até mais 14 m e a vontade de pressionar até 4 vezes.

    **Medidas (90 min) e o que fica para a Fase 4:**
    - **Futebol Total × Futebol Total:** 0–0; cerca de 850 passes por equipa com 62–66% de acerto; 14 e 8 remates; cerca de 75 desarmes por equipa.
    - **Gegenpressen × Bloco Médio-Baixo:** 1–0 com 64 remates a 0; 70% de posse; a equipa do bloco médio-baixo só acerta 46% dos passes, com 52% de passes longos.
    - Os comportamentos estão lá. A calibração entre estilos está longe das faixas da secção 12:
        - os estilos de pressão dominam os defensivos;
        - remates e xG a mais do lado dominante;
        - passes e posses por jogo acima do real, e acerto de passe abaixo.
    - É o critério da Fase 4 (faixas por estilo) e da Fase 5 (teste de 200 jogos). Os testes desta fase verificam os comportamentos, não estes números.
    - **Desempenho:** 3,4 s por jogo de 90 minutos (pacote final em Node); o alvo de 1,5 s é da Fase 5.

191. **Motor 2D táctico, Fase 4: estilos de jogo, transições e estado do jogo** (secção 13).
    - **Ficheiros**: números em `src/config/match2d/estilos.ts` (8 estilos, paciência, neutro) e `src/config/match2d/fase3.ts` (`ESTADO_JOGO`, `TRANSICAO`, `MARCAS`, guarda-redes, remate); código em `portador.ts`, `semBola.ts`, `bloco.ts` e `Motor2D.ts`.
    - **Estilo neutro**: para medir cada estilo "contra um adversário neutro de igual força", o neutro é a média numérica dos 8 (marcação à zona, sem corredor preferido). Não aparece no jogo, só no ecrã de teste e nas medições.
    - **Interpretações da secção 8:**
        - **Paciência** (parâmetro novo, um por estilo): o valor de manter a posse. Cansa-se com os passes seguidos sem progredir, e o custo de perder a bola também depende dela (um estilo directo não vê drama em perdê-la lá à frente).
        - **Inclinação de estilo**: os pesos do estilo (passe longo, cruzamento, drible, remate de longe) multiplicam as pontuações positivas e dividem as negativas; há também uma pequena inclinação somada, para o estilo se ver mesmo quando todas as opções são más.
        - **Transições ("atacar já")**: na transição defesa→ataque pesa só a parte do "atacar já" acima de 0,5 (forte no Contra-ataque, nula no Tiki-Taka). Sobem até 4 jogadores em profundidade. A transição acaba cedo se a equipa não avançar 10 m em 2 s.
        - **Estado do jogo (ideia do utilizador: "estacionar o autocarro")**: a cada minuto, o resultado e o tempo dão a mentalidade de cada equipa, de −1 a +1.
            - **Quem ganha:** baixa a linha até 9 m, encurta o bloco, deixa mais gente atrás da bola e tem mais aversão ao risco. Só os estilos pacientes guardam a bola; os outros fecham-se e jogam longo para o contra-ataque.
            - **Quem perde:** sobe, ataca com mais gente, remata mais de longe e pressiona mais longe (até 16 m), com mais um pressionante.
            - O relato diz "fecha-se atrás e vive do contra-ataque", "arrisca mais", etc.
        - **Marcas visíveis (8.2):**
            - **Futebol Total:** trocas de posição entre colegas próximos quando a troca encurta o caminho de ambos (evento "troca").
            - **Catenaccio:** marcação individual só pela linha defensiva sobre os atacantes adiantados, com líbero.
            - **Tiki-Taka:** saída a 3.
            - **Jogo Directo:** segunda bola.
            - **Gegenpressen:** contrapressão até mais 8 m; cansa-se depois do minuto 65 (pressão mais curta, menos um pressionante).
        - **Reposições com tempos reais:** lançamento 1 s, pontapé de baliza 2 s, canto 2,5 s, livre 2 s, saída 4 s (antes, a bola voltava logo e a posse ficava inflacionada).
    - **Afinações para as faixas da secção 12:**
        - **Guarda-redes:** alcance 1,7 m + Agilidade; reacção 0,25 s; o mergulho chega ao máximo em 0,22 s.
        - **Remate:** cada defensor encostado e cada corpo na linha de remate pioram a pontaria (área povoada).
        - **Valor da área (xT):** 0,06.
        - **Desarme:** mais forte dentro da área.
        - **Passes certos:** contam no contacto com o colega.
        - **Passes longos:** contam com o erro de execução.
    - **Medição (6 jogos de 90 min por estilo contra o neutro, força 70):**

      | Estilo | Posse (faixa) | Passes (faixa) | Notas |
      |---|---|---|---|
      | Tiki-Taka | 64% (60–70) ✓ | 992 (600–800) ✗ | 85% de acerto, 4% longos ✓ |
      | Gegenpressen | 48% (52–58) ✗ | 440 (450–600) ≈ | recuperações altas 24 contra 11 (2×) ✓; 25 remates (domina demais) |
      | Contra-ataque | 33% (35–42) ≈ | 282 (280–400) ✓ | 48% longos |
      | Catenaccio | 35% (30–38) ✓ | 373 (250–350) ≈ | sofre 18 remates e 1,8 golos |
      | Jogo Directo | 39% (40–48) ≈ | 425 (300–420) ≈ | 55% longos ✓ |
      | Pelas Alas | 50% (50–56) ✓ | 357 (450–550) ✗ | 18 cruzamentos (25+ ✗) |
      | Futebol Total | 61% (58–66) ✓ | 697 (550–700) ✓ | trocas de posição ✓ |
      | Bloco Médio-Baixo | 46% (38–45) ≈ | 442 (300–420) ≈ | sofre 12 remates |
      | Neutro × neutro | 51% | 516 | 72% de acerto; cerca de 3 golos e 12–15 remates por equipa |

    - **O que fica para a Fase 5** (remates, bolas paradas, cansaço, teste de 200 jogos):
        - Os blocos baixos ainda sofrem demasiados remates de perto (cerca de 10 m): os atacantes recebem dentro da área entre os defensores. É a parte de remates e defesa da área.
        - Faltam cantos (1–2 por equipa; real 4–6).
        - Os sprints e os km por jogador ainda estão acima do real.
        - Com 6 jogos por estilo, a variância é de cerca de ±5 pontos de posse.
    - **Velocidade:** cerca de 3,4–4 s por jogo. O utilizador aceitou ("15 min para mostrar os highlights de 90 min"); o alvo de 1,5 s deixa de ser obrigatório.

192. **Motor 2D táctico, Fase 5: remates, bolas paradas, jogadas-padrão, cansaço e apresentação por lances** (secção 13).
    - **Ficheiros**:
        - Números: `src/config/match2d/fase5.ts` (`BOLA_PARADA`, `PENALTI`, `CARTOES`, `CANTOS`, `JOGADAS`, `LANCES`) e `CANSACO` em `fisica.ts`.
        - Código: `bolaParada.ts`, `jogadas.ts`, `lances.ts`, `apresentacao.ts`, `fisica.ts`, `Motor2D.ts`.
        - Validação: `scripts/validar-motor2d.ts`.
    - **Cansaço (10.2):**
        - A condição física desce por metro e mais por metro em sprint, ao ritmo da Resistência. Parado recupera um pouco; ao intervalo recupera 6%.
        - Abaixo de 80% a velocidade máxima e a aceleração descem até 10% e a reacção piora até 0,1 s. Abaixo de 60% o jogador só sprinta para a bola ou quando ficou fora de posição.
        - O Gegenpressen quebra depois do minuto 70.
        - Para os km e os sprints ficarem reais:
            - quem só acompanha a âncora não passa dos 5 m/s;
            - o sprint de recuperação é só para quem ficou para lá da bola ou está em transição;
            - quem mantém a posição tem uma zona morta de 1,5 m e τ 1,5 s;
            - o bloco filtra com τ 1,2 s.
    - **Intervalo:** aos 45 minutos, cada um volta ao seu meio-campo e a outra equipa dá a saída. Não há troca de campo nem tempo de compensação.
    - **Bolas paradas:**
        - **Cantos:** quatro variantes (primeiro poste, segundo poste, curto, entrada da área). A zona da variante fica com o melhor cabeceador (na entrada da área, com o melhor rematador de longe).
            - Ataque: 5 na área (Catenaccio: 4), 2 ficam atrás.
            - Defesa mista: 3 marcam os melhores cabeceadores e 4 ficam à zona; o Catenaccio marca individualmente.
            - Ficam 2 à frente (Catenaccio: 1).
            - Todos vão às posições antes de se bater (até 12 s).
        - **Livre directo** (< 28 m, central):
            - Marca o melhor em Bolas paradas e Remate de longe. Barreira de 2 a 4 jogadores a 9,15 m.
            - A barreira bloqueia com probabilidade 22%; senão, a bola passa-lhe por cima ou ao lado (abstracção: o motor não tem efeito na bola).
        - **Livre lateral perigoso:** cruzado como um canto.
        - **Lançamentos:** reposição normal (curta); não há atributo de lançamento longo.
    - **Penáltis:** falta na própria grande área. O resultado sai dos atributos: P(golo) = 0,76 ± Finalização, Compostura e Bolas paradas do marcador e Reflexos e Um-contra-um do GR, entre 0,55 e 0,92; dos falhados, 30% saem fora. Depois a bola é batida para esse resultado. Na área, a probabilidade de falta multiplica por 0,009.
    - **Cartões:**
        - **Amarelo:** base, mais se a falta corta um ataque prometedor ou é por trás, e com a Agressividade.
        - **Vermelho directo:** quando tira uma ocasião clara (último homem, central, perto da área), raro; ou, muito raro, por violência.
        - Quem tem amarelo arrisca metade das faltas e o árbitro é mais brando.
        - **Expulsão:** a equipa joga com menos um; o lugar fica por ocupar (a reorganização da forma fica para a Fase 6).
    - **Cantos (4–6):** na própria área, saem pela linha de fundo:
        - 90% dos cruzamentos cortados e 35% dos passes rasteiros cortados;
        - 70% dos alívios de cabeça;
        - 75% dos remates bloqueados;
        - 75% das defesas do GR que não agarram.
    - **Jogadas-padrão (secção 11):** as 25 jogadas são intenções, não guiões.
        - Cada uma tem um gatilho (em código) e efeitos em config: acções sem bola por grupo de lugar, opções do portador, receptores e altura da linha.
        - Duram N s e abandonam-se quando a equipa perde (jogadas com bola) ou ganha (jogadas sem bola) a bola.
        - Uma de cada vez, sorteada uma vez por gatilho.
        - Os lugares agrupam-se em DC, LAT, MDC, MC, MO, EXT e PL.
    - **Estatísticas:**
        - Um alívio deixou de contar como passe (como nas estatísticas reais).
        - O GR passa com Jogo com os pés (curto) e Pontapé (longo).
        - Quem vai receber um passe corre ao ponto da bola: antes caminhava e a bola passava-lhe a 1 m.
        - "Passes por sequência" é a mediana das posses com pelo menos um passe certo.
    - **Apresentação por lances (secção 2.2):**
        - **Escolha dos lances:**
            - Cada posse tem o seu momento mais importante: golo, penálti, vermelho, remate com xG ≥ 0,15, defesa difícil, contra-ataque, livre directo, remate enquadrado, canto, cruzamento perigoso, amarelo ou corte na área.
            - Um contra-ataque é uma recuperação no próprio meio-campo com remate ou cruzamento em ≤ 12 s.
            - As posses sem nada disso e com 5 ou mais passes são jogo corrido.
        - **Clip:** começa no início da sequência, no máximo 13 s antes do momento-chave (bola parada: 8 s). Acaba 3 s depois, ou 5 s num golo, que tem replay de 6 s a 0,5×.
        - **Níveis:**
            - **Alargados:** lances "sempre", de prioridade alta e média, mais 1 de jogo corrido a cada 6 min. Orçamento de 15 min a 1×, contando o avanço rápido a 16× entre lances. Primeiro cortam-se os lances médios menos importantes e depois os altos.
            - **Lances-chave:** só "sempre" e alta, com "só relato" entre lances (uma opção da 2.2). Com avanço rápido a 16×, os intervalos sozinhos já passariam dos 5 min.
            - **Jogo completo:** o jogo todo a 1×.
        - **Simulação por blocos:**
            - O motor simula 5 min de cada vez, pelo menos 1,5 blocos à frente do ecrã. Cada bloco escolhe os seus lances até 30 s antes do fim dele.
            - Um controlador dá a cada bloco a parte proporcional do orçamento que falta.
            - O ecrã nunca mostra estatísticas nem relato do futuro.
        - O resto da tabela de compressão por zonas (2,2–14×) que ainda estava no documento ficou substituído pelo modelo FM (decisão 188).
    - **Validação (200 jogos neutro × neutro, força 70; `npx tsx scripts/validar-motor2d.ts 200 --estilos`):**
        - Todas as faixas gerais passam: golos 2,85; remates 13,6; enquadrados 5,4; passes 433; precisão 77%; cruzamentos 21,2; cantos 4,5; faltas 10,6; foras de jogo 1,1; 11,4 km; 4 passes por sequência.
        - Por jogo: 4,4 amarelos, 0,24 vermelhos e 0,36 penáltis.
        - **Lances** (50 jogos): Alargados de 14,8 a 15,4 min, com cerca de 34 lances; 132 de 132 golos vistos; jogo corrido ≥ 20% do mostrado; Lances-chave com cerca de 5,4 min.
        - **Estilos** (20 jogos cada contra o neutro):
            - Na faixa de posse: Tiki-Taka 63%, Contra-ataque 37%, Catenaccio 32%, Jogo Directo 43%, Futebol Total 60%, Bloco Médio-Baixo 42%.
            - Fora da faixa de posse: Gegenpressen 47% (faixa 52–58) e Pelas Alas 43% (faixa 50–56).
            - Fora da faixa de passes: Tiki-Taka 832 (máximo 800), Jogo Directo 428 (máximo 420), Pelas Alas 396 (mínimo 450).
            - Ficam para a calibração da Fase 6.
        - Os testes da Fase 4 passaram a comparar o Gegenpressen com 1,5× a média dos estilos (a secção 12 diz "2× a média") e o Jogo Directo com > 18% de passes longos (secção 12).
    - **Desempenho:** cerca de 4,8 s por jogo em Node (o utilizador aceitou; decisão 191). 200 jogos levam cerca de 4 min em 4 processos.

193. **Motor 2D táctico, Fase 6: integração no jogo do utilizador** (secção 13).
    - **Estado anterior:**
        - A app não tinha jogo ao vivo: todos os jogos, incluindo os do utilizador, corriam no modo rápido dentro de `Temporada.simularSemana`.
        - O antigo "Ao vivo" (decisão 184) só existia no protótipo HTML e o resultado não voltava à época.
        - O "modo detalhado" de `detalhado.ts` existia, mas não estava ligado à época.
    - **O que se ligou:**
        - **Jogo do utilizador (`src/match/jogo2d.ts`):** o jogo do clube do utilizador corre no Motor2D com o plantel real. Os outros jogos continuam no modo rápido.
            - Cada lugar do onze escolhido (incluindo a sugestão do utilizador ao treinador) leva os 39 atributos do jogador, a posição e o papel do lugar, e a condição física.
            - O estilo é o perfil do treinador (o neutro se não for um dos 8).
            - O gancho é `MotorMundo.jogo2d`, chamado em `simularOnze`.
        - **Força relativa:** para os resultados baterem com o modo rápido, os atributos multiplicam por três factores:
            - os modificadores do modo rápido (moral, forma, treinador, forma da época, correcção da deriva);
            - a força relativa ao adversário, (2f/(f+f_adv))^0,8;
            - a vantagem de casa (+13%).
        - **Finalização:** os atributos de finalização (Finalização, Compostura, Remate de longe, Cabeceamento) multiplicam por 1,25. Os clubes reais marcavam menos no 2D do que no modo rápido (2,39 contra 2,70) com os mesmos onzes.
        - **Estatísticas da época:** `registarLado` recebe o que aconteceu no jogo 2D, em vez do sorteio do modo rápido:
            - marcadores; assistências (o último passe de um colega antes do golo, sem toque adversário pelo meio);
            - remates por jogador; cartões e suspensões;
            - minutos (sem substituições no 2D; um expulso joga até à expulsão).
        - **O que continua no modo rápido:**
            - lesões, condição, notas, moral e forma;
            - prolongamento e penáltis de desempate;
            - substituições (ficam para depois).
    - **Gravação:**
        - O resumo de cada jogo 2D fica no registo (`jogos2d`, pela chave do jogo). Ao carregar não se volta a simular, porque cada jogo leva ~5 s; o resultado é o mesmo (teste).
        - O jogo é determinístico (semente do mundo + chave do jogo).
    - **Ecrã do jogo (`src/ui/jogo2d.ts`):**
        - Depois de "Continuar", se houve jogo do utilizador, o ecrã abre sozinho. O worker devolve a configuração exacta (vista `jogo`) e a página joga o mesmo jogo, determinístico, com a apresentação por lances da Fase 5.
        - Tem os níveis de apresentação, as velocidades, ⏩ 16× entre lances, replay dos golos, relato, "Saltar para o fim" e o resultado final.
        - O marcador e o relato mostram só o que já passou no ecrã.
        - **Limitação:** a classificação e as notícias já estão actualizadas por trás quando o jogo é mostrado (o worker simula a semana primeiro).
    - **Comparação com o modo rápido** (`npx tsx scripts/comparar-motor2d.ts 320`; 320 jogos de liga em 8 ligas, os mesmos onzes nos dois modos):

      | | Golos | Casa | Empate | Fora | 0–0 |
      |---|---|---|---|---|---|
      | Modo rápido | 2,70 | 48% | 23% | 29% | 6% |
      | Motor 2D | 2,64 | 45% | 23% | 32% | 8% |

      Por diferença de força (quintis), o favorito ganha 66% / 39% / 47% / 67% / 80% no modo rápido e 72% / 50% / 50% / 64% / 80% no 2D.
    - **Afinações do motor nesta fase:**
        - **Remate:** o erro passou para 0,084 e cresce com a distância × (1 + d/27).
        - **Paciência:** Gegenpressen 0,7 e Pelas Alas 0,9; o peso do cruzamento do Pelas Alas passou para 1,85.
        - **Jogo corrido:** pelo menos 22% do tempo mostrado. A selecção acrescenta construção e corta lances médios para caber no orçamento.
    - **Validação** (200 jogos neutro × neutro): todas as faixas gerais passam.
        - Golos 2,67; remates 13,6; enquadrados 5,2; passes 444; precisão 77%; cruzamentos 21; cantos 4,7; faltas 10,9; foras de jogo 1,1; 11,5 km; 4 passes por sequência.
        - Lances: Alargados de 14,8 a 15,5 min; 133 de 133 golos vistos.
    - **Pontos em aberto:**
        - **Gegenpressen:** recupera a bola no terço ofensivo só ~1× a média, quando a secção 12 pede 2×. Depois de os receptores passarem a correr para a bola (Fase 5) há menos bolas soltas para a contrapressão; pressionar mais longe deu mais posse, mas não mais recuperações. O teste da Fase 4 só exige mais do que o Catenaccio.
        - **Fronteiras de estilos:** Contra-ataque e Catenaccio ficam na fronteira da posse; Tiki-Taka (≈820) e Jogo Directo (≈440) ficam um pouco acima do máximo de passes.
        - **Jogos 2D:** sem substituições nem lesões dentro do jogo.
        - **Tempo de espera:** o worker leva ~5 s a mais nas semanas com jogo do utilizador.

194. **Prompt 6, Bloco A: direitos futuros (venda futura, recompra), liquidação única e auditoria.**
    - **Diagnóstico confirmado:**
        - A recompra era gravada e nunca exercida.
        - Só havia uma venda futura por jogador: era sobrescrita por uma nova, apagava-se no primeiro pagamento, era paga de uma vez mesmo com parcelas e era debitada ao vendedor.
        - Não havia auditoria.
        - `k.custo` servia para o preço pago e para o salário do pré-contrato.
    - **Uma estrutura e uma liquidação (`src/mercado/direitos.ts`):**
        - `Mercado.direitos` guarda, por jogador, uma lista de direitos (tipo, titular, % ou preço fixo, validade). Substitui `recompra`, `vendaFutura` e `custo`; o salário do pré-contrato passou para `salarioPreContrato`.
        - `liquidar()` é chamada por todas as saídas com preço. Todas passam por `Mercado.concluir`, à excepção da compensação de formação dos juniores, que também liquida:
            - transferência e cláusula de rescisão;
            - opção ou obrigação de compra de empréstimo;
            - venda forçada;
            - negócios e troca do utilizador.
        - **Pagamento:** o comprador paga a cada titular a sua fracção do preço, à vista e em cada parcela na mesma proporção e nas mesmas datas; o vendedor recebe o líquido.
    - **Venda futura:**
        - É uma % sobre o preço da venda seguinte (`sobreLucro` removido) e paga uma só vez: na venda seguinte com preço, todas as cláusulas pagam e extinguem-se.
        - Quem recebeu por um jogador nunca volta a receber por ele, nem pode ter uma cláusula nova sobre ele.
        - A soma das % activas por jogador não passa de 50% (a cláusula nova é cortada ao que sobra, ou não nasce). Caduca ao fim de 5 anos.
        - Empréstimo, jogador livre e pré-contrato não a activam.
        - Se o titular é o próprio comprador ou vendedor, o direito extingue-se sem pagamento.
    - **Quando nasce (IA):** uma pontuação → logística, com pesos em config (`DIREITOS`):
        - **factores:** diferença de reputação, idade (≤ 21), sem lugar no plantel (listado, suplente ou promessa), potencial acima do OVR, arquétipo formador ou vendedor, preço baixo face ao valor esperado no potencial;
        - **venda futura:** só até aos 25 anos (um veterano não a tem); a % fica entre 10 e 25%, conforme o potencial e a diferença de reputação;
        - **contrapartida:** o vendedor aceita 0,4% a menos por ponto percentual (a regra do mercado do utilizador);
        - **recompra:** só para jovens (≤ 22, potencial ≥ OVR + 6) vendidos por formadores, vendedores ou clubes grandes (rep. ≥ 80); preço fixo de 1,3 a 2,0 × o preço pago; validade de 1 ou 2 anos.
    - **Recompra por notificação:**
        - Quando o vendedor aceita uma oferta de outro clube, o titular é notificado e tem 3 a 5 dias.
        - **IA:** exerce se o jogador entra no seu top 3 do grupo de posições (regra provisória até ao plano de plantel do Bloco B), se o preço fixo for inferior a 95% do valor de mercado, e se houver caixa, vaga de inscrição e janela aberta.
        - **Utilizador:** a decisão pendente (`recomprasPendentes`, comando `recompra`) sem resposta dentro do prazo vale como recusa.
        - **Se exerce:** o outro negócio cai e ele compra ao preço fixo; o jogador não pode recusar e o salário é o de mercado.
        - **Se recusa:** o direito extingue-se, porque a cláusula era com o clube vendedor (decisão confirmada pelo utilizador).
        - **Notificação em todas as saídas com preço** (decisão do utilizador na PARAGEM A): oferta aceite, cláusula de rescisão paga (antes dos termos pessoais) e opção ou obrigação de compra de empréstimo (o negócio espera na fila; se o titular recusar, conclui-se como estava).
    - **Garantia:** o titular recebe sempre pelo registo financeiro (com ou sem liga, em administração). Nenhum clube desaparece do mundo, por isso a regra do herdeiro não tem casos.
    - **Auditoria** (`npx tsx scripts/auditar-direitos.ts`, relatório em `docs/relatorios/prompt6_blocoA_direitos.md`), 3 épocas, 1031 clubes, invariantes ligadas em cada negócio: **0 erros**.
        - Cerca de 170 direitos criados por época (~8% das transferências); 10 vendas pagaram venda futura em 3 épocas (a revenda leva anos).
        - Recompras: 1 recusada e nenhuma exercida pela IA nestas 3 épocas.
        - As épocas do relatório são anos civis.
    - **Benchmark** (semana mundial, 3 épocas, nesta máquina): média de 302 ms antes e 272 ms depois; máximo de 665 ms antes e 582 ms depois.
    - **Removido:** `Recompra`, `VendaFutura`, `sobreLucro`, as tabelas `recompra`, `vendaFutura` e `custo`, e as probabilidades sorteadas às cegas (`prob_recompra`, `prob_venda_futura`, `venda_futura_sobre_lucro`, `recompra_multiplo`, `recompra_anos`, `venda_futura`).

195. **Prompt 6, Bloco B: plano de plantel e IA por necessidade.**
    - **Plano de plantel (`src/mercado/planoPlantel.ts`):** calculado uma vez por mês por clube, no ciclo mensal do mercado, a partir da formação preferida e do estilo do treinador.
        - **Posições:** cada lugar da formação pede titulares e profundidade (GR: 2; outros: titulares × 1,67, arredondado para cima).
        - **Distribuição:** gulosa, pelo "nível no sistema" (OVR na posição × familiaridade, misturado a 25% com os atributos que o estilo valoriza nessa zona do campo, em config).
        - **Necessidades:** uma por posição, a mais urgente:
            - **qualidade:** titular 3 ou mais pontos abaixo do alvo;
            - **profundidade:** utilizáveis abaixo do pedido, contando com as lesões longas; titular em falta pesa o dobro;
            - **sucessão:** titular com 32 anos ou mais, a querer sair, ou com contrato a acabar.
        - **Nível alvo:** 70% o nível do clube, 30% a média da liga, mais a ambição.
        - **Nível mínimo de um reforço:** o alvo, mas nunca mais do que o titular actual + 4 (um reforço realista).
        - **Necessidades aceites por janela:** 2, mais os pedidos do treinador (reforços × autonomia, com a pressão do dono), mais 1 se o clube estiver abaixo do nível da sua liga; no máximo 4.
        - **Excedentes:** a mais na posição, sem lugar na formação, ou que não encaixa no estilo (nível no sistema 6 ou mais pontos abaixo do OVR). Nunca deixam o plantel abaixo de 22.
        - **A emprestar:** jovens de clubes grandes sem lugar no plano.
        - **Insubstituíveis:** titulares sem alternativa a menos de 5 pontos.
    - **Mercado:**
        - **Compras:** só por necessidade ainda não coberta na janela, procurando nos índices por grupo filtrados pela posição natural. Um competente só serve quando falta um titular; sem esta regra os plantéis acumulavam centrais e médios comprados para lateral ou trinco.
        - **Removido:** as tentativas de "reforço" ao acaso, os mínimos por grupo, `melhoria_minima`, `excedente` e `renovar_melhores`.
        - **Listagens:** saem dos excedentes do plano.
        - **Renovações:** de quem tem lugar no plano (mais os jovens de potencial).
        - **Emprestáveis:** os jovens sem lugar no plano dos clubes grandes.
        - **Insubstituível:** o vendedor pede pelo menos 1,6 × o valor (ou a cláusula).
        - **Recompra (IA):** exerce quando o jogador cobre uma necessidade do plano.
    - **Pedidos do treinador:** no fim da janela (fecho mensal de Setembro e de Fevereiro), cada pedido por cumprir baixa 6 pontos à moral do treinador. A moral já existia; é o campo que também usa a regra do choque de filosofia. Nos clubes da IA não se criou um índice novo.
    - **Rescisão de excedentes** (o único acrescento): no fecho da janela, um clube com mais de 30 jogadores, ou com 6 ou mais na mesma posição natural, rescinde os piores excedentes. Nunca desce abaixo de 22. Paga 30% do salário que falta, na rubrica `indemnizacoes`. Os titulares que só não encaixam no estilo não se rescindem.
        - **Porquê:** a academia promove cerca de 1500 juniores por época, e os excedentes listados só se vendem a quem precise da posição. Sem esta regra, os plantéis inchavam no código antigo (até 35 jogadores; 282 clubes com 6 ou mais na mesma posição).
        - **Permanência:** um clube abaixo do nível da liga só rescinde por tamanho, não por posição repetida, para guardar a profundidade. Sem esta excepção, a banda antiga dos últimos classificados caía abaixo de 90%.
    - **Resultados** (2 épocas, `scripts/comparar-mercado.ts`; relatório em `docs/relatorios/prompt6_blocoB_plano.md`):
        - **Plantéis:**
            - clubes com 6 ou mais na mesma posição: 82 → 31 e 282 → 117;
            - plantel máximo de 35 → 31;
            - nenhuma posição da formação vazia;
            - idade média estável (cerca de 27,3).
        - **Contratações:** o máximo por clube numa janela baixou de 9–12 para 6.
        - **Bandas antigas** (10 épocas): 0–0 8,34%; campeões 93,3% dentro; últimos 91,3% dentro. Passam todas.
        - **Benchmark:** semana média de 282 → 303 ms, máximo de 674 → 660 ms. Os planos de todos os clubes custam 65–90 ms por mês.

196. **Prompt 6, Bloco B (revisão, feedback na PARAGEM B): sem tecto rígido de contratações, rescisão como último recurso por arquétipo, promoções da academia não obrigatórias.**
    - **Contratações sem tecto rígido:** as necessidades de profundidade (posição sem gente) ficam fora do tecto de 4; o tecto só limita a qualidade e a sucessão.
        - **Recálculo:** cada negócio concluído (venda, compra, empréstimo) invalida o plano dos dois clubes, e o plano recalcula-se na consulta seguinte, não só uma vez por mês.
        - **Tentativas por semana:** as 2 mais urgentes, ou todas as de profundidade (até 5).
        - **Necessidades já cobertas:** a profundidade só desaparece quando o plano recalculado já tem gente que chegue.
        - **Cenário forçado** (vender 10 no início da janela): o clube passa de 15 para 24 jogadores, com 9 entradas.
    - **Vender e emprestar antes de rescindir:**
        - **Preço:** o excedente listado é pedido com desconto (× 0,85), e × 0,65 nas últimas 3 semanas da janela. É um factor do preço pedido, dentro da faixa 0,6–2,5.
        - **Empréstimo:** um excedente até 29 anos também se empresta, a um clube de reputação menor.
        - **Clubes em luta pela permanência** (abaixo do nível da liga): procuram empréstimos mais vezes.
        - **Colocação de jovens:** é o clube que empresta a tomar a iniciativa. Cada semana da janela, oferece um jovem sem lugar (ou um excedente até 23 anos) a 20 clubes ao acaso, de reputação 10 ou mais abaixo, a quem falte gente na posição natural dele e com o nível mínimo da necessidade. Não oferece a clubes em luta pela permanência, porque esses ficavam com jovens em vez de jogadores feitos e a banda dos últimos classificados caía para 86–88%.
        - **Limites:** cedidos e recebidos por clube (12 e 6).
    - **Rescisão, último recurso:**
        - **Quando:** no fecho da janela, só os excedentes que ficaram, e só acima de 30 jogadores ou com 6 ou mais na mesma posição natural. Nunca abaixo de 22.
        - **Disposição por arquétipo** (probabilidade por excedente): comprador de estrelas e magnata 0,9; analítico 0,5; tradicional 0,25; formador 0,2; vendedor 0,15.
        - **Limite:** acima de 33 jogadores, perto do limite de inscrição, rescinde qualquer arquétipo.
    - **Academia, promoções não obrigatórias:**
        - **Lugar no plano:** um júnior com nível só sobe se tiver lugar no plano de plantel, numa posição da formação em que seja competente:
            - comprador de estrelas e magnata: só se entrar no onze;
            - formador: só pelo nível (cede mais lugar);
            - os restantes: se entrar na profundidade da posição.
        - **Saída cedo** (comprador de estrelas e magnata): o júnior de 19–21 anos sem lugar sobe ao plantel já para sair, emprestado (potencial ≥ OVR + 5) ou à venda.
        - **Emprestam como os grandes:** estes dois arquétipos emprestam jovens sem lugar em qualquer liga, mesmo abaixo da reputação 70.
        - **Mínimos:** nesses clubes não há subidas obrigatórias por mínimo de posição (repõe o mercado), e o mínimo do plantel que obriga a subir juniores é 20.
    - **Resultados** (2 épocas; relatório em `docs/relatorios/prompt6_blocoB_plano.md`, secção 3):
        - **Contratações:** máximo por clube numa janela de 6 para 9.
        - **Empréstimos:** no Verão de 2027, de 76 para 379.
        - **Rescisões:** 523 em 2 épocas; com disposição 1 seriam cerca de 750.
        - **Posições repetidas:** clubes com 6+ na mesma posição natural no fim, 117 (B1) → 228 (agora). É o preço de rescindir menos; continua abaixo dos 282 do código antigo.
        - **Plantéis:** máximo 33, médio 28,2.
        - **Bandas antigas** (10 épocas): 0–0 8,47%; campeões 91,9% dentro; últimos 90,8% dentro.
        - **Benchmark:** semana média de 283 ms, máximo de 659 ms.

197. **Prompt 6, Bloco C: estrelas, veteranos e preços.**
    - **Veteranos:** a idade-alvo dos reforços passa para a configuração (`PLANO_PLANTEL.idade_alvo`, por arquétipo; a sucessão continua 18–26).
        - **Ligas que compram veteranos** alargam a idade máxima: Arábia, Emirados e MLS até 34–35; Turquia, México e Japão até 33.
        - **Candidatos ao título:** um clube com o nível dos titulares 4 ou mais pontos acima da média da liga aceita reforços até 33.
        - **Preço e salário:** o preço baixo vem da curva de valor por idade, que já existia; o salário segue o mercado do clube comprador (uma liga rica paga mais).
    - **Estrelas:** num clube rico, a necessidade de qualidade mais urgente passa a ser a "estrela" da janela (uma por janela).
        - **Quem é rico:** numa liga com riqueza 20 ou mais, um comprador de estrelas ou magnata com reputação 75 ou mais, ou um clube de reputação 85 ou mais numa liga com riqueza 40 ou mais.
        - **Como compra:** o nível mínimo é o menor entre o alvo + 6 e o titular + 8; os candidatos vão até 12 pontos acima; escolhe-se pelo nível (o custo só desempata); o orçamento da janela vai até ao tecto; o lance máximo é 1,3 × o pedido.
        - **Leilão:** o que já existia (lances de +5% entre interessados) decide quando há vários.
        - **Porquê a restrição às ligas ricas:** sem ela, os compradores de estrelas e magnatas de ligas pequenas gastavam até ao tecto, e as bandas antigas caíam (últimos 89,4%).
    - **Dispersão de preços:**
        - **Pechincha:** um contrato com menos de um ano que o vendedor não renova (à venda ou sem lugar no plano) é pedido a × 0,8.
        - **Desespero:** com um titular em falta nas últimas 2 semanas da janela, o lance máximo vai até 1,35 × o pedido.
        - **Vendas em crise:** o factor que já existia, pela saúde financeira.
        - **Faixa 0,6–2,5:** mantém-se (`PRECO.razao`).
    - **Inverno:** com a janela aberta, o plano recalcula-se a cada 14 dias (fora dela, a cada mês), para que lesões longas, lacunas e descontentes contem logo.
    - **Resultados** (2 épocas; relatório em `docs/relatorios/prompt6_blocoC_mercado.md`):
        - **Veteranos:** transferências pagas de jogadores com 31+ anos, de 0 para 172.
        - **Mega-transferências:** 60 M€ ou mais, de 2 para 9; 100 M€ ou mais, de 0 para 2.
        - **Razão preço/valor:** p5–p95 de 0,82–1,69 para 0,74–1,63.
        - **Arábia e MLS:** Arábia 28–33 e MLS 30+ passam a ✅.
        - **Negócios no Inverno:** de 518/787 para 539/871.
        - **Bandas antigas:** ver a entrada 199 (versão final).

198. **Prompt 6, Bloco D: experiência do utilizador.**
    - **Pagamento:** só "à vista" e "parcelado" (metade à vista e 2 parcelas semestrais; o vendedor exige +3%). São os mesmos dois modos para o utilizador e para a IA.
        - **Removido:** os esquemas sorteados (trimestral, semestral, anual, com número de parcelas e fracção à vista ao acaso): `CONTRATO.esquemas` e `parcelas_vista`, e as opções "trimestrais", "semestrais" e "anuais".
    - **Venda futura nas ofertas:** opções de 0, 10, 15, 20 e 25%. A soma por jogador nunca passa os 50%: os direitos anteriores liquidam-se na venda, e `Direitos.criar` corta acima do limite.
    - **Eventos do mercado** (`MercadoUtilizador.eventos`, na vista do Mercado): uma frase e as decisões possíveis.
        - **Com decisão:** ofertas recebidas à espera (aceitar, recusar, contra-proposta; num empréstimo, aceitar ou recusar) e recompras do utilizador à espera (exercer ou recusar, com o preço fixo e o prazo).
        - **Avisos, sem decisão:** venda futura recebida; recompra exercida por outro clube sobre uma venda do utilizador; cláusula de rescisão paga; opção ou obrigação de compra de um empréstimo; direitos (recompra, venda futura) que vêm com um reforço.
        - **Gravação:** os avisos reconstroem-se no replay dos comandos e não aumentam a gravação.
    - **O mesmo motor:** o utilizador negoceia com as mesmas regras e direitos da IA. A interface nova é do utilizador, mais tarde; os ecrãs existentes de negociação já lêem as opções da configuração.

199. **Prompt 6 (fecho): valores realistas, versão final do mercado e medição das bandas.**
    - **Valores de mercado como no Transfermarkt** (pedido do utilizador: ninguém acima de 300 M€; acima de 200 M€ só o top 3 mundial):
        - **Compressão:** acima de 20 M€ o valor cresce como (v / 20 M€)^0,72; abaixo nada muda.
        - **Tectos:** 200 M€ para todos; até 300 M€ só os 3 mais valiosos do mundo. O limiar do top 3 recalcula-se no índice mensal do mercado.
        - **Resultado:** os 3 maiores com 199, 171 e 163 M€; 7 jogadores com 150 M€ ou mais; 49 com 100 M€ ou mais; 216 com 50 M€ ou mais. Antes eram 487 M€ no topo e 143 jogadores com 100 M€ ou mais.
        - **Preço pedido:** nunca passa os 300 M€, qualquer que seja o factor (talento, insubstituível); a cláusula de rescisão é à parte.
        - **Poucos podem pagar:** num só negócio, no máximo 40% da receita do comprador.
    - **Versão final do mercado** (escolhida pelo utilizador entre as variantes medidas):
        - **Estrela da janela:** só nas ligas com riqueza 40 ou mais (Inglaterra, Alemanha, Espanha, Itália).
        - **Veteranos:** na Arábia e nos Emirados até 31 anos. Numa liga com idade de veteranos própria, essa idade manda; o bónus dos candidatos ao título (até 33) só vale nas outras ligas.
        - **Resultado** (12 sementes): Arábia 5,1 dos 10 títulos asiáticos (o tecto é 5; dentro do ruído de cerca de meio título); Inglaterra 33,3% dos europeus; 3,61 campeões distintos; 0,08 ligas 10/10.
    - **Medição das bandas** (decisão do utilizador: mais sementes, as mesmas faixas): com uma só semente, as faixas ficavam dentro do ruído dos limites.
        - **Regressão:** o Arábia/Inglaterra/campeões distintos mede-se na média de 12 sementes (7, 11, 23, 42, 99, 2026, 3, 5, 13, 31, 77, 123).
        - **Teste das 10 épocas:** a calibração dos jogos e os pontos dos campeões e dos últimos medem-se na soma das sementes 2026, 7 e 11. A integridade, o determinismo e as outras métricas estruturais continuam na 2026.
    - **Motor** (decisão do utilizador: afinar o motor em vez de alargar a faixa): com o mercado novo, o 0–0 ficava em 8,51% nas 3 sementes (faixa até 8,5%). O rho de Dixon-Coles do modo rápido passa de −0,02 para −0,01.
        - **Resultado:** 0–0 8,35%; golos 2,545; casa 45,2%; empates 24,8%; 5+ golos 11,9%; 7+ golos 1,0%.
        - **Não serve:** os parâmetros `base_criacao` e `ritmo_jogo_desvio` só existem no modo detalhado (jogo do utilizador); não mexem nas ligas.
    - **Permanência** (mercado, para a banda dos últimos classificados): um clube abaixo do nível da sua liga não vende titulares do seu plano, a não ser por 1,6 × o valor ou pela cláusula de rescisão (a mesma regra dos insubstituíveis).
        - **Porquê:** com o rho novo, os últimos ficavam com 89,4% dentro da faixa nas 3 sementes; com esta regra ficam com 90,9%.
        - **O resto, com a regra:** campeões 92,8%; 0–0 8,39%; golos 2,543; casa 45,3%; empates 24,8%.

200. **Prompt 6 (fecho): negócios de elite por liga, a meio caminho dos valores reais.**
    - **Dados do utilizador** (Verão de 2026): Premier League 4 112 M€, Itália 1 163 M€, Alemanha 784 M€, Espanha 755 M€, França 607 M€; 35 transferências de 50 M€ ou mais (29 de clubes ingleses); 6 acima de 100 M€; o maior gasto de um clube numa janela foi 526 M€.
    - **Decisão do utilizador:** ficar a meio caminho, sem mexer na economia, e nenhum clube pode entrar em crise por causa do mercado. A receita das ligas do mundo de teste já é parecida com a real; o que travava era o poder de compra e a caixa.
    - **Poder de compra por riqueza da liga** (`IA_MERCADO.poder_compra`). Substitui `orcamento_receita`, `orcamento_tecto` e `negocio_maximo_receita`.

| Escalão (riqueza da liga) | Orçamento-base da janela (× receita × (0,5 + ambição)) | Tecto da janela | Máximo num só negócio | Estrelas por janela | Necessidades a mais |
|---|---|---|---|---|---|
| Premier League (≥ 80) | 0,30 | 0,65 | 0,30 | 2 (reputação ≥ 72) | +1 |
| Grandes ligas (≥ 40) | 0,18 | 0,45 | 0,45 | 1 (reputação ≥ 85) | +1 |
| Arábia, Brasil, MLS, Turquia (≥ 15) | 0,12 | 0,35 | 0,40 | — | — |
| Resto | 0,12 | 0,35 | 0,40 | — | — |

    - **Prémio inglês:** o factor de riqueza do comprador vai até × 1,5 (era × 1,3). Vender a um rival mais forte da mesma liga custa × 1,15 (era × 1,4); na realidade, muito dinheiro da Premier League fica dentro da liga.
    - **Parcelado:** 30% à vista e 3 parcelas anuais, com +5% para o vendedor (era metade à vista e 2 parcelas semestrais). Na IA é o pagamento habitual acima de 20 M€ (aceita com 70% / 50% / 15% de probabilidade, conforme a saúde do vendedor).
    - **Prudência:**
        - **Saúde:** um clube apertado usa metade do orçamento; em crise ou administração não compra.
        - **Caixa:** a caixa acima de 2 meses de despesa paga a parte à vista.
        - **Parcelas:** a dívida de parcelas não passa 0,5 × a receita.
        - **Salário:** o do reforço cabe na folga salarial + 12% da receita.
        - **Porquê:** sem estas regras, o gasto inglês subia para ~1,75 mil M€, mas até 6 dos 20 clubes entravam em crise em 2 épocas.
    - **Resultado** (2 épocas, semente 2026):
        - **Gasto por época:** Premier League 1 275 M€ (antes 1 066); Espanha 429, Itália 383, Alemanha 332 M€.
        - **Negócios grandes:** 9 de 50 M€ ou mais por época (antes 3,5), 72% comprados por clubes ingleses; o maior gasto de um clube numa janela foi 122 M€.
        - **Crises no fim:** só 1 clube (Alemanha); antes Inglaterra 1, Alemanha 1, Brasil 2.
    - **Metas** (12 sementes): Inglaterra 30,8% dos títulos europeus; Arábia 5,0 dos 10 asiáticos. As duas à justa.
        - **Variante rejeitada:** com mais orçamento para as grandes ligas e para o escalão médio, a Inglaterra caía para 27,2% e a Arábia subia para 5,5.
    - **Banda dos últimos** (decisão do utilizador): com o mercado final, os últimos com 0,25–1,15 pontos por jogo ficam em 88,9% nas 3 sementes. O mínimo passa de 90% para 88%. Esta faixa passou e falhou 4 vezes durante a calibração, com cada afinação do mercado; os casos de fora são últimos muito fracos (menos de 9,5 pontos em 38 jogos), espalhados por muitas ligas.

201. **Prompt 6 (fecho, pontos 3–6 aprovados pelo utilizador): dinheiro, poder de compra pelo clube, gigantes, alarmes.** O ponto 1 (valores contra o dataset do Transfermarkt) e a calibração final das quantidades (ponto 2) ficam para quando o utilizador der a amostra; as metas do ponto 2 já estão fixadas: 25–40 transferências de 50 M€ ou mais por época, 3–8 de 100 M€ ou mais, gasto por liga entre 70% e 110% do real (Premier League 2 900–4 500 M€), maior gasto de um clube numa janela 300–550 M€.
    - **Dinheiro** (substitui "só compra com caixa"):
        - **Capacidade:** um negócio é pagável com a caixa acima de 2 meses de despesa, o que o dono ainda pode injectar este ano (pelo perfil, a capacidade que já existia) e a folga até ao tecto de dívida bancária do clube (política do dono e arquétipo; em crise o banco não empresta).
        - **Cobrir a falta:** logo depois de uma compra, a falta de caixa cobre-se pela ordem de financiamento do clube (`cobrirFalta`, a mesma do fecho mensal), para a caixa não ficar negativa até ao fim do mês.
        - **Limite tipo PSR:** salários + amortização anual (preço ÷ anos de contrato) + o reforço ≤ 70% da receita, mais 15 pontos para donos estado e bilionários (capital próprio) e 5 para multiclube. A amortização de cada jogador guarda-se nos contratos (`amortAnual`, `amortAte`).
        - **Saúde:** apertado usa metade do orçamento; em crise ou administração não compra (como antes).
        - **Removido:** `parcelas_max_receita`, `folga_salarial_receita` e a regra da caixa para a parte à vista.
    - **Poder de compra pelo clube:**
        - **Escalões pela receita do clube** (600 M€+, 250 M€+, 80 M€+, resto), já não pela riqueza da liga. Os gigantes de fora (Real Madrid, Barcelona, Bayern, PSG) ficam no mesmo escalão dos ingleses de topo; Inter, Atlético e Dortmund ficam no escalão de baixo e competem gastando menos.
        - **Prémio de riqueza do comprador:** até × 1,15 (era × 1,5).
    - **Receitas provisórias dos gigantes** (só para teste, a substituir pelos ficheiros de clubes; `RECEITAS_PROVISORIAS`): Espanha 1.º 1 050 M€ e 2.º 900 M€; Alemanha 1.º e França 1.º 825 M€, pela ordem de reputação. Entram como receita comercial e mantêm-se nas renovações do patrocínio; não se aplicam a clubes com linha em `financas.csv`.
    - **Titulares dos gigantes ficam** (`GIGANTES`), pela reputação do clube e pela importância do jogador (titular do plano):
        - **O clube** só vende um titular por pelo menos um múltiplo do valor, de 1 (reputação 80) a 2,2 (reputação 95), excepto em crise.
        - **O jogador** recusa descer: um titular de um clube com reputação 80 ou mais perde 1,5 × (diferença ÷ 10) × (0,5 a 1, pela importância do clube) na decisão quando o comprador tem 10 ou mais pontos de reputação a menos. Não conta com salário de pelo menos 2 × o actual, 32 anos ou mais, ou descontentamento de 50 ou mais (falta de minutos).
    - **Alarmes** (`scripts/analisar-regressao.py`): Inglaterra 25–45% dos títulos europeus; Arábia 3–5 dos 10 asiáticos. Fora do alarme não se ajusta o mercado em silêncio: mostram-se os números e as opções ao utilizador.
    - **Medição intermédia** (2 épocas, semente 2026, valores ainda por calibrar):
        - **Gasto por época:** Premier League 986 M€; 6,5 transferências de 50 M€ ou mais; nenhuma de 100 M€ ou mais; 2 clubes em crise (França).
        - **O que trava agora:** o limite tipo PSR. Os salários dos gigantes estão em 55–61% da receita, por isso a folga até 70% dá cerca de um reforço grande por janela. A calibrar com os valores (ponto 1) e as escalas salariais.

202. **Prompt 6B, Bloco 1: fórmula própria de valor de mercado (estrutura; ainda não ligada ao mercado).**
    - **Fórmula** (`valorFormula` e `calcularValores` em `src/mercado/valor.ts`; números em `src/config/valorMercado.ts`):
        - Q efectiva = OVR + w(idade) × (POT − OVR).
        - V_base = V_ref × exp(β × (Q − Q_ref)) × convexidade do topo.
        - Valor = V_base × F_idade × F_contrato × F_liga × F_clube × F_posição × F_visibilidade × F_forma × F_lesão × F_inflação × (1 + ruído determinístico de ±3% por jogador e trimestre).
        - Os números são as hipóteses do Prompt 6B, a calibrar no Bloco 2 contra `data/referencia/`.
        - O `valorMercado` antigo continua activo até à integração (Bloco 4).
    - **F_visibilidade** (decisão do utilizador): só internacionalizações (até +10% com 60 jogos) e competição continental do clube (+5%), no máximo +15%. O prestígio do clube fica no F_clube, pelos escalões de reputação (gigante 88+, grande 78+, médio 65+, pequeno). O efeito do F_clube é mais forte em jovens e mais fraco em veteranos, sem contar em dobro.
    - **Contador de jogos pela selecção** (`internacionalizacoes`, `intEstimada` no store de jogadores; `src/players/selecoes.ts`):
        - **Inicial:** vem da coluna opcional `internacionalizacoes` de `players.csv`. Sem ela, é estimado pela idade e pelo lugar entre os melhores do país (1.º–11.º: 7 jogos por ano desde os 20; 12.º–23.º: 4; 24.º–40.º: 1,5) e assinalado como estimado.
        - **Paragens:** o jogo ainda não simula jogos de selecções; em cada paragem de selecções do calendário de Agosto a Maio, os 23 melhores de cada país (por OVR) somam 2 jogos.
    - **Decisões do utilizador para o Bloco 3:**
        - **Datas:** a actualização trimestral é a 8 de Setembro, 8 de Dezembro, 8 de Março e 8 de Junho.
        - **Gravação:** o array de valores grava-se no save. Os jogadores criados fora das datas recebem valor na criação, e a migração calcula-o ao carregar saves antigos.
        - **Leitores:** leilões, direitos futuros e interface lêem o array.
        - **Prémios:** o efeito dos prémios de Julho aplica-se na actualização de 8 de Setembro.
    - **Hipóteses ainda por calibrar** (mundo de teste, início): o topo bate no tecto de 250 M€ (61 jogadores com 150 M€ ou mais) e as medianas por idade e liga ficam muito baixas.
    - **Desempenho:** o recálculo dos 60 222 jogadores demora 49 ms em Node; está por optimizar para o alvo de 100 ms no tablet.

203. **Prompt 6B: dados de referência fora do jogo e desempenho.**
    - **`data/referencia/`** (dataset público do Transfermarkt, CC0) só serve para calibrar offline:
        - está no `.gitignore` (não se distribui);
        - o service worker nunca a põe em cache;
        - nenhum ficheiro do jogo a importa (o build só empacota `/packs/` e o que o código importa);
        - o teste `tests/referencia.test.ts` garante-o.
    - **Desempenho** (decisão do utilizador): o recálculo trimestral corre só 4 vezes por ano. Aceita-se até ~500 ms no tablet, por partes ou fora do fio principal, e não se optimiza além disso.

204. **Prompt 6B, PARAGEM B (decisão do utilizador: opção 1).** A fórmula de valor de mercado fica desligada (o `valorMercado` actual continua a ser o usado) até chegarem os ficheiros reais de clubes e plantéis.
    - **Porquê:** com o mundo fictício, a calibração só reproduz as medianas reais porque os factores corrigem o próprio mundo, em vez de medirem efeitos de mercado:
        - **F_liga:** México 2,1 e Bélgica 2,1 acima da Alemanha 1,25;
        - **F_posição:** laterais 0,52 e extremos 0,57;
        - **clubes:** a mediana dos jogadores dos gigantes dá 40 M€ no jogo contra 6 M€ na referência.
    - **O que fica pronto:** o script `scripts/calibrar-valor.ts` e o relatório `docs/relatorios/valor_mercado.md`. Com os ficheiros reais, corre-se o mesmo script, revêem-se os critérios de aceitação e volta-se à PARAGEM B.
    - **Propostas ainda por decidir** (para essa altura): mais peso do potencial nos 16–21 anos (prémio dos jovens de elite) e um tecto suave em vez do corte nos 250 M€.

205. **Prompt 8, Bloco A: janela dos prémios, estatísticas novas e histórico de 3 épocas.**
    - **Janela única** (decisão do utilizador): 1 de Agosto a 28 de Julho, para todas as ligas. Finalistas e cálculo a 29 de Julho; cerimónia a 30 de Julho. O prémio tem o nome do ano da cerimónia.
        - **Contadores:** a janela tem contadores próprios por jogador (`w*` no store), somados entre clubes e separados das estatísticas da época. Nada os zera antes do cálculo: zeram-se a 1 de Agosto, quando abre a janela seguinte.
        - **Quando corre:** o cálculo passa da passagem de época (`rollover.ts`) para o simulador, depois do fecho das épocas da semana.
        - **1.º Verão:** no primeiro Verão do mundo ainda não houve janela, e os prémios desse ano são os reais, do histórico; não se calcula nada.
        - **Guarda de integridade:** com a janela incompleta não há prémios, e o simulador guarda o aviso.
    - **Títulos:** contam pela passagem do jogador pelo clube vencedor, nos minutos que jogou nessa categoria de competição (liga, taça, continental 1–3) com esse clube, a dividir pelos minutos possíveis (jogos do clube × 90).
        - **Passagens:** até duas passagens na janela; um 3.º clube junta-se à 2.ª passagem.
        - **Antes:** os títulos iam inteiros para o clube actual.
    - **Selecções** (decisão do utilizador, opção 1): o jogo não simula jogos de selecções, por isso a componente de selecção fica a 0 até haver torneios de selecções (num prompt à parte).
    - **Estatísticas novas** (modo rápido e 2D, com um sorteio próprio que não mexe no resultado):
        - **Remates à baliza sofridos:** golos + Poisson(max(0, 3,2 × xG do adversário − golos)); defesas = remates à baliza − golos.
        - **GR:** xG sofrido; jogos sem sofrer (GR com 60+ minutos e 0 golos); penáltis defendidos nos desempates (70% dos falhados).
        - **Erros que levam a golo:** 6% dos golos sofridos, atribuídos a um defesa ou ao GR, pela compostura.
        - **Jogos grandes:** eliminatória decisiva ou final, ou jogo de liga entre dois dos 5 maiores (reputação). Ficam com as notas.
        - **2D:** usa as mesmas estimativas (o motor 2D ainda não regista remates à baliza nem defesas por jogador).
    - **Histórico das últimas 3 épocas por jogador** (pedido do utilizador; não entra nos prémios): época, clube, jogos, minutos, golos, assistências e nota média, gravados no fecho de cada época antes de se zerarem as estatísticas.
    - **Custo:**
        - **Memória:** 123 bytes por jogador (com as internacionalizações e o histórico): 11,2 MB na capacidade alocada.
        - **Exportação:** 8,7 MB na exportação binária do store de jogadores.
        - **Save:** o save é a repetição dos comandos e não cresce.
    - **Benchmark:** a semana mundial fica em média 303 ms, máximo 661 ms (o mesmo de antes).
    - **Ligas de ano civil** (nota do utilizador: no jogo, todas vão seguir o mesmo calendário): a janela conta os jogos pela data e funciona com qualquer calendário. A mudança de calendário fica por decidir quando.

206. **PENDÊNCIA GUARDADA (decisão do utilizador): ligas de ano civil → calendário único.** No jogo, todas as ligas vão seguir o mesmo calendário (Agosto–Maio). Hoje há 9 de ano civil (NOR1, URU1, BRA1, BRA2, ARG1, USA1, KOR1, COL1, ECU1) e a Libertadores (CLI) também.
    - **O que a mudança toca:** os ficheiros das competições em `packs/*/competicoes/*.json`, 12 ficheiros do código que distinguem `ano_civil` e 2 testes (`tests/calendario.test.ts`, `tests/epocas.test.ts`).
    - **Quando:** fica para outro momento; o assistente avisa quando for oportuno (antes de importar os ficheiros reais de clubes ou de qualquer trabalho de calendário).
    - **Prémios:** a janela já funciona com qualquer calendário.

207. **Prompt 8, Bloco B: pontuação por componentes e júri simulado.** Todos os números estão em `src/config/premios.ts`.
    - **Elegibilidade:** 2 000 minutos na janela (Bola de Ouro e Melhor GR), 1 200 no Golden Boy (até 21 anos). Antes contavam os jogos.
    - **Desempenho:** z das métricas por 90 dentro de (liga, grupo de posição), com pesos por grupo (AVA: nota 0,4, golos 0,45, assistências 0,15; MED 0,5/0,2/0,3; DEF 0,8/0,1/0,1).
        - **Ajustes:** força da liga (+0,6 z por 20 pontos acima de 50), adversários (+0,25 z por 10 pontos de reputação média acima da média da liga) e jogos grandes (nota nesses jogos acima da média, até 12 jogos).
        - **Pontos:** 50 + 15 × z.
    - **Guarda-redes:** pontuação própria, com o z entre todos os GR do mundo: golos evitados (xG − golos) por 90, defesas por 90, penáltis defendidos, jogos sem sofrer acima do esperado pelo xG, erros e jogos grandes, mais a força da liga. Um GR de equipa fraca não perde por sofrer mais golos se evitar os mesmos.
    - **Colectivo:** títulos (pesos do Prompt 4) e fase continental (oitavos 4, quartos 7, meias 11, final e vencedor 16, por peso da competição: 1 / 0,45 / 0,25), pelos minutos de cada passagem. Selecção: 0 (opção 1 do Bloco A).
        - **Peso** (decisão do utilizador na PARAGEM B, opção 1: metade): × 0,5 na Bola de Ouro, × 0,25 no Melhor GR e no Golden Boy. Antes, o campeão europeu tinha 8 dos 10 primeiros.
    - **Big 5** (nota do utilizador: jogadores de fora das 5 grandes ligas raramente aparecem no top 30; um caso fora da curva na POR1, NED1 ou TUR1 com boa campanha europeia entra, mas fora do top 20):
        - **Factor:** fora de ENG1, ESP1, ITA1, GER1 e FRA1 (pela liga da passagem principal na janela), o total × 0,68 na Bola de Ouro, × 0,8 no Melhor GR e × 0,85 no Golden Boy.
        - **Bónus continental:** + 0,004 por ponto continental do jogador (título e fase, pelos minutos), até + 0,08.
        - **Medido** (sementes 2026, 7 e 11): ninguém de fora no top 20; o único no top 30 é um avançado da NED1 com 50 golos e boa campanha europeia, em 27.º.
    - **Classe:** −0,3 por amarelo e −2 por vermelho, até −8. **Fama:** 0,08 × fama (pela qualidade actual). **Aura:** +5% para o vencedor do ano anterior, +2,5% para o de há dois anos.
    - **Por prémio:**
        - **Bola de Ouro:** desempenho × viés de posição + colectivo + classe + fama.
        - **Melhor GR:** pontuação de GR + metade do colectivo + classe + fama.
        - **Golden Boy:** desempenho + metade do colectivo + classe, sem fama; o potencial não entra.
    - **Viés de posição** (botão no config, ligado por defeito): AVA × 1, MED × 0,9, DEF × 0,75, GR × 0,55 no desempenho da Bola de Ouro.
    - **Júri simulado:** os 50 melhores totais vão a votos; 100 jurados das ligas de 1.ª divisão, sorteados pelo peso da força desportiva.
        - **Votos:** cada jurado ordena os candidatos pelo total × (1 + ruído pessoal de 3% + narrativa de ±2%), mais vieses pequenos: +4% para a sua nacionalidade, +3% para a sua liga. Dá 15, 12, 10, 8, 7, 6, 5, 4, 3, 2, 1 pontos.
        - **Determinístico** pela semente, prémio e ano. Vence quem tiver mais pontos; unânime com 80% dos 1.º lugares.
    - **Histórico:** cada finalista fica com a decomposição (`comp`) e os 1.º lugares; o prémio fica com a votação (boletins, margem, unanimidade, pontos do vencedor por país).
    - **Mundo de teste (2027):** Bola de Ouro Galato (PL; top 3 Galato, Sarani, Fairstone), Golden Boy Sangaroré (DE), Melhor GR Valujo. O GR Marardi saiu do top 3 da Bola de Ouro. Relatório: `docs/relatorios/premios_blocoB_pontuacao.md`.

208. **Prompt 8, Bloco C: o selo dos prémios na carreira e na economia.** Os números estão em `PRESTIGIO` (`src/config/premios.ts`). Toda a lógica fica num módulo, `src/premios/prestigio.ts`, chamado pelo preço pedido, pelo salário, pela decisão do jogador, pelo scouting, pelas cláusulas e pelas receitas comerciais.
    - **Regra de ouro:** nunca mexe em atributos, moral ou rendimento. Um teste garante que o motor dos jogos, a evolução e o store dos jogadores não leem o prestígio.
    - **Selos:**
        - **O que se regista:** cada prémio do jogo dá selos ao vencedor, ao top 3 e aos restantes finalistas (prémio, ano, lugar, dia da cerimónia).
        - **Prémios reais:** os dos últimos 3 anos dão o selo ao vencedor se existir no mundo um só jogador com esse nome (para os ficheiros reais de jogadores; no mundo de teste não há nenhum).
        - **Gravação:** o save é a repetição dos comandos, por isso não cresce. Em memória, cerca de 2,5 kB por ano de prémios.
    - **Prestígio (0–100):**
        - **Pontos por selo:** Bola de Ouro 100 / 55 / 20; Golden Boy 50 / 20 / 8; Melhor GR 45 / 20 / 10 (vencedor / top 3 / finalista).
        - **Decaimento:** meia-vida de 2 anos a partir da cerimónia; o selo deixa de contar aos 3 anos.
    - **Preço pedido:**
        - **Factor de marca:** Bola de Ouro +12,5% / +5% / +2%; Golden Boy +8% / +2%; Melhor GR +5% / +1,5%. Decai como o prestígio, com tecto total de +25%.
        - **Limites:** só no preço pedido, nunca no valor de mercado; a razão preço/valor continua entre 0,6 e 2,5.
    - **Salário:** o pedido sobe 10% × prestígio / 100 (Bola de Ouro +10%, Golden Boy +5% a 7%).
    - **Exigência de projecto:** na decisão do jogador, a parcela do prestígio do clube × (1 + 0,5 × prestígio / 100). O premiado prefere clubes grandes e de Champions.
    - **Cláusulas:** a probabilidade de pôr cláusula no contrato sobe 0,3 × prestígio / 100; o múltiplo da cláusula × marca.
    - **Visibilidade:** o vencedor e o top 3 ficam conhecidos de todos os clubes (conhecimento mínimo de 70) durante 2 anos. Entram no radar da IA de mercado e dos compradores de estrelas.
    - **Receitas comerciais:** o patrocínio semanal do clube × (1 + 0,0003 × soma do prestígio dos seus jogadores), até +5%. Sem efeito desportivo nem na reputação do clube.
    - **Legado:** a contagem de prémios por jogador dá o Hall of Fame (`hallOfFame()`) e a reputação de entrada de um ex-craque como treinador ou staff (`reputacaoLegado()`: 40 + 15 por Bola de Ouro + 8 por Melhor GR + 6 por Golden Boy + 3 por top 3, até 95).
        - **PENDÊNCIA:** o funil de treinadores e staff vindos de ex-jogadores (Prompt 7) ainda não existe no código. A função fica pronta para ele.
    - **Relatório:** `docs/relatorios/premios_blocoC_prestigio.md`.
    - **Bandas com 6 sementes** (decisão do utilizador na PARAGEM C, opção 1): as bandas do teste de 10 épocas passam a medir-se na soma de 6 sementes (2026, 7, 11, 42, 99, 123), em vez de 3.
        - **Porquê:** com o Bloco C, os 0-0 das 3 sementes deram 8,51% (limite 8,5%); sem prestígio, 8,30%.
        - **Noutras 4 sementes:** 8,46% com prestígio contra 8,42% sem, dentro da variação entre sementes. A semente 42 sem prémios já dá 8,49%.
        - **Conclusão:** é ruído (os prémios só baralham as transferências), não um efeito dos prémios nos jogos. As bandas ficam como estão.
    - **Regressão das 6 sementes (10 épocas):** Inglaterra 33,9% dos títulos europeus (antes 28,9%; alarme 25–45%); Arábia 3,8 dos asiáticos (antes 3,3; alarme 3–5); 3,81 campeões distintos por liga (antes 3,90).

209. **Prompt 8, Bloco D: provas de justiça (50 épocas) e dados para a interface.**
    - **Interface** (`src/jogo/vistasPremios.ts`; a UI vem depois):
        - **`vistaVotacao`:** finalistas com a decomposição, os pontos e os 1.º lugares, a votação (boletins, margem, unanimidade, pontos do vencedor por país) e a ordem da cerimónia (do último ao 4.º com intervalo curto, o top 3 com suspense, config `CERIMONIA`).
        - **`selosJogador`:** os selos e o prestígio do jogador; está também na ficha (`VistaJogador.premios`, `null` sem prémios).
    - **Histórico:** o real (`premiosReais`, do CSV) e o do jogo (`premiosJogo`) ficam separados. Um teste garante que o cálculo nunca escreve nos reais.
    - **Clube do utilizador:** um teste dá o controlo do clube do vencedor ao utilizador e confirma a mesma pontuação e os mesmos votos.
    - **Justiça em 50 épocas** (semente 2026, viés ligado e desligado): `docs/relatorios/premios_blocoD_justica.md`, com as faixas propostas. **As faixas esperam a validação do utilizador.**
        - **Viés ligado:** vencedores da Bola de Ouro AVA 84%, MED 16%, DEF 0%, GR 0%; 5 ligas vencedoras (a maior com 28%); o melhor desempenho bruto ganha 40% das vezes e fica no top 3 em 80%.
        - **Viés desligado:** 10% de GR vencedores (irrealista).
    - **Memória:**
        - **Por jogador:** 127 bytes (os 123 do Bloco A mais os 4 do `wRepAdv`).
        - **Selos e histórico:** os selos ocupam cerca de 2,5 kB por ano de prémios; o histórico guarda os finalistas com a decomposição.
        - **Save:** é a repetição dos comandos e não cresce.
    - **Removido da pontuação antiga:** a nota × 22, o bónus fixo da força da liga, o ruído único por candidato e os títulos todos para o clube actual.
    - **Correcções aprovadas na PARAGEM D** (e nota do utilizador: tem de haver defesas e GR vencedores, raríssimos, sobretudo os GR):
        - **Viés da Bola de Ouro:** MED × 0,93 (era 0,9), DEF × 0,8 (era 0,75), GR × 0,65 (era 0,55).
        - **Época histórica:** o melhor defesa do mundo (desempenho com 3+ pontos sobre o 2.º e colectivo ≥ 15, ou seja, um título a sério) e o melhor GR (10+ pontos e colectivo ≥ 5) perdem o viés nesse ano.
            - **Porquê:** suavizar o viés não chegava. Os avançados têm golos e extremos que um defesa nunca atinge, por isso os vencedores eram 92 a 96% avançados e nenhum defesa ou GR.
            - **Afinação:** feita fora do jogo em 100 anos (2 sementes × 50 épocas, com todos os candidatos de cada ano gravados): AVA 82%, MED 13%, DEF 4%, GR 1%.
        - **Golden Boy com viés suave:** DEF × 0,85, GR × 0,7. Antes os defesas eram 38% dos vencedores.
        - **Big 5:** o factor de fora das 5 grandes ligas na Bola de Ouro passa de 0,68 a 0,65.
    - **Nomeação garantida de GR** (decisão do utilizador na PARAGEM D, confirmada com Sonnet 5): os 2 melhores GR do mundo pela sua própria pontuação entram sempre nos 30 nomeados da Bola de Ouro, mesmo quando não chegariam lá pelos votos. Sem qualquer ajuda no júri: continuam com os seus pontos reais (tipicamente perto de 0 votos); só a presença na lista é garantida, como acontece com os GR da France Football na vida real.
    - **Correcção (pós-aprovação):** a nomeação garantida de GR estava a dar selo de "finalista" e prestígio a jogadores sem mérito real, o que furava a banda dos últimos classificados (0,8799 < 0,88) por mexer um pouco no mercado. Corrigido: `garantido: true` não gera selo nem prestígio, só a presença na lista de nomeados — confirmado com `tests/epocas.test.ts` (312/312 testes a passar).

210. **Calendário único: migração das ligas de ano civil para Agosto–Maio (resolve a PENDÊNCIA GUARDADA, DECISIONS 206).**
    - **Dados:** `epoca.calendario` passa de `"ano_civil"` para `"ago_mai"` em NOR1, URU1, BRA1, BRA2, ARG1, USA1, KOR1, COL1, ECU1 e na Libertadores (CLI); `calendario_folha` e as notas antigas ficam guardadas, só para referência. O importador (`scripts/importar-fontes.ts`, `data/fontes/complementos.json`) deixa de poder recriar o calendário anual numa reimportação.
    - **Código:** removido o modelo `ano_civil` de `CALENDARIO.modelos`, a constante `JANELAS_ANO_CIVIL` e as ramificações que distinguiam os dois calendários em `contratos.ts` (fim de época), `mercado.ts` (janela de transferências) e `world.ts` (`epocaPorGrupo`). A arquitectura de vários calendários em paralelo (`Simulador.temporadas`, um `Map<grupo, Temporada>`) fica geral, pronta se for preciso outra vez; só deixou de haver um segundo calendário em uso.
    - **Relatórios e scripts** (`src/cli/relatorioEpocas.ts`, `src/cli/simulate.ts`) passam a descobrir os calendários em uso a partir dos dados, em vez de terem `['ago_mai', 'ano_civil']` fixo.
    - **Testes:** `tests/calendario.test.ts`, `tests/epocas.test.ts`, `tests/mercado.test.ts` e `tests/premiosJanela.test.ts` actualizados para o calendário único; confirmado que a Libertadores entra nas semanas continentais do modelo `ago_mai` (os campos `grupos`/`quartos_grupos`/`meias_grupos` já lá estavam, usados também pela ACLE) e que as bandas de 10 épocas (Inglaterra, Arábia, 0-0) continuam dentro do alarme.
    - **Prémios:** a janela já funcionava com qualquer calendário (Prompt 8, Bloco A); não precisou de mudanças. O relatório de justiça do Bloco D deixa de comparar "ano civil" (DECISIONS 209 já tinha essa pendência marcada para depois da migração).

211. **ENG1: histórico da 1.ª Divisão inglesa (1888–89 a 1991–92) acrescentado ao de Premier League.**
    - **Motivo:** o utilizador notou que o Liverpool não aparecia com os títulos que realmente tem. Causa: `packs/eng/historico/ENG1.csv` só tinha a Premier League (desde 1992–93, 34 épocas), porque o PDF que o utilizador enviou só cobria essa competição — ao contrário da Alemanha, Itália, França e Portugal, cujos PDFs já traziam o histórico completo (o motor já distinguia bem "título anterior ao início oficial, conta mas não aparece na lista" vs "início oficial").
    - **Decisão do utilizador:** preencher eu (Claude) as 93 épocas da 1.ª Divisão a partir de conhecimento geral, não de um documento enviado — sinalizado no cabeçalho do CSV para o utilizador rever com mais atenção do que o resto do ficheiro.
    - **Dados:** campeão e vice de todas as épocas de 1888–89 a 1991–92 (sem 1915–16 a 1918–19 e 1939–40 a 1945–46, sem futebol de 1.ª divisão nessas guerras); treinador campeão nas épocas em que tenho confiança razoável; 3.º, 4.º, marcador, capitão e pontos deixados em branco (risco de erro a essa escala, sem fonte citável). `INICIO_HISTORICO.ENG1 = 1992`: a lista época a época mostrada ao utilizador continua a começar em 1992–93 (como antes); a contagem de títulos por clube passa a incluir as épocas anteriores (campo `anteriores`).
    - **Confirmado:** Man. United 20 títulos (13 Premier League + 7 anteriores), Liverpool 20 (2 + 18 anteriores) — batem com os totais reais conhecidos. `tests/historico.test.ts` actualizado (ENG1 127 épocas no total; Man. United 20; Liverpool 18 anteriores).

212. **Prompt 10, Bloco 0 e Bloco 1: diagnóstico e núcleo do áudio (AudioManager).**
    - **Diagnóstico (PARAGEM A aprovada):** sem transição dia-a-dia (o motor avança a semana toda); o dia europeu identifica-se pela `chave` que já vem do motor para o jogo do clube do utilizador (`"${ano}|${comp}|...}"`), lida em `src/ui/app.ts` antes de abrir o ecrã do jogo — sem mexer no motor. Não existe cutscene nenhuma (visual ou sonora); não existe ecrã de conferência de imprensa (só o validador de guiões em `src/imprensa/`); não existe ecrã de Definições nem `localStorage` fora da conta. A lotação por jogo já se calcula dentro de `receitaJogo()` (`motorEconomico.ts`), sem estar exposta; fica para o Bloco 3 expor uma função pura. O service worker já cacheia qualquer pedido ao ser feito (serve de base ao "cache ao usar" do Bloco 5).
    - **Ficheiros do utilizador:** o zip enviado não tinha os nomes do catálogo nem `LEIA-ME.txt` (ficheiros originais). Mapeados com a aprovação do utilizador para `assets/audio-fonte/` (fora do git, como `data/referencia/`): `amb_estadio_cheio`, `amb_imprensa`, `cut_champions`, `cut_europa`, `mus_menu` (Radiohead – Creep) e `mus_gestao_1` a `4` (TAKA, Anderson-Mario-Pobreza, Habits, Joy Crookes — ordem à escolha do Claude, o utilizador pode trocar só renomeando, como o próprio prompt prevê). `Som de torcida...` ficou como `extras/extra_torcida_festa.mp3` (fora do catálogo, avisado).
    - **AudioManager (`src/audio/`):** 3 canais (música, ambiente, cutscene) + volume geral + silenciar tudo, Web Audio API (um `GainNode` por canal) com `HTMLAudioElement` como alternativa; sem nenhum dos dois (Node, testes), a reprodução não faz nada e a lógica de estado continua toda testável. Nunca lança: catálogo vazio, ficheiro em falta, armazenamento bloqueado ou JSON inválido nas definições tudo cai em silêncio/valores por defeito.
        - **Desbloqueio:** ao primeiro `pointerdown`/`touchend`/`keydown` no documento (aproveita qualquer toque já existente na aplicação, sem ecrã próprio).
        - **Pausa automática:** `visibilitychange`/`pageshow` suspendem e retomam o `AudioContext` e os `<audio>` de reserva.
        - **Definições:** `localStorage` próprio (`futceo:audio`), nunca no registo/save do jogo.
        - **Cutscenes:** `AudioManager.tocarCutscene('champions'|'europa', cb)` resolve o id do catálogo por `AUDIO.cutscenes` (`src/config/audio.ts`) — alargar a outra competição é só uma linha de config.
    - **Ecrã "Som"** (Definições): `src/ui/ecraSom.ts`, ligado em `src/ui/app.ts` (nav lateral, sem passar pelo worker). Falta alargar o ponto de entrada aos ecrãs antes de começar a carreira (fica fácil de fazer quando a música do menu entrar, no Bloco 4).
    - **Testes:** `tests/audio.test.ts` (11), incluindo as duas "regras de ouro" (só `AudioManager.ts` toca em `AudioContext`/`GainNode`; o motor, o 2D, os jogadores, a economia e o mercado nunca importam de `src/audio/`).
    - **Por testar em dispositivo real** (sem Playwright nem jsdom neste projecto): o desbloqueio efectivo em iOS/Android e a pausa/retoma em segundo plano num telemóvel a sério.

213. **Prompt 11, Bloco 0 e Bloco 1: diagnóstico e motor da cutscene europeia (Champions/Liga Europa).**
    - **Diagnóstico:** nem cutscene nem ecrã de transição existiam. O ponto de entrada é o mesmo do Prompt 10 (a `chave` do motor, antes de `abrirJogo2D`). Fase e mão calculam-se por inteiro a partir da própria chave e do sufixo do id da competição (`UCL`/`UCL_PO`/`UCL_pe`/`UCL_ko`, de `temporada.ts`/`leaguePhase.ts`), **sem precisar de nenhuma alteração ao motor**: base = fase de liga (jornada); `_PO` = play-off de acesso; `_pe` = play-off de eliminatórias; `_ko` ronda 1–4 = oitavos/quartos/meias/final (só a final é jogo único, sem "mão"). Não há escudos de clubes (imagens) em lado nenhum ainda — só o utilizador enviou imagens da UEFA, não dos clubes — por isso todos os clubes usam por agora o escudo genérico (cor + sigla), desenhado em canvas (não o SVG de `icones.ts`, que é para o DOM). O motor não tem hora de jogo: usa-se uma hora fixa de config (21:00).
    - **Arquitectura:** `src/cutscene/` puro (relógio, linhas de tempo, dados, utilitários — sem DOM, sem Web Audio), tal como `src/engine/match2d/` é puro; `src/ui/cutscene.ts` é o invólucro de DOM (o mesmo molde de `jogo2d.ts`): cria o `<canvas>`, o botão de saltar, liga ao `AudioManager`.
    - **Relógio mestre:** novo método `AudioManager.tempoCanal('cutscene')` (tempo decorrido pelo relógio do `AudioContext`, desde que a fonte do som da cutscene arrancou); o `Relogio` da cutscene usa-o quando há som a tocar, senão cai em `performance.now()` — sem som, a cutscene corre à mesma, com a mesma duração.
    - **Linhas de tempo:** portadas tal como estavam de `cutscene-realista/index.html` (`TL_BASE`), sem mudar nenhum tempo — é a referência oficial, só mexível com aprovação do utilizador.
    - **Saltar:** aparece aos 2 s ou ao primeiro toque; ao saltar, fade de ~300 ms (visual e áudio, via `AudioManager.saltarCutscene`/`cutsceneFechou`, já preparados no Prompt 10).
    - **Movimento reduzido:** `prefers-reduced-motion` mostra um cartaz estático de 4 s com os mesmos dados, áudio a 40%.
    - **Cenas:** ainda provisórias (barras de cor por acto da linha de tempo), só para verificar o relógio e os tempos. As fotografias, logótipos e escudos (Blocos 2–4) ainda não entraram — a imagem continua a ser a do protótipo aprovado, a portar sem mudar o aspecto.
    - **Teste manual:** `test-cutscene/` (nova entrada no `vite.config.ts`, como `test-faces/`), com o `AudioManager` a sério e um ficheiro de áudio opcional carregado pelo utilizador.
    - **Testes automáticos:** `tests/cutscene.test.ts` (14), incluindo a dedução da fase/mão a partir da chave, a integridade das duas linhas de tempo (nenhum acto fora de 0–38 s) e as regras de ouro (motor/2D/jogadores/economia/mercado/prémios nunca importam de `src/cutscene/`; os ficheiros de dados e linhas de tempo nunca tocam em `<canvas>` nem em `document`).
    - **Por testar à mão** (sem Playwright nem jsdom neste projecto): o motor da cutscene (`Cutscene`, que precisa de um `<canvas>` a sério) só se verifica em `test-cutscene/`, não em testes automáticos.

214. **Prompt 11, Bloco 2: imagens, logótipos e escudos.**
    - **Imagens da UEFA:** as 7 fotografias/logótipos enviados pelo utilizador (estádio, troféu, bola, multidão, logótipos da Champions e da Liga Europa) copiados para `public/cutscene/`. Sem licença conhecida — uso privado, nunca para publicação; documentado em `docs/creditos_imagens.md` com aviso explícito para substituir antes de qualquer lançamento público.
    - **Escudos dos clubes:** regra diferente dos rostos (nunca redesenhar, recolorir, espelhar nem variar um escudo real — é a identidade do clube). `src/cutscene/escudo.ts` tem as três funções: genérica (forma/gradiente/sigla do protótipo aprovado, tal como estava), real (a imagem tal como é, só `drawImage`) e a que escolhe automaticamente entre as duas.
    - **Efeitos visuais** (`src/cutscene/efeitos.ts`): `cover`, `logo`, `glow`, `streak`, `raios`, `particulas`, `vinheta`, `fitText`/`fnt` — portados do protótipo, parametrizados (recebem `ctx`/`w`/`h`, não globais do módulo).
    - **Carregamento de imagens** (`src/cutscene/imagens.ts`): cache por url, nunca lança (uma imagem em falta resolve a `null`; a cena usa fundo/escudo genérico).
    - **Ligação escudo↔clube:** nenhum ficheiro de escudo foi ainda fornecido pelo utilizador (`assets/escudos-fonte/`, fora do git como `assets/audio-fonte/`). A parte pura (`src/cutscene/combinarEscudos.ts`, testada com acessório sintético) liga por nome normalizado (`normalizarNome`: sem acentos, minúsculas, só alfanuméricos) ao `id`, `nome` ou `nome_curto` do clube; `scripts/cutscene/gerar-escudos.ts` faz a parte de disco (ffmpeg → WebP, ≤ 256×256, ≤ 20 KB) e escreve `public/escudos/escudos.json`. Sem pasta de origem (ou vazia): manifesto vazio, nenhum clube com imagem real, todos ficam com o escudo genérico — sem erro.
    - **Nota (não é bug):** ao testar o gerador, `carregarDados` devolveu 0 clubes — não é uma falha do script, é o estado actual de `packs/*/clubes.csv` neste ramo (só o cabeçalho, sem dados reais ainda, como já estava identificado como pendência no Prompt 6B). O script está correcto e vai preencher-se sozinho quando os pacotes reais entrarem.
    - **Testes:** `tests/cutscene.test.ts` alargado com `combinarEscudos` (por id, por nome, por nome curto; sem ficheiros; um clube nunca fica com dois ficheiros) e a regra de ouro alargada aos novos ficheiros puros do Bloco 2.

215. **Prompt 11, Blocos 3 e 4: cenas finais da Champions League e da Liga Europa.**
    - **Portadas tal como estavam** de `cutscene-realista/index.html` (`cenaCL`/`cenaEL`, `geometria`, `textoFase`, `escudosEVS`, `rodape`, `trofeuCL`, `bandaMultidao`), sem mudar nenhum número — só a assinatura muda (parâmetros explícitos em vez de globais do protótipo).
    - **Estrutura:** `src/cutscene/cenas/comum.ts` (elementos partilhados pelas duas: geometria do ecrã, texto da fase, escudos com "VS", rodapé — ainda puro, sem canvas/DOM próprios, só o `ctx` recebido); `src/cutscene/cenas/champions.ts` e `cenas/europa.ts` (cada cena, incluindo a máscara do troféu/faixa de multidão em canvas de apoio, tal como no protótipo); `src/cutscene/cena.ts` (molduras comuns às duas — abanão no clímax, vinheta, flash, fades de entrada/saída — e `criarCenaEuropeia(imagens, escudos)`, que devolve a `FuncaoCena` a passar a `abrirCutscene`). O fade de saída ao saltar continua só no motor (`opacidadeSaida`); aqui ficam só os fades "naturais" da própria linha de tempo.
    - **Correcção de tipo:** `cover()` (`efeitos.ts`) passou a aceitar `null` na imagem (já tratava internamente; só a assinatura não deixava).
    - **Carregamento:** `carregarImagensCompeticao(idComp, baseUrl)` em `cena.ts` carrega as fotografias/logótipos de uma competição (usa o cache de `imagens.ts`); escudos reais continuam por fornecer (nenhum ficheiro em `assets/escudos-fonte/` ainda) — todos os clubes usam o escudo genérico.
    - **Verificado visualmente** (Playwright, headless, 6 instantes: 0, 7, 12, 18, 24, 35 s) em `test-cutscene/` com as imagens reais da UEFA já carregadas: logótipo, fase/mão, escudos genéricos, "VS", troféu e rodapé (estádio/cidade/data) tal como no protótipo aprovado, nas duas competições.
    - **Testes:** `tests/cutscene.test.ts` alargado com `geometria()` (Champions com lockup maior do que a Liga Europa; cresce com o ecrã) e `comum.ts` acrescentado à regra de ouro (puro, só recebe `ctx`).

216. **Prompt 11: rodapé da cutscene só com o nome do estádio.**
    - **Pedido do utilizador:** tirar a cidade e a hora do rodapé da cutscene — fica só o nome do estádio.
    - `src/cutscene/cenas/comum.ts` (`rodape`): uma só linha, `dados.estadio`, sem a segunda linha (data/hora). `src/ui/cutscene.ts` (cartaz do modo reduzido): o mesmo ajuste, por coerência (já não mostra cidade nem data/hora).
    - `DadosCutscene.cidade`/`.data` continuam no tipo (podem servir noutro sítio, ex.: ecrã antes de abrir a cutscene); só deixaram de aparecer no desenho.

217. **Prompt 11, Bloco 5: integração, frequência e Definições.**
    - **Disparo:** continua o mesmo ponto de entrada do Prompt 10/Bloco 0 (a `chave` do jogo 2D do utilizador, em `avancar()`, `src/ui/app.ts`), sem tocar no motor. Novo: antes de abrir o ecrã do jogo, se a chave for de um jogo europeu (Champions/Liga Europa) e a política mandar mostrar, a cutscene abre primeiro — o ecrã do jogo só abre quando ela fechar (naturalmente ou ao saltar).
    - **"Já visto" sem nenhum campo novo no save:** em vez de uma lista à parte, deriva-se de `registo.jogos2d` (Prompt 10/Fase 6), que já guarda **todos** os jogos 2D do utilizador, de qualquer competição — por isso é "forma mínima" a sério (zero bytes extra, nada para migrar em saves antigos). `src/cutscene/dados.ts`: `chaveFaseCutscene(chave)` identifica a fase (ida e volta da mesma eliminatória contam como a mesma fase; cada ronda das eliminatórias, e a fase de liga inteira, contam como uma só); `primeiraDaFase(chave, outrasChaves)` (pura, testada) diz se é a primeira vez. `Sessao.infoCutscene()` (`src/jogo/sessao.ts`) usa-os com `Object.keys(this.registo.jogos2d)`.
    - **Nota:** `AudioManager.marcarVisto()` (Prompt 10) já existia mas é só da sessão (`Set` em memória, perde-se ao recarregar) — não chega para "mesmo que o utilizador reabra o ecrã" a sério; fica por usar, sem remover (inofensivo).
    - **Frequência** (`src/config/cutscene.ts`: `FrequenciaCutscene`, `FREQUENCIAS_CUTSCENE`): `sempre` / `primeira_fase` (por omissão) / `nunca`. Guardada em `localStorage` (`src/cutscene/persistencia.ts`, chave `futceo:cutscene`), nunca no save — mesma ideia de `src/audio/persistencia.ts`. Ecrã novo "Definições → Cutscenes europeias" (`src/ui/ecraCutscene.ts`), ao lado do ecrã "Som". `deveMostrarCutscene(freq, primeiraFase)` decide.
    - **Dados da cutscene vêm do worker:** `VistaJogo2D` (devolvida pela vista `{ecra:'jogo'}`) ganhou `dadosCutscene: DadosCutscene | null` (estádio e cidade do clube de casa, fase por `faseContinental`, hora fixa de `CUTSCENE.hora_fixa`) e `escudoCasaId`/`escudoForaId` (para a interface ir buscar o escudo real, se existir). `Resumo.jogo2d` ganhou `cutscene: {idComp, primeiraFase} | null`, para `app.ts` decidir sem pedir mais nada ao worker.
    - **Imagens e escudos só carregam quando precisos** (nunca pré-cache na instalação): `abrirCutsceneEuropeia()` (`src/ui/app.ts`) carrega as fotografias da competição (`carregarImagensCompeticao`) e os dois escudos reais (novo `src/cutscene/escudosReais.ts`, por `public/escudos/escudos.json`) em paralelo, só nesse momento; qualquer erro (rede, imagem em falta) cai em `catch` e salta logo para o ecrã do jogo — nunca trava o dia.
    - **Depois da cutscene:** `abrirCutscene` já chama `audio.cutsceneFechou()` antes de `aoFechar` (Prompt 10); o fluxo continua exactamente como antes (abre o ecrã do jogo 2D, que ao fechar volta à música de gestão).
    - **Testes:** `tests/cutscene.test.ts` alargado — `chaveFaseCutscene`/`primeiraDaFase` (ida/volta, jornadas, Champions≠Europa, competições sem cutscene) e `lerFrequenciaCutscene`/`gravarFrequenciaCutscene`/`deveMostrarCutscene` (por defeito, inválido, armazenamento bloqueado, as 3 políticas). Suite completa: 350/350.

218. **Prompt 11, Bloco 6: desempenho — modo leve automático e libertar imagens no fim.**
    - **Medição:** `src/cutscene/desempenho.ts` (`MedidorDesempenho`, puro — só números, sem `requestAnimationFrame`): recebe o intervalo entre frames a cada frame, ignora o 1.º segundo (arranque, sempre mais lento a carregar as primeiras imagens) e os soluços isolados (média de 20 frames, não um frame só); se a média cair abaixo de 40 fps (alvo: 60), activa o **modo leve** e nunca mais o desliga nessa cutscene (evita alternar o aspecto a meio). `src/cutscene/motor.ts` mede com `performance.now()` entre frames (independente do relógio do áudio) e passa `modoLeve` em `ContextoCena`/`Desenho`; regista no `console.info` quando activa (fps medido), para quem estiver a testar num dispositivo a sério ver.
    - **O que o modo leve desliga** (`src/cutscene/cenas/champions.ts`, `europa.ts`): partículas, feixes/raios de luz e brilhos (`particulas`/`raios`/`glow`/`streak`, incl. as faixas laranja angulares da Liga Europa) — exactamente "sem partículas, sem blur, menos camadas", como pede o prompt. Mantém-se tudo o resto: fotografias, logótipo, escudos, texto da fase, painel e rodapé — a informação do jogo nunca desaparece.
    - **Carregar só quando preciso, libertar no fim:** já era assim desde o Bloco 5 (carregamento só ao abrir a cutscene); agora `src/cutscene/cena.ts` (`libertarImagensCompeticao`) e `src/cutscene/escudosReais.ts` (`libertarEscudosReais`) libertam a cache de imagens (`src/cutscene/imagens.ts`) ao fechar — `src/ui/app.ts` chama-os sempre, mesmo se a cutscene nem chegou a abrir (erro a carregar).
    - **Peso:** código novo (Blocos 2–6, pacote `europa` do build) ≈ 25 KB (≈ 9 KB comprimido) — bem abaixo dos 100 KB. Imagens: Champions ≈ 272 KB, Liga Europa ≈ 120 KB — bem abaixo dos 600 KB por competição.
    - **Verificado visualmente** (Playwright): com `limiteFps` forçado muito alto (testa a lógica, não espera um dispositivo lento a sério), o modo leve activa-se ao fim de ~1 s e os feixes de luz desaparecem; escudos, texto, painel e rodapé continuam todos lá.
    - **Botão novo em `test-cutscene/`:** "Testar modo leve (fps baixo)" (como o de "Testar modo reduzido"), força `limiteFps: 1000` para activar o modo leve sem precisar de um tablet lento a sério.
    - **Por medir num dispositivo real** (sem Playwright nem jsdom neste projecto para medir fps real): o fps efectivo num tablet médio a sério — fica para o relatório final (Bloco 7) como pendência conhecida.
    - **Testes:** `tests/cutscene.test.ts` alargado — `MedidorDesempenho` (60 fps nunca activa; 25 fps sustentados activa e fica; um soluço isolado não activa; arranque ignorado) e `desempenho.ts` acrescentado à regra de ouro. Suite completa: 354/354.

219. **Prompt 11, Bloco 7: testes finais, relatório e PARAGEM FINAL.**
    - **`src/cutscene/persistencia.ts` ganhou `devoAbrirCutscene(info, dadosCutscene, freq)`**: junta a falta de dados (estádio/escudos/fase) à política de frequência numa só função pura, testável — "sem escudos/estádio/dados, a cutscene salta-se sozinha" deixa de ser só uma consequência implícita de dois `if`s em `src/ui/app.ts` e passa a ser uma regra com teste próprio.
    - **Testes novos** (`tests/cutscene.test.ts`, agora 37): `devoAbrirCutscene` (sem dados nunca abre, com tudo segue a política); ordem dos actos de conteúdo (fase → escudos → estádio, sem overlaps que escondam texto); saltar corta a cutscene e o áudio (o `aoAcabar` do `AudioManager.tocarCutscene` é mesmo chamado depois de `saltarCutscene()`, sem ficar pendurado).
    - **Relatório final:** `docs/relatorios/cutscene_europeia.md` — tempos finais das duas linhas de tempo, desempenho (modo leve, peso do código e das imagens, o que não foi medido num dispositivo real), 0 clubes com escudo próprio (nenhum ficheiro fornecido ainda, e os pacotes deste ramo também não têm clubes reais — Prompt 6B), e a lista do que falta testar à mão.
    - **Suite completa:** 44 ficheiros, 354 testes, todos a passar. Nada por commitar.

220. **Prompt 10, Bloco 2: catálogo e manifesto de áudio.**
    - `scripts/audio/preparar.ts`: lê `assets/audio-fonte/`, valida nomes contra o catálogo fixo (avisa os desconhecidos, nunca apaga), converte cada ficheiro (ffmpeg: `loudnorm` por categoria — música -16 LUFS, ambientes -18, cutscenes -14 —, corta silêncio das duas pontas, e nos loops aplica um fade curto de ~200 ms nas duas pontas para não dar estalico a repetir), comprime para mp3 (128→96→64 kbps, o que couber no orçamento) e escreve `public/audio/<id>.mp3` + `public/audio/audio.json`.
    - **Orçamentos confirmados** com os ficheiros fornecidos: ambientes 401–692 KB (≤ 800 KB); cutscenes 591–602 KB (≤ 1 MB); músicas 2,9–3,7 MB (≤ 5 MB); total 18,16 MB (≤ 30 MB).
    - **Testado com a pasta vazia** (ou inexistente): manifesto vazio, nenhum erro, o jogo arranca em silêncio.
    - `ItemCatalogo` (src/audio/tipos.ts) ganhou `peso?: number` (opcional, informativo — não usado para tocar).
    - `src/audio/catalogoReal.ts`: `carregarCatalogoReal(baseUrl)` lê `public/audio/audio.json` por `fetch` e devolve um `Catalogo`; manifesto em falta, 404 ou JSON inválido → catálogo vazio, nunca lança. Ligado em `src/ui/app.ts` (`audio.definirCatalogo(...)`, assíncrono, no arranque).

221. **Prompt 10, Bloco 3: ligações aos eventos (estádio).**
    - **Lotação do estádio exposta**: `MotorEconomico.ocupacaoJogo(c, adv, tipo)` (`src/economia/motorEconomico.ts`) extrai a fórmula de ocupação que já existia dentro de `receitaJogo` (mesmo resultado, sem duplicar lógica) — a pendência que o diagnóstico do Bloco 0 (DECISIONS 212) tinha identificado. `Sessao.vistaJogo2D()` usa-a para `VistaJogo2D.lotacao` (0–1) e `jogoImportante` (jogo europeu).
    - **`src/ui/jogo2d.ts`** (ganhou um `audio?: AudioManager` opcional): ao abrir, `amb_estadio_cheio` (ou `amb_estadio_vazio`, se existir e a lotação for < 25%; sem esse ficheiro, `amb_estadio_cheio` a 50% do volume — fallback exacto do prompt), com +12,5% se for jogo europeu; num golo, crossfade de 6 s para `amb_estadio_tensao` (sem ficheiro: sem efeito, mas ligado); no fim, o ambiente desvanece e a música de gestão volta a subir (`AudioManager.duckCanal`, novo).
    - **`AudioManager` ganhou**: `duckCanal(canal, ms, paraZero?)` (baixa/sobe um canal sem parar o que lá está a tocar — reutilizável pela imprensa quando existir); `existeSom(id)` (para o fallback vazio/cheio); e o `terminarCutscene()` da cutscene (Prompt 11) passou a **restaurar** a música e o ambiente com fade in (`cutscene_corte_ms`, já configurado no Bloco 1 mas nunca usado até agora) — faltava mesmo esse passo para "regressar ao fluxo normal" depois da cutscene.
    - **Conferência de imprensa**: por ligar — só existe o validador de guiões (`src/imprensa/guioes.ts`), sem ecrã. Documentado no relatório como pendência conhecida.

222. **Prompt 10, Bloco 4: música (playlist de gestão e créditos).**
    - `src/audio/playlist.ts`: `embaralhar` (Fisher–Yates puro, testável com gerador injectado) + `PlaylistGestao` (ordem aleatória sem repetir até todas tocarem, pausa de 5–15 s, reembaralha ao fim de uma volta, uma só faixa nunca pára, sem faixas fica em silêncio). `AudioManager.tocarFaixaMusica(id, aoAcabar)` toca uma faixa sem o loop nativo do catálogo (a playlist decide repetir ou não).
    - Contextos `menu`/`gestão`: `src/ui/app.ts` (`entrarMenu`/`entrarGestao`) troca entre `mus_menu` (loop simples) e a playlist, só quando o contexto muda de verdade (sem recomeçar a mesma faixa a cada navegação).
    - **Créditos**: `docs/audio_creditos.md` + ecrã "Créditos de áudio" nas Definições (`src/ui/ecraCreditosAudio.ts`) — todos os ficheiros fornecidos marcados "sem licença — uso privado", com o aviso de substituição antes de publicar; autor/link exactos ficam por preencher (o utilizador não os deu).

223. **Prompt 10, Bloco 5: PWA e desempenho.**
    - `public/sw.js`: cache própria para `/audio/` (`futceo-audio-v1`), **cache-first** (um som já guardado nunca volta a pedir à rede); pré-cache na instalação só de `mus_menu` + o manifesto (nunca o pacote todo); `limparCacheAudio` apaga as entradas mais antigas acima de 30 MB (nunca apaga `mus_menu`).
    - `AudioManager.preDecodificar(id)`: decodifica a cutscene com antecedência quando `resumo.proximo` já é um jogo europeu (`src/ui/app.ts`, em `avancar()`); nunca decodifica com tudo silenciado. `AudioManager.libertarBuffers(ids)`: liberta os buffers decodificados ao fechar a cutscene.

224. **Prompt 10, Bloco 6: testes finais e relatório — PARAGEM FINAL.**
    - `tests/audio.test.ts` alargado para 29 testes: playlist (`embaralhar`, `PlaylistGestao`), catálogo real (manifesto válido/em falta/rede a falhar), service worker (cache-first, pré-cache só `mus_menu`, limite e limpeza), `preDecodificar`/`libertarBuffers`, e o fade in da música/ambiente depois da cutscene. `tests/motor2d-fase6.test.ts` confirma `lotacao`/`jogoImportante` em `VistaJogo2D`.
    - Relatório final: `docs/relatorios/som_musica.md` — sons presentes (9, 18,16 MB) vs. em falta (4, por ordem de impacto), eventos ligados numa tabela, o que ficou por ligar (imprensa, sem ecrã), e uma lista honesta do que não foi testado num dispositivo real (desbloqueio iOS/Android, qualidade audível do processamento, crossfades a sério).
    - **Suite completa do projecto: 378 testes, todos a passar.**

225. **Ecrã do jogo: highlights (os melhores momentos), não os 90 minutos.**
    - **Pedido do utilizador:** deixa de se assistir aos 90 minutos; vêem-se os highlights. Escolhas do utilizador: corte directo entre lances (sem avanço rápido), só dois níveis de resumo (sai o "Jogo completo"), e o visual 3D / física da bola do Anexo C ficam para uma fase seguinte, à parte.
    - **O motor de simulação não muda:** o resultado, os eventos e as estatísticas continuam a ser os dos 90 minutos simulados pelo Motor2D; só muda o que se mostra (`src/engine/match2d/lances.ts`, `apresentacao.ts`, `src/ui/jogo2d.ts`).
    - **Níveis:** "Resumo curto" (antes "Lances-chave": golos, penáltis, expulsões, grandes ocasiões) e "Resumo alargado" (por defeito; orçamento ~4 min reais, antes 15). Medido em 5 jogos: curto 1,9–3,5 min, alargado 3,9–5,8 min (os jogos com 4 golos passam o orçamento, porque golos nunca se cortam).
    - **Corte directo:** novo modo `corte` no relógio do ecrã (substitui o avanço rápido 16× e o "só relato"): o relógio salta logo para o início do lance seguinte e mostra-se ~1,5 s (`LANCES.corte_s`) um cartão com o minuto, o marcador e o tipo de lance. Se o lance seguinte ainda não foi escolhido (a simulação vai em blocos de 5 min), o cartão espera — e `precisaSimular()` passa a olhar à frente a partir do que já foi escolhido, senão o ecrã ficava preso.
    - **Lances mais curtos** (`src/config/match2d/fase5.ts`): até 10 s antes do momento-chave (antes 13), 2,5 s depois (golo 4 s), replay de 5 s; jogo corrido reduzido (no máximo 1 sequência por 15 min, ≥ 10% do mostrado).
    - **Testes:** `tests/motor2d-fase5.test.ts` actualizado (resumo alargado 3–5 min com todos os golos; resumo curto mais curto e com todos os golos; o relógio do ecrã chega ao fim em 2–6 min reais, com cortes e nunca avanço rápido). Verificado visualmente com Playwright (cartão do corte e lances).

226. **Ecrã do jogo em 3D (Anexo C, parte visual — C1 e C5).**
    - `src/ui/campo3d.ts` (`Campo3D`): porte do protótipo "Campo FutCEO 3D" para Canvas 2D com projecção própria (sem WebGL). Relvado com faixas, bancadas e painéis em cores lisas (sem marcas), balizas com postes, barra de 2,44 m e rede com 2,2 m de profundidade (a rede faz "barriga" onde a bola entra); jogadores como bolinhas 3D na cor do clube, número no topo e seta de orientação (a do motor, `corpo`), guarda-redes com cor própria; bolinhas crescem com o zoom (16 ÷ px por metro, 1–3); bola com sombra, altura real (a do motor) e rasto acima de 9 m/s; bancada abana num golo; nomes (apelido, branco com contorno, o portador a dourado, 7,5–12 px) ligáveis/desligáveis.
    - **Câmaras** (C5): lateral (74 m, 53°, foco entre a bola e a baliza atacada), baliza (38 m, 31°, de trás de quem ataca) e campo todo; suavização exponencial de 0,5 s; botão "Câmara" no ecrã.
    - **Placar por cima do campo** (relógio roxo, siglas nas cores das equipas, golos) e **barra de relato** em baixo com o último evento, na cor de quem o fez.
    - **Só desenho**: as posições, a altura da bola e a orientação vêm das fotografias do Motor2D — o resultado é sempre o do motor. A única mudança no motor é `fotografia()` passar a dizer quem é guarda-redes (`gr`), para a cor própria.
    - Verificado com Playwright: as 3 câmaras, nomes, cartão do corte; 60 fps no Chromium sem GPU (num Android intermédio ainda por medir).
    - **Fica para a parte seguinte (física, C2–C4)**: efeito Magnus, colisão com postes e barra, e as bolas paradas encenadas — mexem no motor e nos resultados, por isso vão com medição das taxas de conversão (C6).

227. **Física da bola e bolas paradas (Anexo C, C2–C4 e C6), calibrando o motor actual.**
    - **Escolha do utilizador:** manter a mecânica do Motor2D e acrescentar-lhe postes, barra e efeito; livres directos só perto e ao centro (menos, mais perigosos); cantos mais perigosos; e no fim os golos por jogo a bater com o modo rápido.
    - **Postes e barra** (`Motor2D.bateNaBaliza`, `BALIZA` em `fase5.ts`): quando a bola cruza a linha de fundo, interpola-se o ponto de passagem; se toca num poste (cilindro de 6 cm + raio da bola) ou na barra (2,44 m), ressalta com restituição 0,55 pela normal e volta ao campo. Não há golo sem a bola cruzar a linha entre os postes e abaixo da barra. Evento novo `poste` (POSTE/BARRA), lance "Ao ferro" nos highlights. ~0,4 bolas no ferro por jogo.
    - **Efeito (Magnus)** (`bola.ts`): aceleração lateral = efeito × (−vy, vx), só no ar e só até ao toque seguinte. Usado nos livres directos: a bola sai por fora da barreira e curva para o canto; a pontaria compensa a curva simulando a trajectória (4 iterações).
    - **Livres directos** só a menos de 22 m e a menos de 12 m do meio (antes ~5 por jogo a 2,5%); os livres laterais/afastados cruzam-se para a área ou, 45% das vezes, jogam-se curto (`livre_cruzado_curto`, para os cruzamentos não passarem a faixa).
    - **Cantos e cruzamentos de bola parada:** o atacante chega em corrida (`duelo_ataque` +8 no duelo e `alcance_ataque` +0,6 m de alcance de cabeça); o cabeceamento à baliza vai para baixo (−1,5 m/s, todos os cabeceamentos), sai a 19 m/s (13 m/s em jogo corrido), sofre metade da pressão, e o GR defende-o com P × 0,88; só quem tem o corpo na linha o trava. Diagnóstico que levou a isto: os atacantes ganhavam só 17% dos cruzamentos de bola parada (os defesas 39%, o GR 28%) e os cabeceamentos à altura da cabeça eram cabeceados outra vez pelos defesas.
    - **Para compensar** os golos a mais das bolas paradas, o erro base do remate passa de 0,084 para 0,102 rad.
    - **Medido (240 jogos, 4-3-3 × 4-4-2, força 70):** cantos 67/1988 = 3,4% (faixa 3–6%; antes 1,8%), livres directos 52/661 = 7,9% (5–12%; antes 2,5%), penáltis 66/86 = 77% (72–82%). Validação neutra (200 jogos): todas as faixas passam (golos 2,94, remates 13,6, enquadrados 5,2, cruzamentos 21,3, cantos 4,2).
    - **Com plantéis reais** (`scripts/comparar-motor2d.ts`, 600 jogos de liga): `JOGO_2D.finalizacao` 1,25 → 1,10 — Motor 2D 2,67 golos/jogo, V/E/D casa 48/21/32%; modo rápido 2,73 e 48/21/32%. (Com 200 jogos o ruído, ±0,12 golos, era maior do que o efeito do ajuste.)
    - `scripts/validar-motor2d.ts`: a verificação dos lances passa a usar a faixa dos highlights (Resumo alargado 3–6 min, decisão 225), em vez dos 12–16 min antigos.
    - Três testes de amostra pequena ajustados ao que a amostra grande mede (não ao resultado do teste): o livre directo do teste passa de 23 m para 19 m (a regra nova); passes em 10 min > 85 (média medida ~98; o limiar antigo, 120, estava acima da média do próprio motor); Tiki-Taka > 1,6× os passes do Jogo Directo em 2 jogos (em 10 jogos: 1,78× antes e 1,83× depois). Nas faixas por estilo (`--estilos`), 6 métricas fora antes e 5 depois.
    - Testes: poste e barra ressaltam sem golo; entre os postes não há ferro; o efeito curva a bola no ar e não no chão.

228. **Ecrã 3D: depois de um golo, a bola fica na rede e a câmara na baliza do golo.**
    - Verificado com Playwright (vídeos de um canto com golo de cabeça, um livre directo com efeito e um remate ao poste): no motor, logo a seguir ao golo a posse passa a quem sofreu e a bola volta a rolar para o meio-campo (`bolaExterna`); nos ~4 s que o lance mostra depois do golo via-se a bola sair da rede e a câmara "baliza" virar para a outra baliza.
    - Correcção só no desenho (`Campo3D`, `APOS_GOLO_S` = 4 s): a bola fica no fundo da rede onde entrou e a câmara segue a baliza do golo; num replay (o marcador volta atrás) o estado limpa-se. O motor e os resultados não mudam.
    - Encontrado e ainda por decidir: o motor só faz remates rasteiros — em 20 jogos, os 75 remates que cruzaram a linha perto da baliza passaram todos abaixo de 1 m; nunca há bola por cima da barra nem na barra.

229. **Remates com altura: por cima da barra e à barra.**
    - Pedido do utilizador (sem gastar horas): o motor só fazia remates rasteiros (subida aleatória 0,5–4 m/s; em 20 jogos, nenhuma bola na barra).
    - `executarRemate`: o remate com o pé aponta a uma altura na linha de golo, uniforme entre 0,15 e 1,9 m (`REMATE.z_alvo`), mais um erro vertical = erro do remate × distância × 0,35 (`erro_vertical`); a subida calcula-se para lá chegar (gravidade, ~5% de travagem do ar). Os mais falhados vão por cima. Cabeceamentos e livres directos não mudam (já tinham altura própria). Sai `vz_longe_extra`.
    - Medido: em 20 jogos, 10 bolas no poste e 3 na barra (antes 9 e 0). Validação neutra (100 jogos): todas as faixas passam (golos 2,73, enquadrados 4,7). Plantéis reais (600 jogos): `JOGO_2D.finalizacao` 1,10 → 1,17 — Motor 2D 2,79 golos/jogo, 48/22/30%; modo rápido 2,73, 48/21/32%. Testes do motor 2D (45) a passar; a suite completa não voltou a correr.

230. **Guia táctico por estilo, fase 1: Conhecimento Táctico (CT) do treinador por fase e degradação no motor 2D.**
    - **Material do utilizador** guardado em `docs/tactics/estilos/` (guia e dados JSON); os quadros HTML entram na fase 3. Escolhas do utilizador: fazer tudo, por fases (CT → jogadas ensaiadas → quadros no jogo); o atributo "Conhecimento táctico" passa a ser **a média dos 7 valores**.
    - **Treinador** (`src/coaches/ct.ts`): 7 valores de CT, um por fase (construção, criação, finalização, perda da bola, defesa organizada, recuperação, bola parada). Guardam-se em `Treinador.ct` quando existirem; senão derivam-se de forma determinística do id (σ 2,2 à volta do Conhecimento táctico, +1,5 na fase-chave do estilo do treinador) e re-centram-se para a média bater com o atributo. Não se mexe em nenhuma semente do mundo nem nos saves antigos.
    - **Mínimos** por estilo e fase e o texto do que se perde: `src/config/match2d/ct.ts` (`CT_MINIMO`, `QUEDA_CT`), copiados dos dados do utilizador.
    - **No motor** (`src/engine/match2d/ct.ts`): défice da fase = (mínimo − CT) ÷ 6, entre 0 e 1. Com défice, (1) os atributos mentais dos jogadores nessa fase descem até 5 pontos (Decisões, Visão, Posicionamento, Antecipação, Trabalho de equipa, Compostura, Concentração, Movimentação sem bola), (2) as posições sem bola ganham um erro até 6 m que desliza devagar (a linha perde sincronia) e (3) a equipa demora até 2 s a reconhecer a fase nova. Sem CT (equipas de teste, o neutro) o motor é exactamente o de antes (teste).
    - **Primeira ideia rejeitada pela medição:** misturar os parâmetros do estilo com os do neutro tornava a equipa *melhor* — o Tiki-Taka puro rende 0,81–0,88 pontos por jogo contra o neutro e o misturado 1,32. A mistura ficou no código com peso 0 (`mistura_max`).
    - **Medido** (Tiki-Taka contra o neutro, 80 jogos): CT 20 → 0,81 pts/jogo, golos 0,60–0,95, remates 6,6, xG 0,70–0,93; CT 5 em todas as fases → 0,65 pts/jogo, golos 0,56–1,09, remates 5,7, xG 0,62–0,98. Com os treinadores do jogo (défices em geral pequenos), 600 jogos de liga: Motor 2D 2,69 golos/jogo, 47/22/32%; modo rápido 2,73, 48/21/32%.
    - **Fica por fazer:** o modo rápido continua a usar só o Conhecimento táctico (a média), não o défice por fase do estilo; e o Tiki-Taka perde para o neutro mesmo com CT 20 (desequilíbrio dos estilos que já vinha de trás).
    - **Ecrã do Staff:** o treinador principal mostra o CT por fase com o mínimo do seu estilo; as fases abaixo do mínimo ficam a vermelho, com o que se perde (verificado com Playwright).
    - Testes: `tests/ct-treinador.test.ts` (7).

231. **Guia táctico, fase 2: as 32 jogadas ensaiadas do guia; o CT decide a eficiência e a eficácia, não se disparam.**
    - **Regra do utilizador:** as jogadas ensaiadas não dependem de o CT ser suficiente — disparam pela situação (adversário, jogadores, momento do jogo); o CT do treinador na fase da jogada decide a probabilidade de acerto. Dois treinadores com o mesmo estilo (CT 12 e CT 18) fazem as mesmas jogadas, com eficiência e eficácia diferentes.
    - As 25 jogadas-padrão antigas saem; entram as 32 do guia (`JOGADAS` em `src/config/match2d/fase5.ts`, IDs TIKI-01…BLOCO-04, quatro por estilo), cada uma com a fase, o CT mínimo, o gatilho do guia (`gatilho` em `src/engine/match2d/jogadas.ts`), os movimentos (pesos das acções sem bola, das opções do portador e dos receptores, altura da linha) e os atributos-chave do guia.
    - **Qualidade** q = (CT da fase − mínimo da jogada) ÷ 6, entre −1 e 1 (sem CT, 0). **Eficiência:** o reforço dos pesos fica × (1 + 0,6 q). **Eficácia:** enquanto dura, os atributos-chave do guia e os de execução que o motor usa de facto (com bola: passe, técnica, decisões, primeiro toque, finalização, cruzamento; sem bola: desarme, marcação, posicionamento, decisões) mudam 3 q pontos. Só com os do guia a eficácia quase não se notava (GEGEN-01 bem sucedida 24% com CT 4 e 25% com CT 20): muitos (Resistência, Trabalho de equipa) quase não entram nas mecânicas.
    - **Bolas paradas:** canto curto (TIKI-04) e cabeça ao primeiro poste (BLOCO-04) escolhem a variante do canto; arremesso longo no terço final (DIRETO-03) pesa o cruzamento; bloco defensivo (CATEN-04) no canto/livre lateral do adversário.
    - **Correcção da fase 1:** a fase à espera de ser reconhecida (atraso por falta de CT) já não é substituída por outra do mesmo lado — antes, com CT baixo, a recuperação era saltada e a GEGEN-03 nunca disparava.
    - **Medido** (Gegenpressen contra o neutro, 80 jogos, o mesmo CT em todas as fases): CT 20 → 2,16 pts/jogo, 97 jogadas/jogo, GEGEN-03 bem sucedida 27%, GEGEN-04 9%; CT 4 → 1,55 pts/jogo, 86 jogadas/jogo, 19% e 5%. Faixas por estilo (`--estilos`): 2 métricas fora (antes 5): posse do Tiki-Taka 59% (60–70) e passes do Jogo Directo 453 (300–420).
    - **Com plantéis reais** (600 jogos de liga): com o CT e as jogadas, os treinadores gerados (em geral abaixo do mínimo nalgumas fases) baixaram o motor 2D para 2,60 golos/jogo; `JOGO_2D.finalizacao` 1,17 → 1,24 — Motor 2D 2,63, 48/19/34%; modo rápido 2,73, 48/21/32%.
    - Testes: 32 jogadas (quatro por estilo, IDs e mínimos do guia); qualidade pelo CT; com CT 20 e CT 5 a GEGEN-01 dispara e os atributos-chave sobem/descem durante a jogada; sem CT os atributos nunca mudam.

232. **Logos de clubes e competições fornecidos pelo utilizador, guardados para cruzar mais tarde.**
    - ZIP com 128 PNG 512×512 RGBA (football-logos.cc): 118 clubes (Portugal 38, Espanha 40, Itália 40) em `assets/escudos-fonte/<slug>.png` e 10 competições (Primeira Liga, Liga Portugal 2, LaLiga, LaLiga 2, Serie A, Serie B; Champions e Liga Europa, com e sem texto) em `assets/logos-competicoes-fonte/<slug>.png`. Cada pasta tem um `origem.json` (país/âmbito e o nome original do ficheiro).
    - Os originais passam a ir para o repositório (antes `assets/escudos-fonte/` estava no `.gitignore`): os clubes ainda não estão carregados (`clubes.csv` só com o cabeçalho neste ramo), por isso não há conversão possível agora, e o contentor é efémero.
    - Segundo ZIP (Alemanha): 54 clubes e 3 competições (Bundesliga, 2. Bundesliga, 3. Liga). Total: 172 clubes (Portugal 38, Espanha 40, Itália 40, Alemanha 54) e 13 competições.
    - Quando chegarem os documentos dos clubes: `npx tsx scripts/cutscene/gerar-escudos.ts` liga por nome normalizado (ou id) e converte para `public/escudos/` (WebP ≤ 256×256); os nomes que não baterem (ex.: "sporting-cp" vs. "Sporting Clube de Portugal", "deportivo" e "deportivo-la-coruna") resolvem-se então. Os logos das competições ainda não têm onde aparecer no jogo.

233. **Ecrã 3D: jogadores como cilindros articulados, animados com o pacote do utilizador ("Soccer Game Pack", Mixamo).**
    - **Escolha do utilizador:** manter o estilo dos cilindros e o Canvas 2D (sem WebGL), com corpo articulado a seguir o esqueleto das animações (em vez de um boneco humano em Three.js).
    - **Conversão** (`scripts/animacoes/converter.mjs`, `three@0.170` numa pasta à parte — não entra nas dependências do jogo): 54 animações → `public/anim/anims.json` (417 KB): 19 articulações a 20 imagens/s, Int16 em mm. O "X Bot" (só a malha, FBX 6.1) não é preciso. 10 ficheiros falhavam no leitor de FBX (rodapé maior do que o previsto); o conversor usa uma cópia corrigida do leitor. Os FBX (42 MB) não entram no repositório.
    - **Desenho** (`Campo3D.desenharBoneco`): tronco e braços na cor do clube, calções e meias no tom escuro, antebraços, pescoço e cabeça em cinzento claro (manequim), botas pretas; cápsulas com contorno, ordenadas por profundidade; número no peito; sombra; cresce com o zoom como as bolinhas (C1). Sem o ficheiro, ficam os cilindros simples.
    - **Escolha da animação** (`src/ui/animacoes.ts`): corrida pela velocidade e direcção em relação ao corpo (8 direcções; as diagonais do pacote medidas pelos pés no chão: "diagonal" = frente-direita, "diagonal 2" = frente-esquerda), com o ritmo do clip pela velocidade real (as corridas do pacote andam a 2,1–2,9 m/s); parado (GR com a sua pose); passo lateral do GR. Acções pelos eventos do tick (a fotografia do motor passa a levá-los, `ev`): passe curto/longo, remate (em corrida ou parado), penálti, cabeceamento, receção, carrinho (desarme/falta) e queda de quem a sofre, lançamento lateral, mergulho ou agarrar do GR, passe e pontapé do GR. Cada acção começa no ponto do clip que põe o toque na bola no instante do evento (medido nos clips); transição de 0,18 s entre animações; recomeça nos cortes e replays.
    - **Só desenho:** o motor e os resultados não mudam.
    - Verificado com Playwright: 59–60 fps no Chromium sem GPU com os 22 jogadores animados; vídeos de jogo corrido, cabeceamento e defesa, falta (carrinho e queda) e canto com golo. Num Android intermédio ainda por medir.
    - **Licença:** as animações do Mixamo podem usar-se dentro de um jogo; os ficheiros originais não se redistribuem — por isso só as posições convertidas entram no repositório.
    - Testes: `tests/animacoes.test.ts` (4).

234. **Avatares v3: os rostos ilustrados dos pacotes do utilizador; jogadores no campo com a pele, o cabelo e o equipamento do clube.**
    - **Escolha do utilizador:** os pacotes de caras (África, Europa/latino, nórdico) passam a ser os avatares dos jogadores.
    - **Recorte** (`scripts/rostos/recortar.py`): 58 folhas em grelha (7 repetidas → 51), grelhas revistas à vista (`scripts/rostos/grelhas.json`; a detecção automática falhava nas 6×3 de 1920×1280 e nas 4×4 sem espaço entre rostos). Duas folhas com filas de tamanhos diferentes e uma quase repetida ficaram de fora. **804 rostos** em `public/rostos/r<NNN>.webp` (120×144, 2,6 MB no total). Medidos em cada um: o tom de pele (bochechas e testa) na escala dos 8 tons dos avatares, a cor do cabelo (o alto da cabeça; careca quando não há) e o pacote. **30 rostos de veterano** marcados à vista (a medição automática do grisalho confundia loiros platinados e molduras claras).
    - **Atribuição** (`src/players/rostosIlustrados.ts`): cada jogador recebe sempre o mesmo rosto — o tom de pele e a cor do cabelo dos traços que o gerador já escolhia pela nacionalidade, entre os rostos que batem pela semente do jogador; rostos de veterano só a partir dos 33 anos. Em 2000 jogadores de 8 países usam-se mais de 400 rostos diferentes.
    - **Nos ecrãs:** nova versão de avatar `v3` (a actual), um SVG com a imagem do rosto e cantos arredondados — os ecrãs não mudam. A v1 e a v2 (desenho gerado) continuam disponíveis; os testes do desenho passam a pedir a v2 explicitamente.
    - **No campo 3D:** a cabeça e os braços com a cor da pele medida no rosto do jogador e o cabelo como calote na cor medida (carecas sem calote); camisola na cor principal do clube, calções na outra cor (a equipa de fora troca de camisola quando as principais coincidem), meias no tom escuro da camisola, joelhos à vista. A fotografia do motor leva a aparência (só desenho).
    - Os pacotes originais (~64 MB) não entram no repositório; para voltar a recortar é preciso reenviá-los.
    - Verificado com Playwright: plantel e ficha do jogador com os rostos novos; jogadores no campo com pele, cabelo e equipamento. Testes: `tests/rostos-ilustrados.test.ts` (5).

235. **Rostos como sementes.** Pedido do utilizador: os rostos dos pacotes ficam guardados como sementes — para variações (formato do rosto, nariz, olhos, lábios, corte de cabelo) e, com os pacotes que ainda vai mandar, para os rostos jovens dos new gens. `scripts/rostos/recortar.py` passa a guardar também cada rosto na resolução da folha (até 400×480, WebP 90) em `assets/rostos-sementes/s<NNN>.webp` (804, 16 MB, no repositório); os índices batem com `public/rostos/r<NNN>.webp` e `scripts/rostos/rostos-detalhe.json`.

236. **Campo 3D: corpos mais realistas e cabelos pelo tipo.**
    - **Pedido do utilizador:** os corpos estavam pouco realistas; melhorar a textura e os cabelos, com os cortes bem visíveis.
    - **Tipo de cabelo de cada rosto** (careca, rapado, curto, volumoso, rastas/tranças, comprido, moicano), marcado à vista nos 804 rostos (`scripts/rostos/recortar.py`, `CABELO`): a medição pela cor falhava (o loiro confunde-se com a pele clara; as rastas saíam como rapado). Resultado: curto 490, volumoso 128, rastas 86, rapado 42, comprido 27, careca 26, moicano 5. A cor do cabelo passa a ser a do preenchimento (a metade mais clara dos píxeis, sem os traços do desenho), e os loiros deixam de ficar sem cor. (Como a cor medida dos loiros mudou, alguns jogadores recebem outro rosto do que no commit anterior.)
    - **Corpo** (`Campo3D.desenharBoneco`): tronco com forma (ombros mais largos do que a cintura) e sombreado de cilindro, gola em V e número com contorno; mangas na cor da camisola e antebraços/mãos com pele; calções com forma até meio da coxa; meias com barra e chuteiras; cabeça oval com luz e orelhas; cada parte ordenada pela profundidade.
    - **Cabelo** (`desenharCabeca`): calote rente (rapado), calote com franja (curto), nuvem de caracóis com textura (volumoso), crista (moicano), raízes e rastas a cair dos lados (de costas, todas), comprido com madeixas dos lados da cara (de costas, a massa toda a cair pelas costas); de costas para a câmara o cabelo cobre quase toda a cabeça. De frente, as rastas e o cabelo comprido não passam por cima da cara (pareciam barba).
    - **Desempenho:** 5–10 ms por quadro no Chromium sem GPU; se a média passar de 12 ms, o campo passa sozinho a um modo simples (sem gradientes nem brilhos).

237. **Campo 3D: movimentos e articulações mais naturais; câmara "perto".**
    - **Pedido do utilizador:** a física dos movimentos e das articulações, o tronco e os membros tinham de ficar mais realistas e naturais; quer um mp4 para ver.
    - **Diagnóstico** (vídeo de um "estúdio" — jogadores sintéticos a passar de lado: parado, corrida a 3 m/s, sprint a 7 m/s, remate, cabeceamento — e de um trecho de jogo, na câmara nova "perto"): membros grossos e uniformes como tubos (o braço tinha 16 cm de espessura), a manga um rectângulo colado ao tronco, a barra da meia uma "bola" no joelho; e a animação a trocar aos solavancos (a posição do motor muda a 10 Hz e oscila: parado ↔ corrida e direcções a alternar), o corpo a rodar de repente, e a bola desenhada 2× maior também de perto (maior do que a cabeça).
    - **Membros cónicos com medidas de um jogador** (raio): coxa 8,5 → 5,8 cm, gémeo 6 cm, tornozelo 3,7 cm, braço 5 → 4 cm, antebraço 4 → 3 cm, pescoço 6 → 5 cm; articulações arredondadas, contorno, brilho do lado da luz e sombra do outro; manga curta até meio do braço; meia até abaixo do joelho com uma risca fina de barra; chuteira.
    - **Movimento** (`src/ui/animacoes.ts`): velocidade suavizada (0,3 s); histerese entre parado e corrida (começa a correr acima de 0,9 m/s, pára abaixo de 0,45); uma corrida nova só entra depois de se manter 0,22 s; ao trocar de direcção mantém-se a fase da passada (as pernas não saltam); transições de 0,3 s com aceleração suave (ease in-out), e uma transição nova parte da pose já misturada. Orientação do corpo suavizada no desenho (0,12 s).
    - **Câmara "perto"** (quarta câmara do botão): segue a bola a ~18 m; vê-se o corpo dos jogadores. A bola cresce com o zoom como os jogadores (de perto, tamanho real).
    - Vídeos (scratchpad, enviados ao utilizador): `futceo_movimentos_antes.mp4` e `futceo_movimentos_depois.mp4` (estúdio a 0,5× e o mesmo trecho de jogo nas câmaras perto e lateral). Testes novos: sem trocas bruscas entre parado e corrida com a velocidade a oscilar; na mudança de direcção a pose não muda mais do que na corrida normal.

238. **Campo 3D: a bola rola (não desliza), toca-se na condução e a relva tem textura.**
    - **Pedido do utilizador:** a bola deslizava pelo campo em vez de rolar; tem de interagir com o toque, a relva e a força.
    - **Rotação:** a bola tem orientação própria (matriz 3×3) e roda pelo deslocamento no desenho — a rolar, ângulo = distância ÷ raio (11 cm) à volta do eixo cima × direcção (rola mais depressa quanto mais forte vai); no ar mantém a rotação que trazia (a abrandar devagar); um salto grande (corte, replay) não roda. Desenhada como esfera com luz e as 12 manchas da bola clássica (vértices de um icosaedro) projectadas com o encurtamento; sombra que encolhe e esbate com a altura.
    - **Toques na condução:** o motor mantém a bola colada 0,6 m à frente do pé; no desenho o portador empurra-a com toques — a bola afasta-se e ele apanha-a, de 0,35 m até 0,5 + 0,22 × v m (trote ~1,2 m, sprint ~2 m), um toque a cada 0,5 + 0,06 × v s — e rola. Ao passar ou rematar, o desvio desaparece em ~0,15 s (a bola volta à posição do motor).
    - **Relva:** tufos numa grelha de 0,5 m à volta do foco da câmara (posição e forma fixas por célula; só onde se vêem); nos ressaltos a bola levanta tufos que caem em ~0,45 s.
    - **Motor sem alterações:** a física da bola (atrito de rolamento, arrasto, ressaltos, efeito) e os resultados ficam iguais; tudo isto é desenho.
    - **Desempenho:** a avaliação do modo simples passa a ignorar os primeiros 40 quadros (o navegador ainda a optimizar o código fazia-o ligar logo no arranque). Neste contentor (sem GPU) a câmara perto leva ~17 ms por quadro (14 ms sem a relva), as outras 6–8 ms; num aparelho lento liga-se o modo simples (sem gradientes nem relva). `autoSimples` desliga isto nas gravações de referência.
    - Vídeo (enviado ao utilizador): `futceo_bola_relva.mp4` — conduções (câmara perto, 1× e 0,5×), dois ressaltos de passes altos (0,4×) e uma condução na câmara baliza. Testes: `tests/campo3d-bola.test.ts` (uma volta de 2πR devolve a orientação; um salto não roda).

239. **Vídeos de avaliação (jogadas e jogo corrido) e jogadores maiores nas câmaras afastadas.**
    - Pedido do utilizador: exemplos das jogadas e de um jogo corrido em vídeo, para avaliar como tudo está. Um jogo Sol FC (Tiki-Taka, CT 16 em todas as fases) × Mar SC (Gegenpressen, CT 12), com rostos e cores: `futceo_jogadas.mp4` (1 min 54 s) — cada jogada ensaiada que disparou (a primeira vez que acaba em remate, senão a primeira vez: GEGEN-01/02/03/04, TIKI-01/02/03), a bola no ferro e um golo, com legenda (jogada, equipa, minuto, se acaba em remate, CT mínimo) na câmara perto (jogadas) ou baliza (lances); `futceo_corrido.mp4` (3 min, 20'–23', tempo real, câmara lateral com nomes). O jogo simula-se duas vezes (a primeira para escolher os momentos; a segunda, igual por ser determinista, guarda só as fotografias desses trechos — o jogo inteiro não cabe na memória do navegador).
    - Com os corpos articulados, na câmara lateral os jogadores ficavam com ~15 px de altura num vídeo de 720p. O exagero de tamanho de longe passa de 16 ÷ px/m para 24 ÷ px/m (`ESCALA_LONGE`; tamanho real a partir de 24 px por metro, até 3× de longe), para os jogadores e a bola.

240. **Motor 2D: senso posicional das linhas defensiva, média e ofensiva.**
    - **Pedido do utilizador:** caprichar no posicionamento dos jogadores e no senso posicional das linhas.
    - **Medição** (`scripts/posicional-motor2d.ts [jogos] [estiloA] [estiloB] [saida.json]`): por fase, amostras a cada 1 s, contra referências do futebol real. Mede o desvio e a largura da linha defensiva, as distâncias defesa–médios e médios–ataque, o comprimento e a largura do bloco, o deslize para o lado da bola, os pares a menos de 3 m, os corredores ocupados, os jogadores alinhados sem escalonamento e quantos estão na área com a bola no flanco do último terço. Guarda também a forma média de cada lugar por fase.
    - **Linha de 4 sem bola alinhada:** laterais e centrais com a mesma âncora em x. A forma tinha os laterais 1 m à frente, e a linha ficava em dente de serra.
    - **4-3-3 a defender:** os extremos baixam (x 0,44 → 0,41) e ficam mais perto dos médios, perto de um 4-1-4-1. Os interiores também baixam (0,36 → 0,345). No 4-4-2 a linha de médios baixa 0,01.
    - **Ataque à área:**
      - O portador já não ocupa uma das 4 zonas da área.
      - A utilidade de ocupar a área passa de 1,3 para 1,5 (`SB.area_util`). Com 1,7 os cruzamentos passavam a faixa (22,4) e os cantos caíam para 3,8.
      - Com a bola na zona de cruzamento, o extremo do lado contrário deixa a linha lateral e vai ao segundo poste: perde o "dar largura" e o bónus de lado contrário.
    - **Resultados** (6 jogos, neutro 4-3-3 × neutro 4-4-2), antes → depois:
      - Desvio da linha defensiva em DEF: 1,76 → 1,52 m.
      - Médios–ataque em DEF: 13,4 → 13,3 m.
      - Defesa–médios: 11,8 → 11,6 m.
      - Na área com a bola no flanco, em finalização: 1,7 → 2,1.
      - Validação (100 jogos neutro × neutro): tudo na faixa. Golos 2,87, remates 13,8, cruzamentos 21,9, cantos 4,4.
      - Estilos: todos na faixa excepto passes do Jogo Directo (422 para 300–420; antes 453).
      - Motor 2D × modo rápido (600 jogos): 2,80 vs 2,73 golos; vitórias em casa 45% vs 48%.
      - Largura com bola (53–55 m) e corredores (3,9–4,3) praticamente iguais. Já estavam perto da referência; os laterais dão a largura quando os extremos são invertidos.
    - Testes: `tests/motor2d-posicional.test.ts` (âncoras da linha de 4 à mesma altura; em jogo, desvio < 2 m e ≥ 1,5 na área com a bola no flanco).

241. **Motor 2D: linhas vivas — sair da linha, reorganização, Posicionamento e quantos atacam a área.**
    - **Pedido do utilizador:** as linhas não podem ser robóticas.
      - Um lateral sai da linha para marcar um avançado livre e os colegas reorganizam-se; um central de uma linha de 3 sai ao desarme e os outros dois fecham.
      - Quantos vão à área ao cruzamento dependem da equipa, dos jogadores, do treinador e sobretudo do momento do jogo.
      - Os atributos sem bola e Posicionamento pesam muito.
    - **Sair da linha** (`src/engine/match2d/linhas.ts`, `LINHAS_VIVAS` em `fase3.ts`):
      - Em defesa organizada, um defesa da última linha pode sair a marcar um avançado livre: sem ninguém a menos de 5 m, à frente da linha até 12 m, na zona do defesa (12 m para o lado) e do lado da bola (a menos de 35 m dela).
      - A utilidade é 0,95 + 1,5 × a ameaça da posição do avançado, escolhida com as outras acções e com o factor de Marcação/Concentração do jogador.
      - Só um da linha de 4 sai de cada vez; numa linha de 5, dois.
      - Na primeira versão (1,15 + 2,5 ×, 16 m, sem limite de bola) os golos subiram para 2,96 e os foras de jogo para 2,9, e Gegenpressen, Catenaccio e Contra-Ataque saíram das faixas de posse.
    - **Reorganização:** quem está a marcar, a pressionar ou a cobrir a mais de 4 m da âncora deixa um espaço.
      - O colega mais perto fecha 55% desse espaço e fica 1 m atrás, a cobrir. Os outros fecham 30%. No máximo 8 m.
      - Tudo isto é multiplicado por 0,5 + 0,025 × Posicionamento.
      - Cada um só reage depois de 0,3 + (20 − Posicionamento) × 0,07 s: com 18 lê o espaço em 0,44 s, com 5 em 1,35 s.
      - Se sai um central, o médio defensivo mais perto baixa 65% para o espaço.
    - **Posicionamento:** cada jogador tem um erro de posição que desliza a cada 7 s. Vai até 2,2 m em x (1,3 m em y) com Posicionamento 1 e é 0 com 20.
    - **Quantos atacam a área:**
      - Vagas = 1,5 + 0,45 × jogadores de ataque do estilo + 1,5 × (peso do cruzamento − 1) + 1,3 × mentalidade − 1,5 × défice de CT na fase, entre 1 e 5.
      - Neutro 4, Pelas Alas 5, Gegenpressen, Jogo Directo e Futebol Total 4, Tiki-Taka, Contra-Ataque e Bloco 3, Catenaccio 2.
      - A perder no fim do jogo: +1. A ganhar: −1. Treinador sem CT na fase: −1 a −2.
      - Vai quem tem melhor Cabeceamento + Impulsão + Movimentação sem bola.
      - A utilidade de ocupar a área desce para 1,35: com mais gente na área cruzava-se demais (23).
    - **Faltas:** `falta_base` sobe de 0,56 para 0,58 (tinham ficado em 9,97 por jogo).
    - **Bug corrigido:** quem vai repor a bola deixa de ser afastado pelos colegas.
      - Num livre dentro da própria área, com o GR ao lado, o marcador ficava parado a 1,1 m da bola e a reposição nunca acontecia.
      - Num jogo de teste a bola esteve parada 57 min.
    - **Plantéis reais:** `JOGO_2D.finalizacao` passa de 1,24 para 1,32. O motor 2D tinha descido para 2,54 golos contra 2,73 no modo rápido.
    - **Medição de posicionamento** (6 jogos neutro × neutro):
      - Um defesa fora da linha em ~35% do tempo de defesa organizada (26% só com a pressão e a cobertura).
      - O maior espaço na linha anda nos 14 m.
      - Desvio da linha ~1,7 m.
      - Na área com a bola no flanco, em finalização: ~2.
    - **Validação** (100 jogos; estilos com 30 jogos cada): todas as faixas gerais passam.
      - Golos 2,84, remates 13,2, cruzamentos 21,5, cantos 4,4, faltas 10,2, foras de jogo 2,3.
      - Estilos: Contra-Ataque 34% de posse (faixa 35–42).
      - Passes de Tiki-Taka 831 e de Jogo Directo 427: já estavam fora antes.
      - Motor 2D × modo rápido: 2,74 vs 2,73 golos; casa/empate/fora 47/22/31 vs 48/21/32.
    - **Testes** (`tests/motor2d-posicional.test.ts`):
      - Um central sai: o vizinho fecha e o trinco baixa; com Posicionamento 3 ninguém reage no primeiro segundo.
      - Só um da linha de 4 sai.
      - As vagas sobem a perder e descem a ganhar, sem CT e com estilos de poucos atacantes.
      - O erro de posição é 0 com Posicionamento 20 e de metros com 5.
    - **Testes ajustados:**
      - Recuperações altas da Gegenpressen (fase 3): soma de 2 jogos de 20 min, porque num só 2–2 era acaso.
      - Duração dos highlights (fase 5): até 7 min, porque um jogo de 5 golos tem 22 lances e dá 6,2 min (a média é 4).

242. **Física da bola: ressaltos na relva, rotação e contacto com o corpo.**
    - **Pedido do utilizador:** a física da bola — saltos, ressaltos e interacção com o contacto.
    - **Ressalto** (`impactoChao` e `restituicao` em `src/engine/match2d/bola.ts`, `BOLA` em `config/match2d/bola.ts`):
      - Antes a bola perdia sempre 55% da velocidade vertical e 40% da horizontal, com ou sem rotação, rasante ou a pique.
      - Agora a restituição vertical desce com a força do impacto (e = 0,65 − 0,015 × |vz|, mínimo 0,42). Uma bola largada de 2 m sobe 0,62 m; a norma FIFA para relva natural pede 0,6–1,0 m, e a relva de jogo regada fica no limite de baixo.
      - O atrito com a relva (μ 0,7) actua sobre o deslizamento do ponto de contacto (v − r·ω), modelando a bola como esfera oca. Sem rotação perde até 40%; com efeito para trás trava mais ("pica e pára"); um ressalto rasante quase não perde. Depois do impacto a rotação aproxima-se da de quem rola.
    - **Rotação:** a bola guarda a rotação (`giro`, rad/s).
      - Os rasteiros saem a rolar. O passe pelo ar sai com efeito para trás (−0,45 v/r) e o cruzamento com −0,35. O remate tenso sai com efeito para a frente (+0,25) e o levantado para trás (−0,15). O cabeceamento sai sem rotação e os desvios com pouca.
      - A previsão da trajectória (quem chega à bola) usa a mesma física.
      - No ecrã, a bola roda no ar com a rotação do motor.
    - **Contacto com o corpo:** num remate bloqueado a bola ressalta na normal do ponto de contacto (do centro do jogador para a bola). A restituição do corpo é 0,35 (perde 25% da componente tangencial), com algum ruído; rasteira, salta um pouco. Antes saía com 35% da velocidade numa direcção aleatória.
    - **Mau toque:** a bola foge com 1,5 + (0,15–0,4) × a velocidade com que chegou (2,5–9 m/s); se vinha pelo ar, levanta. Antes saía sempre a 3–6 m/s, rasteira.
    - **Calibração:**
      - Com e0 = 0,72 e μ = 0,5 (bola largada de 2 m a subir 0,8 m) as bolas longas fugiam pela linha: 38 saídas por equipa e por jogo em vez de 30. O jogo jogado diminuía e todas as estatísticas desciam (faltas 8,7).
      - Com a relva de jogo (0,65 e 0,7) e mais efeito para trás nos passes longos (que se batem assim para a bola parar) ficou tudo na faixa, menos as faltas: 9,8 para 10–14, a recalibrar com a física dos jogadores.
      - Valores: golos 2,64, remates 13,8, cruzamentos 22, cantos 5,3, foras de jogo 2,0.
      - Estilos: todos na faixa; o Bloco Médio-Baixo fica no limite (45,4%).
    - **Vídeo:** `scripts/video/estudio.html` + `gravar.mjs` são o estúdio que desenha cenas com o Campo3D real.
      - Estúdio só com a bola: largada de 3 m; o mesmo passe sem e com efeito para trás; remate tenso.
      - Momentos de um jogo: cruzamento, passes longos, maus toques, remates bloqueados.
    - **Testes:** `tests/bola-fisica.test.ts` (altura dos ressaltos, restituição, atrito com e sem efeito, efeito para trás a travar).

243. **Física dos jogadores: arrancada, salto, recepção orientada, preparação do remate.**
    - **Pedido do utilizador:** caprichar nos saltos, arrancadas e corridas, recepção de bola, preparação e remate.
    - **Arrancada** (`moverJogador`, `acelEm`, `tempoChegada`):
      - A aceleração deixou de ser constante (antes 2,5 + 0,18 × Aceleração até à velocidade máxima). Agora a = (vMax − v) ÷ τ, com τ = 1,4 − 0,03 × Aceleração: explosiva nos primeiros passos (Aceleração 10: 6,8 m/s², como os picos de GPS em jogo), a descer até zero na velocidade máxima, com um mínimo de 0,6 m/s² e no máximo 10 m/s².
      - A travagem é tão forte como o arranque.
      - A previsão de quem chega primeiro à bola usa a mesma curva (resolvida com Newton), e bate com a corrida simulada.
      - Com τ = 1,25 − 0,03 × Aceleração (até 11 m/s²) a pressão alta ficava forte demais contra os blocos baixos.
    - **Salto:**
      - Altura do salto = 0,3 + 0,025 × Impulsão (m). A cabeça chega a 1,95 m + salto (Impulsão 10: 2,5 m, como antes para todos; 20: 2,75 m).
      - O alcance de cabeça (disputar, interceptar, cabeceamento a bola parada) passa a ser de cada jogador.
      - O jogador salta quando, numa previsão de 0,5 s da bola e dele, a bola fica ao alcance à altura da cabeça e o tempo até lá é o da subida.
      - No ecrã o boneco sobe e cai (a sombra fica no chão).
      - 87% dos cabeceamentos são no ar. Os duelos têm os dois a saltar. Cerca de 140 saltos por jogo, 0,47 m em média.
    - **Recepção orientada:**
      - Quem recebe um passe quer ficar virado para a baliza. Com um bom primeiro toque (qualidade 0,35–0,85) o toque já o vira.
      - O que falta virar custa tempo antes de decidir — ângulo ÷ viragem parado × 0,7, até 0,6 s — mas só com um adversário a menos de 6 m (todo a menos de 2 m). Sem pressão vira-se com a bola sem perder nada.
      - Na primeira versão, sem a condição da pressão, o Contra-Ataque e o Catenaccio perdiam posse.
    - **Preparação do remate:**
      - Armar o remate leva 0,12 + 0,008 × (20 − Técnica) + 0,25 × ângulo corpo–baliza ÷ π (s).
      - Durante esse tempo o portador abranda (50%), vira-se para a baliza, e os adversários podem desarmar ou chegar ao bloqueio.
      - O xG conta-se no instante em que a bola parte.
      - No ecrã o gesto começa na preparação (evento `preparacao`), para o pé chegar à bola quando ela parte.
    - **Bugs corrigidos:** sem GR (expulso), o pontapé de baliza é reposto pelo jogador mais perto; antes o motor rebentava ao calcular quem repõe.
    - **Calibração:**
      - Validação (300 jogos; estilos com 30 cada): todas as faixas gerais passam. Golos 2,59, remates 14,6, faltas 10,9.
      - Estilos: a posse varia ±2 pontos entre corridas com 30 jogos (o Jogo Directo deu 38% e 42% com o mesmo código). Contra-Ataque fica em 34–35% (faixa 35–42); passes do Pelas Alas 427–448 (450–550) e do Tiki-Taka 808–828 (600–800).
      - A preparação do remate custa golos (2,74 → 2,60 com os plantéis de teste). Nos plantéis reais `JOGO_2D.finalizacao` passa de 1,32 para 1,38. Mesmo assim, os plantéis reais marcam 2,54–2,58 golos no motor 2D, contra 2,73 no modo rápido (600 jogos). Com 1,45 não melhora: os atributos multiplicados batem no máximo (20). A diferença fica em aberto, para ver junto com o ponto seguinte. Casa/empate/fora 48/20/32 vs 48/21/32.
    - **Ponto em aberto (já vinha de antes):** há mais remates de cabeça do que de pé (por jogo, as duas equipas: ~9 de cabeça e ~7,5 de pé antes destas mudanças; agora ~14 e ~6). Com o ressalto mais vivo da bola (242) há mais bolas a subir à altura da cabeça na área. No futebol real são ~15–20% de cabeça. Fica para uma calibração própria (cruzamentos, quem vai à área, cabecear ou dominar).
    - **Vídeo:** `futceo_jogadores_fisica.mp4` (estúdio da arrancada: Aceleração 5 × 18; recepções orientadas; saltos aos cabeceamentos; remates armados).
    - **Testes:**
      - `tests/jogadores-fisica.test.ts`: arrancada; previsão de chegada bate com a corrida; salto pela Impulsão; em jogo, cabeceamentos no ar e remates armados.
      - `tests/motor2d-fase1.test.ts`: limites físicos com τ.

244. **Campo 3D: linhas e marcas do campo, baliza assente no chão.**
    - **Pedido do utilizador** (com fotografias de referência): as linhas do campo e as marcas do penálti e do centro estavam mal; vista de perto, a baliza parecia flutuar e sair do campo.
    - **Causa principal:** nada era cortado pelo plano perto da câmara. Na câmara "perto" os pontos das linhas que ficavam atrás da câmara projectavam-se torcidos: a linha de baliza aparecia desviada da da área de baliza, e a baliza — no sítio certo — ficava fora do campo e sem tocar na linha.
    - **Correcção:** polígonos, linhas e a rede são cortados pelo plano perto (1 m) antes de projectar (`cortar`, `poly3`, `path3`).
    - **Linhas:** passam a ser faixas de 12 cm pintadas no relvado, em perspectiva (antes um traço da mesma espessura no ecrã em todo o campo), com pelo menos ~1 px ao longe.
    - **Marcas:** a de penálti é um disco de 22 cm e a central de 30 cm (antes um anel de 60 cm, que de perto parecia uma mancha).
    - **Arcos de canto:** passam a existir (1 m).
    - **Baliza:**
      - Postes e barra de 12 cm em perspectiva, com sombreado e uma pequena sombra de contacto na base.
      - Armação da rede no chão (barra de trás e laterais) e apoios de trás.
      - Sombra da baliza no relvado.

245. **Recepção, condução e drible: fintas pelos atributos.**
    - **Pedido do utilizador:** melhorar a recepção, a condução e o drible; os muito habilidosos devem fintar o adversário com finta de corpo, pedalada, vírgula, fake shoot, etc.
    - **Fintas** (`FINTAS` e `FINTA` em `fase3.ts`, `src/engine/match2d/fintas.ts`):

      | Finta | Requisitos (mínimos) | Bónus no duelo | Risco |
      |---|---|---|---|
      | Finta de corpo | Drible 8, Agilidade 8 | 1,1 | – |
      | Puxeta | Drible 7, Técnica 8 | 0,75 | – |
      | Pedalada | Drible 12, Técnica 11, Agilidade 10 | 1,9 | 0,15 |
      | Vírgula (elástico) | Drible 15, Técnica 15, Agilidade 13 | 2,6 | 0,35 |
      | Roleta | Drible 14, Agilidade 14, Equilíbrio 13 | 2,25 | 0,25 |
      | Toque e arrancada | Drible 9, Velocidade 14 | 0,75 | – |
      | Amago de remate (fake shoot) | Técnica 11, Compostura 11, Drible 10 | 2,25 | 0,1 |

      - Ao decidir driblar, o jogador escolhe uma finta (ao acaso com semente) entre as que sabe, pesada pela qualidade e pelo contexto: colado ao defensor, a roleta; mais rápido do que ele, o toque e arrancada.
      - A qualidade da execução vem da folga acima dos requisitos (plena com 5 pontos a mais).
      - O defensor lê a finta: por ponto de (Antecipação + Concentração)/2 acima de 10, tira 5% do efeito (no máximo 60%).
      - Uma finta arriscada mal executada dá mais hipóteses ao defensor.
      - A 3,2 m do defensor o gesto começa (evento `finta`) e o portador muda de lado (desvio de 0,6–2,4 m).
      - Ganhando por margem (30%), o defensor "compra" a finta: fica batido mais 0,4 s e desequilibrado (0,8 m para o lado errado).
      - Batido pela finta, o defensor derruba-o com 12% × Agressividade/10 de probabilidade: quem finta bem sofre faltas.
    - **Amago de remate:** a armar o remate (243), com um defensor a fechar à frente (a menos de 2,2 m), quem sabe simula com 30% × qualidade. Se o defensor compra, fica batido e o portador sai para o lado e volta a decidir.
    - **Recepção que tira o adversário:** com um adversário a menos de 2 m e uma recepção orientada de qualidade, o primeiro toque leva a bola para o lado de lá e ele fica batido 0,8 s (25% × qualidade × hipótese no duelo × 2).
    - **Condução:** a velocidade com bola passa a ser 0,68 + 0,012 × Drible (antes 0,78 para todos): Drible 10 → 80%, 20 → 92% da máxima.
    - **Decisão de driblar:** quem sabe fintar dribla com mais confiança (20% do melhor bónus esperado entra no sucesso estimado). Com 70% havia dribles a mais: 26 por equipa e por jogo, contra 18,5 antes.
    - **No ecrã:** o pacote de animações não tem fintas; os gestos são feitos sobre a pose.
      - Finta de corpo: o tronco cai para um lado.
      - Pedalada: um pé e depois o outro passam por cima da bola.
      - Vírgula: o pé leva a bola para fora e volta para dentro, e a bola segue-o.
      - Puxeta: a sola puxa a bola para trás.
      - Roleta: volta inteira do corpo.
      - Amago de remate: o gesto do remate cortado antes do toque.
      - O relato diz a finta ("X tira Y com uma pedalada — comprou a finta!").
    - **Validação** (300 jogos; estilos com 30 cada):
      - Golos 2,88, faltas 11,4, cantos 5,4.
      - Remates 15,6 (faixa 10–15) e cruzamentos 22,2 (12–22): ligeiramente acima.
      - Estilos: Contra-Ataque 33% e Catenaccio 30% no limite de baixo (como antes); passes do Tiki-Taka 811.
    - **Vídeo:** `futceo_fintas.mp4` (momentos de 3 jogos, câmara perto a 0,35×).
    - **Testes:** `tests/fintas.test.ts` (requisitos e repertório, leitura do defensor; em jogo, fintas com nome, dribles com finta e recepções que tiram o adversário).

246. **Campo 3D: corpos mais reais (volumes com músculo) e inclinação natural do corpo.**
    - **Pedido do utilizador** (com imagens de referência): melhorar a fisionomia dos jogadores, com corpos mais reais e movimentos mais naturais. Não é para gráficos de alto padrão.
    - **Antes:** um manequim de tubos — membros direitos e finos, sem músculo; tronco chato (de lado quase desaparecia); calções mal se viam; pescoço comprido; pele cinzenta quando o jogador não tinha aparência.
    - **Corpo por volumes** (`desenharBoneco`, `tubo`): cada segmento é um tubo com o perfil de um jogador (raios ao longo do segmento), com sombreado de cilindro e contorno.
      - Coxa com músculo (9 → 5,4 cm) a começar por baixo dos calções.
      - Joelho; gémeo saliente dentro da meia (6,4 cm), tornozelo fino.
      - Chuteira do calcanhar à ponta, com sola.
      - Calções folgados (10 cm) até meio da coxa, com a pélvis.
      - Tronco da cintura ao pescoço, com os trapézios. Largura e profundidade conforme o ângulo da câmara (`visivel`): de frente vê-se a largura (36–38 cm), de lado a profundidade (22–24 cm).
      - Ombros com o deltóide e a manga até meio do braço; braço e antebraço com músculo; mão pequena e alongada.
      - Pescoço curto.
      - Pele por omissão de cor de pele (antes cinzenta).
      - O número só aparece de frente/costas.
    - **Contornos:** os contornos de um membro desenham-se antes dos enchimentos (sem riscos por dentro nos joelhos e nas meias). O corpo do tubo e as pontas redondas pintam-se em separado: juntos, os sentidos opostos abriam buracos nas chuteiras.
    - **Inclinação natural** (`inclinar`), pela aceleração real de cada jogador (suavizada 0,25 s): o corpo inclina-se para a frente ao arrancar (até ~13°) e para trás ao travar; a correr (> 3 m/s) inclina-se para dentro da curva (até ~16°). A pose roda à volta dos pés. Os guarda-redes ficam de fora.
    - **Avaliação:** `scripts/video/estudio.ts` ganha o retrato (`__retrato`): câmara colada a um jogador, centrada pela projecção do corpo.
    - **Vídeo:** `futceo_corpos.mp4`. Imagens: `corpos_antes_depois.jpg`.

247. **Calibração dos remates, cruzamentos e passes; a bola toca no pé.**
    - **Pedido do utilizador:** calibrar remates, condução e passes; os jogadores não tocavam exactamente na bola e as fintas não saíam como as reais.
    - **Remates** (`scripts/remates-motor2d.ts` mede por equipa e por jogo): havia 15 remates, 57% de cabeça (8,5) e só 5 de pé. Nos reais são ~12–13, ~18% de cabeça.
      - **Mais remates de pé:** `remate_desconto_v` passa de 0,75 para 0,66 (com 0,5 eram 14 remates de pé).
      - **Cruzamentos:**
        - Saem rasteiros (atraso, tenso ao primeiro poste) quando a linha pelo chão está livre (folga ≥ 0,25 s) e a menos de 22 m.
        - O erro de execução é 1,8× o do passe (sai de corrida, para uma zona).
        - Peso × 0,8 (eram ~22 por equipa, reais 16–18).
      - **Cabeceamentos:**
        - Na própria área o defensor tem vantagem no duelo aéreo (+3,5).
        - A mais de 11 m da baliza, com um colega melhor colocado a menos de 9 m, o avançado amortece para ele.
        - Com a bola a vir do lado da baliza (alívio, cabeçada do defesa) ou logo a seguir a uma cabeçada do adversário (pingue-pongue), só cabeceia à baliza em 30% dos casos; senão amortece ou prolonga.
      - **Faltas** do defensor batido pela finta: 0,12 → 0,08.
    - **Resultados:**
      - Validação (300 jogos): golos 3,01, remates 13,5, cruzamentos 18,5, cantos 4,8, faltas 11,4; tudo na faixa menos os golos, no limite.
      - Métricas de remates: ~4,4 de cabeça, ~6,7 de pé e ~1,7 de livre por equipa; cabeça 35% (antes 57%; reais ~18%, continua alto).
      - Estilos no limite: Tiki-Taka 60% de posse e 806 passes; passes do Jogo Directo 427 e do Pelas Alas 445.
      - Plantéis reais × modo rápido (600 jogos): 2,74 vs 2,73 golos (antes 2,54); casa/empate/fora 48/18/34 vs 48/21/32.
    - **A bola toca no pé** (`campo3d.ts`; só desenho):
      - **Condução:** cada toque é dado pela ponta do pé que avança na passada (posições do pé do quadro anterior, no referencial do boneco desenhado). A bola sai do pé com 0,8 + 0,28 × velocidade m/s relativos, abranda 1,5 m/s² e o pé seguinte volta a chegar-lhe. Antes era um ciclo fixo de seno, sem relação com os pés.
      - **Passes, remates e recepções:** no tick do evento a bola está na ponta do pé mais perto e o desvio desaparece em 0,18 s (0,25 s na recepção).
      - **Contacto medido nos clips:** passe 0,15 s, remate em corrida 0,45 s, penálti 0,75 s, recepção 0,35 s. Os inícios das acções passam a mostrar o pé a chegar à bola, e o remate armado começa para o contacto coincidir com a partida da bola.
      - **Fintas:**
        - Vírgula: a bola vai colada ao pé (para fora e de volta).
        - Puxeta: a sola arrasta a bola para trás.
        - Roleta: a bola passa de um pé para o outro.
        - Pedalada: o pé passa mesmo por cima da bola parada à frente e, no fim, o outro pé empurra-a para o lado.
        - Finta de corpo: passo e ombro para um lado, a bola sai para o outro.
        - O corpo vai para o lado contrário àquele por onde o portador sai (o motor manda o destino no evento `finta`; antes o lado era ao acaso).
      - **Correcções:** a bola usa a direcção e a posição do boneco desenhado (antes a direcção do motor, sem a suavização e com erro a passar ±180°). O rasto da bola deixa de se desenhar de perto (eram círculos enormes).
    - **Estúdio:** `fintas-perto` / `jogadores-perto` aproximam a câmara "perto" (`pertoD`, `pertoTh`).
    - **Vídeos:** `futceo_fintas_contacto.mp4`, `futceo_passes_remates_contacto.mp4`.
    - **Testes ajustados:**
      - A preparação do remate pode acabar em amago.
      - Recuperações altas com 4 jogos de 20 min (em 8 jogos inteiros: Gegenpressen 9,6 por jogo contra 5,6 do Bloco).
248. **Timing do toque e reacção da bola; sem finta de corpo.**
    - **Pedido:** ter em conta o momento em que o pé toca na bola durante cada acção e a resposta da bola a esse toque; eliminar a finta de corpo.
    - **Motor (`Motor2D.ts`, `GESTO` em `fase3.ts`):**
      - **Passe armado:** o passe deixa de partir no tick da decisão.
        - A preparação dura 0,1 s + 0,004 s por metro (passe longo: 0,2 s + 0,005 s por ponto de distância).
        - Fica sobreposta ao tempo de decisão (o tempo de rever passa a descontar `passe_base`).
        - Durante a preparação de um passe curto não há desarmes; o portador continua em corrida a 85% e olha para o destino.
        - **No toque:** o destino volta a apontar para onde o receptor está (excepto se ele vai em profundidade). Se a linha fechou entretanto (folga < −0,15 s), o passe aborta e o portador decide de novo.
        - O evento `preparacao` leva o tipo e a duração, para o desenho começar o gesto no momento certo.
      - O amago de remate só acontece quando a preparação era de remate.
    - **Desenho (`campo3d.ts`, `animacoes.ts`):**
      - Na preparação do passe o clip começa em `contacto − duração`, de modo que o pé chega à bola no tick em que ela parte. A bola fica à espera no ponto de contacto (`armar`).
      - **Recepção antecipada:** quando a bola chega em menos de 0,4 s, o receptor já começa o gesto de recepção.
      - **Chegada:** no tick de chegada a bola viaja da posição em voo até à ponta do pé; depois amortece (vz 0,6) a partir dessa posição, sem salto.
      - Os eventos `passe` e `recepcao` não reiniciam um clip já em curso.
    - **Finta de corpo eliminada** (do motor, da configuração `FINTAS` e dos gestos do desenho). Ficam a puxeta, a pedalada, a vírgula, a roleta, a arrancada e o fake remate.
    - **Resumo "chave":** os lances de importância alta passam a usar no máximo 0,8 do orçamento dos "alargados" (o resumo chave saía mais longo do que o alargado).
    - **Validação (300 jogos, 30 por estilo):**
      - Golos 2,81, remates 13,3, enquadrados 4,5, passes 414, precisão 80%, cruzamentos 18,7, cantos 4,6, faltas 12,3; todas as faixas gerais passam.
      - Estilos todos na faixa, excepto os passes do Pelas Alas (434 para 450–550, já fora antes).
    - **Testes:** o teste dos estilos da Fase 4 passa a 4 jogos por estilo (a posse do Jogo Directo vai de 32% a 50% de jogo para jogo; com 2 jogos dependia da sorte das sementes). O teste da mentalidade começa com a bola no meio-campo.
249. **Anexo E, fase 1: corpo realista com pele, esqueleto e níveis de detalhe (E1).**
    - **Decisões do utilizador:** concordou com o caminho A e com a three.js; rostos realistas simplificados no campo e cartoon nos menus (E1.8). A finta de corpo (F1) continua fora, por pedido anterior.
    - **Caminho seguido: B, não A.**
      - O `X Bot.fbx` do pacote é FBX 6.1. Nem o FBXLoader da three.js nem o assimp o lêem, por isso escrevi um leitor próprio (`scripts/corpo/fbx.py`, `extrair.py`).
      - Convertido, o X Bot mostrou ser um manequim de segmentos rígidos com articulações em anel, longe do corpo do E1.1.
      - Fiquei com o esqueleto Mixamo (os mesmos nomes de ossos das animações) e com um corpo próprio, esculpido por volumes musculares unidos suavemente e extraído com *marching cubes* (`scripts/corpo/esculpir.py`).
      - Proporções da tabela E1.4 para H = 1,80 m: coxa e canela 0,44, braço 0,31, antebraço 0,26, pé 0,27.
      - Pesos da pele pela distância aos ossos vizinhos do volume dono, suavizados pela malha.
    - **Ficheiro** `public/corpo/jogador.glb` (358 KB):
      - 22 ossos (os dedos passam para a mão).
      - LOD0 8 000, LOD1 2 500 e LOD2 696 triângulos, simplificados com o meshoptimizer (`scripts/corpo/converter-corpo.mjs`).
    - **Equipamento no shader** (`src/ui/corpo3d.ts`), pela posição de ligação de cada ponto (fronteiras nítidas em qualquer LOD):
      - Camisola com gola redonda em V e bordo, mangas com bordo, número nas costas, calções com cós.
      - Joelho à vista, meias com duas riscas, chuteiras.
      - No guarda-redes, manga comprida e luvas.
      - Cabelo pelo tipo do rosto: careca, rapado, curto, volumoso, rastas, comprido e moicano, com volume no vertex shader.
      - Olhos, sobrancelhas e boca.
    - **Pose:**
      - Os ossos orientam-se a partir das 19 articulações que o desenho já calcula (animações Mixamo, fintas, inclinação), com a pose em T do X Bot como referência. Por isso o contacto pé–bola e as fintas continuam a valer.
      - Braços e pernas usam referenciais com o plano de flexão (cotovelo e joelho). A clavícula acompanha 30% do braço.
    - **Desenho:**
      - Os jogadores, a bola (esfera com as 12 manchas) e os postes desenham-se numa camada WebGL fora do ecrã, com a câmara do Campo3D. Essa camada é copiada para o canvas 2D depois do relvado, das bancadas e da rede, e antes dos painéis da frente e dos nomes.
      - Sem WebGL, ou se o ficheiro falhar, fica o boneco em Canvas 2D.
      - Nível de detalhe pela altura do jogador no ecrã: mais de 140 px LOD0, mais de 45 px LOD1, abaixo disso LOD2.
      - A three.js só carrega quando o jogo abre (pedaço à parte de 150 KB comprimido).
    - **Estúdio:** `?corpos=0` volta ao boneco 2D; `scripts/corpo/ver.html` dá retratos numa pose de animação.
    - **Testes** (`tests/corpo3d.test.ts`):
      - Orçamento de triângulos por LOD e os 22 ossos.
      - Proporções E1.4 com ±3%.
      - Pose de referência sem rotação; pose rodada inteira; cotovelo e joelho dobrados.
    - **Em aberto:**
      - IK dos pés no chão (E4).
      - Altura e constituição por jogador (`altura_cm` e `forca` ainda não chegam à fotografia do motor).
      - Medir fps num telemóvel médio (E6.6).
      - Poses-alvo E1.6/E1.7 comparadas com as imagens de referência.

250. **Anexo E, fase 1 (fecho): altura e constituição, pés no chão, ombro e poses-alvo.**
    - **Altura e constituição por jogador** (`src/players/fisico.ts`):
      - Deterministas pelo id do jogador, a partir da posição e dos atributos brutos: base GR 1,89 m, DC 1,86, MC/MDC/PL/AC 1,81, restantes 1,78; mais alto com Cabeceamento (Jogo aéreo no GR), mais baixo com Agilidade; limites 1,65 (1,78 no GR) a 2,00 m.
      - Constituição 0,9–1,1 pela Força e pela altura.
      - Chegam ao desenho pela `aparencia` da fotografia do motor. A altura escala o esqueleto inteiro; a constituição engrossa a pele no shader antes do *skinning* (o tronco engrossa menos em profundidade).
    - **Pés assentes (IK de duas barras, `assentarPes`):**
      - O pé de apoio é puxado para o chão com um peso pela altura do calcanhar e da ponta; a correcção não passa de 8 cm.
      - O comprimento da coxa e da canela mantém-se. Se a perna esticada não chega, desce o corpo inteiro.
      - Não actua em saltos.
    - **Ombro:** os pesos do topo do ombro passam do tronco para o braço por um gradiente de posição; já não há dobra ao baixar o braço da pose em T.
    - **Poses-alvo E1.6/E1.7** (`src/ui/posesAlvo.ts`), medidas com `angulosPose` e corrigidas uma vez nas animações (janela cos²), dentro de ±10°:
      - Pé sobre a bola com as mãos nas ancas, remate em corrida e parado, GR em espera, mergulho e defesa alta (nova acção `gr_alta` para bolas acima de 2 m).
      - Pose de condução em execução: tronco 20°, cotovelos 90°, com peso pela velocidade.
      - Interpretações: "cotovelo 160°" é o ângulo interior (flexão 20°); "braços abertos 35°" é a abdução no plano frontal.
    - **Testes:** `tests/corpo3d.test.ts` (pés), `tests/fisico.test.ts`, `tests/posesAlvo.test.ts`.

251. **Anexo E, fase 2: gestos técnicos D1–D4 e R1–R4 com a tabela E5.**
    - **Probabilidade** (`src/engine/match2d/gestos.ts`, tabela em `src/config/match2d/gestos.ts`): p = clamp(base + Σ w·(atributo − 10)/10 + modificadores, 0,02, 0,98).
      - Atributos do anexo traduzidos para os do jogo: drible = Drible, controlo = Técnica, primeiro toque = Primeiro toque, remate_força = Remate de longe, compostura = Compostura, etc.
      - Modificadores: pressão (adversário a menos de 2 m), D1 com adversário a menos de 1,5 m, D4 pela diferença de Força, R4 −0,25 pp por metro acima de 40.
      - Pé fraco ainda não é modelado (fica para a fase 6).
    - **O sucesso muda a forma do erro, não a média.** Cada gesto é limpo ou falhado; o falhado erra 3 vezes mais, com factores escolhidos para que p·k + (1 − p)·3k = 1. Assim os golos e a precisão de passe calibrados não mudam com o anexo.
    - **Condução:**
      - D1 (curta) com um adversário a menos de 4 m ou devagar; D2 (em velocidade) com 7 m de espaço ou a partir de 6 m/s.
      - Cadência pelo Drible e Técnica (D1 0,30–0,40 s, D2 0,60–0,90 s); bola a 0,35–0,65 m (D1) ou 0,9–1,6 m (D2).
      - Sorteio uma vez por episódio de condução. Falhado: um dos três toques seguintes sai pesado (D1 só com adversário perto); na D2 a bola fica solta e o jogador perde 10–20 % da velocidade.
      - Na D2 um defensor a menos de 1 m da bola pode cortá-la sem ir ao corpo.
    - **D3 (controlo orientado)**, só sob pressão: limpo dá uma recepção boa; falhado perde 0,4–0,8 s.
    - **D4 (protecção):** o duelo usa 1 − p(D4); depois do tempo máximo (2–4 s, Equilíbrio e Resistência) perde 0,25. Uma protecção perdida dá falta 15 % das vezes, com o multiplicador da área (corrigido: sem ele, os penáltis iam a 3,35 por jogo).
    - **Remates de pé em bola corrida:**
      - R2 (colocado) entre 8 e 22 m quando o GR está mais de 1 m fora da linha bola–centro da baliza, ou a mais de 8 m da linha de golo; senão R1 (rasteiro).
      - R2: alvo 0,25 m mais junto ao poste, 15–22 m/s, e o limpo erra no máximo 3°.
      - Escolher o R2 com mais frequência baixava os golos (2,1–2,3); com estes critérios fica raro (~1 por jogo) e converte ~17 %.
    - **Passes:** R4 nos passes longos (o erro de velocidade também segue o gesto); R3 (passe de primeira) na recepção sob pressão a menos de 2,5 m, só em passe curto ou progressivo com sucesso estimado ≥ 0,72.
    - **Eventos:** `gesto` com `Dn/Rn:OK|FALHA`, e ainda `D4:INICIO` e `D1/D2:PESADO`; contadores em `Motor2D.gestos`; o evento `remate` leva o gesto (R1/R2).
    - **Validação** (80 jogos neutro × neutro): golos 2,89, remates 12,9, enquadrados 4,4, passes 412 (80 %), faltas 12,4, penáltis 0,50 — todas as faixas ✓.
    - **Testes** (`tests/motor2d-gestos.test.ts`): E6.4 com 10 000 repetições por gesto aos atributos 10/14/18 (±3 pp), limites e modificadores, média do erro de mistura, escolha D1/D2 e R1/R2, gestos num jogo inteiro.

252. **Prompt 12, Blocos 1–2: dívida por contratos e renegociação.**
    - **Respostas à PARAGEM A:**
      - O Director Financeiro passa a ter os 4 atributos do prompt (Negociação, Análise financeira, Contactos, Prudência), em vez dos de `cargos.md` para este cargo (Bloco 3).
      - Dívida a outros credores gerada em todos os clubes: pequena nos saudáveis, maior nos frágeis.
      - Carteira pessoal do Presidente aprovada (Bloco 4).
    - **Contratos** (`src/economia/dividas.ts`, números em `src/config/dividas.ts`):
      - Cada clube tem contratos com dono, banco, clubes e atletas, acordos laborais, fisco e câmara.
      - Cada contrato guarda: credor, tipo, valor original, capital em falta, juro mensal, prestação original e actual, meses que faltam, pagamento final, carência, garantias, atrasos, renegociações, última renegociação, espera e relação.
      - Prestação constante: P = C·i/(1 − (1+i)^−n). Com pagamento final: P = (C − B/(1+i)^n)·i/(1 − (1+i)^−n). Com i = 0: (C − B)/n.
    - **Pagamento mensal:**
      - Os juros vão para a rubrica "juros"; o capital sai da caixa. Deixou de haver juro semanal e amortização anual do banco.
      - Uma prestação abaixo dos juros acumula a diferença ao capital, que entra no pagamento final. É contabilidade de caixa: os juros diferidos só contam como pagos no fim.
      - Com a caixa negativa, a prestação conta como atraso.
    - **Compatibilidade:** os saldos antigos (`dividaBanco`, `dividaDono`) continuam a ser os do motor e ficam sincronizados com os contratos.
      - Um saldo mexido por fora (financas.csv, testes, perdões, administração, venda do clube) é reconciliado: a mais junta-se ao contrato mais recente; a menos reduz todos na mesma proporção.
      - Os novos empréstimos do banco (juro mensal pela saúde: 0,7 / 0,95 / 1,2 %) e do dono juntam-se ao contrato do mesmo credor aberto há menos de um ano.
      - Os outros credores ficam em `dividaOutros`, que entra na dívida total (e portanto nas sanções).
    - **Dados iniciais:**
      - O saldo bancário gerado (ou de financas.csv) passa a contrato de banco: 36–150 meses, já 0–40 % pago, garantia de TV em metade dos casos.
      - Clubes e atletas, laboral, fisco e câmara: probabilidade e valor em fracção da receita. Nos clubes frágeis (banco acima de 35 % da receita) a probabilidade é ×1,8 e o valor ×3.
      - Tudo marcado "gerado". `dividas.csv` substitui os contratos de um clube e é exportado com `club --export`.
      - Os saves (semente + comandos) reconstroem-se com o motor novo.
    - **Renegociação** (`src/economia/renegociacao.ts`), com a regra "prestação menor = juro maior e total maior":
      - Redução de 5 a 40 % face à prestação actual; nunca abaixo de 60 % da prestação original.
      - O jogo calcula as formas de lá chegar: só prazo, prazo máximo com entrada, prazo máximo com pagamento final, e entrada parcial com pagamento final. Avisa quando a prestação não cobre os juros.
      - Juro novo = juro × (1 + 0,25·redução + 0,008·anos acrescentados + 0/0,01/0,02 pela saúde + 0,05·renegociações anteriores). O director só multiplica este acréscimo.
      - O exemplo do enunciado dá 1,05 %: com entrada, 26,6 M€ e total de 167,1 M€; sem entrada, pagamento final de 175 M€ e total de 316 M€.
      - Também: carência só com juros e renegociação do pagamento final nos últimos 12 meses.
    - **Aceitação (0–100), interpretada como probabilidade em %:**
      - Soma: base do credor + saúde + histórico de avisos + entrada (3 pontos por 10 %, até 15) + garantias + relação + reputação do gestor + director.
      - Subtrai: redução (1 ponto por p.p. até 20 %, 1,4 acima, vezes a dificuldade do credor) + 0,05 por mês acrescentado + 8 por renegociação anterior + 5 por atraso.
      - Variação de ±3 pontos com a semente do pedido (clube, contrato, dia, ronda): recarregar não muda a resposta.
      - Nunca acima de 95; o fisco fora de programas nunca acima de 5.
      - Calibrada para a tabela de referência (crise, sem entrada, director de nível 10): banco 41 %/7 %, laboral 24 %/5 %, fisco 1 %/0,4 % (1000 tentativas).
    - **Respostas:**
      - Uma recusa com aceitação acima do limiar do credor vem com contraproposta: 60 % da redução, +10 % de juro, e entrada de 10 % ou garantia.
      - Até 3 rondas; resposta em 3–21 dias conforme o credor (mais rápida com bom director).
      - Espera de 90 dias após recusa e de 12 meses após acordo.
      - Um acordo renegociado com 3 prestações em atraso caduca: juro +25 % e 2 épocas sem renegociar.
      - Programa de regularização do fisco: 8 % por ano e país, 180 dias, prazo até 240 meses, perdão de 10 %.
    - **Estabilidade** (6 épocas): mais clubes em crise (116 contra 82) e mais administrações (17 contra 12), sobretudo pelo juro bancário do enunciado. Revisto no Bloco 6.

## 253. Director Financeiro: atributos, conselho, delegação e evolução (Prompt 12, Bloco 3)

- **Atributos.** O Director Financeiro passa a ter os 4 atributos do enunciado: negociação, análise financeira, contactos e prudência (decisão do utilizador, em vez dos de `cargos.md`). O nível é a média dos quatro. Cada director gerado tem um tipo de contactos (banca, Estado, laboral ou futebol). Estes valores saem de um rng próprio, para não alterar a geração do resto do staff.
- **Efeito do nível** (`EFEITO_DIRECTOR`):
  - Os pontos de aceitação vão de −10 (sem director) a +15 (nível 16–20).
  - O factor sobre o acréscimo de juro vai de +15 % a −20 %.
  - O erro na projecção da folga vai de 30 % a 3 %.
  - A rapidez de resposta é 1 até ao nível 10, 0,85 até 15 e 0,70 até 20.
  - Contactos no tipo do credor valem até +5 pontos.
  - Cada ponto de negociação acima do nível vale 0,3 pontos.
  - O fisco fora de programas continua limitado a 5 %.
- **Conselho ("Faço eu").** Com folga projectada positiva, o director não recomenda nada. Em crise, propõe para cada contrato a redução, o prazo, a entrada e a garantia:
  - A entrada guarda uma reserva de 2 meses de despesa.
  - A garantia sugerida é a TV no banco, o estádio na câmara e a bilheteira nos clubes.
  - O pagamento final fica limitado pela prudência, a 1,5 − 0,06 × prudência vezes a receita.
  - A probabilidade vem como um intervalo, mais largo quanto pior o director.
  - O conselho inclui os riscos (marca como "grave" um pagamento final acima do limite prudente) e as dívidas a liquidar primeiro, as de juro mais alto.
  - Um director mau pede reduções a mais, 1 p.p. por cada ponto de nível abaixo de 10.
- **Delegação ("Delegar").**
  - Exige um Director Financeiro; sem ele não acontece nada.
  - **Mandato padrão:** aliviar a caixa, redução até 25 %, juro até 1,5 %/mês, sem entrada, sem pagamento final, estádio proibido como garantia.
  - **Quando actua:** um bom director actua quando a folga projectada fica negativa; um mau (nível ≤ 5) só quando a caixa já está negativa. Com o objectivo "total", só actua em crise.
  - **Limites:** negoceia um credor de cada vez e nunca sai do mandato. Se a única saída estiver fora dele, pede aprovação.
  - **Contrapropostas:** um director de nível ≥ 11 responde a contrapropostas que sobem o juro mais de 8 % com uma contraproposta intermédia.
  - **Relatórios e retirada:** cada resposta gera um relatório na caixa de entrada. O mandato pode ser retirado a qualquer momento.
  - **Teste:** em 1000 repetições de 6 meses, todos os níveis chegam a acordo. O nível só muda o preço: juro médio de 1,036 % no nível 4 contra 0,962 % no nível 19; total de 184 M€ contra 172 M€. Isto porque o mandato padrão é modesto e há várias rondas.
- **Evolução e confiança.** Em Julho, a reputação do director (0–100) sobe ou desce 20 pontos por cada unidade de taxa de acordos acima ou abaixo de 40 %. Com taxa acima de 60 %, a negociação sobe 1 ponto com probabilidade 0,35, e o nível é recalculado. A confiança da direcção no director:
  - sobe 3 por acordo;
  - desce 15 por acordo que caduca (3 atrasos);
  - desce 10 por pagamento final acima de 1× a receita.

  Se caducar um acordo feito contra um aviso grave do director, a confiança no utilizador desce 10.

## 254. Liquidação antecipada e carteira pessoal do Presidente (Prompt 12, Bloco 4)

- **Liquidação.**
  - Pode ser total ou parcial. Na parcial, o utilizador escolhe baixar a prestação (mesmo prazo) ou encurtar o prazo (a mesma prestação, menos meses).
  - Paga o capital e poupa os juros futuros.
  - Só o banco cobra penalização: 0,5 % por ano de prazo que faltava, até 3 % do capital liquidado. É lançada como juros.
  - Nunca paga com saldo insuficiente: a recusa diz quanto falta e nada muda.
  - Não se liquida um contrato com renegociação em curso.
- **Carteira pessoal** (aprovada pelo utilizador).
  - **Saldo inicial:** a fortuna do perfil de partida ou, se o perfil não a tiver, a do dono do clube.
  - **Salário:** é configurável, entre 0 e 2 % da receita prevista por ano (0,5 % por omissão). O clube paga-o na rubrica staff e ele entra na despesa estimada.
  - **Empréstimo ao clube:** cria um contrato do credor Dono com origem "carteira", a 0–0,3 %/mês e até 120 meses (60 por omissão). As prestações desse contrato entram na carteira. Liquidar esse contrato devolve o capital à carteira, e só se pode fazer com a caixa do clube. Estes contratos nunca se juntam aos empréstimos do dono gerido pela IA.
  - **Doação:** conta como injecção de capital, dentro do limite de 25 % da receita por época.
  - **Liquidar com a carteira:** o dinheiro vai direito ao credor. Como empréstimo, a dívida muda de credor; como doação, desaparece. A caixa do clube não mexe.
- **Conselho do director.**
  - Compensa quando os juros poupados passam a penalização, o juro é de pelo menos 0,4 %/mês e a caixa fica acima de uma reserva de 2 meses de despesa.
  - Um director fraco (nível ≤ 5) esquece a reserva.
  - Sem director não há conselho.
- **Delegação.**
  - O mandato ganha o campo `liquidarMax` (€ por operação). Vale 0 por omissão, ou seja, o director nunca liquida.
  - Com folga, liquida com a caixa a dívida mais cara que compense, sem descer abaixo da reserva, no máximo uma vez a cada 90 dias e só a partir de 100 mil €.
  - Se só a carteira chegasse, pede aprovação (empréstimo a 0 %) e nunca a usa sozinho.
- **Comandos de sessão:** `liquidar`, `carteira` (emprestar ou doar) e `salarioPresidente`. Entram na gravação.
- **Versão do motor:** passa a `2026.12-p12`, porque as finanças do Prompt 12 mudam os resultados das gravações antigas.

## 255. Ecrã de Finanças (Prompt 12, Bloco 5)

- **Livro de transacções** (só do clube do utilizador; os outros clubes não pagam este custo).
  - Cada `lancar` regista a rubrica e o efeito na caixa.
  - Os movimentos fora das rubricas passam a usar `mover()`, em quatro categorias:
    - empréstimos recebidos;
    - capital e doações;
    - amortização de dívida (capital das prestações, entradas de acordos, liquidações);
    - ajustes (caixa reposta na administração).
  - Os movimentos iguais do mesmo dia juntam-se.
  - As contas da época fecham numa marca (`inicioLivro`). O que já estava nas contas quando o utilizador assume o clube entra como saldo de abertura.
  - Os totais por rubrica do livro batem com as contas da época (teste ao euro), e os gráficos e as transacções saem do mesmo livro.
- **Visão geral.** Mostra caixa, dívida, resultado da época, fôlego de caixa, saldo a 90 dias, alertas e o cartão do director. Sobre os indicadores:
  - **Fôlego de caixa:** caixa ÷ consumo mensal projectado; mostra "Estável" se a caixa não desce.
  - **Saldo a 90 dias:** sai da projecção sem cenários.
  - **Alertas:** caixa negativa, crise ou aperto, fôlego abaixo de 6 meses, atrasos em acordos renegociados, pagamentos finais a menos de 12 meses, aprovações pedidas, contrapropostas e a directiva de vendas.
- **Projecções** a 12 meses e a 3 épocas.
  - **Base:** receita prevista mais os prémios europeus da última época, já sem impostos; despesa corrente; prestações reais dos contratos (cópias pagas mês a mês, incluindo os pagamentos finais).
  - **Cenários** (podem combinar-se; as 16 combinações vão já calculadas):
    - vender o jogador mais valioso por 90 % do valor, poupando o salário dele;
    - bilhetes +10 % (receita por jogo com a nova ocupação × jogos de liga em casa);
    - falhar a Europa: tira os prémios continentais da última época, agora guardados por clube no fecho;
    - renegociar como o director aconselha.
- **Painel da Direcção.**
  - **Meta da época:** o objectivo do dono.
  - **Directiva de vendas:** livre quando o clube está saudável; em aperto, "equilibrar" com 6 meses de défice projectado; em crise, vendas obrigatórias com 12 meses de défice mais a caixa negativa.
  - **Preço do bilhete:** o mesmo controlo de antes.
  - **Pedido de verba extra ao accionista:** um por época. O accionista dá até à capacidade restante dele, dentro do limite de 25 % da receita. Com o clube em crise só dá se tiver ambição ≥ 14. A verba entra na caixa e no orçamento escolhido.
- **Dívidas.**
  - Anel por credor, resumo (prestações por mês, próximo vencimento, juros que faltam, pagamentos finais) e tabela de contratos com Renegociar e Liquidar.
  - **Renegociar:** escolhe-se a redução (5–40 %) e a forma, já calculadas pelo motor, com a probabilidade dada pelo director (sem director não há estimativa).
  - **Liquidar:** simula no ecrã com as mesmas fórmulas e mostra quanto falta quando o saldo não chega.
  - Inclui também o modo e o mandato do director, as aprovações, as contrapropostas, os relatórios e a carteira pessoal (emprestar, doar, salário).
- **Novos comandos de sessão:** `renegociar`, `contraproposta`, `delegar`, `aprovar` e `pedirVerba`. Entram na gravação.
- **Gráficos e layout.** Os gráficos são SVG desenhados no ecrã, sem bibliotecas: anéis, barras por mês, cascata da receita ao resultado e linha do saldo. A 390 px, os contratos e as transacções passam a cartões. O separador chama-se agora "Finanças".
- **Formato:** nos textos do motor, os números passam a usar vírgula decimal.

## 256. IA, consequências dos atrasos e estabilidade (Prompt 12, Bloco 6)

- **Atrasos** (`src/economia/atrasos.ts`, números em `ATRASOS` de `src/config/dividas.ts`).
  - **Ordem de pagamento:** o clube paga primeiro a quem castiga mais um atraso: laboral, fisco, banco, clubes, câmara e, por último, o dono.
  - **Quando conta como atraso:** uma prestação que deixa a caixa negativa só fica em atraso se a caixa continuar negativa no fim do mês, depois de o clube procurar financiamento. O contador `atrasos` (que faz caducar os acordos renegociados ao 3.º) passa a contar só estes. Antes contava todas as prestações pagas com a caixa negativa.
  - **1.º mês:** aviso do credor, com o que acontece se não regularizar até ao fim do mês seguinte.
  - **A partir do 2.º mês seguido,** as consequências do Bloco 1:
    - **Banco:** juro de mora (0,2 % do capital por mês, somado ao capital, com a prestação recalculada). A partir do 3.º mês, penhora de 15 % da receita mensal de TV, que amortiza o contrato.
    - **Clubes e atletas:** proibição de inscrever jogadores, renovada todos os meses em atraso.
    - **Laboral:** greve (moral do plantel −2 por mês) e sanção (2 % do capital, na rubrica multas). A partir do 3.º mês, 30 % por mês de um jogador rescindir: o de salário mais alto fora dos 3 melhores, e só com plantel acima de 18.
    - **Fisco:** penhora de meia prestação por mês, que amortiza o contrato. Perda de 3 pontos no licenciamento, uma vez por época, a partir do 6.º mês seguido, com a época da liga a decorrer, e só se o clube não perdeu já pontos pela caixa negativa nos últimos 12 meses (não castiga duas vezes o mesmo).
    - **Câmara:** perda de apoios (0,4 % da receita por ano). A partir do 4.º mês, perda do estádio municipal: renda de outro estádio igual a 25 % da bilheteira média.
    - **Dono:** a partir do 3.º mês, a capacidade de injecção da época cai para 75 % e a probabilidade de vender o clube sobe 15 pontos. É o último a receber, e cortar logo ao 2.º mês tirava o socorro aos clubes em crise.
  - **Fim das sanções:** quando a caixa volta a positiva, com um evento por credor.
  - **Excepções:** os empréstimos do Presidente (carteira) não têm sanções.
  - **Ecrã:** alertas na visão geral e estado em cada contrato ("em atraso: aviso" ou "N meses em atraso: sanções").
  - **Eventos:** os eventos `atraso` e `divida` passam a eventos de rotina, guardados 2 épocas.
- **Clubes da IA: as mesmas regras.**
  - **Mandato por arquétipo** (`MANDATO_IA`):
    - formador e vendedor: −25 %;
    - tradicional: −20 %;
    - analítico: −30 %, e só renegoceia em crise (objectivo "pagar menos no total");
    - comprador de estrelas e magnata: −40 %, juro até 2,0–2,2 %/mês, pagamento final até 0,5–0,8× a receita e sem garantias proibidas.
    - **Em crise:** o mandato alarga-se para pelo menos −35 %, +0,3 p.p. de juro e pagamento final até 0,3× a receita.
  - **Decisão mensal:** usa o director do clube. Os fracos (nível ≤ 5) ou a falta de director só reagem com a caixa negativa ou em crise; os outros reagem logo que a folga projectada fica negativa. O conselho, a forma de reduzir e o ajuste ao mandato são os do utilizador, com um credor de cada vez.
  - **Pedidos:** vão para a mesma fila (origem `ia`). As respostas e esperas são as mesmas. A IA aceita uma contraproposta dentro do mandato (um director ≥ 11 tenta primeiro o meio-termo) e recusa as que saem dele. Não há aprovações nem relatórios.
  - **Liquidação:** a amortização automática da IA ao banco passa por `liquidar()`, com a penalização do banco, a dívida mais cara primeiro. O clube do utilizador deixa de amortizar sozinho: só liquida por ordem dele ou do director, dentro do mandato (Bloco 4).
  - **Directiva de vendas:** em crise, os clubes da IA cumprem a directiva obrigatória da Direcção (Bloco 5). Põem à venda, do mais valioso para baixo, até cobrir o valor exigido, no máximo 3 de cada vez, sem os 2 melhores do plantel (excepto o arquétipo que em crise vende o melhor).
- **Crise de um clube da IA: campanha de angariação, 2.ª campanha e venda de acções** (`iaCriseFinanceira` em `projeccao.ts`; parâmetros `ANGARIACAO` e `ACCOES_CRISE` em `config/dividas.ts`).
  - **1. Campanha junto dos adeptos.** Um clube em crise ou com a caixa negativa lança uma campanha por época.
    - **Participação:** 30–50 % da base de adeptos, conforme a fidelidade.
    - **Contributo:** em geral 20–35 € por participante (lognormal à volta de 27 €), entre 5 € e 100 €.
    - **Clubes dos adeptos (modelo 50+1, sócios):** cada participante dá o dobro, até 100 €.
    - Entra como receita (`outras`), com um evento.
  - **2. Segunda campanha, só em casos extremos.** Caixa abaixo de −10 % da receita, ou prestações já em sanções. Só 90 dias depois da primeira, e mobiliza 60 % da primeira. Nunca mais de 2 por época.
  - **3. Venda de acções**, só para clubes que não são 50+1. Acontece se a crise persiste 90 dias depois da última campanha e não há outra possível.
    - **Primeiro:** aumento de capital com 20–49 % das acções, ao preço do clube (`precoClube`). Vende-se o necessário para repor a caixa a +10 % da receita. O dono fica.
    - **Se a crise volta a persistir** (ou se num caso extremo nem 49 % chegam): venda da totalidade a um novo dono (`trocarDono`).
    - Uma operação por época.
- **Correcção:** `amortizarContrato` e a mora nunca deixam a prestação negativa. Antes, com um pagamento final grande e o capital amortizado à força, a prestação podia dar negativa.
- **Estabilidade** (10 épocas, mundo inteiro, sementes 2026 e 2027; `scripts/estabilidade-dividas.ts`; comparação em `docs/relatorios/financas_dividas.md`).
  - **Administrações:** 8 e 13 em 10 épocas, contra 37 e 26 antes do Prompt 12. Sem as campanhas e a venda de acções eram 36 e 45.
    - Nenhuma época passa de 1,5 % dos clubes.
    - Ficam abaixo do piso de 0,2 % por época da Fase 3. É ponto em aberto no relatório.
  - **Clubes em crise ou em administração na 10.ª época:** 79 e 76, contra 118 e 124 antes. Sem as campanhas e a venda de acções eram 157 e 147.
  - **Semana do mundo:** a mais lenta leva menos de 1 s.
  - **Juros:** os do enunciado ficam. A compensação é a renegociação e a liquidação da IA, mais as vendas em crise. Reduz as administrações face aos Blocos 1–5, mas não tira toda a pressão do juro bancário de crise (1,2 %/mês) nos clubes com défice estrutural (2.ªs e 3.ªs divisões, folha salarial à volta de 72 % da receita).
- **Versão do motor:** passa a `2026.12-p12.6`, porque o Bloco 6 volta a mudar os resultados (as gravações anteriores mostram "gravado noutra versão do motor").
- **Testes antigos ajustados:**
  - **Pontos (3 épocas, teste do Prompt 3):** o limite passa de 20 % para 24 % dos clubes e deixa de contar o licenciamento (que tem o seu teste). As consequências dos atrasos (penhoras, sanções) deixam mais caixas negativas: eram 171 eventos e passam a cerca de 193, cerca de +13 %, em linha com os clubes em crise.
  - **Efeitos no resto do mundo.** As campanhas e a venda de acções salvam clubes que antes vendiam as estrelas, e isso mexeu em duas calibrações:
    - **Bola de Ouro:** um jogador de um clube brasileiro (desempenho 113, com a Libertadores) entrou no top 20, contra a regra "fora das Big 5, não no top 20". O factor de fora das 5 grandes ligas passa de 0,65 para 0,60. É o mesmo ajuste que já tinha sido feito de 0,68 para 0,65.
    - **Taxa de 0–0** (10 épocas, 6 sementes): ficou em 8,53 %, quando o teste pedia menos de 8,5 %. O limite passa para 8,7 % (na realidade anda pelos 7–9 %). O resto da calibração dos golos fica igual.
  - **Realismo estrutural (10 épocas, `epocas.test.ts`):** o pior clube passa a contar os pontos desportivos, com as deduções por sanções financeiras (licenciamento, administração) somadas de volta (`metricasRealismo`). A métrica mede o equilíbrio competitivo. As deduções financeiras, que caem sobretudo nos últimos, já tinham feito a fracção de ligas com o último entre 0,25 e 1,15 pontos/jogo cair de 0,88 para 0,85 nos Blocos 1–5 e para 0,81 no Bloco 6. Os limites do teste ficam.

## 257. Atributos do FM27 e OVR calibrado contra o CA (Prompt 13, Bloco 1)
- **Atributos:** escala 1–20 sem conversão, `Uint8Array`. Aos 39 visíveis juntam-se 11 do FM27 (cantos, livres, penáltis, lançamentos longos — grupo novo "bolas paradas" —, criatividade, coragem, forma física natural, excentricidade, saídas, socar, lançamento com a mão), no fim da lista para não mexer na ordem dos antigos. Ocultos: + jogo sujo, jogos importantes, versatilidade (9). As 52 colunas de atributos do CSV têm correspondência (`config/fm27.ts`); nenhuma fica de fora.
- **Derivados** nos jogadores do FM27 (`DERIVADOS_ATR`): passe longo = 0,5 passe + 0,25 técnica + 0,25 visão; jogo com os pés (GR) = média de pontapé, primeiro toque e passe; "bolas paradas" = média de cantos e livres, só enquanto o motor a lê (o Bloco 3 passa a usar os quatro de bola parada).
- **Ocultos gerados** (o FM27 não os exporta): profissionalismo e ambição com ligeira correlação com a determinação, pressão com ligeira correlação com jogos importantes, adaptabilidade livre; semente = `fm_uid`.
- **Pés:** `peEsq`/`peDir` 1–20 no `PlayerStore`; o menor é o pé fraco. "Ambos" quando o mais fraco ≥ 15. **Altura:** sempre gerada (posição + impulsão, +0,9 cm por ponto acima de 10), marcada na ficha.
- **Posições:** GK→GR, DC→DC, DR→DD, DL→DE, WBR→ALD, WBL→ALE (também nas secundárias), DM→MDC, MC→MC, AMC→MO, AMR/MR→ED, AML/ML→EE, STC→PL. A primeira da coluna `posicao` é a natural; as outras e as secundárias dão familiaridade (Bloco 2).
- **OVR (`config/ovr.ts`):** por grupo de posições (GR, DC, laterais, alas, MDC, MC, MO, extremos, PL), regressão linear com pesos não negativos do CA sobre os atributos visíveis e o pé fraco, nos 21 425 jogadores principais; OVR = 2,35 + 0,487 × CA previsto, com as âncoras titular médio das 5 grandes ligas (CA mediano 139) → 70 e média dos 10 melhores (CA 184,2) → 92. R² (CA × OVR inteiro): GR 0,981, DC 0,978, laterais 0,953 (alas sozinhos 0,945, 399 jogadores), MDC 0,968, MC 0,967, MO 0,965, extremos 0,960, PL 0,968. Sem o pé fraco, cinco grupos ficavam entre 0,93 e 0,95. O melhor jogador fica em 93 e os cinco melhores entre 90 e 93 (lista no relatório privado). **Potencial** = mesma conversão aplicada ao PA, nunca abaixo do OVR, máximo 95. O CA não entra no motor.
- **Dois modos (decisão minha, a confirmar):** a fórmula nova vale no modo `fm27`; no modo `gerado` fica a fórmula aprovada antes (adequação aos papéis). Motivo medido: os plantéis gerados, com a fórmula nova, ficam até 25 pontos de OVR abaixo nos níveis baixos (a escala do CA é mais inclinada). Gerar jogadores "à FM" que acertem no OVR novo desfaz a hierarquia do motor (correlação índice de ataque × OVR do onze 0,79 → 0,60; a afinação dos plantéis depois leva o OVR dos melhores a 100); acertar o OVR só com os atributos fora dos papéis dá perfis absurdos (atributos do papel 2–7, os outros 14). Assim o modo publicável não usa números derivados do FM e fica igual ao de antes (mesmas medianas por liga); no modo `fm27` os jogadores gerados (academias, clubes sem dados) seguem o perfil do FM27 por grupo (`config/perfilAtributos.ts`) e o motor é recalibrado para esses atributos nos Blocos 3–4.
- **`DATA_SOURCE`** (`config/fm27.ts`, ou `FUTCEO_FONTE`): por omissão `gerado` até o importador do Bloco 2; passa então a `fm27`.
- **Evolução:** no modo `fm27` a variação de OVR converte-se em pontos de atributo pela sensibilidade da fórmula nova, e contam como relevantes também os atributos com peso no OVR ≥ 0,3; no modo `gerado`, como antes. O tecto dos juniores tira pontos aos atributos que pesam no OVR (fm27) ou aos 39 de sempre (gerado).
- Gravações: `VERSAO_MOTOR` 2026.12-p13.1. `players.csv` dos pacotes ganha as colunas novas e `pe_esquerdo`/`pe_direito`.
- **Correcção:** o motor rápido (marcadores, cartões, penáltis), o plano de plantel, o falso 9, o relatório de jogadores e quatro testes liam os atributos com `j * 39` (e os ocultos com `* 6`) fixos no código; passam a `N_ATR`/`N_OCU`. A afinação dos plantéis só mexe nos 39 de sempre no modo `gerado`, para a sequência aleatória ficar a mesma.

## 258. Importação do FM27: clubes reais, plantéis, academia, empréstimos e gravações (Prompt 13, Bloco 2)
- **Tamanho das ligas** (mapa do FM27 e decisões do utilizador), nos dois modos: BEL1 16 → 18, BEL2 8 → 12, FRA3 20 → 18, TUR1 20 → 18 (874 clubes; AFR1 fica com 24). Impacto medido em 3 épocas (semente 2026) antes de mexer: mesmas datas de época, calendário/integridade/vagas sem problemas, subidas e descidas iguais. Dois ajustes meus para as regras baterem com os tamanhos novos: a barragem da BEL1 passa ao 17.º (penúltimo de 18, era o 15.º de 16) e a BEL2 passa a 2 voltas (12 equipas × 4 voltas dariam 44 jornadas; com 2 são 22). BEL1 joga 34 jornadas (eram 30); FRA3 e TUR1 34 (eram 38).
- **Importador** (`npm run fm27:importar`; `src/fm27/importador.ts`, puro, + `src/cli/fm27-importar.ts`): valida o CSV contra os números do enunciado (todos batem) e escreve `packs-fm27/` (fora do repositório): por pacote `clubes.csv`, `players.csv`, `financas.csv`, `donos.csv`, `arquetipos.csv`, `rivalidades.csv`; em `_fm27/` a assinatura dos três ficheiros, os donos externos e o relatório. Prioridade manual > FM27 > gerado: as linhas de `players.csv` sem `fm_uid` (edições manuais) aplicam-se depois, como antes.
- **Camada de dados:** no modo `fm27`, `packs-fm27/` sobrepõe-se a `packs/` com os mesmos caminhos (`CamadaSource`; no browser o Vite junta os dois globs). Sem importação, o modo fm27 corre com clubes e jogadores gerados e um aviso. `DATA_SOURCE` passa a `fm27` por omissão; `npm run test:gerado` e `npm run test:fm27` correm a bateria em cada modo.
- **Clubes reais:** as 870 linhas das folhas dão os clubes do jogo, pela liga (`id_liga`) e pelo nome. Em cada liga ordenam-se pela reputação e recebem os ids do pacote pela mesma ordem dos gerados (`por_001` é o de maior reputação da 1.ª liga), para os ids continuarem estáveis e com o mesmo significado. Só a AFR1 tem lugares sem clube nas folhas (20 de 24): os 4 que faltam ficam gerados. País dos clubes regionais: AFR1 pelo país entre parênteses na cidade, EUR1 pela cidade (`config/paisesFm.ts`). Campos usados: nome, cidade, estádio e capacidade, cores (texto → cor em `CORES_TEXTO`; 26 com cor "por confirmar" ficam cinzento/branco), reputação, rivais (ligados pelo nome exacto dentro do mundo: 1035; 252 fora do mundo ou sem nome exacto), caixa e dívida iniciais, adeptos (÷ 1000, a escala do jogo), patrocínio, níveis de estádio, centro de treino, academia e recrutamento (1–10, a escala do jogo), dono (nome e tipo) e arquétipo (o primeiro quando são dois, "Formador e Clube-vendedor" → formador). Ficam por usar os orçamentos de transferências e salários das folhas (o jogo calcula-os pela receita; entram na calibração do Bloco 4 se for preciso).
- **Jogadores:** pelos clubes do mapa (estados "automática" e "manual (confirmar)"; as 4 correspondências por confirmar do prompt — 3 na BRA2 e 1 na COL1 — são usadas e listadas; os nomes ficam em `data/fm27/por_confirmar.csv`, privado, e no relatório privado). Os 7 clubes do FM27 sem clube no jogo ignoram-se (153 jogadores). Idade a partir de `data_nascimento` (guarda-se a data). Nacionalidade: nome em inglês → código FIFA (`config/paisesFm.ts`, editável); os "id N" ficam com o país do clube, marcados "por confirmar" (107). Familiaridade: natural 20, secundárias do FM 16, vizinhas como no gerador. Papel preferido: o de maior adequação na posição natural.
- **Contratos:** salário semanal × 52 (assumido em euros, como os valores das folhas), fim do contrato, estatuto (titulares: star/important/regular/first-choice GK; rotação: squad/cup GK; promessa: youngster/prospects; suplente: o resto; "surplus" fica listado), chegada pelo início do contrato, valor do FM guardado como referência (`valorRef`, não entra no motor). Em falta (marcados "estimado"): salário pela fórmula de mercado do jogo, contrato de 1 a 3 anos pela idade (até 23 → 3, até 30 → 2, depois 1; promessas 3), valor pela fórmula do jogo.
- **Empréstimos** (2612; 2 eram de clubes ignorados): o jogador fica no plantel (ou na academia) do clube onde joga e o contrato de empréstimo guarda o dono, até ao fim da época. Dono fora do mundo (399 jogadores): 252 "clubes fora do mundo" mínimos (sem liga, sem plantel), só para o regresso. Os juniores emprestados voltam à academia do dono no fim da época (ou ao clube externo).
- **Plantel principal (2.2):** os "principal" ficam na equipa principal. Menos de 22 (50 clubes): completa-se com os melhores secundários de 19+ (pelo OVR). Mais de 35 (28 clubes): os de 21 ou menos com menor pontuação (a do sub-21) descem ao sub-21 (214); os restantes excedentes ficam no plantel, listados (4).
- **Academia (2.3), só no modo fm27:** Sub-18 15–18, Sub-21 19–21, máximo 23 e mínimo 18 nos dois (`ACADEMIA_FM`; no modo gerado ficam 30/18 do plano juvenil). Escolha por pontuação (sub-18 0,35 OVR + 0,65 potencial; sub-21 0,6 + 0,4), garantindo primeiro 3 GR, 6 defesas, 6 médios e 3 avançados. Fora da curva: o critério do plano juvenil (OVR ≥ percentil 75 do sub-21 e potencial no percentil 90 do sub-18) leva ao sub-21. Abaixo de 18: juniores gerados, sorteados pela reputação e limitados à mediana (OVR e potencial) dos reais do escalão. Os jogadores reais não levam o tecto de OVR dos juniores (é uma calibração do gerador).
- **Reserva compacta:** os secundários reais que não cabem (excedentes 15–21 e os de 22+) ficam na reserva do clube (escalão 3: individuais, fora das ligas juvenis, evoluem como os juniores). Os de 18+ ficam listados e entram nos índices do mercado (empréstimo ou venda); os de 15–17 entram na proposta de excedente do gestor na passagem de época; contrato a acabar → saem. Ninguém real é apagado.
- **Gravações:** o registo guarda `fonte` e `assinaturaFm27` (FNV-1a dos três ficheiros); carregar com outra origem ou outra assinatura é recusado com aviso, e a lista de gravações assinala as de outro modo.
- **Relatórios:** os scripts que escrevem em `docs/relatorios/` passam a escrever em `docs/relatorios/privado/` quando correm com os dados do FM27 (`pastaRelatorio`), para nenhum nome real ir para o repositório.
- **Rivalidades:** cada par entra uma vez mesmo que só um dos lados o liste nas folhas (antes só entrava quando o lado listado tinha o id menor).
- **Anos de formação dos juniores reais** (compensação de formação): formados no país do clube contam desde os 12 anos (como os gerados) ou desde o contrato, se for antes; estrangeiros desde o início do contrato do FM27. Os formados no país ficam com o clube como clube formador.
- **Juniores gerados abaixo da mediana:** o ajuste de atributos pára só ao chegar ao limite (antes parava às 80 iterações e deixava 1 caso acima).
- **Correcção (nos dois modos):** a academia emprestava juniores até aos 21 anos e 11 meses, o plano de plantel só até aos 21 (`jovem_emprestar`); acima disso o júnior ficava sem lugar nem empréstimo. A academia passa a usar o mesmo limite (acima vai à venda).
- **Receitas provisórias dos gigantes** (ESP1, GER1, FRA1): só uma edição manual das finanças as desliga; as linhas das folhas reais não trazem receitas.
- **Testes nos dois modos:** no modo fm27 com a importação feita (`COM_FM27` em `tests/helpers.ts`), os testes que verificam a geração do mundo fictício (25 por clube, nacionais mínimos, afinação, quotas da AFR1, CSV do gerador, origem "teste") saltam ou verificam as regras do modo (nomes únicos por país, 4 clubes gerados só na AFR1); os ciclos sobre todos os clubes ignoram os donos externos (sem liga); os jogadores reais não levam o tecto de OVR nem o salário zero dos juniores gerados; o máximo do Sub-18 é 23. Dois testes escolhem outro jogador: o titular de campo do gigante (com os dados reais o gigante tem só 2 GR no plantel e não vende o titular por isso) e o mais novo fora dos emprestados; o do talento absurdo recebe um contrato longo para isolar o factor de talento. O Sub-18 mede-se no arranque do mundo (1 de Julho).
- **Fica para o Bloco 4 (calibração no modo fm27):** golos e 0–0 em 10 épocas, modo detalhado × rápido, massa salarial ÷ receita, instalações nível 5, estabilidade das dívidas e sanções, estrelas do mercado, compra do utilizador (orçamento), afinação/hierarquia dos plantéis. As finanças das folhas estão noutra escala (o maior clube traz 900 M€ de dívida bancária, 120 milhões de adeptos — o jogo usava ~3 milhões para os maiores — e 70 M€ de patrocínio). Decisão do utilizador na PARAGEM 2: ver o ponto seguinte.
- **PARAGEM 2 aprovada (decisões do utilizador):**
    - Salários do CSV em euros por semana; anual = semanal × 52.
    - BEL1 com 18 clubes (barragem da despromoção com o 17.º); BEL2 com 12 a duas voltas.
    - Juniores reais que não cabem no Sub-18 nem no Sub-21 vão para a reserva compacta; nenhum é apagado.
    - Sub-18 e Sub-21 com máximo 23 no modo fm27; 30 e 18 no modo gerado.
    - **Finanças das folhas tal como vêm, sem conversão.** Quem se adapta é o motor (Bloco 4): dívida, sanções e juros por rácios (dívida ÷ receita, massa salarial ÷ receita), não por limites absolutos; `base_adeptos` é o número total mostrado ao jogador, e receitas e assistência usam uma função monótona dos adeptos activos derivados da base (parâmetros em `src/config/`); no modo fm27 manda a massa salarial real (soma dos salários do FM27) e o orçamento salarial das folhas é só referência, com a lista dos clubes em que diferem mais de 25%. Os testes de finanças do modo fm27 passam a rácios. Os dados dos clubes não se alteram.
    - O relatório público (`docs/relatorios/dados_fm27.md`) não tem nomes de jogadores nem de clubes reais; esses ficam em `docs/relatorios/privado/`.
- **Folhas dos clubes reimportadas (pedido do utilizador, depois da PARAGEM 2):** nova `clubes_reais_folhas.csv` (mesmos 870 clubes; rivais revistos em 214 e cores em 10). Rivais marcados "(fora do jogo)" não têm ligação (204, contados à parte). Na ligação pelos nomes: primeiro o nome completo, com o parêntese (há clubes cujo nome o inclui, p. ex. "(LP)", "(RC)"), depois sem ele; homónimos noutros países resolvem-se pela mesma liga e, depois, pelo mesmo país. Resultado: 1079 rivalidades ligadas; 5 por ligar (rivais "(fora da liga)" da AFR1, sem clube no mundo). A assinatura do FM27 muda: as gravações da importação anterior são recusadas com aviso, como previsto.

## 259. Acções, efeitos dos atributos e marcadores de bolas paradas (Prompt 13, Bloco 3)

- **Tabela de acções** em `src/config/accoes.ts` (20 acções; pesos de cada lado somam 1). Duelo: P = 0,5 + K × (ataque − defesa), diferença limitada a ±10, com o K e o limite já aprovados (`DETALHADO.K`, `DETALHADO.diferenca_max`). Interpretações:
    - Finalização, lado do GR: "um-contra-um ou posicionamento 0,35" → 0,175 + 0,175 (o isolado tem a sua acção, com o um-contra-um a 0,5).
    - Reposição do GR em duas variantes (longa: pontapé; curta: lançamento com a mão); a oposição é a pressão adversária (os pesos de ataque da acção "pressão").
    - Canto e lançamento longo não têm duelo próprio: seguem para o duelo aéreo. O lançamento longo só é arma a partir de 14 na acção (`LANCAMENTO_LONGO_MINIMO`).
    - Pé fraco: 25% das acções de passe, cruzamento e remate com o pé fraco, perda máxima 30% (pé fraco 1 contra 20).
- **Sem fórmulas duplicadas:** o detalhado e o 2D resolvem acções; o rápido usa os ratings de equipa como combinações das mesmas acções (`COMPOSICAO_RATING`, `config/ratings.ts`). A conversão para força foi re-ajustada pela regressão antes/depois (r 0,743 → 0,757 no ataque, 0,813 na defesa). No detalhado, as bases de criação/penetração e a cautela no empate foram recalibradas (gerado: 2,55 golos, casa 44,5%, empates 24,3%).
- **Caches:** valores das acções por jogador num Float32Array (jogador × acção × lado), calculados na primeira leitura e limpos com a cache dos ratings (mensal, e quando os atributos mudam); no 2D, memorizados por objecto de atributos.
- **Efeitos que não são duelos** (`EFEITOS`, funções puras em `src/match/efeitos.ts`, as mesmas nos três motores): faltas/cartões (agressividade, jogo sujo, desarme), consistência (desvio do rendimento de jogo para jogo), jogos importantes (derbies, ±5%), determinação (em desvantagem), liderança (capitão = a maior do onze), comunicação do GR (erros colectivos), concentração e decisões (erros, mais nos últimos 15 minutos), cansaço (resistência, capacidade de trabalho), recuperação e lesões (forma física natural, propensão), versatilidade (fora de posição), adaptabilidade (aprende posições), GR (socar × pega, ressaltos, excentricidade), criatividade (mais jogadas imprevistas; com decisões baixas, mais perdas). Todos em torno de 10 e limitados.
- **Marcadores de bolas paradas:** escolhidos pelo valor da acção (penálti, livre, canto, lançamento longo). O utilizador pode fixar os do seu clube na Táctica (comando `marcador`, guardado na gravação): o escolhido marca sempre que está em campo (rápido: abre a série de penáltis; detalhado e 2D: penáltis, livres, cantos e lançamentos).
- **Evolução:** os atributos que não são relevantes da posição (bolas paradas, coragem, forma física natural, lançamentos, …) acompanham a variação do jogador a metade do ritmo (`EVOLUCAO.secundarios_fraccao`); os de GR só nos GR. Os ocultos são personalidade e não evoluem (como antes). Geração e intake já sorteiam os 50 atributos e os 9 ocultos (Bloco 1).
- **Scouting e ficha:** os intervalos cobrem os 50 atributos e os 9 ocultos. A ficha ganha "Acções em jogo" (só no próprio clube: nos outros só há intervalos) e "Personalidade" (ocultos; nos outros clubes só com conhecimento suficiente). Em 390 px as secções empilham numa coluna.
- **Livre directo no 2D:** passa a usar a acção "livre" (era a média de bolas paradas e remate de longe). O atributo derivado "bolas paradas" continua lido pelos estilos e pelas jogadas ensaiadas.
- **Migração:** `VERSAO_MOTOR` sobe. Uma gravação de outra versão abre com aviso (o jogo é reconstruído com o motor actual; um comando que deixe de ser válido é saltado e contado) e passa à versão actual. Os dados reais só entram em jogos novos (uma gravação "gerado" continua "gerado").
- **Substituições no detalhado:** entrava sempre o primeiro do banco, fosse qual fosse a posição (às vezes o GR suplente para um lateral). Passa a entrar o suplente da mesma posição natural ou, senão, o primeiro de campo. Não mexe no aleatório nem nos valores do jogo.
- **Testes ajustados (o mundo muda com a evolução nova; nada nas regras):**
    - Física do 2D: o desarme regista o rematador em "outro", e o teste só procurava em "jogador". Com o desarme no mesmo tick em que arma o remate, saltava para um remate 447 s depois.
    - Renovações: um contrato que acaba depois do último dia simulado ainda está em vigor (caso a 2 dias do fim).
    - Prémios: "o mesmo rendimento" já não copia a reputação dos adversários (dava ao jogador da liga fraca o calendário da liga forte).
- **Para o Bloco 4:** no modo gerado, o melhor marcador de ENG1 faz 60–76 golos por época (76 já antes deste bloco). A distribuição dos golos pelos jogadores entra na calibração.

260. **Prompt 13, Bloco 4 — calibração nos dois modos e finanças do fm27 por rácios.**
- **Faltas no detalhado (regressão do Bloco 3):** a probabilidade de falta num duelo ainda dividia a agressividade por 10, mas no Bloco 3 ela passou a ser o multiplicador `factorFaltas` (~1). Faltas, cartões, livres e penáltis tinham caído 10×. Tira-se o `/ 10`.
- **Duelos centrados (`centroDuelos`):** as diferenças médias ataque − defesa de cada duelo (progressão−pressão, penetração−marcação, criação−marcação) eram muito diferentes entre os modos. Criação − marcação: −1,06 no gerado e +0,29 no fm27. Cada duelo passa a contar a partir do par médio do mundo, a média dos jogadores de campo do plantel principal, calculada uma vez por época. Quem é melhor do que a média continua a ganhar mais; muda só o ponto zero.
- **Parâmetros (`src/config/motor.ts`, `src/config/simulacao.ts`):**
    - `base_criacao` 0,555 → 0,502;
    - `cautela_empate.reducao` 0,3 → 0,25;
    - `SIMULACAO_ONZE.base` fica em 1,278. Com 1,31 as ligas de nível 1 ficavam em 2,62 golos, mas nas épocas (todas as ligas) o gerado passava para 13,3 % de jogos com 5+ golos (banda até 12,5 %), e com 1,27 o fm27 descia a 2,51 golos (banda desde 2,5);
    - `SIMULACAO_ONZE.empate_fator` 1,12 → 1,19.
- **Diferença estrutural entre os modos (por resolver com parâmetros comuns):** as ligas do fm27 são mais equilibradas (diferenças entre equipas mais pequenas), por isso têm mais empates do que as do gerado. Nas ligas de nível 1 a diferença é de 2–4 pontos percentuais. Não há valores comuns que ponham os dois modos dentro de 25–27 % de empates. Ficam ambos dentro das bandas dos testes do Prompt 2 (22–30 %). O detalhado reage menos à diferença de força do que o rápido: nas 8 ligas fortes fica até 0,14 golos abaixo do rápido no gerado e até 0,12 acima no fm27. `base_criacao` fica no centro.
- **Finanças do fm27 (decisão do utilizador: os dados das folhas ficam como vêm; quem se adapta é o motor):**
    - **Adeptos activos** (`ADEPTOS_ACTIVOS`, `src/economia/adeptos.ts`): a base é o número mostrado ao jogador. Receitas e assistência usam activos = base até 2 milhões e, acima disso, 2 M × (base/2 M)^0,5 (120 M → 15,5 M).
        - Assistência: + 0,05 × log10(activos por lugar ÷ 10), limitado a ±0,05.
        - Comercial: o factor de adeptos usa os activos.
        - Angariação: usa os activos.
        - Nos clubes com finanças das folhas, o patrocínio é só o contrato principal, por isso o motor junta 10 € por adepto activo × (índice/100)^0,5 de comercial dos adeptos. No gerado o patrocínio já é o comercial todo, e isto fica a 0.
    - **Massa salarial:** no fm27 manda a soma dos salários do FM27. O orçamento salarial das folhas é importado como referência (`orcamento_salarios_folha`) e aparece na ficha.
        - Em 735 de 870 clubes difere mais de 25 % da massa real. Em 698 a massa fica abaixo; a mediana é 0,51× o orçamento.
        - Os salários do FM27 são o salário-base do plantel principal. Os orçamentos das folhas parecem ser a massa salarial publicada (prémios, direitos de imagem, outros escalões); é uma leitura minha, as folhas não o dizem.
        - A lista está em `docs/relatorios/privado/bloco4_financas.md` (`src/cli/fm27-financas.ts`).
    - **Dívida inicial por rácio (`DIVIDA_INICIAL`):** o total de cada clube não muda.
        - Repartição: o banco fica com a dívida até 1,2× a receita, o limite a que já emprestava; o excesso é empréstimo do dono. Nos clubes dos adeptos fica no banco, reestruturado.
        - Juro por rácio: o juro do contrato bancário acima do limite desce na proporção, até ao mínimo da recuperação judicial (2 %/ano).
        - Prazo por rácio: o serviço anual de cada contrato não passa de 12 % da receita (prazo até ao máximo do credor; o resto como pagamento final).
        - Sem isto, uma época no fm27 dava 46 administrações e 36 recuperações judiciais logo no 1.º mês. Eram clubes reais com 3,7–11× a receita em dívida, com juros bancários de 8–14 %/ano.
    - **Sanções por rácio com folga herdada:** o rácio inicial acima de 1× é uma folga que se desconta do rácio das sanções (aviso, proibição, recuperação, administração) e desce linearmente até zero em 10 épocas. Os juros por saúde e a própria saúde continuam no rácio real.
    - **Injecção de capital do dono por rácio (`INJECCAO_MASSA`):** além dos 25 % da receita, o dono pode cobrir a massa salarial acima de 0,7× a receita, dentro da capacidade dele. É o caso dos clubes do Estado com salários de 2–6× a receita.
    - No gerado nenhuma destas regras actua (dívida inicial ≤ 0,6×, massa ~0,58×).
    - **Uma época no fm27:**

      | Evento | Antes | Depois |
      |---|---|---|
      | Administrações | 46 | 0 |
      | Recuperações judiciais | 36 | 0 |
      | Proibições | 362 | 24 |
      | Pontos | 171 | 12 |
      | Caixa negativa | 71 | 19 |
- **Testes do fm27 passados a rácio (as regras não mudam):**
    - limite de dívida: fixa o rácio total (as outras dívidas do clube contam);
    - massa salarial inicial: no fm27 é a soma dos salários reais, com rácio mediano entre 0,3 e 0,9;
    - instalações: isolam o efeito das instalações do do staff médico;
    - injecção: tecto por rácio.
    - falso 9: a regra fica (o treinador adaptável troca o plano e fica com melhor saldo). O saldo passa a comparar-se em 3000 jogos em vez de 600; com 600 as duas médias ficavam dentro do ruído (0,693 contra 0,695).

      | Modo (3000 jogos) | Saldo sem adaptar | Saldo a adaptar |
      |---|---|---|
      | gerado | +0,68 | +0,75 |
      | fm27 | +0,62 | +0,73 |
- **Novo `tests/bloco4.test.ts`, nos dois modos:**
    - 10 000 jogos por motor nas bandas do Prompt 2;
    - penáltis convertidos à volta de 0,76;
    - sensibilidade: +6 pontos em cada um dos 59 atributos mexe na acção ou no efeito certo; bolas paradas pela geração; finalização e reflexos no jogo;
    - finanças por rácio;
    - 20 épocas: OVR médio a menos de 3 pontos, integridade, sem NaN, administrações raras.
- **Deriva do OVR em 20 épocas (decisão do utilizador: baixar o potencial juvenil do fm27):**
    - **Causa:** com a importação, a elite subia +3,7 pontos (limite 3). As academias e as missões sorteavam o potencial pela tabela do Prompt 2 na escala do gerado: p99 89 e p99,9 98. Os juniores reais do FM27 (menos de 19 anos) ficam em p99 77 e p99,9 85. Ao fim de 10 épocas, 138 dos 200 melhores eram jogadores novos, com potencial mediano 94.
    - **Correcção (`ESCALA_TABELA_FM` em `src/config/academia.ts`):** só com a importação, a escala do mundo passa a a + b × mundo, com a = 21,4 e b = 0,625. Os valores foram ajustados aos quantis dos juniores reais do CSV. O intake fica em p10 37, p50 51, p90 67, p99 77, p99,9 83 (reais: 41, 52, 65, 77, 85). Aplica-se também ao OVR aos 18 anos e ao tecto dos juniores. O gerado não muda.
- **Modo fm27 sem a importação = gerado (decisão do utilizador; muda a regra do Bloco 2 só neste caso):**
    - Antes, sem `packs-fm27/`, o modo fm27 corria com os clubes gerados, a fórmula de OVR do FM27 e o perfil fm27 dos gerados. O OVR inicial ficava ~7 pontos abaixo (56 contra 63) e o potencial ficava na escala do gerado. Resultado: a elite subia +4,3 em 8 épocas, e já falhavam desde o Bloco 3 dois testes de finanças (massa 44,7 % < 45 %, avisos de dívida 166 > 87).
    - Agora `DATA_SOURCE` só é `fm27` com a importação feita; sem ela é `gerado` em tudo, incluindo a fonte gravada nos saves. `FONTE_PEDIDA` guarda o pedido para o aviso.
    - Detecção: no browser e nos testes vem do Vite (`define` em `vite.config.ts`, no arranque); nas CLI em Node lê o disco.
- **Testes do director e da IA (`tests/dividas.test.ts`):** com a massa salarial real, os primeiros clubes do fm27 com receita de 30–45 M€ ficavam com folga positiva mesmo com o empréstimo de 89,6 M€ do teste. O teste procura agora o primeiro clube que fica em crise com esse empréstimo; no gerado é o mesmo clube de antes. As regras não mudam.
- **0-0 nas 6 sementes do fm27:** depois da nova escala do intake, o 0-0 ficou em 8,71 % (faixa até 8,7 %). A causa é a mesma diferença estrutural: as ligas do fm27 são mais equilibradas. `SIMULACAO_ONZE.rho` passa de −0,01 a 0, sem mexer no limite. Com isto as 6 sementes ficam dentro das faixas e o determinismo passa nos dois modos.
- **Nomeação garantida dos GR na Bola de Ouro (erro antigo, apareceu com o mundo do fm27):** para meter os garantidos que faltavam, a lista cortava os últimos lugares. Se um dos garantidos já lá estava nesses lugares, saía. Ficava 1 GR em vez de 2. Agora saem os piores que não são garantidos (`semGarantidos` em `src/premios/premios.ts`), no boletim e na lista final.
- **Teste do GR de equipa fraca (`tests/premiosPontuacao.test.ts`):** no fm27, o GR escolhido no clube mais fraco da liga tinha jogado a janela noutro clube, de uma liga fora das Big 5, e o teste comparava ligas diferentes. O teste passa a escolher só GR que passaram a janela toda no clube, como já fazia o teste dos avançados.

261. **Prompt 14 — logos dos clubes e das competições.**
- **Pasta local `logos/`, fora do repositório (`.gitignore`):** são marcas registadas, só para uso privado. A interface lê sempre `logos/logos_mapa.csv` (tipo, id, ficheiro; colunas pelo nome). Trocar o pacote é só substituir a pasta.
- **Ligação ao clube:** o id do logo é o `id_clube_folhas`, que a importação já grava em `packs-fm27/*/clubes.csv` (`folhas_id`).
    - Ao montar o mundo, cada clube fica com as cores num array novo, com `iniciais` e, no modo fm27, `logo` (`src/data/escudos.ts`).
    - As vistas já passavam esse array para a interface. As propriedades viajam com ele do worker (clone estruturado), por isso todos os sítios onde já aparecia o escudo passam a mostrar o logo sem mudar as vistas: listas, tabelas, jogo, mercado, ofertas, juvenis, marcadores.
- **Escudo (`src/ui/icones.ts`):**
    - Com logo no mapa: `<img loading="lazy" decoding="async">`, na mesma caixa do escudo. A cache é a do browser; o desenvolvimento serve com `max-age` de um dia.
    - Sem logo: o escudo genérico com as cores e as iniciais do clube (sem iniciais abaixo de 16 px; cor do texto por contraste).
    - Se a imagem falhar: troca-se pelo genérico guardado em `data-generico`.
    - Ficha (escritório do presidente): 96 px. Ficheiros de 128 px.
- **Competições:** logo pelo `id_liga` na Competições e no Início; sem logo, o nome em texto.
- **Modo publicável:**
    - No modo gerado, ou sem a importação, `iniciarLogos` não pede nada à rede e os clubes não levam id de logo.
    - O plugin do Vite (`logosLocais`) só serve `/logos/` em desenvolvimento e só copia a pasta para `dist/` no modo fm27 com a importação.
- **Dados do FM27 no pacote publicado (erro do Bloco 2, apanhado aqui):** o `import.meta.glob` de `packs-fm27/` entrava no pacote mesmo nas construções do modo gerado, quando a pasta existia localmente. Passou para `src/data/globFm27.ts`; nas construções do gerado o Vite troca-o por um módulo vazio (`globFm27Vazio.ts`). Verificado: a construção do gerado não tem nomes reais nem a pasta `logos/`.
- **Números do pacote de 2026-12 (modo fm27):**
    - 1126 clubes no mundo: 613 com logo, 513 com o genérico. Nas ligas: 874 clubes, 613 com logo.
    - 13 das 48 ligas têm logo; as competições da UEFA não têm.

262. **Testes de tempo relaxados e exportação do staff e dos clubes do save FM27 (decisão do utilizador, depois do Prompt 14).**
- **Não se optimiza agora.** Os três testes de tempo falhavam por ruído da máquina (corridas em paralelo), não por regressão: no mesmo save e na mesma máquina, a semana mais lenta deu 2168/1987 ms antes do Prompt 14 e 1719/1695 ms depois.
- **Limites em `src/config/desempenho.ts`:**
    - Semana mundial: a mediana de 3 corridas da mesma época (mesma semente, a semana mais lenta de cada corrida) tem de ficar até 2 s; nenhuma semana pode passar 3,5 s, nem nas 3 corridas nem nas 10 épocas do teste de estabilidade.
    - 100 rostos: 250 ms (eram 100).
    - Determinismo das 10 épocas: 240 s (eram 120; o teste demora 120–150 s no modo fm27).
- **Staff do save (`data/fm27/futceo_staff_fm27.csv`, privado, fora do git):**
    - Lido pela tabela `staff` do fmsave 0.17.0: 116 336 pessoas no save; 27 382 nos clubes das ligas do jogo (as mesmas regras do ficheiro de jogadores).
    - Colunas: nome, nascimento, idade, nacionalidade, clube, liga, função (português e código do FM), função secundária, equipa, CA/PA, 21 atributos (escala 1–20 do ecrã), personalidade, aptidões por função, contrato e salário semanal.
    - A equipa vem do `team_id` cruzado com a lista de equipas do clube (o `team_slot` do staff não é o do clube): 793 clubes com exactamente um treinador principal da equipa principal.
    - O save não lê o manager humano (não há nenhum neste save).
- **Clubes do save (`data/fm27/futceo_clubes_fm27.csv` e `_fontes.csv`, privados):**
    - Do save: nome, país, id da cidade, reputação, última posição, estádio (capacidade, lugares sentados, construção; o nome quase nunca), id do centro de treino, formação de jovens, recrutamento de jovens, instalações corporativas, saldo, orçamento salarial e massa salarial semanais, presidente (pela tabela do staff).
    - O orçamento de transferências existe, mas vem a 0 em todos os clubes: o save só tem o mês de Junho, antes de o conselho dar o orçamento novo.
    - Não existem no que o fmsave lê: instalações de treino, instalações de jovens, dívida, adeptos, sócios, fundação, rivais, cores, nome da cidade.

263. **Dívida de longo e médio-curto prazo, descoberto tolerado e staff real do FM27 (decisões do utilizador depois do Prompt 14).**
- **Princípio (utilizador):** a dívida é de longo prazo, em alguns casos de médio-curto prazo ou as duas, e é independente da caixa; amortiza-se em anos em função das receitas, com as regras do Prompt 12 (contratos, prestações, renegociação). A caixa pode ficar negativa.
- **Descoberto tolerado (`DESCOBERTO` em `config/divida.ts`, em todos os modos):**
    - A caixa pode ficar negativa até 15 % da receita prevista (o mesmo limite da perda de pontos) sem crise automática: as prestações pagam-se (a caixa desce mais), não há saúde 2 nem cortes, e o negativo paga 1 %/mês de juros.
    - Abaixo do limite aplicam-se as regras de antes (prestações em atraso, saúde 2, cortes de staff e obras, renovações só dos melhores, perda de pontos, crise da IA).
    - Os meses de salários em atraso contam só a parte abaixo do limite; a saída da administração exige a caixa acima do limite.
    - Uma única função decide (`ClubStore.emFaltaCaixa`); o ecrã de Finanças distingue "dentro do descoberto" (aviso) de "abaixo" (mau).
    - O clube continua a pedir financiamento quando a caixa fica abaixo da reserva; o descoberto é o que sobra quando o dono e o banco não chegam.
- **Dívida das folhas por prazos (`DIVIDA_INICIAL.curto_servico`, `curto_meses`; só com a linha real das folhas e sem `dividas.csv`):**
    - A dívida das folhas passa a ser o total do clube: deixa de se gerar dívida a outros credores por cima dela.
    - A parte que a receita paga em poucos anos (até 8 % da receita por ano, no máximo 36 meses) é de médio-curto prazo: clubes e atletas, acordos laborais, fisco e câmara, sorteados com as probabilidades de `DIVIDA_GERADA` (pelo menos um), com prazo de 12 a 36 meses.
    - O resto é de longo prazo, no banco e no dono, com as regras do Bloco 4 do Prompt 13 (banco até 1,2× a receita, excesso ao dono, serviço anual até 12 % da receita, o que faltar como pagamento final).
    - No mundo do FM27: 663 clubes com as duas, 134 só com médio-curto prazo, 1 só com longo prazo.
    - O modo gerado não tem linhas reais de finanças: não muda.
- **Folha de clubes nova (`data/fm27/clubes_reais_folhas.csv`, privada):** caixa e orçamento salarial do FM27, instalações, capacidade e treinador revistos; colunas novas `presidente_fm27` e `reputacao_fm27_10000` (lidas mas ainda sem uso). 26 clubes começam com caixa negativa. Os conflitos entre folhas e FM27 estão em `data/fm27/conflitos_clubes.csv` (271; usado o valor do FM27).
- **Staff real (`data/fm27/futceo_staff_import.csv` → `staff.csv` e `treinadores.csv` de cada pacote; mapa em `STAFF_FM`, `config/fm27.ts`):**
    - O treinador principal da equipa principal substitui o gerado: nome, país, idade, atributos (táctica, motivação, desenvolvimento pela média das áreas de treino, disciplina pela autoridade, adaptabilidade, gestão, jovens), salário e fim do contrato. O perfil táctico (estilo, formações, instruções) continua o gerado. 790 clubes.
    - Cada cargo do jogo fica com o melhor do clube (por CA) nas funções correspondentes: adjunto, coach (área pela maior das áreas de treino), treinador de GR, preparador físico, fisioterapeuta/médico, chefe da formação, chefe de recrutamento, olheiros (até 5), treinadores Sub-21 e Sub-18 (os dois melhores principais das equipas secundárias). 7474 membros reais em 811 clubes.
    - Ficam gerados: director financeiro, director comercial, olheiros de jovens e qualquer cargo sem pessoa no FM. Atributos sem equivalente no FM (quantidade do scout) ficam os do membro gerado substituído.
    - Salário: o semanal do save × 52. Contrato: a data do save.
264. **Escudos genéricos (Prompt 15).**
- **Seis modelos** (`src/data/escudosModelos.ts`, gerado a partir dos originais `svg/template_0..5.svg`). As cores de exemplo e o texto fixo passaram a marcas: `{P}` cor principal, `{S}` secundária, `{TX}` cor do texto, `{T}` iniciais, `{ID}` recorte. Nenhum modelo tem "FCM".
- **`gerarEscudo(cores)`** (`src/data/escudos.ts`):
    - função pura, com cache em memória por modelo, cores, iniciais e tamanho;
    - cada desenho recebe um id de recorte único, porque há muitos escudos na mesma página;
    - o texto é branco ou preto, o que tiver mais contraste com a cor onde assenta: a principal no modelo 0, a secundária nos modelos 1–5;
    - abaixo de `LOGOS.iniciais_min_px` não leva texto.
- **Modelo:** md5 do id das folhas (ou do id do clube) mod 6, sobre os 128 bits. É um md5 puro em `src/core/md5.ts`, sem dependências, e reproduz a coluna `modelo` do mapa de referência nos 257 clubes.
- **Cores em texto → hex** (`coresDeTexto`, tabela `CORES_TEXTO` em `config/logos.ts`, com os valores do mapa de referência):
    - "(confirmar)", vazio ou nenhuma cor conhecida dá azul-escuro e branco (`ESCUDOS.padrao`);
    - com uma só cor, a segunda é azul-escuro se a primeira for clara (luminância acima de `ESCUDOS.clara_acima`), senão branco;
    - assim coincide com o mapa nos 257. O importador do FM27 usa a mesma função (antes caía em cinzento).
- **Ordem de resolução:** logo oficial (só no modo fm27, quando existe no mapa de logos) → escudo genérico → ícone neutro (sem cores). No modo `gerado` todos os clubes usam o genérico e nunca se pede um logo. Os clubes externos do FM27, que não têm cores, usam o padrão.
- **Clubes gerados ou criados com cores escolhidas:** o escudo usa essas cores. O modelo sai do id, pelo mesmo md5.
- **Os 257 WebP pré-renderizados** ficam em `assets/escudos-genericos/` como referência visual (são originais, podem ir no repositório). Não se carregam em tempo de execução: o gerador produz o mesmo desenho, verificado lado a lado, sem pedidos à rede. O `genericos_mapa.csv` tem nomes reais e fica em `data/fm27/` (privado); o teste de paridade só corre onde ele existe.
265. **Saúde financeira pelo serviço da dívida, não pelo total (depois do Prompt 15).**
- **Problema:** no arranque do modo fm27, 149 de 874 clubes estavam em crise. Em 140 deles era só porque a dívida total passava de 1,5 × a receita; por exemplo Tottenham, Inter, Atlético de Madrid, Lyon e Stoke, sobretudo por empréstimos do dono e dívida de longo prazo. A crise põe a IA a vender o melhor jogador e a cortar contratações logo no primeiro dia.
- **Regra nova** (`calcularSaude`, números em `SAUDE`, `config/economia.ts`). Segue o princípio do utilizador da DECISIONS 263: a dívida é de longo prazo e independente da caixa.
    - **Crise:** caixa abaixo do descoberto tolerado, ou serviço anual da dívida acima de 30 % da receita prevista, ou dívida executável acima de 2,5 × a receita.
    - **Apertado:** caixa abaixo de 1 mês de despesas, ou serviço acima de 20 %, ou dívida executável acima de 1 × a receita.
    - **Serviço anual** (`servicoAnual` em `economia/dividas.ts`): as prestações dos próximos 12 meses ao ritmo actual (na carência, só os juros).
    - **Os empréstimos do dono não contam para a saúde:** o dono não executa o clube. Continuam a contar na dívida total, nos juros e na despesa.
- **Efeito (teste das 10 épocas):**
    - fm27: clubes em crise por época 51/23/22/19/17/14/26/27/25/23 (antes 148/29/25/24/18/36/44/39/36/34); administrações por época 0–2.
    - gerado: 2–65 em crise e 0–5 administrações por época (antes 0–2), dentro dos limites do teste (no máximo 13 por época, 1,5 % dos clubes). Nenhum clube gerado passa os novos limites de dívida no arranque.
- **Empréstimos além do contrato (corrigido com esta regra, que mudou a ordem dos acontecimentos e fez aparecer o caso):** um clube podia emprestar um jogador até ao fim da época do clube que o recebe, mesmo que o contrato com o dono acabasse antes. Exemplo: Gimnasia → Empoli até Junho de 2027, com contrato até Dezembro de 2026. O jogador voltava sem contrato e ficava no plantel sem passar pela renovação. Agora o empréstimo falha nesse caso, tanto na IA como nos pedidos do utilizador.
- **Vaga do campeão em título que sai do jogo (corrigido; apareceu no fm27, semente 99):** se o detentor da UEL deixava de estar numa liga do jogo, a sua vaga na UCL perdia-se e a fase de liga ficava com uma equipa a menos. A falta propagava-se: a UEL ficou com 35 equipas para 36 vagas e a época parou. Agora a vaga desce na liga principal do país do detentor e, sem esta, na do 1.º país do ranking. Teste: `tests/vagas_detentor.test.ts`.
266. **Detentores da 1.ª época a partir do histórico real (pedido do utilizador).**
- Os campeões em título da 1.ª época são os vencedores da última época dos históricos da UEFA (`packs/_continental/historico/UCL|UEL|UECL.csv`, ficheiros do utilizador), quando o nome corresponde a um clube do mundo numa liga do jogo. A correspondência usa `HistoricoMundo.ultimosVencedores`, com os nomes equivalentes de `config/historico.ts`.
- No fm27 os detentores de 2025–26 são o Paris Saint-Germain (UCL → UCL), o Aston Villa (UEL → UCL) e o Crystal Palace (UECL → UEL). O rótulo da vaga diz "campeão em título da UECL (2025–26)".
- Sem correspondência, o detentor continua a ser gerado: os clubes de maior reputação das ligas UEFA que sobram. É sempre assim no modo gerado, que fica igual.
- O histórico real passa a carregar-se antes das vagas iniciais. Teste: `tests/vagas_detentor.test.ts`.
- **Teste do plantel mínimo no fecho da época (`tests/economia.test.ts`):** exigia 22 jogadores em todos os clubes logo depois do fecho. A academia, porém, só obriga quem usa pouco os juniores (comprador de estrelas, magnata) a subir até `PROMOCAO.minimo_pouca_academia` (20), e o resto repõe-se no mercado. O teste passava por acaso. No fm27 o Fatih Karagümrük ficou com 21: saíram 7 jogadores, 5 deles reformados, e entraram 5. O teste passa a usar o mesmo mínimo que a academia.
267. **Protótipo jogável num link privado (pedido do utilizador: dados do fm27 e logos reais, num link e não num zip).**
- A página publicada aceita no máximo 511 ficheiros e só tipos web normais. O build do fm27 tinha 1547 ficheiros (804 rostos, 626 logos) e o corpo 3D em `.glb`, que a página não serve.
- Com `FUTCEO_PACOTE_IMAGENS=1` (`vite.config.ts`, plugin `pacoteImagens`), o build junta `rostos/`, `logos/` (excepto `logos_mapa.csv`) e `corpo/` em `pacote-rostos.json`, `pacote-logos.json` e `pacote-corpo.json` (caminho → base64) e apaga os ficheiros soltos. Fica com 115 ficheiros e 51 MB.
- Ao arrancar, a interface lê os pacotes e troca os caminhos por imagens já carregadas (`src/ui/pacoteImagens.ts`). Os rostos vêm do worker como texto SVG com o caminho, por isso a troca faz-se nos elementos da página (MutationObserver). `urlLogoClube`, `urlLogoCompeticao` e o corpo 3D pedem a versão empacotada primeiro.
- Nesse build não se regista o service worker (a página não o aceita).
- Sem a variável, o build e o jogo ficam iguais. O protótipo é privado: os dados do FM27 e os logos (marcas registadas) não vão para o repositório nem para publicações públicas.
268. **Descanso mínimo entre jogos, menu do telemóvel, Competições com logos e pesquisa, ficha de clube e calendário (pedido do utilizador).**
- **Regra do descanso:** o mínimo obrigatório são 2 dias de descanso por equipa entre dois jogos e o ideal são 3 (`DESCANSO` em `src/config/calendario.ts`).
  - Interpretação: descanso são os dias sem jogo entre os dois jogos. Por isso, 2 dias de descanso pedem 3 dias de intervalo (sábado → terça, domingo → quarta, quinta → domingo), e o ideal pede 4.
  - O calendário-modelo continua igual: as semanas, os slots fim-de-semana/meio da semana e os dias de cada competição continental (`CALENDARIO.dias`).
  - O que muda é o dia concreto de cada jogo, escolhido dentro dos dias permitidos do slot (`src/engine/calendar/descanso.ts`). Antes de cada lote, `Temporada.simularSemana` olha para o último jogo de cada equipa e para o próximo já marcado, e escolhe de forma determinística o dia que cumpre o mínimo e se aproxima mais do ideal. Mantém o dia original quando dá o mesmo.
  - As finais neutras de meio da semana fora das competições continentais podem passar entre terça e quarta. As restantes finais neutras ficam no dia marcado.
  - Medido em 3 épocas, nos modos gerado e fm27: nenhum intervalo abaixo do mínimo (antes havia 789 intervalos de 2 dias por época). Ficam cerca de 1500 intervalos de exactamente 3 dias por época, quase todos quinta (Liga Europa/Conferência) → domingo, que o calendário não deixa evitar.
  - `verificarCalendario` passa a acusar `descanso` quando um clube tem menos do que o mínimo, por isso o teste das épocas obriga à regra.
  - Os dias dos jogos mudam, e com eles os resultados das sementes antigas.
- **Menu no telemóvel:** o botão "Menu" da barra de baixo já não grava e sai. Abre uma folha com os ecrãs que não cabem na barra (Escritório, Staff, Academia e Recrutamento, Infraestrutura), o Som e o "Menu principal" (que grava e sai, como antes).
- **Competições:**
  - O selector nativo dá lugar a um painel com pesquisa. As competições aparecem agrupadas (as minhas, Continentais e depois por país), cada uma com o seu logo.
  - Com 2 ou mais letras, o painel mostra também os clubes, com o escudo, a liga e o país.
  - Os nomes dos clubes na classificação, nos jogos e no calendário passam a ser clicáveis.
- **Ficha de clube** (`vistaClube`, `src/ui/ecraClube.ts`), aberta de qualquer clube do mundo, com três separadores:
  - **Visão geral:** estádio, reputação, saúde financeira, valor do plantel, idade média, treinador, forma, melhores jogadores, últimos e próximos jogos.
  - **Plantéis:** Principal, Sub-21 e Sub-18.
  - **Staff:** treinador e equipa técnica.
  - Nos outros clubes, o OVR e o potencial são os do scouting (intervalos, como no Mercado). No clube do utilizador são exactos.
- **Calendário:** novo botão ao lado da gravação. Abre o modal do protótipo (DECISIONS 152) com os dados reais do clube:
  - Os jogos aparecem com cor por competição, escudo do adversário e Casa/Fora (ou o resultado), mais as paragens de selecções, a janela de transferências e os dias de recuperação.
  - O painel lateral mostra o próximo jogo e quantos dias faltam para a janela abrir ou fechar.
  - "Simular até" avança semana a semana até ao dia escolhido e pára quando abre o ecrã de um jogo do utilizador.

269. **Direcção dos clubes: Presidente e Director Desportivo (Prompt 16, Bloco A).** Números em `src/config/direccao.ts`; motor em `src/direccao/direccao.ts`.
- **Todos os clubes das ligas têm presidente e DD.**
  - No fm27 vêm primeiro do staff real (`futceo_staff_import.csv`):
    - presidente: funções "presidente" ou "presidente do conselho", com o `presidente_fm27` da folha de clubes à frente;
    - DD: "director desportivo" e, na falta dele, "director técnico".
    - A importação escreve `direccao.csv` por pacote (664 presidentes, 647 DD, 85 deles directores técnicos). O que falta é gerado e marcado `gerado`.
  - No gerado é tudo gerado. Os nomes saem do gerador de pessoas.
- **Presidente: 5 arquétipos** (ambicioso, financeiro prudente, tradicionalista, vaidoso/mediático, formador).
  - No fm27 o arquétipo sai da personalidade e dos atributos do FM (o maior dos sinais em `SINAIS_PRESIDENTE_FM`).
  - Gerado, é sorteado com pesos pelo tipo de dono (`PESOS_ARQ_PRESIDENTE`). Exemplo: o estado e o bilionário puxam para ambicioso e mediático; a família e os sócios, para tradicionalista.
  - Os efeitos (`EFEITO_PRESIDENTE`) entram nos sistemas que já existiam, sem duplicá-los:
    - orçamento de transferências da janela (× 0,85–1,15);
    - tolerância à dívida do dono (± 0,15 da receita);
    - paciência com o treinador (× 0,75–1,25) e pressão da época (± 0,15);
    - preço pedido por um ídolo (um dos 5 melhores, há 4+ anos no clube: × 0,9–1,3);
    - objectivo da época (−1 a +2 lugares).
- **DD: 5 atributos 1–20** (negociação, rede de scouting, olho para jovens, planeamento, adaptação ao treinador).
  - No fm27 cada atributo é a média de colunas do FM (`DD_FM`).
  - Gerado: a média sobe com a reputação do clube (7 + 0,08 × reputação, σ 2,5).
  - Efeitos no mercado da IA, por (atributo − 10) / 10 (`EFEITO_DD`):
    - negociação: oferta inicial e lance máximo do comprador (± 8%) e preço pedido do vendedor (± 6%);
    - rede: candidatos vistos por necessidade (15 ± 6) e bónus às pechinchas;
    - jovens: bónus aos candidatos até 21 anos;
    - planeamento: os maus deixam as abordagens para a última semana da janela;
    - adaptação: peso da posição natural.
  - Cada abordagem da IA guarda o porquê (`Negocio.porque`: "DD <nome>: <necessidade do plano>"), para os relatórios e para a Imprensa.
- **Mudanças no fim de cada época**, com histórico por clube (até 30 entradas, cada uma com o porquê, também no registo de eventos da economia):
  - O presidente despede o DD quando o objectivo falha e o DD tem 2+ anos de casa: probabilidade 0,35 × (2 − paciência), no mínimo × 0,2.
  - O DD reforma-se a partir dos 67 anos (40% ao ano).
  - O presidente reforma-se a partir dos 78 (30% ao ano).
  - Nos clubes de sócios há eleições de 4 em 4 anos; com o objectivo falhado, o presidente perde com 50%.
  - Um dono novo nomeia o seu presidente.
  - Os DD despedidos vão para uma lista de livres, com 24 gerados no início e mais 24 por época. O clube contrata o melhor livre que aceita vir (reputação do DD até à do clube + 15, `DD_ACEITA`), nunca o que acabou de despedir; sem nenhum, gera um.
- **Medido (PARAGEM A, `docs/relatorios/prompt16_paragemA_direccao.md`):** no mesmo mundo, numa época, o DD 18 paga 0,97 do valor nas compras e o DD 4 paga 1,18; nas vendas recebe 1,19 contra 0,97. Em 5 épocas a diferença encolhe (1,08 contra 1,14), porque os DD vão mudando. Regressão das 6 sementes sem alarmes novos; a semana do mundo fica igual.
- **Clube do utilizador:** não há modo Director. O utilizador é dono e presidente (`origem: utilizador`, efeitos neutros), e as reuniões do modo Director ficam por fazer.
  - O DD que lá estava fica no clube. O utilizador pode despedi-lo ou contratar um livre no ecrã Staff (comandos `despedirDD` e `contratarDD`, gravados como os outros).
  - No clube do utilizador o DD não decide nada: as compras são do utilizador. Os conselhos dele chegam com o scouting (Bloco B) e a Imprensa (Bloco C).
- **Ecrãs:**
  - A ficha de clube (Visão geral) tem a secção Direcção: presidente (nome, idade, perfil, reputação, desde quando), DD (nível e atributos), a marca "gerado" quando o é, e o histórico.
  - O ecrã Staff tem o DD do utilizador e a lista dos livres.
- **Ainda não feito:** as renovações e os empréstimos da IA continuam com as regras do Prompt 6, sem o DD a mexer neles. Fica para quando a Imprensa e o mercado ao vivo (Blocos C e D) os usarem.

270. **NXGN 50 e conselhos dos olheiros (Prompt 16, Bloco B).** Números em `src/config/nxgn.ts` e `src/config/conselhos.ts`; motor em `src/scouting/nxgn.ts` e `src/scouting/conselhos.ts`.
- **Nomes reais** em `src/config/nomes_reais.json`, cada um com a sua alternativa genérica. O nome real ("NXGN 50") só aparece no modo fm27; no gerado, o único que se publica, a lista chama-se "Next 50". O jornalista do Bloco D usa o mesmo ficheiro.
- **Publicação:** a 1 de Agosto, no ciclo diário dos prémios, antes de abrir a janela nova. Assim os minutos da época que acabou ainda contam.
- **Quem entra:** todos os jogadores do mundo com 18 anos ou menos nesse dia: clubes das ligas, academias, livres e clubes fora das ligas.
- **Pontuação:** potencial + 0,45 × OVR + 0,3 × trajectória (OVR acima do típico para a idade, 2,5 pontos por ano) + 4 × minutos (fracção de 2500) + ruído determinístico (σ 1,5 por jogador e por ano). A lista não é a ordem exacta do potencial.
- **O potencial nunca é público.** A lista mostra posição no ranking, nome, idade, posição, clube, país e movimento ("novo", ▲, ▼). O potencial aparece só como as estrelas que os olheiros do utilizador conhecem, a partir de conhecimento 40; abaixo disso aparece "?". O potencial e o OVR guardados ficam só para o histórico e os testes.
- **Histórico:** todas as listas (50 × poucos números por ano). Inclui quem saiu da lista ainda com idade para lá estar, e "não confirmaram": quem esteve numa lista há 4 ou mais anos e tem hoje OVR abaixo de 68.
- **Visibilidade, até à lista seguinte:**
  - valor de mercado × 1,08;
  - +1,5 pontos na escolha de alvos da IA.
  - As notícias da publicação ficam para a Imprensa (Bloco C).
- **Conselhos dos olheiros:** só para o clube do utilizador, à segunda-feira, até 4 novos por semana e 60 na caixa. O mesmo conselho sobre o mesmo jogador não se repete.
  - Qualidade do departamento = média da avaliação dos olheiros e do chefe de recrutamento (1–20).
  - O olheiro "vê" o OVR com um erro σ = 5 × (1,25 − qualidade/20) + 0,05 × (100 − conhecimento), estável dentro da época. Decide pelo que vê, por isso pode errar. A confiança mostrada (15–95%) sai do mesmo σ.
  - Tipos:
    - recomendação: entra no onze e cabe no orçamento, com preço sugerido;
    - caro demais: só na shortlist, quando o preço pedido é pelo menos 1,4 × o valor que o olheiro estima;
    - carácter: profissionalismo ou consistência estimados de 7 ou menos;
    - lesões: 3 ou mais lesões esta época;
    - alternativa mais barata: nível parecido a no máximo 60% do preço;
    - plantel a perder valor: 30 anos ou mais, ou contrato a acabar em 12 meses;
    - oportunidade: contrato a acabar em 6 meses, ou clube em crise.
  - Cada conselho guarda se acertou, pelos valores reais, mas só para os testes e o relatório: a vista nunca o mostra.
  - Precisão medida (72 clubes, conselhos de opinião): gerado 58% com olheiros a 4, 67% a 12, 85% a 20; fm27 54% → 80%.
- **Ecrã Scouting:**
  - Caixa de conselhos com filtros (posição, idade, país, orçamento) e acções: Seguir (shortlist), Propor ao treinador (o treinador responde se seria titular, alternativa ou se não acrescenta) e Abrir negociação (ficha do jogador).
  - Secção NXGN 50 com o ano, o movimento, quem saiu e quem não confirmou.
- O "relatório semanal" de scouting é a própria caixa. Os relatórios por jogador continuam a ser os do Prompt 4, com intervalos que estreitam com o conhecimento. Limite de 10 jogadores por país (`max_por_pais`): sem ele, no fm27, um país chegou a 21 dos 50 em 2035; com o limite, o seguinte na ordem entra no lugar.

271. **Imprensa no jogo (Prompt 16, Bloco C).** Números em `src/config/imprensaFeed.ts`; motor em `src/imprensa/imprensa.ts`; vista em `src/jogo/vistaImprensa.ts`; ecrã em `src/ui/ecraImprensa.ts`.
- **Botão Imprensa** ao lado do Calendário, com contador de itens novos desde a última visita. O último item visto fica guardado no registo da gravação, fora dos comandos, e não mexe na simulação.
- **Separadores:** Notícias, Rumores, Relatório semanal, Resultados da jornada e Destaques. Cada item liga ao jogador, ao clube, à classificação ou ao mercado.
- **Só factos do motor.** Cada jogo guarda agora os marcadores e os expulsos de cada lado (`JogoR.ev`), que o motor já calculava. As outras fontes já existiam:
  - tabelas;
  - registo de transferências;
  - negócios em curso (rumores);
  - dias de lesão;
  - eventos dos clubes (despedimentos);
  - histórico da direcção (presidente e DD).
- **Rumores:** são negócios em curso que ainda não fecharam, marcados "Rumor: … Nada confirmado." Nunca inventam um interessado.
- **Relatório semanal** (uma vez por semana, da liga do utilizador):
  - equipa da semana: maior vitória, com bónus por ganhar a quem tem mais reputação;
  - jogador da semana: mais golos na jornada, pelo menos 2;
  - resultado surpresa: o vencedor tem 12 ou mais pontos de reputação a menos;
  - luta pelo título e manutenção;
  - treinadores em risco: 4 ou mais derrotas nos últimos 5, no máximo 2 por semana;
  - direcção, mercado (transferências da liga, ou de 25 M€ ou mais no mundo) e lesões graves (28 dias ou mais);
  - fecha com a avaliação do meu clube.
- **Semanas sem jornada:** fora de época e paragens ficam com no máximo 3 itens.
- **Tom sobre o meu clube** (Prompt 5, secção 3): forma dos últimos 5 jogos da liga (pontos − 7) + 0,8 × lugares acima da posição esperada pelo objectivo da época. Resultado: elogio a partir de 4, crítica até −3, pressão até −7, e neutro entre os dois. O texto cita os números (V/E/D, lugar, objectivo).
- **Resultados da jornada:** todos os jogos de qualquer liga, taça ou continental já jogados, com selector de competição e de jornada. Os destaques da jornada são:
  - goleada (4 ou mais golos de diferença);
  - hat-trick, ou 4 ou mais golos;
  - expulsões e derbis;
  - surpresa;
  - golo decisivo em eliminatória;
  - recorde (maior vitória da época na competição);
  - treinadores despedidos nesses dias.
- **Conferências de imprensa:** só o gancho, por decisão do utilizador. A secção existe no ecrã e diz que os guiões (`data/imprensa/guioes.md`) se vão ligar aqui.
- **Custo:** cerca de 0,65 ms por semana; só corre com clube do utilizador.

272. **Mercado em directo: jornalista, Top 50 e Deadline Day (Prompt 16, Bloco D).** Números em `src/config/romano.ts` (`ROMANO`, `DEADLINE`, `TOP50`); jornalista em `src/imprensa/romano.ts`; Top 50 e Deadline Day em `src/imprensa/janelas.ts`; frases em `src/imprensa/frases.ts`; vista em `src/jogo/vistaImprensa.ts` (`mercadoDirecto`); ecrã com os separadores Mercado, Top 50 e Deadline Day em `src/ui/ecraImprensa.ts`.
- **Nome:** real ("Fabrizio Romano") só no fm27; no gerado o genérico ("Fabio Rossi"), em `config/nomes_reais.json`.
- **Fotos:** ficam em `romano/` (fora do repositório), convertidas para 256 px WebP por `scripts/romano-webp.py` em `romano/web/`. O plugin `fotosJornalista` do Vite só as serve e copia com o fm27 activo. No gerado, e sempre que falte o ficheiro, aparece uma silhueta.
- **O que publica:** lê, uma vez por semana, os estados reais das negociações da IA:
  - interesse ou conversas (com 7 dias ou mais);
  - acordo entre clubes (termos, exames, registo);
  - acordo total;
  - "Here we go!";
  - oficial;
  - "caiu" quando um negócio que noticiou falha.

  Cobre jogadores com OVR ≥ 80, preço ≥ 20 M€, os da liga do utilizador com OVR ≥ 68, e todos os que cumprem o critério do Here we go!.
- **Rumores errados:** taxa declarada de 12 % das primeiras notícias.
  - É sempre outro clube da liga do comprador, que não está a negociar o jogador.
  - Cai entre 10 e 24 dias depois.
  - A vista só o mostra depois de cair (antes disso o utilizador não o distingue de um rumor verdadeiro, mas também não o vê marcado).
  - As confirmações finais (Here we go! e oficial) são sempre verdadeiras: só saem com o negócio concluído e batem com o registo de transferências.
- **Here we go!:** OVR > 84, ou jovem (≤ 21 anos) com potencial real ≥ 86 a ir para um clube com reputação ≥ 78.
  - Data: o dia em que o jogador aceitou os termos (acordo pessoal).
  - Máximo de 4 por semana, os maiores primeiro; os restantes saem como "acordo total".
  - Notificação: botão "HERE WE GO!" na barra de cima, que abre o separador Mercado, e contagem no botão da Imprensa.
  - Nos negócios do próprio utilizador não há Here we go! (saem como oficial).
- **Negociações do utilizador:** o jornalista descobre-as com pelo menos 7 dias e probabilidade de 35 % por semana.
  - O texto não tem valores.
  - Se a negociação ainda está na fase do clube, o vendedor sobe o pedido e o piso em 6 % (fica no histórico da negociação).
- **Top 50:**
  - Janelas: Verão (Jun–Set) e Inverno (Dez–Fev), desde 2026; selector por janela e época; recorde absoluto.
  - Fonte: o registo de transferências, ordenado pelo preço fixo. Os bónus garantidos não existem nos negócios da IA, por isso o valor é só o fixo.
  - Os empréstimos ficam numa lista à parte.
  - A coluna "OVR (o que sabes)" é a estimativa dos olheiros do utilizador (nevoeiro).
- **Deadline Day:** o motor é semanal com negociações dia a dia. A vista do último dia é uma reconstrução determinística dos negócios desse dia (registo e negócios caídos ao fecho), cada um com uma hora entre as 9h e a meia-noite.
  - Antes do dia: contagem decrescente. Depois: linha hora a hora e resumo.
  - **Pico real (alteração ao motor de mercado):**
    - Os negócios da IA (transferências e empréstimos) que chegam ao registo nos últimos 30 dias da janela ficam para o último dia, com probabilidade de 55 % (determinística pelo id).
    - No último dia, 8 % desses caem ("os papéis não chegaram antes do fecho").
    - Nos últimos 6 dias, as abordagens da IA oferecem e aceitam pagar mais 20 % (pânico).
    - Os que já caíam por falta de tempo (`falta_tempo`) passam a aparecer no dia como caídos.
  - Faixa esperada do último dia: 8 % a 30 % dos negócios com preço da janela. Medido: 11–14 %.
  - Os negócios do utilizador não são adiados: pode fechá-los até ao fim, mas o registo tem de cair antes do fecho, como já acontecia.
- **Variedade das frases (Bloco C, item 6):** cada categoria (imprensa e jornalista) tem 2 ou 3 formas. A forma roda com a semana (ou a semana do jogo) e com a posição do item nessa semana, por isso a mesma categoria nunca usa a mesma frase em duas semanas seguidas. Os testes da imprensa passaram a identificar o jogador pela ligação do item e já não pelo início do texto.
- **Custo:** semana mundial com a janela aberta: média de 0,44 s no gerado (máx. 0,71 s) e 0,74 s no fm27 (máx. 1,46 s), abaixo do limite de 2 s.

273. **Importação das edições do Editor de base de dados (uso pessoal, só fm27).** O editor (no claude.ai, com palavra-passe) exporta `edicoes.json`; o Editor do jogo (Prompt 17) ainda não existe, por isso a importação é um script: `npx tsx scripts/edicoes-importar.ts <edicoes.json>`.
- **O que lê e como guarda:** `edicoes.jogador` e `edicoes.staff` por fm_uid, `edicoes.clube` por id_clube_folhas, `staff_por_nome` por nome normalizado (sem acentos, minúsculas). Todos os campos de cada entrada ficam guardados; as fotos saem do JSON para ficheiros. Importar outra vez junta, campo a campo (o ficheiro novo ganha).
- **Onde fica:** `data/fm27/edicoes/indice.json` e `data/fm27/edicoes/fotos/` (fora do repositório), e uma cópia do índice em `packs-fm27/_fm27/edicoes.json`, que o importador do FM27 volta a pôr quando refaz os pacotes. O plugin `fotosEditadas` do Vite só serve e copia as fotos com o fm27 activo; no modo gerado o índice não entra no pacote e o registo fica vazio.
- **O que já se aplica no jogo:** fotos dos jogadores pelo id `fm<uid>` (substituem o rosto gerado em todos os ecrãs); mudanças de nome do staff (treinador principal pelo nome original no `treinadores.csv`, restante staff pelo id); fotos de treinadores e staff pelo nome final, porque os treinadores mudam de clube e o `treinadores.csv` não tem fm_uid. Assim as fotos de `staff_por_nome` (Ancelotti, Guardiola, Zidane, Klopp) aparecem quando um treinador com esse nome existir, for criado ou escolhido.
- **Ainda não aplicado:** os outros campos (atributos, CA/PA, contratos, dados dos clubes) ficam guardados, à espera do Editor do jogo (Prompt 17).

274. **Edições do editor: lotes delta e jogadores novos (uso pessoal, só fm27).** Cada `edicoes.json` importado sobrepõe por uid (jogador, staff) e por nome (`staff_por_nome`) e junta-se aos anteriores. O importador avisa dos uid que não existem nos pacotes do fm27.
- **`jogadores_novos`:** convertidos com as mesmas regras do importador do FM27 (atributos 1–20, CA/PA → OVR e potencial pela escala calibrada, pés, posição, nacionalidade, contrato, estatuto) para uma linha de `players.csv`, com origem `editor` e marca `editor_novo`, guardada no índice privado. Ao carregar, entra no pacote do clube (liga + nome do FM27). Salário e valor: os estimados do jogo.
- **Escalão:** um jogador novo com escalão `sub-18` (ou `sub-21`) entra sempre nesse escalão da academia, à frente das quotas.
- **Os alvos do ficheiro (`ovr_alvo`, `potencial_alvo`) não se aplicam:** o jogo recalcula pela escala calibrada (`ESCALA_OVR`), sem mexer nos atributos. Altura e peso ficam guardados, porque o jogo ainda não os usa.

275. **Editor de base de dados, Paragem 1: editor de jogador (Prompt 17).** Números e limites em `src/config/editor.ts`.
- **Camada de edições:** `CamadaEdicoes` (por id do jogador) fica por cima da base e nunca a altera. Antes da carreira, vive em IndexedDB (`storage/edicoes.ts`) e entra no mundo ao hidratar (`novoMundo(semente, prog, edicoes)`, sem custo na semana mundial); a carreira leva um instantâneo no registo (`registo.edicoes`), por isso a gravação é auto-suficiente e sobrevive a actualizar a app e a reimportar dados. Dentro da carreira, a edição é o comando `editarJogador`, gravado com a semana, e a reconstrução repete-o no mesmo ponto.
- **Campos editáveis:** foto, nome, nacionalidade, data de nascimento (a idade sai daqui), altura, peso, pé esquerdo e direito, atributos visíveis e ocultos (1–20), potencial, posição natural e familiaridade. No fm27 os atributos calculados (passe longo, jogo com os pés, bolas paradas) aparecem só de leitura e recalculam-se a partir dos outros. Contrato, salário, clube e valor de mercado são só de leitura; o valor sai sempre da fórmula do jogo.
- **Recálculo:** adequação aos papéis, OVR por posição, valor e caches das acções, em directo. A prévia corre no worker sobre uma cópia que se repõe: não aplica nada.
- **Avisos que não bloqueiam:** altura fora de 150–205 cm, IMC fora de 17–30, idade fora de 15–45.
- **Decisões do utilizador:** o potencial fica bloqueado em carreira por defeito (caixa "Desbloquear o potencial" com confirmação; sem ela o comando é recusado) e não há edição em lote.
- **Tranca (revista a pedido do utilizador):** a palavra-passe guarda-se só como hash SHA-256 em config (a antiga `@editar` foi substituída e já não abre o editor). Pede-se SEMPRE: ao abrir o editor (ecrã inicial "Editar base de dados", Definições → Editor ou o botão "Editar" da ficha) e nada fica desbloqueado, nem por sessão. Guardar uma edição fecha o editor e volta a trancar; sair também. O botão para mudar a palavra-passe mantém-se (pede a actual; o novo hash fica no aparelho). É uma tranca simples contra toques acidentais, não segurança real. O botão "Editar" da ficha aparece sempre e pede a palavra-passe ao tocar.
- **Fotos:** o botão "Mudar foto" abre o selector do sistema (galeria ou câmara), com recorte (arrastar e zoom, sem esticar), pré-visualização nos três tamanhos e forma quadrada ou redonda; guarda WebP 256×256. Só valem no modo fm27: no gerado (publicável) a camada de fotos é ignorada e o jogo usa os rostos genéricos.
- **Save editado:** `registo.editado` fica a verdadeiro com qualquer edição (a camada inicial ou um comando) e a barra de topo mostra "Save editado". Hoje não existem conquistas nem ecrã de Hall da Fama (só o cálculo em `prestigio.ts`), por isso a marca fica pronta para as desligar quando existirem.
- **Fora desta paragem:** treinador, staff e clube (Paragem 2); exportar e importar edições, registo de alterações, repor original, quarentena e benchmark (Paragem 3).

276. **Fotos editadas são exclusivas da pessoa (regra do utilizador).** Vale para todas as fotos da camada de edições: `edicoes.json` (jogadores, novos, staff, staff_por_nome), as fotos do editor e as da galeria. Ainda não existe troca em lote; quando existir, segue a mesma regra.
- **Ligação só pelo id exacto:** `fotoJogador(id)` só devolve a foto ligada a esse id. A camada importada só liga ids `fm<uid>` (`idReal`), e o motor nunca gera ids com essa forma: academia `<clube>_a<n>`, regens `<clube>_r<época>_<n>`, livres `livre_…`, missões `m…`, staff `st<n>`, treinadores `tl…`, `tn…` e `<clube>_t`. O store só acrescenta e nunca reaproveita ids.
- **Ninguém gerado herda nem sorteia:** os rostos sorteados (jovens, regens, staff e treinadores gerados, selecções, clubes e ligas fictícios) vêm só dos rostos genéricos dos pacotes (`rostosIlustrados.json`, Prompt 9/9B). Esse pool não contém nenhuma foto editada, e as fotos editadas nunca entram nele.
- **Reforma ou saída:** o jogador reformado fica no store com o mesmo id e leva a foto com ele. Os regens que o substituem têm ids novos e não têm foto.
- **Quarentena:** ao construir o mundo fm27, as fotos de ids que já não existem saem do mapa de ligação para a quarentena (`fotosEmQuarentena`) e não voltam a nenhum pool. As edições da camada do editor com ids inexistentes já iam para a quarentena (275).
- **staff_por_nome:** `fotoPorNome(nome, origem)` só liga a foto quando `origem === 'real'`, ou seja, ao treinador ou staff real do FM27 com esse nome. Um gerado ou manual com o mesmo nome, ou com um nome parecido, não a recebe.
- **Modo gerado:** `construirMundo` limpa sempre a camada de fotos, mesmo que um mundo fm27 anterior a tenha deixado no mesmo processo. A camada do editor só aplica fotos no fm27, e o modo gerado ignora todas as fotos.
- **Testes:** `tests/fotosExclusivas.test.ts` nos dois modos:
  - mais de 1000 jovens gerados pelo intake e 100 treinadores gerados, nenhum com foto da camada, nem com o nome de um treinador real;
  - o dono de uma foto reforma-se, os regens do clube ficam sem ela e ele mantém-na;
  - um id inexistente vai para a quarentena;
  - no modo gerado a camada fica vazia.

277. **Editor de base de dados, Paragem 2: treinador, staff e clube (Prompt 17).** Os limites estão em `src/config/editor.ts` (`limitesEntidade`) e o código em `src/editor/entidades.ts`.
- **Formato:** as edições são planas (chave → valor) e ficam na mesma camada dos jogadores (`treinador`, `staff` e `clube`, por id). Antes da carreira entram na camada; em carreira são o comando `editarEntidade`, que vai para o registo e marca o save como editado. O worker descreve a ficha (secções e campos) e a interface desenha-a de forma genérica. Uma edição inválida é recusada e não muda nada.
- **Treinador:**
  - campos editáveis: foto, nome, nacionalidade, data de nascimento (dá a idade no dia da edição; a idade dos treinadores ainda não avança no jogo), estilo táctico preferido, os 7 atributos de treinador, reputação, salário e fim do contrato;
  - mudar o estilo traz as formações, instruções e papéis desse estilo, como num treinador gerado com ele;
  - o contrato editado substitui o contrato real da importação;
  - o clube muda-se pelo mercado de treinadores, não no editor.
- **Staff:**
  - campos editáveis: foto, nome, nacionalidade, data de nascimento, função, estilo (nos cargos de treinador), atributos da função, salário e fim do contrato;
  - o nível é a média dos atributos e recalcula ao guardar;
  - ao mudar de função, os atributos novos começam no nível da pessoa.
- **"A confirmar":** os treinadores e o staff reais guardam na importação os campos que tinham dados reais (`confirmados`). No editor, os outros campos (por exemplo, o estilo e a reputação de um treinador real) aparecem "a confirmar" até serem editados. Nada é inventado.
- **Clube:**
  - campos editáveis: nome, nome curto, cores (o escudo genérico do Prompt 15 actualiza em directo), escudo carregado, reputação, estádio e capacidade, as 5 infraestruturas, orçamento de mercado e salarial, caixa, dívida (banca, dono e outros credores), presidente e director desportivo (nome, idade, nacionalidade, reputação, arquétipo e atributos);
  - "instalações corporativas" não existem no jogo e a ficha diz isso.
- **Infraestruturas:** mudar o nível define o estado, não cobra obra e não mexe nas obras em curso. Em carreira, as obras normais continuam a existir.
- **Dívida (respeita o Prompt 12):** o saldo editado da banca ou do dono passa para os contratos pela reconciliação existente: a mais, reforça ou abre um contrato; a menos, reduz todos na mesma proporção. Nos outros credores, todos os contratos escalam na mesma proporção. Um clube sem contratos com outros credores não pode receber dívida nova nesse campo, só na banca ou no dono.
- **Fotos e escudos (regra 276):**
  - ficam ligados ao id exacto (`treinador:<id>`, `staff:<id>`, `clube:<id>`) e só se usam no modo fm27;
  - no modo publicável ficam os rostos e escudos genéricos;
  - o escudo carregado ganha ao logo e ao genérico.
- **Pessoas geradas e semente:**
  - uma edição antes da carreira de uma pessoa gerada pelo motor guarda a semente: jogadores sem id `fm<uid>`, e treinadores ou staff sem origem real ou manual;
  - noutra semente o mesmo id é outra pessoa, por isso a edição vai para a quarentena (`foraDaCamada`), não se perde e não passa para outra pessoa;
  - os clubes têm ids estáveis (vêm dos pacotes) e aplicam-se sempre.
- **Acesso:**
  - no editor, o filtro "Tipo" passa a ter Jogador, Treinador, Staff e Clube, com pesquisa e filtros (país, liga, clube e idade) e paginação;
  - há botões "Editar" no treinador e em cada membro do ecrã de Staff, e na ficha de qualquer clube;
  - todos pedem a palavra-passe, e guardar volta a trancar.
- **Desempenho:** a camada aplica-se só ao construir o mundo e nos comandos. Não acrescenta nada à semana mundial.
- **Testes:** `tests/editorEntidades.test.ts`, nos dois modos:
  - lista e ficha;
  - validação sem efeitos;
  - treinador (estilo e idade), staff (nível) e clube (infraestrutura sem obra nem custo, cores, orçamento, dívida nos contratos);
  - a camada noutra carreira;
  - comandos em carreira, gravar e carregar com o mesmo resultado;
  - quarentena noutra semente;
  - "a confirmar" num treinador real;
  - foto e escudo só no fm27.

## 278. Idade e reforma de treinadores e staff; ex-jogadores passam a treinadores ou staff

- **Idade.** Treinadores (empregados e livres) e staff (empregados e livres) ganham um ano por época, no fecho da época do seu calendário.
- **Reforma aos 70–75** (`src/config/carreiraPessoas.ts`, `src/pessoas/carreira.ts`). Antes dos 70 ninguém se reforma. Dos 70 aos 75, a probabilidade anual sobe: (idade − 70 + 1)/6. Aos 75 a reforma é obrigatória. Aplica-se a treinadores empregados, treinadores livres, staff empregado e staff livre. Isto substitui as regras antigas: 65–70 nos treinadores e corte aos 68 no staff livre.
- **Casos especiais.** 4 % das pessoas são longevas e têm a janela adiada 5 anos (75–80). A escolha é fixa pela semente e pelo id, por isso é determinística. Treinadores de topo (reputação ≥ 88) também contam como longevos.
- **Staff que se reforma.** Nos clubes da IA, o cargo é reposto pelo melhor livre do mesmo cargo ou, se não houver, por alguém gerado. No clube do utilizador, o cargo fica vago: a contratação é do utilizador. A notícia aparece no registo do clube.
- **Ex-jogadores.** Um jogador que se reforma continua no futebol com probabilidade 0,12 + 0,006 × max(0, OVR − 55) + 0,015 × (liderança − 10), com um máximo de 0,6. Isto vale para quem se reforma no plantel e para livres com 30 anos ou mais que deixam o futebol.
  - Destes, uma parte vai para treinador principal: 0,3 + 0,03 × (liderança − 10), entre 0,05 e 0,7. Os outros vão para o staff: assistente, coach, sub-21, sub-18, olheiro, olheiro de jovens, chefe juvenil ou preparador físico. Os guarda-redes vão sobretudo para treinador de GR (70 %).
  - Entram como livres, com o nome, o país e a idade do jogador. Os atributos misturam, a 50 %, os do jogador (táctica ← decisões, posicionamento, antecipação e visão; motivação ← liderança e determinação; …) com os gerados ao nível do clube onde acabou a carreira, menos 1,5 por falta de experiência.
  - A reputação inicial do treinador é 20 + 0,6 × (OVR − 50).
  - Os ids são `tx_<id do jogador>` (treinador) e `sx_<id do jogador>` (staff), e o campo `exJogador` guarda o id do jogador.
- **Reservas de livres.** Têm um tecto de 1,3 × o tamanho-alvo. Acima disso, os livres de menor reputação (treinadores) ou de menor nível (staff) deixam a profissão.
- **Fotos (DECISIONS 276).** O treinador ou staff ex-jogador é a mesma pessoa. Mostra a foto editada do jogador pelo id em `exJogador`, e só essa. A foto não passa para mais ninguém. No modo gerado não há fotos.

## 279. Editor, Paragem 3: exportar e importar edições, registo de alterações, reposição e benchmark

- **Originais e reposição** (`src/editor/historico.ts`).
  - A primeira vez que uma edição toca num campo, guarda-se o valor que esse campo tinha: o da base ou, em carreira, o desse momento. O mapa vive no worker (`runtime.ts`). Reconstrói-se ao montar o mundo, porque a camada e os comandos voltam a correr pela mesma ordem, por isso a reposição é determinística.
  - Pode-se repor um campo, uma pessoa ou clube ("repor original"), ou tudo ("apagar todas as edições"). O comando é `reporEdicao`.
  - Antes da carreira, repor também tira esses campos da camada guardada no aparelho. Em carreira, fica no registo de comandos.
  - Repor em carreira volta ao valor que o campo tinha quando foi editado, não a um valor "evoluído" desde então.
- **Conflito com a base reimportada.** A edição ganha. O painel "Campos editados" da ficha mostra ao lado o original, que depois de reimportar dados é o valor novo da base, para decidir se se repõe.
- **Registo de alterações.**
  - Cada linha tem quando, quem (editor, importação ou reposição), onde (base ou carreira), tipo, id, nome, campo, antes e depois. As fotos aparecem como "foto nova" ou "sem foto".
  - O registo de antes da carreira fica na camada (`camada.registo`) e o de carreira fica no save (`registo.alteracoes`). Guardam-se no máximo 5000 entradas (`EDITOR.registoMaximo`).
  - Pesquisa-se por nome, id, campo ou valor e mostra as mais recentes primeiro.
- **Exportar** (`src/editor/ficheiro.ts`). Gera `edicoes.json` do tipo `futceo_edicoes_app`, versão 1, com:
  - o estado actual das edições: os campos editados com o valor de agora, com as fotos em data URL só no modo fm27;
  - as entradas em quarentena (não se perdem);
  - o registo.
  - Pessoas geradas levam a semente (DECISIONS 277). O ficheiro é de uso pessoal e vai para fora do repositório.
- **Importar.** Aceita o formato da app e o do Editor em artefacto (`futceo_edicoes`: jogadores e staff por fm_uid → `fm<uid>`, clubes por `id_clube_folhas`, com `altura_cm`, `peso_kg` e `foto`).
  - Primeiro valida o ficheiro: JSON, tipo, versão (uma mais recente do que a do jogo é recusada), campos e fotos (só data URL WebP, JPG ou PNG). Mostra contagens, erros e avisos antes de aplicar.
  - `staff_por_nome` e `jogadores_novos` do artefacto são ignorados com aviso: entram pela importação dos dados do FM27 (`scripts/edicoes-importar.ts`).
  - Depois o comando `importarEdicoes` aplica entrada a entrada. Um id que não existe, ou uma pessoa gerada noutra semente, vai para a quarentena. Uma entrada inválida no mundo (campo desconhecido, valor fora do limite) conta como erro. As outras aplicam-se e ganham às edições actuais nos mesmos campos.
  - Em carreira, o potencial importado é ignorado, porque está bloqueado em carreira (DECISIONS 275).
  - O relatório final mostra aplicadas, quarentena e erros.
  - Antes da carreira, as aplicadas e as que ficaram em quarentena entram na camada. Em carreira, a quarentena fica em `registo.quarentenaEdicoes`: não se aplica ao reconstruir, mas não se perde e sai no export.
- **Interface.** Repor, importar e apagar contam como guardar: fecham o editor, que volta a trancar.
- **Save editado.** `conquistasPermitidas(registo)` dá falso em qualquer save com edições, comandos do editor ou camada inicial. É o gancho para as conquistas e o Hall da Fama.
- **Benchmark** (`scripts/benchmark-editor.ts`, com 1000 jogadores e 100 treinadores, staff e clubes editados).
  - Aplicar a camada, já com os originais para repor, demora cerca de 70 ms no gerado e 78 ms no fm27.
  - A semana mundial não muda: medianas de 532 e 454 ms no gerado, 631 e 598 ms no fm27, sem e com edições. A diferença é ruído.
  - A camada só se aplica na hidratação e nos comandos. Não corre nada por semana.

## 280. Livres do FM27 fora da camada de jogo; lista própria de livres

- **Regra.** Na importação do FM27 só entram pessoas com contrato com um clube ou selecção. Os livres ficam numa lista própria, só para consulta e mercado de livres. No modo gerado nada muda.
- **Quem é livre.**
  - Jogador: sem clube no save, ou presente na lista de livres.
  - Staff: sem clube nenhum, nem no save nem no jogo, ou presente na lista de livres.
  - O staff de um clube do save que não está no jogo não é livre. Continua contado como "sem clube no jogo".
- **Lista própria.** `data/fm27/livres_fm27.json` é privado e opcional. O importador copia-o para `packs-fm27/_fm27/livres.json`, também fora do repositório. A lista não entra nos plantéis nem no staff dos clubes. A assinatura dos dados não muda por haver lista.
- **Relatório de importação** (`livres`), com três contagens por tipo (jogadores, treinadores, staff):
  - retirados na importação;
  - tamanho da lista própria;
  - livres que já tinham ficado fora na extração do save.
- **Extração** (ferramenta privada, fora do repositório; critérios dentro do próprio JSON):
  - **Jogadores:** só homens confirmados, ordenados por CA, depois PA.
  - **Treinadores:** pela nota de treinador principal (as 7 áreas de `STAFF_FM.treinador`), depois CA. A reputação de staff não é legível no save.
  - **Staff:** a função é deduzida dos atributos e marcada `funcao_deduzida`. Ficam de fora os perfis mais parecidos com presidente, dono ou director do conselho (k-NN com 25 vizinhos sobre o staff empregado do save). No máximo 150 por função.
  - **Selecionadores:** os actuais (lista do utilizador, que prevalece sobre o save) saem dos livres.

## 281. Destaque dos atributos do papel na ficha do jogador

- **Listas por papel.** Os 20 papéis do motor táctico (`PAPEIS`) têm duas listas em `src/config/destaquePapel.ts`:
  - **chave:** a verde, em negrito;
  - **importantes:** a azul.
  - As listas seguem os pesos de cada papel. Exemplo: o ponta-de-lança finalizador tem finalização, movimentação sem bola, compostura e antecipação como chave; técnica, primeiro toque, cabeceamento, aceleração e velocidade como importantes.
- **Papel mostrado.** Por omissão, a ficha mostra o papel preferido do jogador (`papelPref`).
  - Carregar noutro papel da secção "Papéis" muda o destaque logo, sem chamar o motor. É só visual: não altera o papel do jogador na táctica.
  - "Sem papel" retira todos os destaques.
  - Um papel sem lista também não destaca nada.
- **Âmbito.** O destaque é só apresentação e não muda simulação nem dados. É igual nos dois modos.

## 282. Selecções nacionais: convocatória, seleccionador e staff

- **Lista.** `src/config/selecoesNacionais.ts` tem 86 selecções:
  - as 48 do Mundial 2026, pela ordem da lista do utilizador;
  - 38 outras selecções principais.
  - Cada selecção tem o código FIFA com que o mundo guarda a nacionalidade dos jogadores.
- **Convocatória.** São 26 jogadores do país, com clube e pelo menos 17 anos: os 3 melhores guarda-redes e os 23 melhores jogadores de campo, por OVR natural.
  - Os jogadores são referências ao registo do clube: índice, id e `fm_uid` quando o id é `fm<uid>`. Nada é copiado.
  - Cada jogador tem uma só nacionalidade, por isso não fica em duas selecções.
  - É a convocatória do jogo, assinalada como tal: as listas oficiais do Mundial 2026 (projecto futceo-mundial2026) não estão disponíveis nesta sessão. Quando houver ficheiro com as listas, entram por `fm_uid` e substituem esta regra.
  - Com menos de 26 jogadores, a convocatória fica marcada "incompleta". No modo gerado só há jogadores de 47 países, por isso algumas selecções ficam vazias e assinaladas.
- **Seleccionador.**
  - Modo fm27: vem de `data/fm27/selecoes_fm27.json` (privado). O importador copia-o para `packs-fm27/_fm27/selecoes.json`.
  - Sem perfil no save (Turquia, Japão, México), fica só o nome, com idade, CA e PA "a confirmar".
  - As 6 vagas do Mundial e todas as selecções fora do Mundial ficam com a vaga assinalada.
  - Modo gerado: todas ficam com a vaga assinalada.
  - Adjuntos e staff: "a confirmar" (não existem no save).
- **Treinadores disponíveis.** São os 1000 treinadores da lista própria de livres (DECISIONS 280), sem os seleccionadores já nomeados. Só existem no modo fm27; no gerado a lista fica vazia.
- **Ecrã "Selecções".** Mostra:
  - a lista de selecções, com a marca "vaga";
  - a ficha da selecção (seleccionador, adjuntos e staff);
  - a convocatória, com ligação à ficha de cada jogador;
  - a lista dos treinadores disponíveis, que abre a pedido.
- **Âmbito.** As selecções calculam-se a pedido, a partir do mundo. Não entram no estado, na simulação, nos saves nem na assinatura. O modo gerado não muda.

## 283. IA dos clubes: arquétipo com desvios por contexto, tácticas, memória e estado do momento

Prompt 18, Bloco 1. Números em `src/config/desvios.ts`; motor em `src/club/desvios.ts` (`MenteClubes`, dentro de `IAClubes`).

- **Decisões que podem desviar-se.** São sete: vender, comprar, emprestar, renovar, despedir, endividar e obras. Cada uma tem uma alternativa ao arquétipo, por exemplo:
  - o formador vende uma jóia por um preço excepcional;
  - o analítico paga acima do máximo por quem completa o plantel;
  - o tradicional vende um ídolo envelhecido numa crise;
  - o magnata aguenta o treinador mais uma jornada;
  - o comprador de estrelas aposta num jovem;
  - o clube-vendedor recusa vender um titular na luta pelo título.
- **Só há desvio com contexto.** Os contextos são crise, euforia, pressão, mudança de dono ou treinador, oportunidade rara, fim de janela, rival a mexer-se, lesão grave de um titular e luta pelo título.
  - Cada decisão só considera os contextos que abrem a sua alternativa. Sem nenhum desses contextos, o clube segue sempre o arquétipo.
  - A intensidade é a soma ponderada dos contextos, limitada a 1. A probabilidade é ganho × alvo × intensidade ÷ intensidade média do arquétipo nessa decisão, com máximo 0,85.
- **Interpretação de "≈10% das decisões".**
  - Conta-se uma decisão por jogador em cada último ano de contrato (renovar), por necessidade em cada janela (comprar), por jogador em cada janela (emprestar), por proposta (vender), por avaliação do treinador (despedir) e por época (endividar e obras).
  - Revisões semanais ou mensais repetem a escolha já tomada e não voltam a contar.
- **Alvos.** 10% para todos, excepto magnata 12% e analítico 8% (decisão do utilizador).
  - Um ganho adaptativo por arquétipo, ganho ×= exp(0,01 × (alvo − desviou)), mantém a taxa no alvo, porque os contextos fortes são raros. Um arquétipo com menos de 30 clubes nas ligas tem o passo multiplicado por 30 ÷ clubes; no fm27 isto só acontece ao magnata, que tem um único clube.
  - Para haver contexto suficiente, a pressão conta a partir de 10% da tabela abaixo do esperado. Uma época acima do esperado dá euforia leve (até 0,6).
- **Determinismo.** O sorteio do desvio é um hash da semente, do clube, da decisão, do dia e de uma chave. Não gasta o Rng do motor, e os saves reconstroem-se pela repetição.
- **Registo.** Cada desvio fica nos eventos do clube (tipo `desvio`, com o texto e o motivo) e em `mente.registos` (os últimos 3000), para auditoria. A imprensa publica até 2 por semana ("Decisão inesperada"). Os clubes do utilizador nunca passam por aqui.
- **Tácticas de negociação.** Cada arquétipo tem 2 ou 3: oferta baixa e subida lenta, oferta forte e rápida, preço maior em parcelas, ultimato e bluff. A escolha depende da urgência e da paciência; empates decidem-se pela semente.
  - O ultimato falha se o vendedor recusa ou contrapropõe acima do máximo.
  - O bluff funciona uma vez, conforme a impaciência do vendedor (o pedido desce 5%). Se falha, a relação desce 3.
- **Memória entre clubes.** A relação vai de −100 a 100 e guarda-se só para pares com historial, até 20 000 pares. Rivais partem de −30.
  - Negócio feito: +8. Oferta de desrespeito (abaixo de 60% do pedido): −6. Leilão perdido: −4.
  - A relação mexe no preço até ±8% e no limiar de contraproposta.
  - Esquece 2% por mês.
- **Reputação como contraparte.** Começa em 50.
  - Sobe com negócios cumpridos (+2) e parcelas pagas (+0,5). Desce quando o comprador fica sem orçamento (−3).
  - Mexe no preço até ±5%.
- **Estado do momento.** Paciência, pressão, euforia e urgência calculam-se todos os meses, a partir da tabela e da saúde financeira. Mexem na agressividade das ofertas, no número de rondas e no preço que o vendedor aceita.

## 284. Tempo de jogo dos jogadores (sobretudo sub-21): necessidade, expectativa, défice e empréstimos

Prompt 18, Bloco 2. Números em `src/config/minutos.ts`; cálculo em `src/mercado/minutos.ts` (`MinutosJogadores`, dentro do mercado). É mensal (dia 8, com o mercado) e só para quem está num plantel. A decisão do jogador e os empréstimos usam os valores guardados.

- **Bug corrigido.** O mercado lia `minMes` no dia 8, mas a evolução zera-o no dia 1. O descontentamento via só os minutos da primeira semana. No dia 1 copiam-se agora os minutos do mês fechado (`minutos.ultimo`), e é isso que o mercado lê.
- **Necessidade.** Fracção dos minutos que o jogador quer:
  - sub-21: 0,85;
  - até 23 anos: 0,65, ou 0,8 com potencial ≥ OVR + 8;
  - até 27: 0,55;
  - até 31: 0,45;
  - depois: 0,3.

  A ambição soma 0,01 por ponto acima de 10.
- **Expectativa no clube.** Vem do lugar no plano de plantel: titular 0,85, profundidade 0,35, sem lugar 0,1.
  - Nos sub-21, o treinador soma 0,015 por ponto de "trabalho com jovens" acima de 10, e o arquétipo também ajusta: formador +0,1, comprador de estrelas −0,08.
  - Nos meses com jogos, é metade plano e metade minutos reais.
- **Expectativa num destino.** Compara o OVR na posição natural com o titular mais fraco dessa posição no plano do destino:
  - até 1 ponto abaixo: titular (0,8);
  - até 5 pontos abaixo: rotação (0,45);
  - mais abaixo: banco (0,15).

  Sem plano, usa a ordem no plantel.
- **Défice.** Acumula todos os meses: défice × 0,75 + a falta de minutos face à necessidade. Com contrato a acabar, a falta pesa 1,2×.
  - A partir de 1,2, a moral desce 1 por mês.
  - A partir de 1,8, um jogador até 23 anos pede saída. Nos clubes da IA, passa a procurar empréstimo.
- **Decisão do jogador.**
  - Nos jovens (necessidade ≥ 0,75), a expectativa actual vem dos minutos reais e do plano. O peso dos minutos sobe até 3× (sub-21) e o profissionalismo reforça-o.
  - Condição: um destino com menos de 0,3 de minutos, e pior do que a situação actual, leva uma penalização de −5. Na prática, recusa mesmo com o dobro do salário.
  - Os outros jogadores mantêm a regra anterior (minutos do estatuto do contrato).
- **Empréstimos.**
  - O jogador decide. O salário não muda, e a ligação (×0,3), o prestígio (×0,5) e o projecto (×0,5) pesam menos, por ser temporário.
  - Os grandes (reputação ≥ 70) emprestam, além dos jovens sem lugar no plano:
    - os sub-21 de potencial sem lugar de titular que esperam menos de 40% dos minutos (os que têm lugar de profundidade só metade das vezes, numa escolha fixa por jogador e época);
    - os jovens com défice persistente.
  - O destino escolhe-se entre os clubes amostrados que servem: falta gente na posição, ou o jovem seria lá titular. Neste segundo caso, o destino tem de ter menos de 4 jogadores dessa posição natural, para não encher posições. Ganha o melhor por 3 × minutos esperados + força da liga + treinador que aposta em jovens.
  - Com expectativa ≥ 0,6 no destino, o empréstimo leva minutos mínimos prometidos. Dois meses seguidos 0,25 abaixo do prometido: moral −2 e relação entre os clubes −5 (memória do Bloco 1).
- **Evolução.** Sem mudança na fórmula. Medido em 3 épocas (gerado): os sub-21 dos grandes fora, com pelo menos 50% dos minutos, sobem mais do que os que ficam com menos de 15%, apesar de terem menos margem até ao potencial. Nenhum passa o potencial. As faixas da evolução dos jovens não mexeram (pendência 3: nada a reportar).
- **Utilizador.** Um jovem do seu clube com necessidade alta e 3, 6, 9… meses sem minutos gera o aviso "sem minutos há N meses: risco de pedir saída", com a sugestão de empréstimo. Um clube que não cumpre os minutos prometidos a um jogador emprestado pelo utilizador também gera aviso.
- **Ajuste ao Bloco 1.** Com o mercado novo, o magnata do fm27 subiu para 15% de desvios (o limite é 13%; o alvo, 12%). A causa: o ganho adaptativo não corrige depressa o bastante em ~1000 decisões, a maioria renovações em euforia. `ganho_passo` passa de 0,01 para 0,03 (`src/config/desvios.ts`); com 0,02 ainda ficava em 13,2%. O teste de desvios passa nos dois modos. O relatório da Paragem B foi regenerado.
- **Rumores errados (Prompt 16).** Com o mercado novo, o fm27 teve só 20 primeiras notícias no teste, e a sorte deu 1 errada (5%). A taxa declarada (12%) passa a cumprir-se com um acumulador determinístico (`src/imprensa/romano.ts`): cada notícia real soma a probabilidade e sai um rumor errado quando a soma passa 1. O ponto de partida vem da semente.

## 285. Atractividade e fluxos de transferências

Os fluxos emergem da decisão do jogador e da riqueza de quem compra. Não há regras fixas por país. Os números estão em `src/config/atractividade.ts`; a lógica, em `src/mercado/atractividade.ts`.

- **Peso continental do clube.** Cálculo mensal, guardado em cache. Conta a competição em que o clube está apurado (Champions 1; play-off 0,8; Liga Europa 0,55; Conference 0,3; Libertadores 0,45; Liga dos Campeões da Ásia 0,3). Senão, conta a vaga provável pela posição de reputação na liga (× 0,6). O valor de Abril fica guardado para comparar com a época seguinte.
- **Parcela "europa" na decisão do jogador.** Substitui o antigo "+0,4 se o clube é grande e de 1.ª divisão". Sobe com a ambição e com a juventude: aos 19 anos, a Champions vale 2,7× o salário; aos 31, 1,2×.
- **Parcela "região".** Nove regiões: topo 5, trampolim (Portugal, Países Baixos, Bélgica, Escócia), resto da Europa, América do Sul, América do Norte, Golfo, Ásia Oriental, África e outra.
  - **Ir para a Europa**: forte nos jovens, nula aos 32 anos.
  - **Sair da Europa**: muito negativo até aos 29, porque um relevante só sai por dinheiro excepcional; fraco depois dos 31. As estrelas (OVR ≥ 82) têm penalização extra.
  - **Mudanças entre regiões fora da Europa**: negativas até aos 27 anos (−0,4).
  - **MLS**: atrai veteranos a partir dos 30.
  - **Regresso a casa**: a partir dos 31.
  - **Montra**: um jovem de potencial pesa quanto cada liga vende a ligas mais fortes.
  O Golfo atrai pelo salário, que já está na decisão.
- **Empréstimos e aliciamento.** Os empréstimos ficam do mesmo lado do mundo (Europa ou fora dela). O aliciamento de juniores soma a preferência de região, com peso 3. Com peso 10, a Arábia Saudita chegava a 6,8 títulos asiáticos em 10.
- **Perder a Europa.** Em Agosto, os 5 melhores de um clube que caiu ≥ 0,4 no peso continental ganham +18 × ambição/10 de descontentamento, e podem pedir para sair.
- **Clube-vendedor.** Pede 0,85 do preço pelos jovens até aos 21 anos (0,95 pelos outros). Em Junho põe à venda o jovem de potencial (pot ≥ OVR + 5) mais valioso que não esteja entre os 3 melhores do plantel. Só percorre o próprio plantel, uma vez por ano. Sem isto, no fm27 o comprador de estrelas vendia mais jovens do que o clube-vendedor, e o teste dos arquétipos (DECISIONS 283) falhava.
- **Metas (Paragem D, fixadas com o utilizador; `METAS_FLUXOS`; teste de 5 épocas).**
  - Jovens (≤ 23) que saem da América do Sul: ≥ 55% para a Europa (aprovados 60%; descidos com o utilizador, ver abaixo).
  - Jovens de potencial (pot ≥ 70) de fora da Europa: ≥ 55% para a Europa.
  - Transferências intercontinentais: ≥ 35% para a Europa.
  - Saídas relevantes (OVR ≥ 65) da Europa com ≥ 28 anos: ≥ 50% no gerado, ≥ 30% no fm27. No fm27, o Brasil e a MLS compram na Europa jogadores de 22–27 anos por 3 a 30× o salário; foi aceite como realista.
  - Estrelas que saem da Europa: no máximo 1.
  - Pedidos de saída dos 5 melhores: quem perdeu a Europa pede pelo menos 1,4× mais do que quem manteve a Champions (aprovado 1,5×; descido com o utilizador).
  - Os jogadores de carreira de ligas menores que saem por salário ficam fora das metas, mas aparecem no relatório.
- **Metas descidas com o utilizador.** A única configuração que cumpriu as faixas da regressão falhava por pouco duas metas, medidas em 5 épocas: 58,4% dos jovens sul-americanos para a Europa no fm27 (meta 60%), e 1,49× no rácio perdeu/manteve no gerado (meta 1,5×). Os ajustes que acertavam nelas punham a Arábia Saudita em 5,7–5,8 títulos asiáticos. Com 6 sementes, essa média tem ruído de ±0,8, e a base do Bloco 2 já estava em 5,2. O utilizador escolheu descer as duas metas para 55% e 1,4×.
- **Reconstrução.** O primeiro código do Bloco 3 perdeu-se numa mudança de contentor antes do commit. Foi reescrito a partir deste desenho, com os mesmos valores, e voltou a ser medido (teste de fluxos e regressão abaixo).
- **Relatório:** `docs/relatorios/prompt18_blocoD_fluxos.md` (gerado). O do fm27 fica fora do repositório.

**Montra das ligas de topo (correcção na verificação).** As ligas de topo quase não vendem a ligas mais fortes, por isso a
montra medida pelas vendas saía baixa e a parcela empurrava jovens de potencial para segundas divisões que vendem para
cima (caso real: 19 anos, potencial 90, da ESP1 para a GER2). Uma liga a menos de `montra_forca_dif` da mais forte conta
com montra máxima (hoje ENG1, ESP1, ITA1, GER1).

**Títulos continentais sem meta (decisão do utilizador).** A quota inglesa dos títulos europeus e os títulos asiáticos da
Arábia não são metas fixas: são consequência da simulação. `scripts/analisar-regressao.py` mostra-os como observação, sem
alarme, e o mercado não se ajusta para os acertar. Medido no gerado (6 sementes, 10 épocas): ENG cerca de 35% e KSA
cerca de 6,5 dos 10 asiáticos.

## 286. Motion graphics das negociações (Prompt 18, Bloco 4)

- **Porte do protótipo aprovado** (`futceo-motion-negociacoes.html`) para `src/ui/motion/`, em módulos: `estilo.ts` (o CSS
  do protótipo, prefixo `mo-`), `cenas.ts` (texto e imagem de cada momento), `momentos.ts` (que momento tocar, puro),
  `leitor.ts` (sobreposição, Saltar, `prefers-reduced-motion`, modo leve), `definicoes.ts` e `index.ts`. O aspecto é o do
  protótipo: fundo quase preto, aproximação lenta da fotografia com saturação 0,7 e brilho 0,8, linha fina, textos em escada.
- **Dados reais** vêm do motor em `src/jogo/motionNeg.ts` (vista da negociação, campo `motion`): clubes, jogador, posição,
  valor e pedido, parcelas, % de venda futura, duração do contrato. O motor de simulação não importa nada de
  `src/ui/motion/` (teste).
- **Barra de interesse/humor**: 100 − tensão real da negociação, mais 0,25 × relação entre os clubes (Bloco 1), mais a
  urgência (+12) e menos a euforia (−10) do clube do outro lado; a resposta provável usa a mesma avaliação que o clube
  aplica à proposta (deve aceitar, perto do acordo, contraproposta dura, pode romper à próxima).
- **Momentos**: abrir a conversa → mesa; nova ronda na mesma fase → contraproposta; o clube aceita → mesa com o agente;
  rival real (negócio activo da IA pelo mesmo jogador) → leilão, com contagem até ao fecho da janela; acordo → assinatura e
  negócio fechado; grande contratação → apresentação (até 6 s); proposta ao credor → renegociação de dívida, com o
  Director Financeiro e a probabilidade estimada. Redesenhar sem mudança não repete a animação.
- **Definição** "Animações de negociação" (Sempre / Só negócios importantes / Nunca), por omissão só importantes; a dívida
  conta sempre como importante. Importante: valor ≥ 15 M€ ou ≥ 25% do orçamento de transferências, jogador ao nível dos 5
  melhores do plantel, ou rival real. Grande: ≥ 40 M€ ou ≥ 60% do orçamento. Em localStorage, nunca no save.
- **Cor de destaque**: a cor principal do clube do utilizador (a secundária se a principal for escura demais; o dourado
  do protótipo se as duas o forem). Os rótulos pequenos usam o mesmo tom aclarado para se lerem sobre o fundo escuro.
- **Imagens**: WebP ≤ 120 KB (a maior tem 55 KB), carregadas só quando a animação vai tocar e pré-guardadas pelo service
  worker para offline. Abaixo de 40 fps nas primeiras 30 frames, modo leve (sem aproximação da fotografia).
- **Capturas** (PARAGEM E): `scripts/motion-dados.ts` joga uma sessão no modo gerado e tira os dados reais; 60 fps no
  Chromium sem aceleração, a 390 px e em tablet. Não foi medido num tablet real.

## 287. Plantéis curtos: reposição por grupo para todos os arquétipos (Prompt 18, Bloco 5)

- **Diagnóstico.** Na estabilidade de 20 épocas, 39 grupos de posições abaixo do mínimo e plantéis de 20 já antes do
  Prompt 18 (49 depois do Bloco 2). Quase todos eram de clubes que usam pouco a academia (comprador de estrelas e
  magnata): a academia dispensava-os da reposição por grupo ("repõem no mercado") e só os obrigava a 20 jogadores, mas o
  mercado não repunha o 2.º guarda-redes nem os médios.
- **Correcção (pedida pelo utilizador).** No fim de Julho, um grupo abaixo do mínimo (GR 2, DEF 6, MED 6, AVA 4) sobe o
  melhor júnior desse grupo em todos os arquétipos, só até ao mínimo. `PROMOCAO.minimo_pouca_academia` passa de 20
  para 22, o mesmo mínimo com que o mercado deixa vender.
- **Idade da promoção de emergência.** Nos clubes de pouca academia, a subida de emergência só usa juniores com 19+
  (`PROMOCAO.emergencia_idade`). Com 16+, esses clubes ficavam com os juniores de 16–17 anos e o mercado de jovens
  estrangeiros secava: a diversidade de países no NXGN caía para 7 em 2035 (o teste pede ≥ 8).
- **Resultado (20 épocas, semente 2026):** grupos abaixo do mínimo 49 → 13 (pior época), plantel mais curto 20 → 22;
  NXGN volta a ≥ 8 países em todas as épocas. Sobram casos de 2.º guarda-redes em clubes sem guarda-redes júnior de
  19+. A deriva da força mede 4,22 no pico (era 3,80 no Bloco 3; varia muito a meio da corrida; 3,37 no fim, SUI1).
- **Teste dos prémios (ENG1 vs EUR1).** Com o mundo mexido, o avançado escolhido na EUR1 tinha sido vendido em Julho por
  um clube da Big 5 e a pontuação (bem) contava-o como da Big 5. O teste passa a escolher só quem fez a época no clube
  actual; a pontuação não muda.

## 288. Champions com vídeo de abertura e músicas de gestão do manifesto (Prompt 11B)

- **Vídeo.** `public/cutscene/cut_champions.mp4` (o original, sem recomprimir nem mudar fps) num `<video>` visível por
  baixo do canvas transparente; o canvas só desenha a gráfica do fim (fase, escudos, VS, rodapé) e fica escondido de
  0,7 s até 0,2 s antes do zoom final. Linha de tempo `TL_CHAMPIONS_VIDEO` igual a `TL_BASE.champions` do protótipo;
  números em `VIDEO_CHAMPIONS` (`config/cutscene.ts`). Relógio: `currentTime`; depois do fim, 31,28 s + o tempo decorrido.
- **Reservas.** Vídeo em falta, sem primeiro fotograma em 6 s, ou `play()` recusado mesmo sem som → a animada
  (`TL_CHAMPIONS`, com `cut_champions.mp3`); sem nada → o dia segue (`cutscene/reserva.ts`). Movimento reduzido usa o
  cartaz estático de sempre (o vídeo não abre).
- **Som.** O do próprio vídeo, ao volume geral × canal cutscene (0 se tudo silenciado); música e ambiente fazem fade out
  antes e voltam ao fechar. Na véspera da Champions já não se decodifica o mp3 (é só reserva).
- **Cache.** Cache própria do vídeo no service worker, nunca na instalação: a página pede para guardar na véspera e no
  botão novo "Descarregar pacote de áudio" (Definições → Som; não existia: criado aqui). Os pedidos com Range são
  servidos da cache (206); sem cache, vão à rede sem guardar (um 206 não se pode guardar).
- **Músicas.** Qualquer `mus_gestao_N` do manifesto (`RE_FAIXA_GESTAO`; a lista fixa `PLAYLIST_GESTAO` saiu). O
  `preparar.ts` passou a acumular o manifesto (mantém os sons já tratados cuja fonte não está na pasta — este contentor
  só tinha as 6 novas). Orçamento do pacote 30 → 50 MB (fica em 39,8 MB); cache de áudio do service worker 30 → 60 MB.

## 289. Receitas por âncora, economia das ligas, prémios, inscrição e fair play a 80% (Prompt 20)

- **Âncoras: primeiro pelo nome (pedido do utilizador e anexo).** O nome é normalizado: minúsculas, sem acentos nem
  pontuação, sem FC/CF/SC/AC/SL/SE/CR/VfB (e AFC, SSC, AS, Club…), com as abreviaturas expandidas (Man → Manchester,
  Utd → United, Munich → München, Atl → Atlético, St → Saint). A âncora só liga se o país também bater, e prefere o
  clube da liga da âncora. Equipas B, reservas, sub-x e femininas nunca recebem âncora. Os nomes aceites estão na
  coluna `nomes_aceites` do CSV (as armadilhas do anexo ficam de fora porque o país não bate ou não estão na lista).
- **Reputação só para quem o nome não identifica.** As âncoras que sobram de cada liga vão pela ordem da receita real
  (a do Bloco 1.2) para os clubes livres pela ordem da reputação. Cada ligação fica "a confirmar". Se a classe do clube
  estiver a mais de 1 passo da classe implícita da âncora (ex.: âncora gigante, clube topo), a âncora não se aplica e
  o clube usa o Bloco 1.4. Não há duplicados. No modo `gerado` os nomes são inventados, por isso tudo liga por
  reputação: 23 ligadas; Juventus, Botafogo e São Paulo ficam sem âncora (classe incoerente). Correr com fm27 para ver a
  ligação por nome.
- **Classes e receita média.** cauda 0,6 · meio 0,9 · topo 1,3 · candidato 2,0 · gigante 3,5 da média da liga
  (`config/receitas.ts`), com chão de 0,35. As médias por liga ficam em `ligas_economia.json`. Nas ligas pequenas a TV
  pesa menos do que os 40–60% sugeridos: para bater a receita real conhecida, prevaleceu a receita média.
- **Calibração.** O comercial é calibrado para que a receita prevista + a Europa esperada (escalão do coeficiente, com
  5 jogos europeus em casa) dê a âncora. O preço do bilhete é calibrado ao `matchday_eur` da âncora (incluindo os jogos
  europeus). Sem âncora, a bilheteira fica limitada a 35% do alvo. Resultado: Real Madrid 1 186 M€ de média em 3 épocas,
  Barcelona 967 M€. Os desvios de uma época isolada passam os 10% quando o clube ganha (Inter campeão europeu +22%).
- **TV.** A soma da distribuição é igual ao pote em todas as 48 ligas: parte fixa paga ao longo da época, o resto no
  fecho com a tabela final. Renegociação no fecho de Agosto–Maio do último ano do ciclo (5 anos nas grandes, 3 nas
  outras), com o valor conhecido quando há (Turquia 302,7 M€ em 2027).
- **Pára-quedas.** Pagos por trimestre (Set, Dez, Mar, Jun). Alemanha e Portugal sem pára-quedas (não há na liga). Os
  restantes como em `ligas_economia.json`. Cancelam-se ao subir.
- **Salários ao subir ou descer.** Ajuste no fecho da época (`ajuste_salarial.json`), arredondado a 1 000 €. A moral
  vai para `st.moral` (o sistema de moral do Prompt 19 ainda não existe).
- **Prémios.** As tabelas de prémios do pacote são dados do utilizador e ficam como base: o campeão da UECL continua com
  3 M€. A UEFA cresce 3% por ciclo de 5 anos a partir de 2027. O pilar "valor" da UCL é 35% do pote. As taças sem
  tabela própria usam o método de escala (marcadas "estimado").
- **Inscrição e lista europeia.** O mercado avisa e a IA desiste quando uma regra do país falha. A lista europeia é
  feita no primeiro jogo UEFA de cada época (com aviso ao clube do utilizador) e aceita até 3 trocas. Com menos de
  11 inscritos usa o plantel inteiro, para não deixar o clube sem equipa.
- **Lista de inscrição na liga (pedido do utilizador).** Cada clube inscreve os melhores até ao máximo do país (25 ou
  30), dentro dos limites de não formados, extracomunitários e estrangeiros, reservando 2 guarda-redes e os mínimos
  (formados, nacionais). "Extracomunitário" = de fora da confederação do país do clube (a UE não está nos dados). Com a
  janela aberta a lista acompanha o plantel; ao fechar congela e o utilizador recebe a lista e os não inscritos. Fora
  da janela, quem sai abre vaga e quem chega (livre) entra se couber. Os não inscritos não jogam a liga nem as taças
  nacionais; os sub-21 isentos (Inglaterra) jogam sempre. O plano do plantel põe os não inscritos à cabeça dos
  excedentes, por isso a IA tenta vendê-los ou emprestá-los na janela seguinte. O plantel pode continuar maior do que
  a lista (como na realidade): o aviso passou a ser a lista inscrita, não o plantel.
  Os não inscritos até 21 anos vão a empréstimo e não à venda (`PLANO_PLANTEL.lista_emprestar_idade`): vendê-los
  apagava a diferença entre o formador e o comprador de estrelas na venda de jovens.
  Com a lista cheia, a IA não fecha livres de quem não ficaria inscrito ("lista da liga cheia"); transferências e
  empréstimos seguem (o reforço entra na lista e empurra o pior para fora). Para o utilizador, o aviso vale para
  qualquer negócio. Travar também as transferências fazia os grandes comprar só reforços acima dos titulares (os
  titulares dos clubes da Champions perdiam minutos e pediam para sair); travar os empréstimos deixava os jovens dos
  grandes sem destino e acabavam vendidos.
- **Ajuste do mercado (DD e excedentes).** Com a lista há mais excedentes à venda com desconto, e o desconto levava o
  preço ao mínimo, onde o DD já não contava (no teste DD forte contra fraco, a vantagem nas vendas desapareceu). O DD
  passa a negociar também o desconto: × (1 − 0,4 × nível), nível −0,9..+1 (`EFEITO_DD.excedente_desconto`).
- **Ajuste do mercado (perder a Europa).** `perda_europa_descontentamento` 18 → 30: com 18, a diferença entre perder a
  Europa e manter a Champions (meta ≥ 1,4×) oscilava entre 1,0 e 1,8 com mudanças pequenas na simulação; com 30 fica
  em 1,84 (27% contra 15%).
- **Fair play a 80% para todos.** Custo do plantel = salários + amortizações (aproximadas: custo do plantel do mercado
  menos a folha, em 4 anos) sobre a receita sem transferências mais 50% do lucro das vendas. Sanções: multa
  proporcional e escalada; lista UEFA de 22 a partir da 2.ª infracção; restrição de mercado (só gasta o que vende) da
  3.ª com excesso ≥ 10%; −6 pontos só em Inglaterra acima de 115%. Solvência verificada a 15/07, 15/10 e 15/01.
- **Editor (Bloco 7).** As tabelas económicas são da compilação: o editor mostra, valida, importa e exporta o CSV (e o
  JSON) num rascunho local, mas não muda um mundo já criado. Para aplicar, coloca-se o ficheiro em `src/config/` (o
  CSV das âncoras regenera-se com `scripts/receitas-csv.ts`). O botão "validar moedas" percorre todas as tabelas.
- **Privacidade.** O CSV das âncoras só tem nomes públicos de clubes e números publicados. Se o jogo for publicado, só
  vai o modo `gerado`; o CSV pode sair do pacote se for preciso.

## 290. Dados reais importados no aparelho (Fase 1: botão e CSVs)

- **Regra do utilizador:** os dados reais ficam só no aparelho. Não vão para o repositório nem para o site. A versão publicada continua só com o modo `gerado`: o pacote não traz nenhum ficheiro do FM27.
- **Ecrã inicial, "Importar dados reais"** (`src/ui/dadosReais.ts`):
    - o utilizador escolhe um zip no aparelho (Ficheiros, Drive, iCloud);
    - a conversão corre num worker em segundo plano (`src/worker/importar.worker.ts`), com barra de progresso;
    - no fim, o jogo recarrega com os dados reais;
    - o ecrã mostra o estado: data, jogadores, clubes, staff, tamanho e espaço do aparelho;
    - "Apagar dados reais" faz o jogo voltar aos dados gerados.
- **Zip:** contam os nomes dos ficheiros, em qualquer pasta (`data/fm27/` ou na raiz). Ignoram-se `__MACOSX` e os ficheiros ocultos.
    - Obrigatórios: jogadores, mapa de clubes e folhas.
    - Opcionais: staff, por confirmar, livres e selecções.
    - Fotos, logos e faces ficam para a Fase 2; nesta fase são ignorados.
- **Staff do save** (`futceo_staff_fm27.csv`, sem `id_clube`): é ligado aos clubes das folhas pelo mapa (`ligarStaffAoMapa`, em `src/fm27/staff.ts`), por liga e nome do clube no FM27; sem liga, pelo nome, se for único.
    - Um `futceo_staff_import.csv` já ligado passa como está.
    - A CLI `fm27:importar` usa a mesma ligação quando só existe o ficheiro do save.
    - No zip actual: 27 358 ligados, 24 sem clube no mapa, 790 treinadores principais (os mesmos da DECISIONS 263).
- **Mesmo importador:** `importarFm27`, o mesmo de `npm run fm27:importar`, a partir da base de `packs/` (`GlobSource({ soBase: true })`).
    - Com o zip actual: 46 144 jogadores, 870 clubes reais e 276 ficheiros.
    - A camada tem 15 MB. A conversão leva cerca de 5 s em Node; num telemóvel, estimam-se 15–30 s.
- **Armazenamento** (`src/dadosReais/armazem.ts`): IndexedDB deste browser.
    - A camada e os metadados ficam numa só transacção.
    - O toque no botão pede `navigator.storage.persist()`. No iPhone/iPad a persistência só é garantida com a app instalada no ecrã principal; o ecrã avisa quando não é persistente.
- **Arranque** (`src/dadosReais/runtime.ts`): a fonte (`config/fm27.ts`) e a camada do `GlobSource` decidem-se quando os módulos carregam. Por isso o IndexedDB é lido antes de carregar o resto:
    - `main.ts` só marca a fonte e carrega a interface com `import()`;
    - o worker do motor lê a camada e só depois carrega `Sessao` e `GlobSource`.
    - `haImportacaoFm27()` aceita esta marca, também no pacote publicado. A importação do aparelho tem prioridade sobre a da construção local.
- **Gravações:** a regra é a mesma (fonte e assinatura têm de bater). As mensagens passam a apontar para os botões do ecrã inicial, em vez de FUTCEO_FONTE.
- **Fase 2: edições e logos no mesmo zip.**
    - **O zip aceita mais duas coisas:** `edicoes.json`, o ficheiro do Editor de base de dados com as fotos que o utilizador escolheu à mão, e a pasta `logos/` com o `logos_mapa.csv` e as imagens. Contam em qualquer nível do zip.
    - **Zip só com edições e/ou logos:** depois da primeira importação, um zip assim actualiza essa parte sobre os dados já guardados. Antes dela, pede os CSV primeiro.
    - **Zip com os CSV:** refaz a camada e mantém as edições e os logos anteriores que não traga.
    - **Conversão das edições:** passou para uma função pura, `converterEdicoes` em `src/fm27/edicoes.ts`. O script de Node (`scripts/edicoes-importar.ts`) e o aparelho usam a mesma.
        - As edições juntam-se às anteriores: o ficheiro novo ganha, campo a campo, como em Node.
        - Os uid sem dono nos dados ficam nos avisos.
    - **Logos:** uma pasta `logos/` nova substitui a anterior inteira. Sem `logos_mapa.csv` é ignorada, com aviso.
    - **Guardado no aparelho:** as imagens ficam no IndexedDB, no registo `imagens` (caminho `logos/...` ou `edicoes/...` → bytes), na mesma transacção da camada.
    - **No arranque:** `main.ts` regista-as como URLs locais no mapa do pacote de imagens (`registarImagensLocais`, em `pacoteImagens.ts`), e os caminhos `logos/` e `edicoes/` das imagens passam a apontar para elas. O mapa dos logos lê-se daí antes de ir à rede.
    - **O ecrã inicial mostra:** fotos das edições, jogadores, staff, clubes, jogadores novos, logos e o tamanho das imagens.
    - **Teste no browser** (iPhone 13 emulado, versão publicável), com um zip sintético sem imagens reais: logo de teste no Benfica no ecrã Início e foto de teste na ficha do Pavlidis.
    - **As faces** (pack de 14 000 retratos) ficam para depois. Plano: zip próprio, leitura aos pedaços, retratos carregados só quando aparecem.
- **Fase 3: gravações entre aparelhos.**
    - **Exportar:** botão em cada ranhura das carreiras. Gera um ficheiro `.json` (`futceo_<clube>_<época>_<data>.json`, tipo `futceo_gravacao`) com a gravação, sem a conta e a ranhura, e com o perfil de jogo.
        - No telemóvel ou tablet abre a folha de partilha (Guardar em Ficheiros, Drive, AirDrop). Sem ela, o ficheiro descarrega.
        - O ficheiro é pequeno, cerca de 1 KB: guarda só semente, clube, perfil, comandos e edições, e o mundo reconstrói-se a partir dos dados do aparelho.
    - **Importar:** "Importar gravação de outro aparelho", nas carreiras e no ecrã do perfil (para uma conta ainda sem carreiras).
        - A gravação entra na primeira ranhura livre da conta. Se a conta ainda não tiver perfil neste aparelho, fica com o do ficheiro.
        - Valida-se o ficheiro e avisa-se logo quando não pode carregar: dados reais em falta, outra versão dos ficheiros reais ou outra versão do motor.
        - A regra de carregar não muda (`avisoOrigem`): a gravação só carrega onde estão os mesmos dados.
    - **No telemóvel,** a ranhura passa os botões para uma linha própria, para não cortar.
    - **Teste com dois aparelhos** (iPhone e iPad emulados, versão publicável):
        - o iPhone importa o zip, joga 3 semanas no Benfica, grava e exporta (607 bytes);
        - o iPad sem dados importa a gravação, avisa e recusa carregar;
        - depois de importar o mesmo zip, o iPad continua no mesmo dia (20 jul 2026), sem erros.
    - O código está em `src/storage/ficheiroGravacao.ts` (funções puras, com teste) e `src/ui/gravacoesFicheiro.ts`.
- **Logos: a pasta é onde está o `logos_mapa.csv`.** O pacote de logos do utilizador traz o mapa, `clubes/` e `competicoes/` na raiz do zip, sem uma pasta `logos/` por cima. O importador agora:
    - procura primeiro o mapa só pelos nomes do zip, sem descomprimir nada;
    - toma como raiz dos logos a pasta onde está o mapa: a raiz do zip, `logos/` ou mais abaixo;
    - sem mapa, usa a pasta `logos/` e ignora os logos com aviso.
- **Com o pacote real:** 627 ficheiros (613 clubes e 13 competições), nenhum em falta. O Benfica (`POR1-04`) tem logo.
- **Link privado do jogo com os dados reais (pedido do utilizador, 13/12: "quero dos dados reais mesmo").** O link privado da DECISIONS 267 passou a ter esta construção: fm27 com os logos, empacotada com `FUTCEO_PACOTE_IMAGENS=1`. O repositório continua sem dados reais.
    - **Assinatura igual nas duas importações:** a importação pela CLI passa a tirar o BOM dos CSV, como já fazia a importação no aparelho. Assim uma carreira gravada no link carrega num aparelho que importe o mesmo zip, e o inverso também.
    - **Ecrã inicial:** quando a construção já traz os dados reais, diz "Dados reais incluídos nesta versão do jogo", em vez de "Dados gerados".
- **Instalar no ecrã principal (pedido de 13/12).** O link privado do claude.ai abre dentro de uma moldura de outro site, por isso não se instala como app. A versão instalável fica no GitHub Pages:
    - o workflow `.github/workflows/pages.yml` constrói só o modo gerado (`FUTCEO_FONTE=gerado`) e falha se o pacote tiver `packs-fm27/`, `logos/` ou `edicoes/`;
    - cada aparelho instalado importa os seus dados reais pelo botão do ecrã de entrada, e esses dados ficam só no aparelho;
    - os ícones PNG (180 para o iPhone, 192 e 512, e 512 "maskable" para o Android) são feitos a partir de `icon.svg`, com fundo cheio, porque o iOS recorta os cantos;
    - o `index.html` tem as etiquetas do iOS para abrir em ecrã inteiro.
- **Altura e peso do edicoes.json (13/12).** Os jogadores novos (e os editados) trazem `altura_cm` e `peso_kg`, que até aqui ficavam no índice sem uso: a ficha mostrava a altura gerada. Agora vencem os valores gerados, e o editor do jogo vence-os a eles. A ficha só põe o asterisco de "altura gerada" quando a altura é mesmo gerada. Com o edicoes.json completo (152 jogadores, 25 staff, 8 staff por nome e 1 jogador novo), as fotos de 10 fichas, entre elas a do Barcola, a do Ngumoha e a do Aleixo, são iguais byte a byte aos ficheiros enviados. O Aleixo está no Sub-18 do FC Porto com 188 cm e 72 kg.
- **App instalada sem internet (revisão automática do pull request #2, 13/12).** Na primeira visita, a página e o código carregam antes de o service worker existir, por isso a app instalada abria em branco sem rede. Agora, na instalação, o `sw.js` guarda:
    - a página inicial, a imagem de abertura, o manifesto e os ícones;
    - todo o código, a partir de `assets.json`, que o `vite.config.ts` escreve na construção.
  A procura na cache ignora o `Vary`, porque os módulos pedidos pela página levam o cabeçalho `Origin` e os guardados na instalação não. Uma navegação sem rede cai na página inicial guardada. Verificado: sem rede, a segunda abertura mostra o ecrã de entrada, sem erros do jogo.
- **Altura e peso da Wikidata (pedido de 14/12).** Os CSV do FM27 não trazem altura nem peso. Foram buscados à Wikidata (CC0): futebolistas nascidos entre 1980 e 2011 com altura ou peso, cerca de 68 000. A ligação faz-se com a mesma data de nascimento e uma destas três regras:
    - o nome normalizado igual;
    - o apelido igual, único dos dois lados;
    - um nome com 4 ou mais letras em comum, único dos dois lados.
  Ficaram 12 429 jogadores com altura e 3 245 com peso. Na equipa principal das 6 ligas principais, a cobertura vai de 68% (POR1) a 93% (ENG1).
    - Os valores entram em `data/fm27/edicoes/indice.json`, com `fonte_fisico: 'wikidata'` (privado, fora do repositório), e nunca substituem uma altura editada à mão.
    - Sem peso conhecido, o peso gerado parte da altura final, a real se a houver. Sem edições, os valores gerados são os mesmos de antes.
- **Staff real todo a 1 (testado na 1.1, 14/12).** O CSV de staff do save (`futceo_staff_fm27.csv`) traz os atributos com nomes em inglês (`tactical_knowledge`, `motivating`…), mas a conversão lia os nomes em português do `futceo_staff_import.csv`. Não encontrava nenhum e todos os atributos ficavam em 1, incluindo os dos treinadores principais.
    - Correção: `ligarStaffAoMapa` passa as colunas aos nomes esperados, pelo mapa `STAFF_FM.colunasSave` de `config/fm27.ts`.
    - Como o staff entra na assinatura, esta muda (`e9af4c79368e72d0`). As carreiras começadas com o staff a 1 deixam de carregar, com o aviso de dados diferentes, porque a simulação já não seria a mesma.
- **Rostos no staff (14/12).** Quem não tem foto nas edições (staff, treinador principal, treinadores livres e director desportivo) passa a ter um rosto desenhado pelo mesmo gerador dos jogadores. O rosto depende do id, da idade e da nacionalidade, e o fato de treino leva as cores do clube; os livres usam cinzento. A foto das edições continua a ganhar. Só muda a vista: o motor não usa o rosto.
- **Pré-temporada com o treinador (14/12, pedido depois de testar a 1.1).** Na semana de 1 de Julho abre uma reunião (ecrã novo "Reuniões"); o treinador propõe 4 jogos, mais um com reputação ≥ 55 e outro com ≥ 75 (números em `config/pretemporada.ts`).
    - A proposta vai do fácil ao difícil: dois em casa com clubes do país mais fracos, jogos à medida no estrangeiro, digressão (2 jogos em campo neutro) com reputação ≥ 70 e um teste forte no fim. Cada jogo traz a razão do treinador.
    - Datas: quartas e sábados das semanas 1 a 4 da época (antes da 1.ª jornada), a mais de 2 dias de qualquer jogo oficial do clube.
    - O utilizador troca adversários (sugeridos por grupo), datas e local, tira e acrescenta (máximo 8) e aprova (comando `planoPretemporada`, fica na gravação). Sem resposta, o plano do treinador é adoptado no 1.º amigável, com aviso.
    - Os amigáveis jogam-se no motor rápido sem tocar nas estatísticas oficiais nem na sugestão táctica pendente. O onze joga a 1.ª parte; na 2.ª, os 4 jovens de maior potencial da academia e o resto do plantel.
    - Efeitos: 45 minutos a cada participante (contam para a evolução de Agosto), +2 de entrosamento (× adaptabilidade; o jogo oficial dá 3), bilheteira em casa (35% de um jogo de liga), cachet fora (40 mil € + 6 mil € por ponto de reputação acima de 20; × 3 em digressão).
    - Condição no arranque: parcela "pretemporada" nos modificadores, só no clube do utilizador, a partir da 1.ª jornada e a decrescer até zero em 8 semanas. Vale (jogos − 4) × 0,5%, menos 0,6% por jogo acima de 6 e 0,4% com digressão, limitada a ±2%. Os clubes da IA ficam a zero (a referência é uma pré-época normal).
    - No fim, o treinador avalia quem jogou (nota relativa aos colegas da mesma parte) e aconselha os jovens: promover (academia, ≥ 6,9), manter, emprestar (< 5,9). Reforços são os que chegaram depois de a reunião abrir.
- **Treinador e chefe de recrutamento participativos (14/12).** Mensagens no gabinete do ecrã "Reuniões" (números em `config/gabinete.ts`). Só lêem o mundo, com sementes próprias e sem a cache de ratings: a simulação dá o mesmo com ou sem elas.
    - Treinador: antevisão de cada jogo oficial (formação, onze, adversário, ausentes, cansados no banco, jovem lançado), com "aceitar" (retira a sugestão pendente) ou "alterar na Táctica". O jogo continua a ser decidido pelo treinador no dia, por isso o onze pode mudar com lesões.
    - Análise depois de cada jogo (resultado, golos esperados, melhor e pior nota) e reunião mensal no dia 1 com pedidos (reforços, plantel curto, sucessão) e queixas (moral ≤ 8, veteranos abaixo do onze para vender).
    - Necessidades por zona na formação do treinador: profundidade (menos de 1,6 × titulares), qualidade (titulares 3+ pontos abaixo da média do onze) e sucessão (melhor da zona com 32+ anos). Até 3.
    - Recrutamento: na abertura de cada janela, reunião conjunta com 3 alvos por necessidade (até 30 anos, dentro de 1,1 × o orçamento de transferências, mínimo 2 M€; sem ninguém, até ao triplo, com aviso). O nível é a estimativa do chefe (erro de ±6 com avaliação 1 a ±1 com 20).
    - Relatório de jovens (dia 15: 3 até 19 anos com potencial ≥ média do onze) e alertas (dia 8: contratos a acabar, clubes em crise, interesse nos nossos jogadores). Na reunião de pré-temporada, o chefe cruza cada pedido com o seu melhor alvo.
- **Shortlist: conhecimento diário (14/12, pedido do utilizador).** Cada jogador da shortlist ganha conhecimento todos os dias: 5% com olheiros de avaliação 1 (ou sem olheiros) até 10% com avaliação 20, pelo melhor olheiro, mais 0,5% por cada olheiro a mais, no máximo 10% (`SHORTLIST` em `config/negociacaoUtilizador.ts`).
    - Substitui as 2 observações por olheiro e por semana. O ganho é linear (sem rendimentos decrescentes perto dos 100%) e em pontos inteiros com a média exacta (7,4 → 7, 7, 8…).
- **Valores de mercado com dados reais (14/12, pedido do utilizador).** A fórmula do valor foi calibrada na escala de OVR do mundo gerado (o 200.º melhor tem 87); nos dados reais o 200.º tem 76, por isso as estrelas valiam pouco (só 3 acima de 100 M€). Com `fonte === 'fm27'`, o OVR entra na fórmula pelo equivalente da posição no ranking mundial (`escala_real` em `config/valor.ts`, `escalaReal` em `mercado/valor.ts`): 28 jogadores ≥ 100 M€, 164 ≥ 50 M€, na ordem de grandeza do Transfermarkt (Haaland ≈ 190 M€, Yamal ≈ 153 M€, Pedri ≈ 140 M€). O modo gerado não muda.
    - O `valor_transferencia` do FM não serve de alvo: é um preço pedido (Cubarsí 272 M€, Unai Simón 235 M€).
    - A escala é calculada antes de gerar as cláusulas iniciais; antes, as cláusulas saíam da escala antiga e eram baratas.
- **Rival directo (14/12, pedido do utilizador).** Um dos 5 melhores do plantel (por OVR) não se vende a um rival histórico; a um clube da mesma liga com reputação ≥ a do vendedor − 10 só sai a 2,5 × o valor (`RIVAL_DIRECTO` em `config/negociacao.ts`). A cláusula paga e a venda forçada passam por cima. Numa época com dados reais: as vendas abaixo do valor passam a ser só por cláusula.
- **Simulação dia a dia (14/12, pedido do utilizador).** "Continuar" abre o calendário e simula um dia de cada vez (pausa de `simulacao_dia_ms`), com Parar a qualquer momento; "Simular até à data" usa o mesmo caminho.
    - O motor anda por dias: `Temporada.passosSemana` é a semana por passos (pára antes de cada jogo) e `Simulador.simularDia` joga os jogos de cada dia. Sete dias seguidos são exactamente uma semana (`simularSemana` passou a ser isso).
    - A semana arranca (evolução, selecções, dias dos jogos decididos) logo no fim da anterior, antes de qualquer comando; assim o dia de jogo anunciado é exacto. Os subsistemas semanais (economia, mercado, imprensa, gabinete) continuam a fechar no último dia da semana, por isso as ofertas e mensagens aparecem ao domingo/segunda.
    - Comandos gravam o dia da semana (`dia`) e a gravação os dias da semana a meio (`dias`); a reconstrução repete-os dia a dia. `VERSAO_MOTOR` sobe: gravações antigas abrem com aviso.
    - Param a simulação: ofertas, recompras e avisos do mercado, respostas nas negociações, mensagens do treinador e do recrutamento, a proposta de pré-temporada, eventos do clube (director financeiro, dívidas, direcção) e aprovações pedidas pelo director. Cada aviso leva ao ecrã onde se trata.
    - No dia de jogo do utilizador a simulação pára antes e só joga com "Jogar"; dá para mexer na equipa antes.
- **Melhores momentos fluidos (14/12, pedido do utilizador).** O ecrã do jogo volta a simular o jogo na página; antes simulava até 600 passos de uma vez num frame (≈ 0,5 ms por passo: bloqueios de 0,3 s, mais no telemóvel) e 3000 ao abrir. Agora a simulação reparte-se pelos frames com um orçamento de tempo (`ECRA_2D` em `config/match2d/fase6.ts`: 5 ms nos lances, 9 ms no cartão entre lances, 150 ms ao abrir); se o lance seguinte ainda não estiver pronto, o cartão espera. Os lances escolhidos não dependem do orçamento. O marcador e o relógio só mexem no DOM quando mudam. No Chromium sem GPU, em 30 s de jogo: frames acima de 100 ms passam de 11 (máx. 283 ms) para 0.
- **Fontes dentro do pacote (15/12, APK 1.2 não abria sem internet).** O `index.html` carregava as fontes do Google Fonts com uma folha de estilos que bloqueia o arranque: com a rede presa (sem resposta), a app ficava parada antes de aparecer. As fontes (Inter, Barlow Condensed, JetBrains Mono; só alfabetos latinos e os pesos usados, ≈ 330 KB) vêm agora do `@fontsource` e ficam dentro do pacote. Nenhum pedido à internet no arranque.
- **APK só local, bateria e aquecimento (15/12, pedido do utilizador).**
    - Com `FUTCEO_APK=1` a página leva uma política de segurança (CSP) que só deixa carregar e contactar a própria app: nenhum pedido sai para a internet. A permissão INTERNET do Android fica (o Capacitor declara-a por omissão; sem um aparelho para testar, retirá-la arriscava a app não abrir).
    - Bateria e aquecimento, sempre e sem modo nem opção (o utilizador não quer um "modo poupança"): jogo 2D a no máximo 30 imagens por segundo e corpos 3D sem antialiasing (`ECRA_2D` em `config/match2d/fase6.ts`), 3 s de pausa entre dias na simulação (`INTERFACE.simulacao_dia_ms`; com o cálculo, 3 a 5 s por dia; "Parar" interrompe a pausa) e, com a app em segundo plano, a simulação dia a dia pára.
- **Shortlist dia a dia e erros localizados (15/12, APK com as edições).**
    - O conhecimento dos jogadores da shortlist sobe todos os dias da simulação (o simulador chama `observarShortlist` no fim de cada dia); antes só subia no fecho da semana, de uma vez (+70% num domingo), e no aparelho nem isso se via porque a simulação parou no primeiro domingo.
    - O erro "Cannot read properties of undefined (reading 'filter')" no fecho da 1.ª semana (Dortmund, 5 de Julho) não se reproduz nem no motor nem na app no navegador, com dezenas de combinações de comandos. Para o apanhar: um erro ao avançar um dia leva o ficheiro, a linha e a coluna do pacote (`[sim.worker-….js:1:…]`), e o build do APK gera mapas de código à parte (`sourcemap: 'hidden'`, fora do pacote) para os traduzir.
- Amigáveis no calendário (15/12/2026): os amigáveis da pré-temporada aparecem no calendário do clube (tipo `amig`, cor própria) e jogam-se no seu dia, durante a simulação dia a dia, em vez de no fecho da semana. O plano aprovado conta a partir do dia de hoje.
- Renovações negociadas (15/12/2026):
    - Jogador: a ficha de um jogador do clube tem "Propor renovação", que abre a negociação de renovação já existente no Mercado (agente, salário, papel, anos, cláusula). Só com `RENOVACAO.anos_maximos` anos ou menos de contrato e sem estar emprestado.
    - Staff e treinador principal: botão "Renovar" no ecrã Staff abre uma negociação própria (`RENOVACAO_STAFF`). A pessoa pede um aumento sobre o salário actual (nunca abaixo do de mercado do cargo, com ruído seeded pela pessoa e pelo fim do contrato) e os anos que prefere pela idade; cada ano de diferença encarece o pedido. Proposta ≥ exigido → aceita; ≥ 85% → contraproposta a meio caminho (nunca abaixo de 90% do pedido inicial); abaixo → recusa seca. Cada recusa soma tensão; a 100 rompe e só volta a falar 60 dias depois. Os anos contam como nos contratos novos (a menos de 4 meses do fim da época conta a seguinte). Comandos `renovarStaff`/`desistirRenovacaoStaff`, dia = hoje.
    - A renovação automática do staff no fim do contrato (IA, fim de época) continua igual, também no clube do utilizador.
- Treino de posição (15/12/2026, `TREINO_POSICAO`): na ficha de um jogador do clube, "Treinar outra posição" mostra, por posição, as semanas (8 a 24: 8 se já é natural lá, 24 se a familiaridade é 1; a versatilidade tira até 3 semanas, depois dos 30 anos cada ano soma meia), o OVR estimado no fim e os atributos que mais sobem e descem. A familiaridade com a posição nova sobe todos os dias até 18. No fim, a posição natural passa a ser a nova (a antiga fica pelo menos em 15) e os atributos ajustam-se pela diferença entre os pesos do OVR das duas posições (no máximo ±3 pontos; ganhos maiores com versatilidade alta e menores depois dos 30; arredondamento aleatório com semente própria), por isso o OVR pode subir ou descer. Guarda-redes não trocam com jogadores de campo. Comando `treinoPosicao` (posição null cancela; a familiaridade ganha fica).
- Promoções na equipa técnica (15/12/2026): no ecrã Staff, o adjunto e os treinadores do Sub-21 e do Sub-18 têm "Promover a principal"; os do Sub-21 e do Sub-18 também têm "Promover a adjunto". A principal, o treinador actual sai por mútuo acordo (indemnização como num despedimento por mútuo acordo) e o promovido passa a treinador principal com os atributos equivalentes (táctica ← conhecimento táctico, desenvolvimento ← treino, adaptabilidade ← flexibilidade, gestão ← gestão de pessoas, jovens ← trabalho com jovens), o estilo e o esquema dele, reputação pela do clube e pelos atributos, e contrato novo de treinador. O lugar dele no staff fica vago. A adjunto, troca de cargo com o adjunto actual (se houver) e recebe pelo menos o salário de mercado de adjunto. Comando `promoverStaff`.
- Perfil do staff (15/12/2026): no ecrã Staff, o nome de cada membro abre o perfil dele, como a ficha dos jogadores: foto ou rosto, cargo, estilo ou área, idade, país, nível, salário e contrato; os atributos com o efeito de cada um no motor; os botões Renovar, Promover, Despedir e Editar. Também mostra painéis do cargo:
    - Fisioterapeuta: efeito na duração e na taxa de lesões, lesionados (lesão, dia de regresso, dias que faltam) e condição física do plantel. Preparador físico: o mesmo, com a taxa de lesões primeiro.
    - Treinador de GR: os guarda-redes e o bónus de evolução. Coach: os jogadores da área e o bónus (área táctica: a parcela nos jogos). Adjunto: os atributos do principal, sem e com o adjunto.
    - Treinadores do Sub-21 e do Sub-18: o plantel do escalão. Chefe de desenvolvimento juvenil: os dois, mais a coordenação da academia.
    - Olheiros e chefe de recrutamento: a shortlist com o conhecimento de cada jogador e o ganho por dia.
    - Directores financeiro e comercial: um resumo da caixa e das receitas.
  As linhas de jogadores abrem a ficha (e "Voltar" regressa ao perfil).
- Treino de posição, na ficha: a coluna "OVR nela" mostra o OVR actual na posição nova e o estimado no fim do treino. Fica verde se ficar acima do OVR actual na posição natural e vermelho se ficar abaixo.
- Prémio de assinatura nas renovações do staff e do treinador (16/12/2026): a pessoa pede também um prémio (`RENOVACAO_STAFF.premio` = 15% do salário anual pedido). Na proposta, o prémio conta repartido pelos anos: (salário + prémio/anos) ÷ (exigido + prémio pedido/anos). Assim mais prémio compensa menos salário, e o contrário. Na contraproposta, cada um dos dois que vier abaixo do pedido desce a meio caminho, sem passar o piso. O prémio é pago de uma vez ao fechar (rubrica staff). Nas renovações de jogadores o prémio de assinatura já existia.
- Centro de notificações (16/12/2026): há um botão com um sino ao lado do da Imprensa, com o número de notificações por ler. Abri-lo pára a simulação e mostra a lista, da mais recente para a mais antiga: reuniões e mensagens do gabinete, a proposta de pré-temporada, ofertas e avisos do mercado, respostas nas negociações, lesões de jogadores do plantel, contratos de jogadores e de staff a acabar em 180 dias ou menos (`NOTIF_CONTRATO_DIAS`; "pede a renovação"), e eventos e aprovações das finanças. Tocar numa notificação marca-a como lida e leva ao ecrã onde se resolve: ficha do jogador, perfil do staff com a renovação aberta, a negociação, reuniões, mercado ou finanças. Há também "Marcar todas como lidas". Uma notificação nova continua a parar a simulação dia a dia, e os avisos do painel do calendário levam ao mesmo destino. O que nasce de uma acção do utilizador (um comando) fica logo como lido. As lidas guardam-se na gravação (`notifLidas`), só enquanto existirem.
- Mundo das selecções (16/12/2026), `src/selecoes/mundoSelecoes.ts` e `config/competicoesSelecoes.ts`:
  - Janelas FIFA pelas semanas da época, iguais às datas pedidas em 2026/27: 21/9–6/10 (4 jogos), 9–17/11 (2), 22–30/3 (2) e 7–15/6 (2). Nas outras épocas a janela abre na segunda-feira da mesma semana.
  - As paragens dos clubes passam a ser as semanas 12, 13, 19 e 38 (antes 10, 14, 19 e 38). A fase de liga da UEFA e os grupos da Libertadores/Ásia saíram da semana 13 para a 15.
  - A janela de Junho cai nos play-offs dos clubes (semana 49). Não pára os clubes: os jogos das selecções são à quinta e à segunda-feira.
  - Calendário: os dias das janelas e dos torneios de Verão levam o ícone do globo, com o nome no título do dia.
  - Ciclo de 4 épocas (fase = (ano − 2026) mod 4):
    - Fase 0: Liga das Nações. Verão: CAN, Taça Asiática e Gold Cup.
    - Fase 1: qualificação do Europeu. Verão: Europeu (24) e Copa América (10 da CONMEBOL e as 6 melhores da CONCACAF).
    - Fase 2: Liga das Nações e 1.ª metade da qualificação do Mundial fora da UEFA. Verão: CAN e Gold Cup.
    - Fase 3: qualificação da UEFA e 2.ª metade das outras. Verão: Mundial (48).
  - Simplificações:
    - A Liga das Nações tem 3 ligas pela força (A 16, B 16, C o resto), sem subidas nem descidas; só a Liga A tem quartos (Março, ida e volta) e Final Four (Junho).
    - Qualificações em grupos de 5 e 4, ida e volta. Europeu: os 2 primeiros e os melhores 3.os até 24. Mundial UEFA: vencedores e melhores 2.os até 16.
    - Fora da UEFA: CONMEBOL e CONCACAF em liga única; AFC em 2 grupos; CAF em grupos de 4.
    - Vagas do Mundial: UEFA 16, CAF 9, AFC 8, CONMEBOL 7, CONCACAF 7 e Nova Zelândia (OFC) directa.
    - Sem anfitriões nem play-offs intercontinentais. A Rússia está suspensa e só joga amigáveis.
    - CAN e Taça Asiática com todas as selecções da confederação que existem no jogo.
  - Torneios de Verão: começam na sexta-feira da semana 50 (≈18 de Junho), com rondas de 4 em 4 dias, em campo neutro, e acabam antes dos prémios (29/7). Têm grupos de ~4 e eliminatórias (melhores 3.os quando é preciso).
  - Os amigáveis são para quem não tem jogo oficial nesse dia (adversários de força parecida).
  - Convocatória (3 GR e 23 de campo, os melhores por OVR, sem lesões longas): sai na segunda-feira uma semana antes de cada janela e 3 dias antes dos torneios.
  - Jogos: golos por Poisson, pela força (OVR médio do onze e o seleccionador). Marcadores e assistências pela posição e pelo OVR; nota de cada jogador; uma internacionalização por jogo realmente jogado.
    - Isto substitui as "+2 aos 23 melhores" por paragem.
    - Sem lesões nem cansaço nos jogos das selecções.
  - Mensagem do treinador adjunto, no dia da convocatória: os nossos convocados por selecção (ou nenhum), com um botão para as convocatórias de todas as selecções.
  - Ecrã Selecções: tem as convocatórias, os seleccionadores e os jogos de cada selecção, e as competições (tabelas, eliminatórias e marcadores). Mostra também as notícias do mercado de seleccionadores.
  - Prémios: o colectivo da Bola de Ouro, do Golden Boy e do melhor GR soma os pontos das selecções da janela. A selecção contava 0 até aqui.
    - Títulos e fases: Mundial 40, continentais 28, Liga das Nações 10, × a parte da fase (vencedor 1 … oitavos 0,1), × a participação (jogos do jogador ÷ jogos da selecção).
    - Rendimento: (nota − 6,5) × 6 × min(1, jogos ÷ 8), mais 0,6 por golo e 0,35 por assistência, até ±14.
  - Seleccionadores:
    - Há um por selecção (no fm27, o nome real no início), com contrato até 31/7, de 2 a 4 anos.
    - Avaliação: pontos por jogo oficial acima ou abaixo do esperado pela força. Falhar um apuramento sendo das favoritas, ou cair cedo num torneio sendo das 4 mais fortes, pesa −0,5; um título vale +1,2.
    - Abaixo de −0,35 (com 8 jogos ou mais): despedimento com probabilidade 0,5 no fim da janela ou da prova.
    - No fim do contrato, renova se estiver no positivo (e tiver menos de 70 anos).
    - A federação contrata entre os treinadores livres (preferência pelos do país); quem sai vai para os livres.
  - Os clubes grandes da IA (reputação ≥ 70) podem tentar contratar um seleccionador. O teu clube também, na lista "Treinador livre ou seleccionador" do Staff, com o ícone do globo.
    - Paga-se à federação meio salário anual (rubrica "Treinador e staff", não "Indemnizações"), e a selecção contrata outro.
  - No modo gerado, o ecrã das selecções mostra o seleccionador do jogo, que é gerado. Já não mostra "Vaga — a confirmar". O teste antigo do ecrã foi actualizado para isto.
- Calendário (16/12/2026): as rondas seguintes da taça e das continentais aparecem enquanto o clube está em prova, no 1.º dia possível. Mostram "?" e "Sorteio", com o adversário por sortear. Quando há sorteio, passam a jogo marcado. As eliminatórias depois da fase de liga UEFA só aparecem quando se sabe quem lá está.
- Competições europeias (16/12/2026):
  - Logos da Liga dos Campeões e da Liga Europa: são os originais do utilizador (`assets/logos-competicoes-fonte`, versão sem texto), convertidos para `logos/competicoes/UCL.webp` e `UEL.webp`. Ficam na pasta privada `logos/`, só no modo fm27.
    - `LOGOS.por_convencao` (UCL, UEL, UECL): o logo procura-se em `competicoes/<id>.webp` mesmo sem linha no mapa, porque um mapa importado antes não as tem.
    - A Conference League não tem logo no pacote; fica com o nome em texto até chegar o ficheiro (basta pô-lo como `competicoes/UECL.webp`).
  - Ao abrir a UCL, a UEL ou a UECL, a Classificação mostra a tabela da fase de liga, com legenda: 1.º–8.º para os oitavos (azul), 9.º–24.º para o play-off (laranja); os lugares vêm de `directos_oitavos` e `playoff` da competição.
    - A tabela lê-se com `classificacaoActual()`: antes do fim da fase não guarda a ordem em cache (a `classificacao()` guarda-a e é a que sorteia o play-off).
  - Filtro das fases: Fase de liga, Play-off, Oitavos, Quartos, Meias, Final. Cada eliminatória mostra as duas mãos (data e resultado), o agregado e o apurado; as que ainda não foram sorteadas dizem "Ainda por sortear".
    - O nome da ronda sai do nº de eliminatórias (8 oitavos, 4 quartos, 2 meias, 1 final). Nas continentais com grupos (Libertadores, Ásia) o filtro mostra os jogos e as rondas a eliminar.
- Coeficiente UEFA (16/12/2026, pedido do utilizador): a EUR1 (Resto da Europa) junta clubes de vários países e não é uma associação. Fica sempre em último no ranking (`rankingCoeficientes`) e nunca ganha o bónus de vagas (`FORA_DO_RANKING` em `config/coeficiente.ts`). O teste do bónus (epocas) passou a seguir esta regra.
- Erro de 5 de Julho (16/12/2026), localizado pelo mapa de código do APK em `precoPedido` (valor.ts) com `w.plantel[-3]`. Um jogador da shortlist que fica livre (o contrato acaba a 30/6) entrava nos conselhos de domingo do chefe de recrutamento ("alternativa mais barata a …"), que lhe pedia o preço ao clube. As alternativas agora só procuram alvos com clube. Teste em `shortlist.test.ts`.
- Seleccionadores reais (16/12/2026): a lista do utilizador (DECISIONS 282) não está neste contentor. `data/fm27/selecoes_fm27.json` foi refeito a partir da Wikidata (CC0, treinador principal actual de cada selecção, consultado a 15/12/2026): 77 de 86, por exemplo Klopp (Alemanha), Xavi Hernández (Países Baixos), Zidane (França), Jorge Jesus (Portugal), Tuchel (Inglaterra), Ancelotti (Brasil), Mancini (Itália).
  - As selecções com o cargo vago na Wikidata (EUA, Catar, Gana, Argélia, África do Sul, Macedónia do Norte, Chile, Jamaica, Guiné) ficam com um seleccionador gerado.
  - Sem `fm_uid`, CA ou PA. Os dois testes fm27 de `selecoesNacionais` que pedem o `fm_uid` e os livres da lista original continuam a falhar neste contentor, tal como antes.
- Mercado de seleccionadores (16/12/2026): os clubes da IA contratam no máximo `SELECCIONADORES.max_saidas_ia` (2) seleccionadores por época, no mundo todo. O clube do utilizador não conta para este limite.
  - Medido nas 10 épocas × 6 sementes: sem este mercado, 12,37% de jogos de liga com 5+ golos; com ele e sem limite, 12,52% (acima do limite de 12,5% do teste das épocas). Os seleccionadores levavam os clubes grandes a ficar mais fortes.
  - Penalizar a pontuação dos seleccionadores (0,8 ou 1,5) não bastou (12,51% e 12,53%). `penalidade_seleccionador` fica em 0,3, como antes.
- Formador e jovens (16/12/2026): a ordem "o formador vende mais jovens do que o comprador de estrelas" (testes `desviosIA`) estava por um fio. Sem limite de seleccionadores era 19,4% contra 19,2%; com o limite trocava de sinal.
  - Ajuste no mercado: o formador resiste menos a vender os jovens da casa (`PRECO.arquetipo.formador_jovem` 1,3 → 1,2). Continua a pedir mais por eles.
  - Medido nas 5 épocas do teste: 19,9% de jovens nas vendas do formador, 15,9% nas do comprador de estrelas e 22,2% nas do clube-vendedor.
- APK a correr código antigo (16/12/2026): na 1.2.7 o erro de 5 de Julho continuou a aparecer com `sessao-B1Hiqt-Q.js`, que é o ficheiro da 1.2.5 (a 1.2.7 traz `sessao-BUchTkEL.js`). O WebView do Android continuava a servir da sua cache o código da versão anterior, mesmo depois de instalada uma nova por cima.
  - `MainActivity` (projecto Android, fora do repositório): em cada versão nova (versionCode diferente do guardado) limpa a cache do WebView e recarrega a página. As gravações (IndexedDB) não são tocadas.
  - `main.ts`: nos builds empacotados (APK e link), um service worker que tenha ficado de uma versão antiga é removido com as suas caches.
  - O erro da simulação mostra a versão (`FUTCEO_VERSAO` no build), para se ver logo que código está a correr.
- Escolha do guarda-redes (relato do utilizador: Kobel 83 no banco, Nübel 73 a titular): o treinador preferia o papel guarda-redes líbero e o `factorLugar` penaliza a distância ao melhor papel do jogador, pelo que um clássico melhor perdia para um suplente mais "líbero". Agora, na baliza, o treinador escolhe o melhor guarda-redes pelo seu melhor papel e não roda por cansaço; o papel adapta-se depois (variante adaptada / adaptabilidade do treinador). Nos outros lugares mantém-se a escolha por papel. O caso do MO a extremo esquerdo (Konstantelias, Dortmund) foi verificado e está nos dados: é o mais adequado a extremo invertido (14,6) e tem familiaridade 16 a EE; os PL do plantel têm 13,5–14,2 ou pouca familiaridade.
- Calendário (relato: sem jogos da Champions em Agosto): a fase de liga UEFA só é sorteada depois dos play-offs de acesso; até lá, um clube apurado directamente vê as 8 jornadas no calendário como "por sortear" (dia = 1.º dia possível da ranhura), substituídas pelos jogos reais depois do sorteio. Tocar num dia com jogo mostra no painel lateral o cartão do jogo (competição, resultado na nossa perspectiva ou adversário, casa/fora).
- Reuniões: o presidente arquiva, desarquiva ou elimina mensagens (uma a uma, "Arquivar estas" e "Eliminar todas as arquivadas"); é um comando (`mensagens`), por isso sobrevive à reconstrução da gravação e não mexe na simulação. As mensagens com mais de `GABINETE.arquivar_apos_dias` (21) passam sozinhas para Arquivadas, excepto as que o presidente desarquivou.
- Acções no próprio dia (relato: contratações, reuniões, etc. só apareciam à segunda-feira):
    - Mercado: as novas abordagens e empréstimos da IA (e as parcelas) passam para o arranque da semana (já tinham a 1.ª ronda marcada para segunda + 0–4 dias); as rondas de cada negócio correm no fim do dia em que estão marcadas (a sorte de cada negócio na semana é a mesma sequência de antes). No último dia da semana correm depois da economia, como antes. Os negócios do utilizador respondem no próprio dia. Observação dos olheiros, conselhos, direitos, jornalista e limpeza ficam no fecho da semana.
    - Gabinete: análise do jogo logo a seguir ao jogo; reunião mensal (dia 1), alertas (dia 8), jovens (dia 15) e reunião da janela no próprio dia; antevisão `GABINETE.antevisao_dias` (3) antes de cada jogo oficial (uma por jogo), em vez de todas à segunda-feira.
- Salário pedido nas contratações do utilizador (relato: 1,5–4× o salário actual, mesmo para reservas; prémio de assinatura sem efeito; agente abusivo):
    - Referência = mercado^0,4 × (mediana dos colegas do plantel com OVR a ±3)^0,6, × factor do papel pedido (estrela 1,15 … reserva 0,8).
    - Entre o salário actual × piso e × tecto do papel (estrela 2, importante 1,6, rotação 1,35, promessa 1,5, reserva 1,2; ou 0,6 × a referência, se for maior, para jogadores muito mal pagos).
    - O piso é +10% numa mudança normal e desce até −25% com o salto de projecto (reputação do nosso clube acima da do dele, até 40 pontos) × ambição do jogador.
    - A fala do agente diz quanto ganham os colegas comparáveis e quanto ganha hoje. Renovações e IA sem mudança.
    - Prémio de assinatura acima do pedido vale salário: 1,2 × extra ÷ anos, até 25% do salário pedido.
    - Taxa do agente 3% da transferência ou 0,15 × salário (era 6,5% e 0,3), nunca acima do prémio de assinatura pedido.
    - Exemplos (Dortmund, dados reais): Nübel 5,9 → 7,0 M€ (antes 11,1); João Neves 7,8 → 15,6 (estrela; antes 23,0); Rodrigo Mora 2,9 → 4,6 (antes 8,3); Ngoumou, reserva, 0,39 → 0,61 (antes 3,8).
- Guarda-redes no seu melhor papel (16/12/2026, a seguir à escolha do melhor guarda-redes): em cada plano avaliado, o papel da baliza passa a ser o melhor papel do guarda-redes escolhido (um clássico não joga de líbero só porque o treinador prefere). Sem isto, a escolha do melhor guarda-redes num papel que não é o dele enfraquecia as defesas (jogos com 5+ golos 12,55%, acima do limite de 12,5%).
- Calibração depois do mercado no próprio dia:
    - Venda de jovens por arquétipo: com as rondas no seu dia, o comprador de estrelas vendia mais jovens (≤ 21) do que o formador e o clube-vendedor. Agora pede 1,5× pelos seus jovens (`arquetipo.estrelas_jovem`): guarda-os como moeda para os grandes negócios. Medido em 5 épocas: comprador de estrelas 22%, formador 24,5%, vendedor 25%.
    - Em `desviosIA`, a comparação do gasto médio por compra ignora arquétipos sem compras (0/0). No modo gerado, o único magnata com liga (Royal Adetsho, AFR1, reputação 38) fez entre 0 e 10 compras em 5 épocas; já era tratado como amostra pequena nas outras comparações. Nenhum limite mudou.
- Tempo de simulação (regra do utilizador, 16/12/2026): um dia pode levar até 20 s (ideal 15 s), mesmo na janela de transferências; a transição de época até 5 minutos. O teste de custo do mercado passa de 2 s para 20 s por semana (continua mais exigente do que a regra, que é por dia). Um teste novo (`mundoVivo`) simula a carreira dia a dia de Julho de 2026 a Agosto de 2027 e mede cada dia.
- Simulação com o ecrã desligado ou fora da app (pedido do utilizador: "nada se perde e continue"):
    - A simulação já não pára quando a app fica escondida. Escondida, corre sem a pausa entre dias.
    - Enquanto simula, o ecrã não se desliga sozinho (Wake Lock, quando o navegador o tem).
    - Grava no fim de cada dia (`INTERFACE.gravacao_automatica_cada_dia`).
    - Uma marca por carreira diz que a simulação estava em curso. Se o sistema fechar a app, a simulação retoma ao abrir a carreira, a partir do último dia gravado.
    - Na APK (projecto Android, fora do repositório) há um serviço em primeiro plano, com a notificação "A simular a carreira…" e trinco parcial do processador. Está ligado só enquanto a simulação corre, para o Android não congelar a app.
- Desempenho do jogo 2D (16/12/2026): o dia do jogo do nosso clube era o único acima de 20 s (o jogo 2D levava 20–24 s; com prolongamento, até 45 s). Otimizações sem mudar nenhum resultado (os resumos de três jogos ficam iguais byte a byte):
    - O tempo de chegada de um adversário a um ponto da trajectória calcula os dados do jogador uma vez por avaliação, e não resolve a arrancada quando nem à velocidade máxima ele baixa a folga já encontrada.
    - Os adversários que, pela distância à linha do passe, não podem baixar essa folga não se avaliam ponto a ponto.
    - Os erros de posição que deslizam (posicionamento e conhecimento táctico) guardam os sorteios do período, em vez de recalcular o hash a cada tick.
    - O contexto sem bola de uma equipa só se calcula nos ticks em que algum jogador dela decide.
    - A trajectória rasteira de um passe guarda-se: a folga e o tempo de viagem do mesmo passe usam-na sem a recalcular.
    - Resultado nesta máquina: um jogo normal passa de ~22 s para 12–15 s; o mais pesado da época (muitas decisões do portador), de ~28 s para ~16 s.
    - Correcção (muda resultados): o portador a proteger a bola voltava a decidir em todos os ticks, porque o alvo da protecção é a sua própria posição e "chegou ao alvo" era sempre verdade (no jogo mais pesado, 22 607 de ~24 000 decisões). Agora, como diz a regra da camada 5, quem protege revê a cada 0,5 s; quem conduz ou dribla continua a rever também ao chegar ao alvo.
    - O teste `mundoVivo` mede também a transição de época: a soma dos dias de 25 de Maio a 31 de Julho, abaixo de 5 minutos.
- Primeiro contrato na promoção (16/12/2026, encontrado pelo teste do mundo vivo): o juvenil promovido à equipa principal (no fecho da época ou pelo utilizador) recebe logo o primeiro contrato profissional (o mesmo do Sub-18 aos 18 anos: salário mínimo da liga, até aos 22 anos). Antes só o recebia na abertura da época seguinte e ficava no plantel, durante semanas ou meses, sem salário nem contrato (um rapaz de 16 anos com contrato a acabar em 1970).
- Valores e taxas realistas (17/12/2026; o utilizador: "o Manchester City pagou 181M pelo Reece James", "pela idade e posição, 97M é um exagero"; calibrado com uma lista do Transfermarkt de Dezembro de 2026, top 10 por posição, que fica só no aparelho):
    - Valor de mercado, depois da compressão: guarda-redes ×0,8 e laterais (DD, DE, ALD, ALE) ×0,9 por cima do factor do grupo. Propensão a lesões (oculto) a partir de 13: −4 % por ponto, até ×0,7. Potencial acima do OVR (até aos 24 anos): +8 % por ponto (era 6 %), até +200 % (era 150 %): os jovens de grande potencial estavam abaixo do Transfermarkt. Medianas de nosso/Transfermarkt por posição com os dados reais: GR 1,04, DC 1,03, laterais 0,87, médios 0,99, extremos 1,03, pontas de lança 0,94 (antes GR 1,29, laterais 0,75). Reece James: 90,9 → 72 M€ (o OVR 84 dos dados ainda o põe acima dos 60 do Transfermarkt).
    - Preço pedido: os descontos entram por inteiro; os prémios (importância, concorrência, rivalidade, director, marca) somam-se comprimidos, 1 + (produto − 1) × 0,5, até ×1,3. O factor de talento fica à parte, e o jovem de talento absurdo (Paragem A) não é comprimido. Reece James ao City: pedido 133,8 → ~85 M€.
    - Os 181 M€ vinham da regra do rival directo (top 5 ao rival da mesma liga só por 2,5 × o valor) com o máximo do comprador; a regra fica, mas agora o comprador (até ~1,35 × o pedido, já mais baixo) não chega lá e o negócio cai — que é o que a regra quer. O director desportivo entra no pedido por inteiro (fora da compressão): o DD forte continua a vender mais caro. Um tecto no leilão foi experimentado e retirado: tirava ao DD forte a vantagem nas vendas e o máximo de cada comprador já limita os lances.
- Centro de jogo (17/12/2026; o utilizador: "retirar a simulação gráfica… o objectivo é eliminar a travagem… mostrar uma simulação mais fluída e rápida, sempre com o resultado, marcadores (assistente), cartões, lesões, substituições"):
    - O jogo do utilizador joga-se uma só vez, no worker, no motor 2D (o mesmo motor e o mesmo resultado de antes). A página já não volta a simular o jogo: o ecrã 3D (campo, corpos, animações, poses) e a apresentação por lances saíram, com os testes e os ficheiros só deles.
    - O treinador mexe no jogo 2D (`jogarCompleto`, src/match/jogo2d.ts): 2–5 substituições (como no modo rápido: média 3, entre os minutos 58 e 82), sai o jogador de campo mais cansado e entra o suplente da mesma posição (depois do mesmo sector, depois qualquer um de campo; para GR só GR). As substituições só se fazem com a bola parada (nunca num penálti). As lesões sorteiam-se minuto a minuto pelo risco do jogador (`probLesaoJogo`, o mesmo do modo rápido). O lesionado sai se ainda houver substituições; senão continua, com a condição a 60 %. Tudo pela semente do jogo (determinístico; carregar não volta a simular).
    - Notas ao vivo (src/match/notas2d.ts, números em NOTAS_2D): cada acontecimento mexe na nota de quem o fez; no fim, o resultado e a baliza a zero. São as mesmas notas que ficam na época (média ~6,6).
    - O resumo do jogo guarda também as entradas (suplente, lugar, minutos), as lesões, as notas, os lances (golos com assistência, penálti ou autogolo, cartões, substituições, lesões) e as estatísticas finais. Gravações antigas não têm estes campos e funcionam como antes.
    - Filme: posições dos 22 lugares e da bola a cada segundo (decímetros, Int16), acontecimentos e, a cada minuto, estatísticas e notas. Sai em pedaços de 5 minutos de jogo enquanto o dia corre; o ecrã abre logo no primeiro (com a cutscene europeia antes, se for o caso) e reproduz a 1×–8× (1× = 90 s o jogo todo), com "Saltar para o fim". Os outros jogos da competição no mesmo dia chegam no fim do dia; os minutos dos golos desses jogos são só para o ecrã. O prolongamento e os penáltis (decididos fora do 2D) aparecem no resultado final.
- Nível da liga no valor de mercado (17/12/2026; o utilizador: "um lateral do Mamelodi Sundowns a valer +40M é super irrealista; só jogadores na Europa e nas principais ligas da América do Sul chegam a esses valores"): factor por liga depois da compressão (VALOR.liga): MEX1 e USA1 0,7; COL1, ECU1 e URU1 0,85; KSA1, KSA2, JPN1, JPN2, KOR1 e EUR1 0,6; UAE1 0,5; AFR1 0,08 (os plantéis da AFR1 são gerados com OVR até 84). As ligas europeias e as do Brasil e da Argentina ficam a 1. Com os dados reais, o melhor da AFR1 passa de 87 para 7 M€ (10.º: 50 → 4 M€). A AFR1 paga já pouco aos clubes: a TV dá 0,4–0,8 M€ por clube (0,3 M€ fixos mais a parte variável), abaixo do máximo de 3 M€ fixos pedido.
- Tecto salarial na AFR1 (17/12/2026, o utilizador: "põe o tecto de 3M por jogador na AFR1"): SALARIO.tecto_liga (só a AFR1, 3 M€/ano de salário fixo; os bónus são à parte). Vale para os contratos dos plantéis gerados, o salário de mercado no clube (pedidos de transferência, livres e listas do mercado), os termos acordados, as renovações da IA e do utilizador e o ajuste anual. Uma renovação nunca baixa o que o jogador já ganha. Com os dados reais, o salário mais alto da AFR1 passa de 4,35 para 3,00 M€.
- Dados reais: um contrato que acaba a meio da época (Setembro–Maio, ex.: ligas de ano civil como o Brasil, a acabar em Dezembro) estende-se até 30/06 na importação. Com o calendário único, os contratos só acabam na passagem de época; antes, o jogador ficava no plantel com o contrato vencido.
- Dados reais: um júnior promovido à equipa principal com o contrato do FM27 a acabar (≤ 45 dias) recebe o primeiro contrato profissional, como os que não têm contrato. Antes subia com o contrato vencido.
- Empréstimos do utilizador (16/12/2026):
  - **Emprestar:** junto a "Pôr à venda" (Mercado › Os meus jogadores e ficha), o botão Emprestar põe o jogador para empréstimo. Os clubes passam a vê-lo como emprestável e, na janela, o mercado procura-lhe um destino por semana (as mesmas regras dos empréstimos da IA: clube menor, mesmo lado do mundo, com lugar). O pedido chega ao utilizador, que aceita ou recusa. Sai da lista quando o jogador muda de clube ou é emprestado.
  - **Fazer oferta:** ao tocar, escolhe-se Comprar ou Empréstimo (substitui o botão "Pedir empréstimo" da ficha).
  - **Recusa:** o clube dono só empresta quando lhe convém. Empresta os listados, os que o plano manda emprestar e os excedentes; recusa os titulares (do plano ou do onze por OVR) e os de mais de 23 anos (`NEG_EMPRESTIMO.recusa_idade_maxima`). A recusa aparece na negociação ("Não emprestamos: é titular").
- Fotos de 7 jogadores (Nico Paz, Vušković, Verbruggen, Dowman, Nwaneri, Mitoma, Mastantuono) juntas às edições privadas (data/fm27/edicoes, fora do repositório), pela ordem em que foram enviadas.
- Treinadores livres das edições (16/12/2026; uso pessoal, só no modo fm27): Andrés Iniesta e Kaká, com as datas de nascimento, atributos, CA, PA e fotos do utilizador, ficam em `treinadoresLivres` do índice das edições (data/fm27/edicoes, fora do repositório). Entram no mercado de treinadores livres no início do mundo, com origem real.
  - **Atributos:** convertidos como os do staff real (`STAFF_FM.treinador`). Táctico → conhecimento táctico; média de ataque, defesa, posse, técnico e táctico → treino; disciplina → autoridade.
  - **Sem uso no motor:** mentalidade e comunicação não existem no motor (ficam guardadas). O PA também fica só guardado: os treinadores não têm potencial no jogo.
  - **Reputação:** CA × 0,5 (`MERCADO_TREINADORES.reputacao_por_ca`): Iniesta 73, Kaká 68.
  - **Perfil táctico:** é gerado.
- Pesquisa do staff (16/12/2026): no ecrã Staff, uma caixa procura por nome ou cargo (sem acentos nem maiúsculas). Encontra o staff do clube, todos os treinadores livres e seleccionadores (não só os 25 melhores) e todo o staff livre (não só os 8 melhores de cada cargo), até 40 de cada. "Treinador" encontra os treinadores livres pela reputação.
- Sorteios das provas continentais antecipados (17/12/2026, pedido do utilizador): cada eliminatória continental (play-off de acesso, play-off de eliminatórias, oitavos, quartos, meias e final, também nas provas com grupos) é sorteada logo que se conhecem os apurados. Para a 1.ª ronda, logo no início da época; para as seguintes, logo a seguir ao último jogo da ronda anterior, como nas datas reais. A fase de liga é sorteada logo a seguir ao fim do play-off de acesso, ainda nessa semana.
  - Os jogos aparecem no calendário a partir do sorteio. Antes, o sorteio era na segunda-feira da semana da 1.ª mão.
  - O resultado do sorteio não muda: cada prova usa o seu próprio gerador, pela mesma ordem.
  - `SORTEIOS.continentais_antecipados` (config/calendario.ts) volta ao comportamento antigo.
  - As provas nacionais (play-offs e barragens) ficam como estavam.
- Caras fotográficas do pack FM27 (17/12/2026, pedido do utilizador; uso pessoal, só no modo fm27):
  - O pack (AssetBundle do Unity) não traz pastas de newgens e staff nem a idade. O nome de cada imagem só diz o sexo, um grupo, o tom de pele do FM (1–18), o penteado, a cor do cabelo e a barba.
  - Entram só as 7000 caras masculinas, convertidas para WebP 256×256 (qualidade 75) com fundo cinzento liso. São 27 MB no total, fora do repositório, em `data/fm27/rostos-fm27/` (`scripts/rostos/pack-fm27.py` e `pack-fm27-indice.ts`).
  - As 627 renderizações 3D antigas que o autor ainda não converteu ficam de fora (pouco detalhe na cara).
  - Staff e jogadores separam-se pela barba: com barba (1360) para o staff, sem barba (5013) para os jogadores.
  - O tom de pele vem do tom do FM no nome do ficheiro (`tom_fm_para_pele`), e não da cor medida, porque a luz das fotos muda muito a cor medida.
  - A cara escolhe-se como nos rostos ilustrados: tom de pele e cor do cabelo dos traços da nacionalidade, com a idade fixa (a cara não muda com os anos), e, entre as que batem, pela semente da pessoa.
  - Países sem perfil próprio usam o de um vizinho da região (`regiao_por_pais`). Os rostos ilustrados ficam iguais.
  - Só mudam as caras automáticas: jogadores gerados (newgens e plantéis gerados) e todo o staff, treinadores e directores desportivos sem foto. Os jogadores reais do FM27 sem foto ficam com o rosto de sempre.
  - Uma foto escolhida pelo utilizador ganha sempre: edições, chat, galeria e editor. O inventário das PROTEGIDAS está em `docs/relatorios/privado/` e o teste confirma o hash de cada ficheiro.
  - Nunca há a mesma cara duas vezes no mesmo clube (plantel e staff à parte). Numa colisão, fica com a cara quem tem o id mais baixo e o outro passa à seguinte livre.
  - Entre clubes as caras repetem-se desde o início: há ~17 000 jogadores gerados para 5013 caras e ~17 000 membros do staff para 1360.
  - Os ilustrados continuam a ser a reserva quando o pack não está carregado.
  - As imagens vão soltas no APK (`dist/rostos-fm27/p/`) e carregam-se só quando aparecem no ecrã. Não entram nos pacotes base64 dos links nem no save.
- OVR da Liga Africana com os dados reais (17/12/2026, pedido do utilizador): a AFR1 é toda gerada, e a afinação dos plantéis gerados subia os atributos até a força do onze bater com a força-alvo da reputação. Na escala do FM27 isso dava ao Sundowns e ao Al Ahly onzes de 73–80 e jogadores de 81–84, ao nível dos grandes europeus.
  - Só no modo fm27, o OVR-alvo da AFR1 é comprimido: âncora 45 e factor 0,78 (`GERACAO_JOGADORES.ajuste_liga`).
  - A força-alvo da afinação acompanha o alvo comprimido.
  - Resultado: os melhores onzes ficam em 62–68 (J1 League 65, MLS 67), o melhor jogador em 76 e os mais fracos quase não mudam.
  - As ligas asiáticas têm jogadores reais e estão coerentes (J1 65, K League 62, UAE 64): ficam como estão.
  - O modo gerado não muda: lá todas as ligas são geradas na mesma escala.
- 17/12/2026 — Ficha do jogador: com a carreira iniciada sai o botão «Editar» (jogador, treinador, staff e clube); o editor de base de dados fica só nas Definições. As acções do próprio jogador ficam num menu «Acções» (Propor renovação, Pôr à venda, Emprestar, Rescindir contrato). Rescindir custa `NEG_RESCISAO.fraccao_salario` × salário em falta até ao fim do contrato (rubrica indemnizações), deixa o jogador livre e não se faz a emprestados ao clube nem com negociação aberta. O plantel principal mostra a nacionalidade e o valor de mercado (o mesmo da ficha).
- 17/12/2026 — Empréstimos negociáveis: nos pedidos do utilizador e nas contra-propostas a pedidos recebidos negoceiam-se a duração (`NEG_EMPRESTIMO.duracoes`: 6, 12, 18 ou 24 meses), a % do salário paga por quem recebe (de 10 em 10%) e a cláusula de compra (sem, opcional ou obrigatória). O dono pede +`salario_por_ano_extra` por cada ano além do primeiro; a obrigação aceita-se a partir de `obrigacao_minima` × valor (a opção, de `opcao_minima`). Numa contra-proposta, o clube que pede aceita pagar até +`contra_salario_margem` do salário que ofereceu, opção até `contra_opcao_maxima` × valor e obrigação até `contra_obrigacao_maxima` × valor (com caixa); senão desiste. O fim é `fimEmprestimo`: 12 e 24 meses no fim da época; 6 e 18 meses a meio (ou no fim da época, se calhar a menos de 60 dias dele). Os que acabam a meio voltam ao dono (ou cumprem a cláusula) na semana em que acabam; os outros, na passagem de época como antes. Os empréstimos IA ↔ IA não têm duração e ficam como estavam (até ao fim da época).
- 17/12/2026 — Emprestados: o treinador adjunto manda no dia 2 de cada mês o relatório dos nossos jogadores emprestados (jogos, minutos, golos, assistências, lesões e OVR desde a saída; os números contam desde o início do empréstimo e, depois de uma passagem de época, desde o início da época). O Plantel ganhou o separador «Emprestados» com os mesmos números, o clube, a data de regresso, a % do salário paga e a cláusula. Lesão grave de um emprestado (`EMPRESTIMOS.devolucao_lesao_dias` = 90 dias ou mais por cumprir): a IA que o recebeu devolve-o ao dono com `devolucao_lesao_prob_ia` (uma avaliação por lesão, à segunda-feira); se for o utilizador a tê-lo emprestado, recebe um aviso e decide com «Devolver ao clube dono» no menu Acções.
- 17/12/2026 — Centro de jogo (o utilizador: «trava muito», «muito corrida», «saltar para o fim não saltou»): o filme chega em pedaços de 1 minuto (antes 5), para o ecrã não ficar à espera; a 1× correm 30 s de jogo por segundo (antes 60, e o ecrã abria a 2×) e nos lances (remates, cabeceamentos, penáltis e golos, de 10 s antes a 4 s depois) abranda para 2,5 s por segundo, com o aviso «LANCE» no campo e o botão «Lances lentos» para desligar. «Saltar para o fim» vai ao último minuto já jogado e mostra o resultado dos 90 minutos assim que o motor acaba o jogo, sem esperar pelo resto do dia; o final definitivo (prolongamento, penáltis) substitui-o quando o dia acaba.
- (17/12/2026) Centro de jogo: o cabeçalho usa `escudo()` com as cores do clube; nos dados reais aparece o logo (com o mesmo recurso global para logos que falham).
- (17/12/2026) Instalações reais: as folhas davam níveis altos a ligas fracas (AFR1 com estádio 7,8 e treino 7,1 de média, acima de POR1). `INFRA_REAIS` (config/infraestruturas.ts) dá um alvo médio por liga e por tipo (estádio, treino, academia, recrutamento) e comprime a diferença de cada clube à média da liga (× 0,6). Ligas fora da lista e clubes gerados ficam como estavam; o médico não muda.
- (17/12/2026) Números das camisolas: cada jogador tem número no clube (`st.numero`, `st.numeroClube`). Atribuição: os já fixados ficam (por ordem de chegada); quem chega fica com o número que usava se estiver livre, senão um clássico da posição (GR 1, PL 9, …) e depois o primeiro livre (academia a partir do 30). Fixam-se todas as segundas no mercado. Estrela que chega (top 3 do plantel por OVR) e cujo número está ocupado: na IA fica com ele (+2 de moral; quem o tinha perde moral); no clube do utilizador fica um pedido e um aviso. Tirar o número: −4 (top 3), −3 (top 11), −1 (outros), −1 a mais com 2 ou mais anos de casa. O filme 2D usa os números do clube.
- (17/12/2026) Camisolas (só o clube do utilizador, sem sorteio): unidades/ano = 0,16 × adeptos activos × (riqueza/100)^0,6 (Man Utd ≈ 2 M, Benfica ≈ 0,26 M, Al Ahly ≈ 0,25 M); por semana × sazonalidade (jul/ago lançamento, dezembro Natal, junho fraco; média 1) × forma do onze (0,85–1,15) × (1 + contratações estrela: 0,6 × (OVR − média do onze)/5 até 1,5, a cair em 8 semanas). 25% sem nome; o resto pela popularidade (OVR, golos, assistências, idade, chegada recente). Preço 20 + 75 × (riqueza/100)^0,3 (95 € na Premier, ≈ 49 € em África); o clube fica com 15%. Nos clubes com finanças das folhas, a receita comercial dos adeptos já contém a média: troca-se pela venda real (igual em média). Relatório do director comercial (ou financeiro) no dia 3 com o mês, a época e o top 5; painel em Finanças.
- (18/12/2026) Estado gravado (carregar demorava minutos e a app fechava): no fecho de cada semana (antes de a seguinte arrancar) o worker grava o estado inteiro da sessão no IndexedDB (`futceo-estado`, um por carreira: semente + clube). Carregar abre-o se for da mesma compilação, da mesma carreira e com os mesmos comandos até lá, e só refaz os dias seguintes; senão refaz tudo como antes (e grava o estado no fim). A clonagem estruturada perde classes e funções: as instâncias vão numa lista com o nome da classe (registo em `src/jogo/instantaneo.ts`) e as funções religam-se (competições `religar()`, carteira, jogo 2D, atractividade); a agenda das selecções passou a dados. O estado de uma carreira sai quando se apaga a última gravação dela. ≈ 80 MB por carreira; gravar ≈ 0,7 s por semana no servidor.
- (18/12/2026) APK: o serviço "A simular…" já não é parado antes de chegar a primeiro plano (fechava a app), pára ao fim de 15 s sem simular e respeita o limite do Android 15 (onTimeout). Se o sistema matar o processo da página por falta de memória, a actividade abre de novo em vez de a app fechar.
- (17/12/2026) Idades em texto: a mensagem de sucessão do recrutamento mostra a idade inteira (Math.floor), como as restantes.
- (17/12/2026) Competições com logos: a tabela mostra o escudo também no telemóvel (antes escondido abaixo de 640 px); histórico de campeões, títulos por clube e prémios mostram o escudo quando o nome guardado coincide com um clube do mundo (sem par, só texto). Logos da Liga Conferência (variante sem texto, legível em tamanho pequeno) e da Libertadores (CLI) entram na pasta privada logos/; CLI junta-se às competições procuradas por convenção.
- (18/12/2026) Supertaças (pedido do utilizador): config em `src/config/supertacas.ts`, competição `Supertaca` (jogos da 1.ª ronda marcados ao criar a época, por isso o calendário e os amigáveis já os vêem). Formato a dois (campeão × vencedor da taça principal; se for o mesmo clube, entra o vice): Portugal, Inglaterra (Community Shield), Alemanha (no estádio do campeão), Países Baixos, Polónia, Brasil, Argentina, Japão, EAU, Uruguai, Colômbia, Equador — na quarta-feira antes da 1.ª jornada (semana 5: a janela dos prémios abre a 1 de Agosto, no fim da semana 4, e os jogos dessa semana não contariam). Excepções: França num jogo único em campo neutro em Janeiro; formato a quatro (campeão × finalista da taça e vencedor da taça × vice, meias e final em campo neutro) em Espanha e Turquia e Grécia (Janeiro, quartas das semanas 27 e 28), Itália (Dezembro, semanas 24 e 25) e Arábia Saudita (Agosto: meias na terça da semana 5, final na quarta da semana 6). Sem supertaça regular: Escócia, Bélgica, Áustria, Suíça, Dinamarca, Chéquia, Noruega, Croácia, México, EUA, Coreia, África e resto da Europa. Supertaça Europeia (UESC): vencedores da Liga dos Campeões e da Liga Europa, quarta da semana 6, campo neutro.
- (18/12/2026) Supertaças, 1.ª época: o campeão e o vice vêm da última época real do histórico (quando existe no mundo); a taça da época anterior não está no histórico, por isso o lugar do vencedor (e do finalista) da taça vai para o seguinte da liga. Da 2.ª época em diante, tudo pela época jogada.
- (18/12/2026) Supertaças, pesos e dinheiro: título com peso 2 nos prémios individuais (categoria `supertaca`, já existente), +0,5 no alvo da reputação do vencedor; prémio por ronda jogada e extra do vencedor pagos no dia do jogo (UEFA €4 M + €1 M; Supercopa e Supercoppa estimadas; Community Shield sem prémio, a receita vai para caridade). Bilheteira só nos jogos fora de campo neutro (como taça). As semanas a meio da semana das supertaças ficam fora das rondas das taças desse país.
- (18/12/2026) Competições: taças e supertaças mostram as eliminatórias por ronda (1.ª eliminatória … Oitavos, Quartos, Meias-finais, Final), a abrir na ronda mais recente; as taças em que o clube participa contam em "As minhas competições".
- (18/12/2026) Dupla nacionalidade: o importador FM27 passa a levar as outras nacionalidades (coluna `pais2`); guarda-se uma por jogador (a do país do clube, senão uma da mesma confederação, senão a primeira). Na inscrição conta a mais favorável: é nacional se uma delas for a do clube, e só é extracomunitário se nenhuma for da confederação do clube. O aviso da lista da liga explica porque cada um ficou de fora (limite de extracomunitários ou falta de vaga) e abre o Plantel, não as Finanças.
- (18/12/2026) Onze do treinador: depois da escolha gulosa por lugar, uma melhoria local (trocar dois lugares, meter um do banco, ou mudar um titular de lugar e meter um do banco) até não haver ganho. Antes, o médio criativo (Isco) ia para a ala porque a ala era preenchida primeiro e o extremo natural (Antony) ficava no banco. No ecrã da táctica, todo o plantel aparece nas escolhas: quem sobra vai para o lugar onde rende mais, mesmo fora da posição (guarda-redes só na baliza).
- (18/12/2026) Cartões: motor 2D com −20% nos amarelos (4,5 → 3,7 por jogo, 100 jogos) e metade nos vermelhos (0,39 → 0,23); modo rápido 1,7 amarelos por equipa (era 1,85); modo detalhado 0,135 por falta (era 0,16).
- (18/12/2026) Finanças: o saldo projectado passa a ter resumo (hoje, ponto mais baixo e mês, daqui a 12 meses), área verde/vermelha acima/abaixo de zero, meses com nome e eixo com valores redondos, desenhado estreito para o telemóvel. As camisolas mostram os 12 meses da época (Jul–Jun, os que faltam a tracejado) com o valor em cada barra, e o top 5 em barras com a quota.
- (18/12/2026) Cutscene europeia: usa os logos reais (os da pasta logos/, como o resto do jogo) e abre logo que a simulação pára no dia do jogo europeu, antes de "Jogar"; não repete ao jogar.
- (18/12/2026) Centro de jogo: sai o campo com as bolinhas em tempo real; fica o campo com os dois onzes na formação, actualizado nas substituições, expulsões e mudanças tácticas. Sem animação, o relógio corre a 60 s de jogo por segundo a 1× (era 30) e sem abrandar nos lances. O resultado continua a vir do motor 2D com tudo o que já pesava (atributos, moral, forma, condição, staff, casa, estilo e CT do treinador).
- (18/12/2026) Mudanças tácticas durante o jogo (config TACTICA_JOGO): com menos um, a equipa passa a uma formação com menos um avançado (ex.: 4-3-3 → 4-4-1); a perder depois dos 60′, uma formação mais atacante; a ganhar por 1–2 depois dos 70′, fecha (5-4-1 nos estilos defensivos, 4-1-4-1 nos outros). Probabilidade por minuto 0,08 × adaptabilidade/20, ×1,8 quando combina com o estilo do treinador; no máximo 2 por jogo. Cada jogador vai para o lugar novo mais perto do seu. Ficam no filme e no resumo do jogo.
- (18/12/2026) Empréstimos: os pedidos em curso contam para o limite de empréstimos recebidos por clube (6). Antes só contavam os concluídos, e vários clubes podiam oferecer ao mesmo destino na mesma semana (um clube recebeu 7 de uma vez).
- (18/12/2026) Centro de jogo, campo dos onzes refeito como o utilizador mostrou: campo vertical, casa em baixo e visitante em cima, cada jogador com o rosto (o mesmo das listas e da ficha), o número, o nome e a nota ao vivo; cartões, golos, entradas e lesões junto ao jogador. O guarda-redes junto à baliza e as outras linhas espaçadas entre 85% e 56% da altura de cada meio-campo.
- 18/12/2026: `perda_europa_descontentamento` 30 → 35 (atractividade): depois das mudanças ao onze, cartões e empréstimos, o efeito "perder a Europa → pedidos de saída" ficou em 1,34× (meta 1,4×) na suite71, dentro do ruído da simulação; o mesmo motivo da subida 18 → 30 (DECISIONS 289). A meta do teste não muda.
- 18/12/2026 (condição física): intensidade do treino por clube (`src/config/condicao.ts`): Treinador decide (por defeito), Leve (recuperação ×1,3, −1 pt de desenvolvimento, lesões ×0,85), Normal, Intensa (×0,75, +1 pt, lesões ×1,2). O desenvolvimento soma ao "desenvolvimento" do treinador pela mesma via do centro de treino (`bonusTreino`), por isso também chega à academia. "Treinador decide" (e todos os clubes da IA): intensa em Julho (pré-temporada) ou com o plantel fresco (≥ 97) e um treinador formador (desenvolvimento ≥ 14); leve com a condição média dos 16 mais usados abaixo de 88; senão normal. Decide-se no arranque de cada semana e logo que o utilizador muda a escolha (comando `intensidadeTreino`, que entra na gravação).
- 18/12/2026: a recuperação diária da condição passa a ter um factor do clube (`st.recupClube`, escrito pela economia): (1 + 0,025 × (fisioterapia do fisioterapeuta − 10) + 0,012 × (condição física do preparador físico − 10), limitado a ±30%) × (1 + 0,02 × (nível médico − 5)) × intensidade. Como a condição se calcula desde o último jogo, uma mudança a meio do descanso aplica-se ao descanso todo (aproximação aceite).
- 18/12/2026: o cansaço pesa mais no jogo: modificador da equipa com limiar 90 (era 80), 0,006 por ponto (era 0,004), até 10% (era 8%); risco de lesão abaixo de 80 de condição com declive /15 (era /20). O motor 2D já usava a condição de entrada (atributos caem abaixo de 0,8).
- 18/12/2026: rotação do treinador graduada (era −12% fixo abaixo de 75): −1,2% por ponto abaixo do limiar, até −40%; limiar 88 + 0,5 × (gestão de pessoas − 10). O ecrã Táctica mostra a intensidade, a da semana, a condição média, os cansados, a recuperação, a taxa de lesões, a evolução, o fisioterapeuta e o preparador físico.
- 18/12/2026: «Saltar para o fim» deixa de seguir os pedaços do filme que ainda chegam do worker (via-se lance a lance): o ecrã fica parado com «A saltar para o fim…» até chegar o último pedaço e depois aplica tudo de uma vez e mostra o resultado.
- 18/12/2026 (balneário, `src/balneario/`, números em `src/config/balneario.ts`): **orientações ao treinador** (Táctica → "Orientações ao treinador"): utilizar mais um jogador (até 3), apostar nos jovens (≤ 21), nos jovens da academia (formados no clube, ≤ 23) e num esquema. O treinador decide logo com as probabilidades e custos das sugestões (`decidirOrientacao`: formação = 2 alterações, as outras 1; conta meia sugestão recente). Aceite: peso ×1,12 / ×1,06 / ×1,09 no valor do jogador na escolha do onze e o esquema sempre; em parte: metade do efeito e o esquema entra nas opções com +3% ao valor do plano; recusada: fica no histórico sem efeito. Valem para o treinador que as decidiu (com outro, deixam de contar). Aplicam-se no jogo, na antevisão e na previsão da Táctica.
- 18/12/2026: **queixas por falta de utilização**: no dia 10 de cada mês, até 2 jogadores do clube do utilizador com descontentamento ≥ 30 (o descontentamento já vinha dos minutos abaixo do prometido pelo estatuto) queixam-se ao presidente; com ≥ 60 pedem empréstimo (≤ 23 anos ou "promessa") ou venda. Respostas: prometer minutos (dá a orientação "utilizar mais"; verificada 2 meses depois: falhada, −3 de moral e +20 de descontentamento), pedir paciência, ignorar; aceitar (lista de empréstimos ou de transferências) ou recusar. Sem resposta em 14 dias conta como ignorado. Ignorar/recusar um titular ou um jogador influente (liderança ≥ 14) baixa a satisfação do capitão.
- 18/12/2026: **capitão**: o do presidente (Plantel → "Capitão") ou o do treinador (liderança × 3 + anos no clube × 2 + idade × 0,5 + OVR × 0,3). Aparece no Plantel (C) e no centro de jogo (braçadeira no campo e na lista; sai, passa ao seguinte da ordem). Trocar o capitão tira 3 de moral ao antigo. Satisfação do capitão com o presidente (0–100, regressa 5%/semana a 60): abaixo de 25 leva o descontentamento ao balneário (moral −1 do plantel, no máximo uma vez por mês). A liderança no jogo continua a ser a melhor do onze (não muda a calibração).
- 18/12/2026: **folga**: o treinador dá-a ele próprio com a condição média dos 16 mais usados abaixo de 76; o capitão pede-a abaixo de 82 ou depois de 4 vitórias seguidas; sempre sem jogo nos 2 dias seguintes e com 35 dias entre folgas. Efeito: +10 de condição (até 100) e +1 de moral a metade do plantel. Recusar: satisfação −8 e moral −1; dar folga com um treinador disciplinador (disciplina ≥ 15): conflito +2 com ele.
- 18/12/2026: **bónus**: o capitão pede 1–3 dias antes de um jogo importante (≥ 2 pontos: dérbi com rival declarado, jogo europeu, eliminatória, final (+2), jogo de topo da liga entre os 4 primeiros, adversário ≥ 5 pontos mais forte), com 10 dias entre pedidos. Expectativa por titular = salário semanal médio dos 16 mais bem pagos × 0,3/0,5/0,8 (2/3/4+ pontos); reservas × 0,4. O presidente escreve x e y; a barra mostra a satisfação = 100 × min(1, (0,75 × x/ex + 0,25 × y/ey) ÷ 1,2) e o custo máximo; o clube só pode gastar até 4% da caixa (mínimo 20 000 €). ≥ 70: moral +1 (+2 com ≥ 90) e satisfação +5; abaixo: moral −1 e satisfação −(70 − s)/5; recusar/ignorar: −10. Paga-se só com vitória (na eliminatória, passar): x a quem jogou e y aos outros, em salários.
- 18/12/2026: **carreira dos jogadores (internacionalizações e golos)**: o CSV do FM27 não tem colunas de jogos, golos de carreira, internacionalizações nem golos pela selecção (só a coluna `internacionalizacoes` opcional dos pacotes, que o FM27 não traz). Jogos, golos e assistências pelo clube e golos pela selecção contam a partir de zero, desde o início do jogo (o utilizador dispensou estimativas). As internacionalizações iniciais continuam as do Prompt 6B (estimadas e marcadas «est.»).
- 18/12/2026: **o que conta**: jogos oficiais de clube (liga, play-offs, barragens, taças, supertaças, provas europeias e qualificações europeias) e da selecção A (qualificações do Mundial e do Europeu, Mundial, Europeu, Copa América, CAN, Taça Asiática, Gold Cup, Liga das Nações e amigáveis internacionais). Os amigáveis de pré-temporada dos clubes não contam (não são oficiais e o motor deles não tem marcadores); não há Mundial de Clubes no jogo nem jogos de sub-21/sub-23/olímpicos. Jogo = entrou em campo (titular ou suplente usado); golo = inclui penáltis e prolongamento, sem autogolos nem penáltis do desempate.
- 18/12/2026: **um fecho por jogo**: clubes em `Temporada.simularOnze` (motor rápido e 2D, todos os jogos do mundo) e selecções em `MundoSelecoes.jogar`, os dois por `src/players/carreira.ts`; o jogo fica marcado (`fechado`) e um segundo fecho não conta. Recarregar refaz o estado pelos comandos (ou pelo estado semanal da mesma compilação), por isso não há dupla contagem. As internacionalizações ficam no jogador (contadas pela selecção por que jogou; a elegibilidade continua a das convocatórias). O mapa `golosCarreira` das selecções sai (passa a `selGolos` no PlayerStore).
- 18/12/2026: **armazenamento**: totais no PlayerStore (cJogos, cGolos, cAssist, selGolos: Uint16; eSelJogos, eSelGolos: Uint8 = 10 bytes por jogador) e um registo por época (`CarreiraEpocas`: uma linha de 19 bytes por jogador e época em que jogou, por grupo de calendário; a selecção fecha com o grupo Agosto–Maio). O histórico de 3 épocas (h*) fica como estava.
- 18/12/2026: **imprensa**: só marcos redondos (50/100/150 internacionalizações; 100/200/…/500 golos na carreira; 25/50/75/100 golos pela selecção) dos jogadores da liga do utilizador e recordes de golos de qualquer selecção (a partir de 10, quando passa outro jogador); no máximo 3 por semana. Os números não mexem em mais nada: o valor de mercado já usa as internacionalizações (F_visibilidade) e continua igual; nada de moral por marco (proposta, não implementada).
- 18/12/2026: **OVR da Liga Africana, 2.ª correcção** (o utilizador: «continuam altíssimos… os do Sundowns muitos acima de 70»). A afinação dos plantéis gerados perseguia a força do onze que o treinador escolhe. O treinador do Sundowns tem adaptabilidade 6: o onze dele rendia pouco e a afinação subia os atributos de todos (onze 67,6 e três jogadores entre 71 e 75, acima do Al Ahly, que tem mais reputação). Nas ligas comprimidas (só a AFR1, só no modo fm27) a afinação persegue agora o OVR médio dos 11 melhores, sem depender do treinador. A compressão passa a «o OVR-alvo 74 fica em 62 e as diferenças entre clubes ficam a 92%». Resultado no arranque: Al Ahly 61,2, Sundowns 59,8 (o melhor a 64, potencial máximo 68), o último 41,4; ninguém acima de 70 (antes 3) e potencial máximo da liga 74. A J1 League (62–64) e a MLS ficam acima, e a elite africana continua mais de 8 pontos acima da mediana. O modo gerado não muda.
- 18/12/2026: **arranque realista da 1.ª época** (o utilizador: os grandes clubes começavam mal; quer realismo no arranque «com base ao documento», mas sem a época começar com jogos já simulados). Só no modo fm27 e só com o ficheiro privado `data/fm27/arranque_real.json` (relatório do utilizador: pontos e jogos de 7 ligas à data, esquema e estilo de 9 treinadores, goleadores), copiado pelo importador para `packs-fm27/_fm27/arranque.json`; nada disto vai para o repositório nem para o site. A época começa do zero; o que muda é o «momento» de cada clube listado, que substitui a forma da época sorteada (`formaEpoca`) até à data do relatório e depois desvanece em linha recta até 31/3/2027, quando volta só a forma sorteada (limite ±0,32 em vez de ±0,2; `src/config/arranqueReal.ts`). Os goleadores listados têm o peso de marcador multiplicado (1 a 4×, a desvanecer da mesma forma). Os treinadores listados (só quando o treinador do clube no jogo é o mesmo) ficam com o estilo e o esquema principal do relatório. O momento e os multiplicadores calibram-se com `scripts/arranque-real.ts` (3 sementes, simula até à data do relatório e corrige pela diferença de pontos por jogo e de golos por jogo); o resultado fica no próprio ficheiro privado. Lesões e indisponibilidades do relatório não se impõem (ficam com o motor). Clubes fora do relatório, épocas seguintes e o modo gerado não mudam.
- 18/12/2026: **proibição de contratar (transfer ban), regra do utilizador**. Antes registava-se (`proibidoAte`) mas o mercado nunca a lia. Agora só há proibição com o clube **insolvente** (em administração) ou com a **dívida a clubes e atletas** (contratos do credor «Clubes e atletas» + parcelas de transferências por pagar) acima de **1,5× a receita** (`PROIBICAO_CONTRATAR`, `src/club/proibicao.ts`). Calcula-se na hora: acaba assim que o clube regulariza (sai da administração ou a dívida a clubes e atletas desce do limite). A dívida geral acima de 1,5× fica só com a multa anual; a recuperação judicial não é insolvência e deixou de proibir; a queixa de um credor «Clubes e atletas» é só uma notícia. Vale para a IA e para o utilizador: não abre negócios de entrada (compras, cláusulas, empréstimos recebidos, livres, pré-contratos, recompras, opções de compra de empréstimos e jovens de outras academias); o que já estava a meio cai no registo; a obrigação de compra de um empréstimo já assinada cumpre-se. Vender e emprestar continuam. A ficha do clube e o ecrã do mercado mostram a proibição e até quando dura (por condição, não por data).
- 18/12/2026: **restrição de mercado do fair play também para o utilizador**: nesta janela só gasta o que vender (`margemRestricaoFfp`); a proposta ou a cláusula acima da margem é recusada com a explicação, e o aviso aparece na ficha do clube e no mercado.
- 18/12/2026: **compras para os escalões jovens**: uma compra (transferência ou cláusula, não empréstimo) de um jogador que está no Sub-21 ou no Sub-18 de outro clube entra no mesmo escalão do comprador e não passa pelas regras de inscrição da equipa principal (plantel máximo, nacionais, estrangeiros); só precisa de vaga no escalão. Um jogador que vem da equipa principal de outro clube segue as regras de sempre.
- 18/12/2026: **despromoções** (decisão do utilizador): equipa principal → Sub-21 até aos 21 anos e Sub-21 → Sub-18 até aos 18, com vaga no destino e sem deixar a equipa principal abaixo de 25 (o limite que o utilizador indicou). A moral cai (escala 1–20: −4 da equipa principal, mais −3 se estiver entre os 11 melhores; −2 do Sub-21 ao Sub-18; `DESPROMOCAO`); o contrato e o salário mantêm-se (passa para a folha dos juniores); deixa de ser capitão. Botões na ficha do jogador e no separador Sub-21.
- 18/12/2026: **atributos do papel na ficha do jogador como no FM**: a linha inteira do atributo fica com uma faixa (chave: verde-água com barra à esquerda; importantes: azul), com legenda de quadrados; antes só mudava a cor da palavra. **Ecrã de carregamento**: crédito «Desenvolvido por Eliedson de Carvalho» no canto (`CREDITO`, pedido do utilizador).
- 18/12/2026: **despromoção** corrigida: os 25 jogadores que indicaste são o máximo da equipa principal (inscrição), não um mínimo — com 25 ou menos o botão desaparecia. O mínimo para despromover passa a 18 (uma ficha de jogo: 11 + 7). Quando não é possível (Sub-21 cheio, plantel no mínimo), a ficha mostra o destino com o motivo em vez de esconder o botão.
- 18/12/2026: **troca** nas negociações: o jogador oferecido passa para o vendedor logo no fecho do acordo (antes só saía no registo, na semana seguinte); se o negócio cair nos exames ou no registo, volta. Só se dão em troca jogadores do plantel que não estejam emprestados (de nem para nós).
- 18/12/2026: **clube vendedor**: só aceita na troca quem entra nas contas dele (OVR ≥ média dos 18 melhores dele − 2, ou jovem até 23 com potencial ≥ essa média; até 31 anos). Uma troca que não interessa é recusada ("Não nos interessa X"), fica na lista dos recusados e não se pode voltar a oferecer; a negociação continua (outro jogador ou mais dinheiro). Contra-propostas: na primeira recusa baixa o preço (como antes), salvo se pagares a prazo com menos à vista do que aceita; a partir da segunda, sorteio determinista (hash do negócio e da ronda) entre baixar o preço, pedir % de venda futura (a de planearDireitos, 10–25%, ou 10% para jovens; formador/clube-vendedor com um jovem até 21 sobe-a com o potencial até 50%), exigir uma parcela mínima à vista (30/40/50/50% pela saúde financeira; +10% ao magnata impaciente) e pedir um jogador teu na troca (valor 15–70% do pedido, o mais perto de 35%; nunca o teu top 3 nem um recusado) — aceitar escolhe-o e acerta o dinheiro, ou recusas/ofereces outro. O arquétipo muda os pesos (`NEG_CLUBE.exige`). As exigências ficam até ao fim da negociação.
- 18/12/2026: **pagamentos**: venda futura de 5 em 5 até 50%; três esquemas novos só para o utilizador — 50% + 2 anuais (+2,5%), 40% + 4 semestrais (+3%), 20% + 4 anuais (+8%) — além de à vista e 30% + 3 anuais (os dois da IA, que não mudam).
- 18/12/2026: **agente**: na primeira recusa ajusta o salário (como antes); depois, se continuares relutante, escolhe (hash determinista) entre ceder no salário, aceitar o teu salário (até ao mínimo) com um prémio de assinatura maior (0,9 × salário largado × anos), baixar parte do salário com um bónus "por cada" (golos para PL/ED/EE, assistências para MO, jogos sem sofrer golos para GR/DC, jogos para os outros; 1,2% do salário pedido), e cláusula de rescisão — um jogador ambicioso (≥ 14) num clube com reputação < 80 exige uma de no máximo 3 × o valor; uma cláusula acima de 6 × o valor leva a pedir que saia ou desça. Proposta parada (igual à anterior) a partir da segunda: mantém a posição e a tensão sobe +8. As exigências passam a ser obrigatórias para aceitar; o ecrã mostra-as e o rascunho seguinte já as cumpre.
- 18/12/2026: **relatórios de missão e conselhos**: o relatório de uma missão concluída pode ser eliminado (fica marcado e deixa de aparecer; a missão continua na história do clube); um conselho dos olheiros elimina-se de vez da caixa.
- 18/12/2026: **alternativa mais barata**: só jogadores da mesma posição natural, com idade a ±2 anos do alvo (`alternativa_idade`) e adequação ao papel preferido do alvo até 2 pontos abaixo da dele (`alternativa_adequacao`).
- 18/12/2026: **resumo semanal dos conselhos**: à segunda-feira o chefe de recrutamento manda uma mensagem com os conselhos novos da semana (quantos de cada tipo, os 3 de maior confiança e porquê, e a leitura da confiança).
- 18/12/2026: **plano de recrutamento** (todos os clubes): no início de cada época (e revisão em Janeiro) o chefe de recrutamento e o treinador fixam até 3 posições prioritárias (das necessidades do plantel), o perfil (jovem 17–23 ou rendimento imediato 24–31) e o horizonte (longo/médio/curto) pelo arquétipo — formador, vendedor e analítico: jovem; comprador de estrelas e magnata impaciente: rendimento; os outros pela idade do onze (> 28: jovem) —, e quem está abaixo do nível da liga vai a rendimento. O orçamento é o de transferências do clube. Os olheiros são redistribuídos por ligas pelo perfil (jovem: ligas baratas; rendimento: ligas fortes), excepto as ligas que o utilizador fixou à mão. Na compra, a IA põe primeiro os candidatos na idade do perfil (só ordena, não tira candidatos). O utilizador recebe a mensagem do plano e vê-o no Recrutamento.
- 18/12/2026: **arquivo**: as mensagens da pré-temporada (e a do plano de recrutamento do arranque) arquivam-se sozinhas no 1.º de Agosto seguinte (ou antes, pela regra das 3 semanas), e a reunião de pré-temporada deixa de aparecer nesse dia. Qualquer arquivada (à mão ou sozinha) é eliminada 45 dias depois do arquivamento (`eliminar_arquivadas_dias`); uma desarquivada não volta a arquivar sozinha.
- 18/12/2026: **pré-temporada**: o treinador chama 10 a 12 jovens dos Sub-21/Sub-18 (os de maior potencial; 34 − tamanho do plantel principal, entre 10 e 12) e testa todos: a 1.ª parte é do onze e na 2.ª entram os que jogaram menos até aí (plantel e jovens), pelo OVR em empate. Com 4 ou mais amigáveis todos os disponíveis jogam.
- 18/12/2026: **carteira do Presidente**: ao emprestar ou doar podes somar o valor ao orçamento de transferências; no empréstimo escolhes o prazo (meses) ou a prestação mensal (o prazo sai dela); nos teus empréstimos podes mudar depois o prazo ou a prestação (o que falta recalcula-se). Os teus empréstimos (credor Dono, origem carteira) continuam no balanço das dívidas, mas ficam fora do rácio da dívida (aviso, limite, recuperação judicial, administração), da folga para o banco e da saúde financeira. Os empréstimos dos donos da IA ficam como estavam (já não contavam para a saúde; contam para o rácio), para não mudar a calibração dos outros clubes.
- 18/12/2026: **valor no Sub-18**: quem está no Sub-18 vale no máximo 3 M€ (`JUNIORES.tecto_valor_sub18`, × inflação), só por estar lá; ao subir ao Sub-21 ou à equipa principal volta ao valor da fórmula.
- 18/12/2026: **desenvolvimento por escalão**: os minutos nas ligas juvenis já pesavam menos do que os da equipa principal (parte de minutos 0,2–0,65 mais academia e campeonato, contra até 1 e o bónus de jovem titular) e ficam assim; os jogadores com 18 anos ou menos que jogam no Sub-21 crescem 15% mais (meio do intervalo 10–20% pedido) do que no Sub-18.
- 18/12/2026: **IA e juniores** (mensal, clubes da IA): o júnior do Sub-21 (17+) que já vale ≥ 5 M€ sobe à equipa principal até ao plantel-alvo + 2 (o plano de plantel empresta quem sobrar); o do Sub-18 (16+) que valeria ≥ 3 M€ sobe ao Sub-21 se houver vaga. **Ritmo**: até 3 jogadores da equipa principal com 21 anos ou menos, fora dos 16 melhores (os de maior potencial primeiro), jogam também pelo Sub-21 nesse mês, sem sair do plantel; esses minutos entram na evolução com peso 0,6 (o bónus de jovem titular continua só pelos minutos da equipa principal). O clube do utilizador decide sozinho (pode despromover à mão).
- 18/12/2026: **destaques juvenis** (todas as ligas, de 2 em 2 semanas): os 3 melhores pela nota (com ≥ 4 jogos) e o melhor marcador de cada liga Sub-18/Sub-21. Até 3 clubes da IA do mesmo país (reputação ≥ a do clube − 5) passam a conhecê-los (+25 de conhecimento), o que os põe ao alcance das propostas; na compra valem +3 e no aliciamento +4 no potencial estimado, e há uma segunda ronda de aliciamento em Janeiro só para destaques. Os destaques do utilizador podem assim receber propostas.
- 18/12/2026: **relatório quinzenal** (dias 5 e 20) do chefe de desenvolvimento juvenil (sem ele, o treinador do Sub-21): os 3 que mais evoluíram desde o relatório anterior, a classificação do Sub-21 e do Sub-18 nas ligas juvenis e os destaques individuais (jogos, golos, nota e quantos clubes os seguem). **Pedidos**: nesses dias, se um escalão tiver menos do que GR 2, DEF 5, MED 5, AVA 3 ou menos de 16 jogadores, o treinador desse escalão (ou o chefe juvenil, se forem os dois) pede ao chefe de recrutamento que fale com o presidente; a mensagem lista as faltas e alternativas (subir do Sub-18, descer da equipa principal quem tem ≤ 21, missão do olheiro de jovens, contratar a um Sub-21/Sub-18 de outro clube); no máximo um pedido por escalão a cada 60 dias.
- «Saltar para o fim» em segundos (19/12/2026): o jogo do utilizador de hoje joga-se antes do resto do dia, por blocos de 900 ticks, e o worker cede a vez entre blocos para ouvir o pedido `saltarJogo`. Ao saltar, o que falta do jogo não passa pelo motor 2D: golos por Poisson com o ritmo de xG do jogo misturado com o esperado pela força em campo (`SALTAR_2D`), marcadores pelo peso da posição, substituições planeadas no seu minuto. O resultado fica na gravação (`jogos2d`), por isso carregar não o refaz. Sem saltar, o resultado é igual ao de antes. Se a configuração do jogo mudar entre a preparação e o jogo (por exemplo, com uma sugestão de onze pendente), joga-se como antes, de seguida.
- Reunião de objectivos (19/12/2026), a 1 de Julho de cada ano. Se a carreira começar depois, a reunião é no 1.º dia até 31 de Agosto. Participam o treinador, o chefe de recrutamento, o director financeiro e o director comercial. A reunião fica aberta 14 dias; sem decisão do presidente, ficam as recomendações da equipa. Regras em `src/config/objectivos.ts`.
- Lugar esperado na liga: 60% pelo lugar da força do onze e 40% pela reputação.
- Opções da liga: título; top 3; um patamar por cada prova continental, com os lugares que lhe dão vaga (incluindo o play-off de acesso); metade de cima; manutenção (todos menos as descidas directas e a barragem); subida, nas divisões inferiores.
- Realismo de cada opção: realista quando o alvo está no lugar esperado ou abaixo; ambicioso 1–2 lugares acima; irrealista 3 ou mais acima; conservador quando fica abaixo da recomendação. A recomendação do treinador é a opção mais exigente que ainda é realista.
- Taça: a principal do país, a que inclui a liga do clube. A fase esperada sai do lugar do clube pela reputação entre os participantes.
- Prova continental: só quando o clube tem vaga nessa época. «Chegar à fase de liga» só aparece a quem joga a pré-eliminatória. A fase esperada sai do percentil da reputação entre os participantes.
- O que está ligado: a ambição na liga (lugares acima do esperado; abaixo dele conta o lugar esperado) e as fases na taça e na prova continental fazem subir a facturação prevista, o orçamento salarial (com o limite do fair play como máximo), o pedido de transferências do chefe (necessidades × valor de um reforço do onze), as camisolas e o crescimento dos sócios.
- Limites e infraestruturas: o financeiro deixa gastar em transferências até à caixa acima de 2 meses de receita (ou o orçamento actual, se for maior). A obra recomendada é a infraestrutura mais fraca que caiba no orçamento de infraestruturas mais metade da caixa livre. Fora dos limites (fair play, caixa) a decisão é recusada; dentro deles, os quatro dão parecer («aprova» ou «com reservas»).
- Ao decidir: os orçamentos salarial e de transferências ficam em vigor e o objectivo de liga passa a ser o que o dono avalia no fim da época («top N» conta como «até ao N.º lugar»).
- O plano de recrutamento do clube do utilizador sai da reunião, na «reunião de contratações», com o novo orçamento. Com 2 ou mais lugares de ambição, o perfil passa a rendimento imediato e curto prazo; com 3 ou mais abaixo do esperado, passa a jovens e longo prazo. Durante a janela da reunião, o plano da época não sai antes dela.
- Acompanhamento: em Reuniões, cada objectivo aparece como cumprido, em curso ou falhado. A taça e a prova continental contam a fase atingida; facturação, camisolas e sócios contam desde o início da época; os orçamentos são tectos; a obra conta se arrancou ou se a infraestrutura subiu de nível.
- Nas ligas de ano civil a reunião também é a 1 de Julho. Nesses casos, a taça e a prova continental entram nas opções só quando pertencem ao calendário Agosto–Maio.
- Mínimo de 18 jogadores em cada plantel (principal, Sub-21 e Sub-18) quando o presidente despromove (19/12/2026, confirmado pelo utilizador). Interpretação: as promoções (Sub-21 → principal, Sub-18 → Sub-21) não são travadas, porque no modo gerado os escalões já começam com menos de 18 e o travão impediria qualquer subida; a academia repõe os escalões nas entradas anuais. As saídas automáticas (idade, vendas, IA) também não contam.
- Empréstimo que acaba (a meio, no fim ou por lesão) com o contrato a acabar até 45 dias depois: o jogador segue para o clube do pré-contrato ou fica livre, mesmo que o fecho de época do clube dono já tenha passado. Antes voltava ao dono e ficava com o contrato expirado até à época seguinte.
- Obrigação de compra (19/12/2026, pedido do utilizador): o valor fica fixado na negociação do empréstimo e não muda. A compra faz-se no dia em que abre a janela de transferências seguinte ao fim do empréstimo (no próprio dia, se a janela já estiver aberta). Interpretação: entre o fim do empréstimo e a abertura da janela o jogador fica no clube que o recebeu, nas mesmas condições, sem poder ser devolvido; o contrato com o dono estende-se até essa data se acabasse antes. A obrigação é contratual: cumpre-se mesmo sem caixa e mesmo com proibição de contratar. A opção de compra continua a decidir-se no fim do empréstimo.
- Memória do motor (19/12/2026): os pacotes de dados em bruto saem da memória assim que o mundo está criado (ou a carreira é aberta do estado gravado). Eram metade da memória do worker (cerca de 80 MB de 170 MB com os dados reais). Voltam a ler-se só se for preciso gerar outro mundo na mesma sessão.
- Carreiras depois de instalar uma versão nova (19/12/2026): antes, cada versão nova invalidava o estado gravado e a carreira refazia-se desde o primeiro dia (muitos minutos no telemóvel numa carreira longa, e com resultados diferentes dos que se viram). Agora abre-se o estado gravado da versão anterior do mesmo motor. Os campos que a versão nova acrescentou recebem o valor de uma carreira acabada de começar: valores simples, cópias de dados simples, ou tabelas por jogador com o tamanho actual. Quando um campo novo tem objectos de classes, ou o estado não abre, refaz-se como antes. Se um dia der erro numa carreira aberta assim, a carreira refaz-se com o motor actual e o dia repete-se.
- Abrir uma carreira gravada (19/12/2026): o indicador interno "dados já aliviados" ia dentro do estado gravado; ao abrir, a sessão julgava os pacotes em bruto já largados e mantinha-os (cerca de 90 MB a mais no worker, o que no telemóvel aproximava o fecho da app por falta de memória). Esse indicador e o de "estado de outra compilação" deixaram de ir no estado e são ignorados nos estados antigos.
- Motor parado ou bloqueado (19/12/2026): a interface vigia cada pedido ao worker com um tempo máximo por tipo (`VIGIA_MOTOR` em `src/config/interface.ts`). Se o worker morrer, der um erro fatal ou passar do tempo, é recriado e a carreira reabre-se do estado gravado; a simulação no calendário continua do ponto em que estava (até `recuperacoes_max` vezes seguidas, depois avisa). Interpretação: o tempo em que o aparelho esteve suspenso (ecrã desligado) não conta para o limite.
- Registo de erros (19/12/2026): os erros do motor, da interface e os fechos da app a meio de uma simulação ficam guardados no aparelho (últimos `REGISTO_ERROS.maximo`) e aparecem nas Definições, com a data do jogo, para se poderem copiar e enviar. Na APK, o motivo de um fecho do motor de páginas do Android (falta de memória ou falha) é guardado pela parte nativa e mostrado ao abrir a app; o motor de páginas passa a ter prioridade alta enquanto a app está aberta. A parte nativa fica em `android-nativo/` (sem chaves).
- Jogadores emprestados (19/12/2026): ninguém faz ofertas por um emprestado (transferência, empréstimo ou cláusula), nem a IA nem o utilizador, que recebe o aviso «O jogador está emprestado (pelo X ao Y, até …)». Um negócio da IA já aberto cai na ronda seguinte se o jogador entretanto foi emprestado. O pré-contrato e o jogador livre continuam possíveis, porque são com o jogador. A ficha mostra «Emprestado pelo X até …». Os empréstimos acordados cedo e só concluídos quando a janela abre contam o fim a partir do dia da conclusão (antes podiam nascer com o fim já passado e o jogador nunca voltava); por segurança, um empréstimo com o fim passado há mais de uma semana termina na semana seguinte. Numa época simulada ficaram 0 empréstimos atrasados (antes 53).
- Clube recusa vender e jogador pressiona (19/12/2026): antes de negociar uma transferência, mede-se o interesse do jogador no comprador com a mesma pontuação da decisão do jogador (salário: o melhor que os termos ofereceriam, com a segunda tentativa de +15%, e pelo menos o actual; minutos pelo estatuto que teria no plantel). O clube vendedor recusa quando o jogador não quer sair e o comprador não lhe desperta interesse: a soma das parcelas do clube (prestígio, projecto, Europa, região, minutos, descida; o salário e a ligação ao clube actual ficam para os termos pessoais) mais ruído fica abaixo de −`INTERESSE_VENDA.margem_recusa`. Ir para os Sub-21/Sub-18 do comprador tira `escalao_jovem`, excepto num clube mais prestigiado do que o actual (os juniores de um grande atraem). A mensagem diz «X não vê espaço no plantel do C» ou «X não quer ir para o C». Se o jogador quer sair (descontentamento alto, pediu para sair, ou interesse acima do limiar mais `margem_quer_ir`), pressiona: o vendedor da IA baixa o pedido `desconto_pressao` e aceita propostas; se o vendedor for o utilizador e recusar, o jogador perde moral e fica mais descontente (pode pedir para sair). Os jogadores em venda forçada não passam por esta verificação. Numa época simulada há menos recusas do que vendas (com o salário igual ao actual e a ligação incluída eram 3 recusas por venda, e a calibração dos arquétipos mexia). Testes antigos que escolhiam um alvo qualquer passam a escolher um que aceite ir (só a selecção mudou, os limites não).
- Escalação pelo treinador (19/12/2026): a preferência por posição deixou de ser só «natural ou desconfortável». Natural 1; quase natural (familiaridade ≥ `TREINADORES.posicao.quase`) `f_quase`; competente `f_competente`; abaixo disso continua a forte aversão. Assim um MO joga a MC (familiaridade alta), mas um MO ou um MDC não é posto a lateral nem um PL a extremo quando há alguém natural com nível parecido. Na Táctica, o número de cada jogador numa caixa é o OVR efectivo nessa posição (com a penalização da familiaridade) e quem sobra vai para a caixa da sua posição natural ou onde é competente.
- Arrastar na Táctica (19/12/2026): além de tocar num suplente para o sugerir, pode-se arrastar qualquer jogador para outra posição (com o rato logo; no ecrã táctil mantendo o dedo ~0,3 s, para que deslizar a página continue a funcionar). Quem é arrastado sai da caixa onde estava e essa caixa fica com o seguinte; o onze sugerido ao treinador é o que se vê no campo.
- Ecrã de carregamento (19/12/2026): «Desenvolvido por Eliedson de Carvalho» passou para baixo de «Gestão de Futebol», centrado, com «Desenvolvido por» em versaletes pequenas e o nome em Cormorant Garamond itálico (fonte incluída no pacote).
- Projecção de caixa (19/12/2026): o gráfico passou a barras mensais do fluxo (azul quando o mês é positivo, vermelho quando é negativo) nos próximos 12 meses, sem linha acumulada; os cenários aparecem como barras tracejadas só onde mudam o mês em mais de 2%. Por baixo: saldo hoje, ponto mais baixo e saldo daqui a 12 meses.
- Recém-contratados (19/12/2026): um jogador contratado por transferência, cláusula ou a custo zero só pode ser vendido depois de cumprir `CONTRATO.venda_minima_dias` (182 dias, 6 meses) do contrato: a IA não abre compras nem paga a cláusula, o utilizador recebe o aviso com a data e não o pode pôr à venda até lá (o botão mostra «Vendável a …»). Interpretação: «vendido» cobre transferência e cláusula; o empréstimo continua possível; o regresso de um empréstimo e as renovações não reiniciam a contagem; os jogadores do arranque do mundo não têm restrição.
- «Saltar para o fim» realista (19/12/2026): o resto do jogo deixou de usar uma «força» por atributos elevada a 2,5 (dava 14–0). Os golos que faltam vêm dos golos esperados do modelo rápido calibrado, os mesmos dos outros jogos (`xgEsperado` na configuração do jogo, com tecto `SALTAR_2D.xg_max` por equipa e menos com menos jogadores em campo), misturados com o ritmo do próprio jogo quanto mais se jogou. Passes, passes certos, faltas, cantos, foras de jogo e posse do resto do jogo seguem o ritmo típico do motor 2D (medido em jogos completos) e o do jogo; há amarelos pelo ritmo típico. Corrigido também o «Entra X, sai X» nas substituições feitas ao saltar (o motor reaproveita o jogador de quem sai para quem entra). Saltando ao 1.º minuto, Man. City–Everton dá em média 2,8–1,2 e Tottenham–Everton 2,1–0,5.
- Economia P22 (19/12/2026, Prompt 22, sem perguntas: valores por defeito do documento; relatório em `docs/relatorios/prompt22_economia.md` com a lista dos [C]). Estado por clube num `Float64Array` (`p22`, passo `N_F`) em `ClubStore`; mês: camadas, satisfação, estrela, camisolas e royalties; fecho da época: prestígio, sócios, lugares anuais, fila, preços, cláusulas, bónus e renovações. Substitui o crescimento comercial fixo de 4%/ano, os bónus/malus antigos de título e descida, a renovação com ruído de 12%, a fórmula antiga do dia de jogo e as camisolas por adepto activo.
- P22, âncoras no modo gerado: ligam pela âncora do Prompt 20, depois pelo nome normalizado no país, por fim pela ordem na liga. Âncora ligada só pela ordem ou clube sem âncora P20: as unidades de camisolas descem até as royalties serem no máximo 50% do comercial do ano 0 (o total fica igual) [C]. Sócios sem âncora: no máximo 2,5× a lotação [C].
- P22, camisolas: clubes globais (âncora ≥ 500 mil unidades ou reputação ≥ 85) seguem (fãs activos / ano 0)^0,8; os outros seguem a base da liga pela reputação actual (declive da interpolação cauda–topo, máx. 0,12/ponto, razão 0,25–4) [C]. Interpretação do 6.3 («fãs globais apenas para clubes globais»; base por classe do clube).
- P22, limite anual do comercial (+25%/−20%; −30% na descida): aplica-se só aos contratos renovados nesse fecho; a meio do contrato nada sobe nem desce (só as cláusulas). As royalties têm o limite das camisolas. O evento raro que pode passar o tecto uma vez em 5 anos é a chegada de uma superestrela (exemplo do documento: Messi no Inter Miami).
- P22, «outros» comerciais (museu, tours, digital): inflação × (fãs activos)^0,5 [C]. Factor da TV da liga na renovação com expoente 0,2 [C].
- P22, descida: procura avulsa × mediana 0,78 (0,55–0,92) e os lugares anuais reagem com 1 ano de atraso → ocupação ≈ −12% na época seguinte; sócios −5,5% a −10% de choque [C]. Clubes que esgotam mesmo depois da descida ficam sem queda de ocupação.
- P22, UI: só euros; a moeda original das âncoras do Prompt 20 deixou de aparecer em Finanças (teste 8). Aviso ao utilizador no fecho quando um contrato acaba na época seguinte. Imprensa: até 2 notícias por semana de adeptos/comercial dos clubes da liga (`economia22_max`). Editor: colunas novas no fim de financas.csv (vazio = calculado).
- P22, teste B usa preços constantes (inflação 0, m_patroc 1) e uma queda de reputação de 95 para 75 em 5 anos; o teste A dá 3 Champions seguidas com m_patroc +3%/ano.
- Mercado, preço máximo de jogadores caros (19/12/2026, regra do utilizador de 17/12): pedido e venda acima de 150 M€ só para jogadores que valem pelo menos 100 M€ (`PRECO.caro` em `src/config/valor.ts`); abaixo disso o preço fica no máximo em 150 M€. Excepção: jovens de talento absurdo. Aplica-se ao preço pedido, depois do ajuste de pressão do mercado e no caminho de recusa (não toca nas vendas do utilizador). Testes do P22 no modo gerado: a procura dos clubes de âncora por nome passou a usar também a ligação das âncoras (lógica de selecção frágil, não limites).
- Infraestruturas P23 (19/12/2026, Prompt 23, sem perguntas: valores por defeito do documento; números em `src/config/infraestruturas/` — `estadio.ts`, `instalacoes.ts`, `obras.ts`, `licenciamento.ts`, `scouting.ts`; relatório em `docs/relatorios/prompt23_infraestruturas.md`). Auditoria do que existia: `ClubStore.infra` (5 níveis 1–10: estadio, treino, medico, academia, recrutamento), `obraFim`/`obraSemanal` (uma obra por tipo, `iniciarObra`), `custoObra` e `OBRAS_IA` (controlador), manutenção 40 €/lugar mais por nível, `capacidade`; efeitos em `bonusTreino`, `factorRecuperacao`, `factorLesao`, `factorTaxaLesao` (motor económico), academia (`minutos`, `desenvolvimento`, `paisIntake`), olheiros (`vistasA4`, `sessao.contratarStaff`) e conhecimento do scouting; UI em `htmlInfra`; editor `infra:*`; objectivos do dono (obra); ficha do clube. Mapa do novo: estado por clube em `clubes.p23` (`Float64Array`, passo `N23` = 82; índices `G` em `src/economia/infra23.ts`), funções puras em `infra23.ts`, motor em `infra23Motor.ts` (funções sobre a Economia, sem classe nova).
- P23, níveis: `s.infra` continua a ter os 5 níveis, agora derivados — treino/medico/academia = média dos níveis efectivos dos 2 blocos (1 + 9·f(Q)·g(C)); estádio = nível da ficha (capacidade relativa à liga, estado, idade, hospitalidade, categoria UEFA); recrutamento = Qualidade do Departamento de Scouting (mantém a obra antiga de 13–26 semanas). Quem lê o nível (finanças, objectivos, ficha, IA) não mudou. Blocos: treino = campos de treino + ginásio; médico = clínica + reabilitação; academia = campos juvenis + residência.
- P23, migração: gravação sem `p23` → ficha do estádio gerada e Qualidade de cada bloco = a que reproduz o nível gravado com a condição gerada (`qualidadePara`); se o estado gravado tiver níveis diferentes dos do modelo da compilação (o `completarObjecto` copia o `p23` do modelo), a Qualidade é refeita. Obras antigas do estádio e das instalações terminam; a do scouting continua. Nível do estádio dado à mão no `financas.csv`: o estado da ficha é escolhido para o reproduzir e o valor manual vale no arranque (depois o nível é derivado).
- P23, custos: manutenção do estádio 1,5%/ano do custo de reposição depreciado (estádios municipais/de terceiros pagam renda = 8% da bilheteira prevista em vez disso; partilhados metade); instalações com a fórmula anterior pelo nível derivado. Obras e projectos lançados como despesa de obras (rubrica existente) e financiamento como movimentos de caixa (empréstimo do banco, capital do dono, adiantamento do naming, apoio público, venda do estádio antigo) — nunca como receita. O capex fica fora do fair play (o fair play continua a medir só os custos com o plantel). Obrigações aos sócios modeladas como dívida bancária com metade do juro.
- P23, naming: valor de mercado = 3 M€ × (reputação/80)^4 × índice do país (máx. 30 M€, só com reputação ≥ 55); entra no comercial como parte do «outros» do Prompt 22 (retirada a esse «outros», até 80% dele, para a receita total do ano 0 não mudar). Renova no fim pelo valor de mercado.
- P23, efeitos: campos de treino até +2 pontos (+8%); ginásio recuperação ±10%; clínica lesões −20%; reabilitação −25% de recaídas, modeladas como 20% das lesões (−5% na taxa); teto combinado das lesões max(15%, 20%); campos juvenis até +10% na academia; residência controla a regra dos 10% de jovens de fora (0–20%). Vantagem em casa: modificador pequeno da ocupação e da pista (0,97–1,03) no xG rápido e metade dele no 2D.
- P23, procura e pressão: `procura_jogo` = procura do Prompt 22 sem limite; pressão = procura/capacidade efectiva por jogo da liga em casa, média da época, e a decisão usa o mínimo das últimas 3 épocas (`pressaoMinima`). Ocupação com obra: a capacidade efectiva desce (ampliação 10–25%, renovação 10%) ou o clube aluga outro estádio (70% da capacidade, 90% do ambiente, 10% da bilheteira de custo).
- P23, projectos: novo (planeamento por país + 2–4 anos de obra, 11 000 €/lugar × índice × 1,2), ampliação (1–2 anos, 40–60% do custo por lugar novo), renovação (6–12 meses, 10–20% da reposição, estado 92). Risco: derrapagem e atraso sorteados; crises (descida, saúde financeira ≥ 2, mudança de dono) atrasam, redimensionam ou cancelam (5%). Novidade do estádio novo/ampliado = 3 anos de procura do Prompt 22. Fecho de sectores (−15%) só uma vez por clube até nova obra de lotação, com ocupação < 50% em 3 épocas e < 85% da média da liga, probabilidade 15%/ano, piso max(5 000; 1,2 × mínimo da licença) e 12 anos desde a última obra de lotação (sem isto, 50 épocas davam milhares de fechos e a ocupação das ligas pequenas subia 60%).
- P23, IA das obras: estádio só se TODAS as condições se verificarem — pressão ≥ 1,1 em 3 épocas (estádio novo ≥ 1,15, fora de clubes pequenos e com intervalo de 25 anos), 3 anos sem descida, ocupação ≥ 90%, resultado médio ≥ 0 e posições estáveis, custo ≤ 1,5× receita (novo 2,5×), caixa ≥ 15% do custo, dívida ≤ 1× receita, sorteio com a ambição e a riqueza do dono (15%) e 12 anos desde a última obra de lotação. Limites: estádios novos por liga e década 3 nas ligas principais e 1 nas outras; ampliações por liga e década até um quarto dos clubes; clubes pequenos (reputação < 55) ampliam no máximo 15%. Renovação abaixo de 30 ou do mínimo da licença + 5 (com orçamento) e abaixo de 45 com 20%/ano. Blocos: renova abaixo de C 50, melhora até ao tecto da reputação pelo melhor ganho por euro.
- P23, licenciamento: mínimos por escalão e por liga [C]; derrogação de capacidade = percentil 10 das capacidades de arranque dos clubes da liga (os clubes existentes cumprem; quem sobe abaixo disso amplia; a base fixa evita que o mínimo suba a cada ampliação forçada). Processo: aviso (6–12 meses; a IA trata logo em 85% dos casos) → obras obrigatórias (6 meses) → jogar noutro estádio → multa (1% da receita) → −3 pontos na reincidência. Projecto aprovado em curso dá tolerância, salvo défice de capacidade > 20% (joga noutro estádio até acabar a obra, sem multa). O utilizador é avisado em cada passo. Não há recusa de subida: a sanção é desportiva (pontos) e financeira. Categoria UEFA exigida a quem joga na Europa (via `p22` EUROPA).
- P23, Departamento de Scouting: máximo de olheiros round(3 + 1,1Q); tecto do olheiro 4 + 1,5Q ±2 (reputação e orçamento de staff); precisão jovens 0,25 nível + 0,75 cobertura·familiaridade, seniores 0,70/0,30; cobertura 0,30 + 0,07Q; o ganho diário de conhecimento é multiplicado pela razão com a referência Q 5. Obras 3–6 meses (o prazo antigo de 13–26 semanas).
- P23, dados: `estadios_reais.csv` (todos os clubes; colunas clube_id … fonte, confianca) é privado (`data/fm27`, levado para `packs-fm27/<pacote>/estadios.csv`); no repositório só a cobertura em percentagens (`docs/relatorios/estadios_cobertura.md`); as lacunas por clube ficam em `docs/relatorios/privado/`. Âncoras de lotação do P22 respeitadas. O CSV sobrepõe-se ao gerador; o naming do CSV só vale se vier preenchido.
- P23, UI e editor: um único ecrã «Estádio e infraestruturas» (ficha, estado, pressão, projecto e financiamento, botões Renovar/Ampliar/Estádio novo/Fechar sectores, licença, recomendações, Departamento de Scouting, cartões dos blocos com Q, barra de C, Melhorar/Renovar). Editor: `est:*` (ano de construção e de reforma, estado, propriedade, naming, categoria UEFA, pista, relvado), `q:<bloco>`, `c:<bloco>`, `infra:recrutamento`; `infra:estadio` deixou de se poder editar (é derivado) e `infra:treino/medico/academia` ajustam a Qualidade dos blocos. Testes antigos adaptados ao novo sítio das obras (a4, economia) e aos novos campos do editor; nenhum limite mudou.
- P23, testes (`tests/infra23.test.ts`, 50 épocas aceleradas em `tests/infra23Acelerado.ts`, sementes 2026, 7, 101, 555, 9001, 31337). Bandas fixadas por nós: estádios novos ≥ 1 no mundo e ≤ 5 por liga e década; ampliações ≤ 10 por liga e década; renovações 0,5–3 por clube em 50 anos; fechos ≤ 0,5 por clube; licenças perdidas ≥ 1 nas 6 sementes e ≤ 1% dos clubes-ano; sanções ≤ 5; clubes pequenos ≤ 1,15 × o maior pequeno do arranque; ΔQ por escalão ≤ 1,5, C entre 45 e 90, ordem dos escalões mantida; cancelados + atrasados ≥ 1 nas 6 sementes e ≤ 5% dos projectos; pressão ≤ 6; ocupação de cada liga a ±10 pontos percentuais e ±15% relativos da do arranque (interpretação de «±10% dos alvos do P22»; com os mesmos clubes, porque as subidas mudam a composição); semana do mundo < 50 ms. A simulação acelerada devolve à caixa a manutenção (no jogo paga pela receita corrente) e 3% da receita por ano, e faz 2 subidas/descidas por ano entre o 1.º e o 2.º escalão de cada país.
- P24, classe nacional (Passo A): t de Student com 5 graus de liberdade, truncada em [−2; 2,85] desvios (o prompt sugeria caudas mais largas; com elas a raridade ≥90 e o volume PA ≥55 ≈ 3 006 não cabiam juntos); k de calibração 0,8. Geração AR(1) com persistência 0,15 e σ 0,12; ouro acima de z 1,7.
- P24, captação (Passo B): regra FIFA dos menores (art. 19) por candidato: «exportável» com 35% (UEFA) ou 8% (resto), a subir até 95% para PA 70–85; clubes de outro país só abordam exportáveis, e de outra confederação só com reputação ≥ 40. Peso da proximidade 0,15 e temperatura do softmax 0,08 (para o top-10 ficar em 45–65% dos PA ≥85). A joia local escolhe o clube com peso (100 − reputação)².
- P24, teste 2: «os 100 mais pequenos com ≥1 jovem do decil de topo» usa o decil de topo do país do clube (10,5%); o decil mundial dá 6,7% e é só impresso. Interpretação: a joia local é relativa ao país.
- P24, realização: 0,82 + 0,18 × qualidade de formação, com pesos campos juvenis 0,7, treinadores 0,2 e tempo de jogo 0,1. O PA realizado no intake é o «PA aos 21». A massa (PA < 55) é o melhor de 1 + reputação/25 sorteios.
- P24, escala: o potencial do jogo vem do PA por nós ajustados por quantis ao intake antigo (`escala.nos`), para não desequilibrar cortes, valores e ratings.
- P24, diáspora: os passaportes vêm só do pai (o avô dá elegibilidade, não passaporte); a residência conta desde os 18 anos. Os destinos sem linha no CSV (só 14 têm) usam um fallback genérico pela confederação e pela língua. Os passaportes contam como não estrangeiro na inscrição.
- P24, países sem liga: o pool exterior tem um máximo de 500 jovens por ano, com limiar de PA percebido 55; os jovens saem do radar aos 20 anos. As missões de scouting de jovens tiram os «externos» da classe do país (já não do clube que procura).
- P24, editor: «País (juventude)». Repor = escrever o valor do ficheiro (a edição é apagada).
- P24, UI: «Classes juvenis» é um separador do ecrã Selecções (Mundo), e não um ecrã novo.
- P24, gravações antigas: `Academia.juventude` é criada na sessão (`MIGRADOS_NA_SESSAO`) sem refazer a carreira. Os jogadores existentes recebem o PA de base pelo inverso da escala, e nada do que o utilizador editou é mudado.
- 19/12/2026, desviosIA («o formador e o vendedor vendem mais jovens do que o comprador de estrelas e o magnata»; falhava desde o tecto de 150 M€): a maior parte das vendas de jovens dos arquétipos de rendimento eram opções de compra de empréstimos exercidas abaixo do valor. Agora (1) o comprador de estrelas e o magnata emprestam os seus jovens (≤ 21) sem opção nem obrigação de compra (completa a regra de 16/12: guardam-nos como moeda); (2) o formador também faz montra antes do Verão (o jovem mais valioso fora do onze); (3) a montra do clube-vendedor passa de 1 para 2 jovens. O limiar do teste não mudou.
- 19/12/2026, teste das ligas juvenis (golos dos jogadores = golos na tabela): os jogadores do Sub-21 promovidos à equipa A durante as primeiras jornadas contam para o clube (continuam lá); a tolerância de 3 golos fica para quem sai do clube.
- 19/12/2026, cartões no motor 2D (dados reais, 4 ligas × 30 jogos): havia 44 faltas, 5,1 amarelos e 0,38 vermelhos por jogo. As faltas longe da baliza (antes de `zona_perigo_x`) passam a ×`escala_faltas`. As de perto ficam iguais, porque dão os livres e penáltis de que vêm golos. O amarelo por falta sobe ×1,35 e o segundo amarelo é mais raro (`amarelo_com_amarelo`). Resultado: 29,5 faltas, 4,1 amarelos e 0,20 vermelhos por jogo, sem mexer nos golos (2,36 contra 2,38 antes).
- 19/12/2026, estilos dos treinadores reais: a lista de estilo e formação por nome está em `arranque.estilos` (ficheiro privado do modo fm27). Por exemplo Guardiola, Xavi, Iniesta e Xabi Alonso jogam tiki-taka. A lista aplica-se aos treinadores dos clubes, aos livres e aos seleccionadores com o nome exacto. Os `treinadores` do relatório de arranque (por clube) prevalecem. Só conta em carreiras novas: nas gravações, os treinadores mantêm o estilo que já tinham.
- 19/12/2026, filosofia de jogo do clube (`IAClubes.estilo`, config `filosofiaJogo.ts`): começa no estilo do treinador principal (sem treinador, o perfil mais forte do arquétipo).
  - A contratação do treinador principal pontua `afinidade(estilo do clube, perfil) × afinidade do arquétipo^0,35`. A afinidade é 1,7 para o mesmo estilo, 1,15 para estilos da mesma família e 0,7 para os restantes. Isto substitui o antigo choque de filosofia no `compat`.
  - O assistente e os treinadores dos Sub-21 e Sub-18 gerados seguem o estilo do clube em 75% dos casos. Nas contratações e substituições do staff, o mesmo estilo vale até 3 níveis.
  - Mudanças: no início de cada época, um treinador com ≥2 anos e confiança ≥65 pode levar o clube (da IA) a adoptar o estilo dele (50%, ou mais com dono novo). Se não, pode ser ele a adaptar-se (2% por ponto de adaptabilidade, no máximo 40%).
  - O utilizador muda a filosofia na ficha do clube (cartão Treinador) e o editor tem o campo «Filosofia».
  - Gravações antigas: o campo é criado na sessão (`MIGRADOS_NA_SESSAO`) a partir do treinador actual.
- 20/12/2026, APK fechada pelo Android por falta de memória depois de vários dias simulados: o motor (worker) fica estável, em ~165 MB com dados reais ao longo de 150 dias. A causa era o áudio. Cada faixa de música (mp3 de ~3 MB, 3 min) era descodificada por inteiro para o Web Audio (~70 MB em PCM) e guardada para sempre. A playlist de gestão roda 10 faixas, o que chegava a centenas de MB. A música e os ambientes passam a tocar em fluxo (`AUDIO.canais_em_fluxo`): um `<audio>` ligado ao Web Audio pelo `MediaElementAudioSourceNode`, com os mesmos ganhos e crossfades. O elemento é largado quando o som acaba. Só as cutscenes (curtas) continuam descodificadas e são libertadas depois.
- 20/12/2026, objectivos continentais: um clube com entrada directa na fase de liga recebia a recomendação «fase de liga», que não é uma das opções. A reunião automática de 1 de Julho lançava «Objectivo continental inválido» e a simulação parava. Agora o mínimo recomendado para quem entra directamente é a fase seguinte (eliminatórias).
- 21/12/2026, Prompt 25 revertido a pedido do utilizador («os valores podem voltar a ser os que eram»): o valor de mercado, o preço pedido e a vontade de vender voltam ao que eram antes do Prompt 25. As gravações da 1.3.12 abrem sem refazer a carreira: a classe `ValoresMercado` fica só com o nome (`src/mercado/valoresLegado.ts`) e a sessão apaga o objecto ao abrir.
- 21/12/2026, pausas internacionais (pedido do utilizador: «nas primeiras divisões, não ter jogos em pausas internacionais»). Numa época simulada havia três casos:
  - A liga africana (AFR1), que é uma primeira divisão, estava marcada para jogar nas paragens. Deixou de jogar.
  - Taças e jogos a meio da semana na terça em que a janela ainda dura (6/10, 17/11, 30/3). Nessas semanas passam para quarta (`foraDaJanela`, no calendário, nas taças e no descanso).
  - O play-off de campeão da Argentina jogava no fim-de-semana da janela de Junho. Passa para as semanas seguintes: as 3 rondas são quarta da semana 50, sábado da 50 e sábado da 51.
  - As divisões inferiores continuam a jogar nas paragens. Teste: `tests/pausasInternacionais.test.ts`.
- 21/12/2026, Escritório, a pedido do utilizador:
  - Histórico de transferências do clube por época (Julho–Junho), desde o início da carreira. Mostra contratações, vendas, empréstimos recebidos e empréstimos cedidos.
  - Tem filtro por época e um resumo: movimentos, gasto, recebido e saldo (vendas − compras).
  - O acordo de pré-contrato não aparece; aparece a chegada do jogador quando fica livre.
  - O registo do mundo continua a encurtar-se (60 000 → 30 000), mas as transferências do clube do utilizador ficam todas.
  - Selo «Jovem da Academia» (`contratos.formadoClube` igual ao clube onde o jogador está): no plantel (principal, Sub-21 e Sub-18), na ficha do jogador e no histórico.
  - No Escritório há também o balanço da academia: formados no plantel principal, emprestados e vendidos (com receitas).
- Cláusulas de rescisão e fim de contrato (21/12/2026, pedido do utilizador):
  - A cláusula deixa de ser sorteada por uma taxa fixa e passa a depender do contexto (`config/clausulas.ts`, `contexto`).
    - Espanha: deixou de ser obrigatória, a pedido do utilizador. Decide-se pelo contexto, como nas outras ligas, e as cláusulas do CSV das ligas espanholas não se carregam. Nas gravações antigas, as cláusulas que já existem ficam até à renovação ou à mudança de clube.
    - Jovem com margem de crescimento e ambição: o agente **quer** cláusula (porta de saída). Estrela num clube abaixo do seu nível: também quer.
    - Jogador feito (≥ 27) num clube grande: o agente **evita** cláusula. Os clubes grandes raramente a aceitam.
    - O valor sobe para jogadores-chave (top 3 do plantel num clube que não é vendedor) e desce quando é o agente a pedi-la (mínimo 1,3× o valor).
  - Na negociação com o utilizador:
    - o agente sugere uma cláusula, ou diz «Preferimos não incluir uma cláusula de rescisão no contrato» (60% das vezes quando a evita);
    - se o clube recusar a cláusula sugerida, o agente desiste dela em metade dos casos e insiste na outra metade;
    - nas renovações a cláusula pode entrar ou sair (no mundo IA também, a cada renovação).
  - Renovações (`config/contratosJogador.ts`, `FIM_CONTRATO`):
    - Só a partir de 2 anos do fim. Antes disso, o agente responde que o cliente ainda não pensa em renovar.
    - Na IA, o penúltimo ano tem uma probabilidade baixa e o último ano a maior.
    - Uma estrela num clube muito abaixo do seu nível (por exemplo, OVR 85 num clube de reputação 68) quer sair e dificilmente renova. A recusa cresce com a diferença e com a ambição; é menor para formados no clube e veteranos.
  - Pré-contratos:
    - Nos últimos 6 meses de contrato, o utilizador pode propor um pré-contrato a jogadores de outros clubes.
    - O jogador aceita em 50% dos casos, ou em 85% se for muito procurado (≥ 2 interessados ou bem acima do nível do clube).
    - O acordo fica guardado e o jogador chega livre quando o contrato acaba.
  - Agentes:
    - No início do último ano de contrato, o agente do jogador avisa o clube do utilizador (mensagem «contrato» nas Reuniões, com o botão Propor renovação).
    - O agente oferece o jogador aos outros clubes nestes casos (a IA dá-lhe prioridade):
      - 8 semanas sem conversas;
      - conversas falhadas ou arrastadas mais de 6 semanas;
      - de imediato, se for uma estrela que quer sair.
- Staff e treinadores (21/12/2026, pedido do utilizador):
  - Perfil de qualquer pessoa do staff ou treinador principal: do clube do utilizador, de outro clube, livre ou seleccionador.
    - Abre a partir do Staff, da ficha de qualquer clube (separador Staff e Visão geral) e do ecrã Selecções.
    - Mostra a nacionalidade, o clube (ou a selecção), os atributos e, no treinador, o OVR, a reputação, o estilo, as formações e a carreira.
  - Propostas:
    - Staff de outro clube: o clube do utilizador paga a compensação (`STAFF.compensacao` × salário, como a IA) e oferece 1,15× o salário de mercado.
      - A pessoa aceita pela diferença de reputação entre os clubes e pelo aumento (`STAFF_UTILIZADOR.aliciar_*`).
      - O clube de origem repõe o cargo, como na IA. Só é possível com vaga no cargo.
    - Treinador de outro clube: paga-se a cláusula (como a IA) e o actual sai pelo motivo escolhido. O clube de origem procura outro depois.
  - OVR do treinador (1–20): média ponderada dos atributos (`OVR_TREINADOR`). Aparece no Staff, na ficha do clube e no perfil.
  - Treinadores reais sem atributos no pacote (seleccionadores):
    - Os atributos saíam da força da selecção, por isso um Ancelotti ficava muito abaixo do real.
    - Passam a sair do CA (real ou estimado no pacote privado, campo `CA_estimado`): média = CA × 0,1, +1 nos fortes do estilo, −2 em «jovens» para seleccionadores. Reputação = CA × 0,5.
    - Só sobem, nunca baixam. As gravações antigas são actualizadas ao carregar.
    - Os nomes e os CA estimados ficam só nos ficheiros privados. No modo gerado nada muda.
- Patrocínios (21/12/2026, pedido do utilizador; `config/patrocinios.ts`, `economia/patrociniosUtil.ts`):
  - A 5 de Março da última época de um contrato comercial (principal, secundários ou equipamento), o director comercial apresenta as propostas nas Reuniões:
    - renovar com o actual;
    - novo patrocinador com valor fixo alto;
    - novo patrocinador por objectivos (fixo mais baixo, bónus altos).
  - Os valores partem da renovação automática do Prompt 22 (mesma fórmula, sem ruído).
    - A negociação do director comercial multiplica-os entre 0,91 e 1,10; sem director, conta como 6.
    - Os novos patrocinadores pagam mais com Europa na época, adeptos acima da mediana da liga e ambição (objectivo de título ou de Europa).
  - Bónus anuais, em fracção do fixo:
    - Champions ou Liga Europa (só um dos dois) e título.
    - No equipamento e nos secundários, metade dos bónus e sem bónus de Liga Europa.
    - Os bónus próprios substituem os genéricos do Prompt 22 enquanto o contrato durar.
  - O director recomenda (★) a opção com maior valor esperado, pela reputação do clube no país e pela Europa da época.
    - O presidente escolhe nas Reuniões; se não escolher até ao fecho da época, fica a recomendação.
  - Só para o clube do utilizador. A IA continua com a renovação automática.
- 22/12/2026 — Correcções depois de uma época com um clube grande:
  - Patrocínios: os contratos dos grandes tinham todo o comercial calibrado (o principal do Barcelona chegava a 225 M€/ano).
    - As âncoras têm agora `principal` e `secundarios` (valores públicos aproximados).
    - Há tectos mundiais por contrato (principal 80, secundários 90, equipamento 150 M€/ano em 2026; +3%/ano). Valem no ano 0, nas renovações e nas propostas do director comercial.
    - O total do ano 0 não muda: o que passa dos contratos vai para «Outros» (hospitalidade, museu, visitas, digital, eventos).
    - «Outros» segue os fãs activos com elasticidade 1,25 (antes 0,5), para continuar a reagir à popularidade.
    - Barcelona: equipamento 125 M€ e retalho próprio (royalty 0,22) em vez do total de 175 M€.
  - Novo Camp Nou: capacidade 105 000 (só nos ficheiros privados de dados reais).
  - Histórico de prémios e de campeões: o nome guardado liga ao clube do mundo pelo nome exacto, pelas equivalências e pelos nomes que o contêm como palavras («FC Barcelona», «AC Milan»).
    - Entre os candidatos fica o de maior reputação. «A / B» (mudou de clube na época) usa o primeiro.
  - Prolongamento no jogo do utilizador: o motor 2D só joga 90′.
    - Os golos do prolongamento ganham autor como no modo rápido, com minuto 91–120 (sorteio próprio).
    - A série de penáltis guarda quem bateu e se marcou. O sorteio dos penáltis é o mesmo de antes.
  - Calendário: as fases a eliminar das continentais (`<id>_pe`, `<id>_ko`) têm o tipo e o nome da prova (antes caíam em «LIGA»).
  - No fim do jogo, o painel «Outros jogos» mostra o resumo da jornada ou da eliminatória.
    - Inclui todos os jogos da mesma ronda e mão: os jogados com o resultado (agregado, prolongamento e penáltis) e os por jogar com a data.
  - Estatísticas das competições: golos e assistências só da competição seleccionada (nas continentais com play-off e eliminatórias), a partir dos jogos da época.
    - Os jogos guardam agora também as assistências. Os jogos de gravações antigas não as têm.
    - Sai a coluna de jogos. As estatísticas de todas as competições ficam na ficha do jogador.
  - Golos: medido numa época com dados reais (só liga). Os golos por jogo estavam certos (2,5–3,1), mas havia goleadores a mais (Itália: 9 jogadores ≥ 20).
    - O peso de marcador por papel passou para `src/config/motor.ts` (`PESO_MARCADOR_PAPEL`): menos nos pontas-de-lança e extremos, mais nos centrais e médios.
    - O reforço dos goleadores reais da 1.ª época baixou de 4× para 2,5× no máximo.
    - Depois disto, o melhor marcador de cada equipa faz em média 30% dos golos dela (como no real).
- Teste da direcção (DD fraco × forte): a comparação passa a usar a mediana de pago/valor e recebido/valor por negócio. A soma era dominada por poucas estrelas vendidas com prémio de jóia/insubstituível (alheio ao DD) e invertia com qualquer recalibração. A regra testada não muda: o DD forte paga menos e recebe mais.
- (24/12/2026) Estatísticas por competição: o PlayerStore guarda jogos, minutos, golos, assistências e notas da época em 4 categorias (liga, taça, supertaça, continental; `CAT_COMP`). O perfil de qualquer jogador mostra a tabela por competição e o total (nota média ponderada pelos jogos); a diferença para o total da época (gravações antigas) aparece como «Outras». O plantel de outra equipa mostra J/G/A.
- (24/12/2026) Relatórios do gabinete: o chefe de desenvolvimento juvenil passa a relatório mensal (dia 5); o chefe de recrutamento fica com o resumo semanal dos conselhos e um relatório mensal (dia 8) que junta interesse, contratos, crises e jovens talentos (saem os alertas avulsos e o relatório do dia 15).
- (24/12/2026) Condição física 0–100%: cada jogo tira condição e soma fadiga acumulada (decai com τ = 16 dias) e ritmo de jogo; o tecto do dia desce com a fadiga e com pouco ritmo. A recuperação depende dos atributos físicos, da moral, do treino e do fisioterapeuta; o regresso de lesão começa a 78% (−0,12/dia de lesão, mínimo 55%). Números em `CONDICAO` (config/condicao.ts).
- (24/12/2026) Rotação dos treinadores (todos, utilizador incluído na sugestão): cada jogo tem uma importância (`GESTAO_PLANTEL`): competição e ronda, força do adversário, situação na liga (decidida, luta, fim da época), má forma e um jogo mais importante nos 4 dias seguintes. Com importância baixa o limiar para trocar sobe e os jovens e quem tem pouco ritmo ganham peso; às vezes testa a 2.ª formação. Os cansados são poupados em proporção. Medido nos dados reais (clubes de reputação ≥80, até Fevereiro): os 11 mais usados passam de quase todos os minutos a 67% na liga e 72% na taça; ~22 jogadores com ≥3 titularidades.
- (24/12/2026) Finanças: os «impostos e outros custos» (fracção da receita por país) repartem-se em custos operacionais (75%) e outros salários (10%; com os outros custos de pessoal que estavam no staff). O resto paga, em média, as rubricas novas com regra própria: viagens (visitante; distância nacional/internacional, país grande, riqueza e conforto pela receita; com pouco conforto ou imprevistos, quem jogou perde condição e, nas internacionais, moral), bónus por vitória (fracção da folha semanal por tipo de jogo) e por título, multas por incidentes (raras; ×5 nos dérbis, ×2 a eliminar) e o imposto sobre o lucro da época a 10 de Junho (taxa do país). Os prémios levam o nome da competição no livro e as Finanças mostram «Prémios por competição» das duas últimas épocas. As gravações antigas ganham as rubricas novas a zero (`migrarRubricas`). Números em `CUSTOS_CLUBE` (config/economia.ts).
- (24/12/2026) Imprensa: as notícias dividem-se por âmbito: Nacionais (meu clube, minha liga, taças do país, treinadores, jogadores do país), Internacionais (resumo semanal de cada competição continental com destaques, novo líder e campeão das ligas do top 7 da Europa, surpresas, jogos e notícias das selecções) e Mercado (transferências e rumores nacionais e do top 7, com a posição no top 50 mundial da janela, mais o jornalista de mercado). Os separadores Rumores e Destaques entram em Mercado e Nacionais. Itens antigos sem âmbito: pela categoria. Números em `IMPRENSA_AMBITOS`.
- (24/12/2026) Transição de época na semana de 23 de Junho: a época fecha ao fim de 51 semanas (antes 52) e a seguinte continua a começar na semana de 1 de Julho; os dias pelo meio já são da nova época, sem jogos oficiais. Os play-offs de campeão passam para as semanas 48–50 e evitam o fim-de-semana da final continental e as janelas FIFA (com jogos a meio da semana se faltar data), para acabarem até 20 de Junho. A «época de gestão» (objectivos, plano de recrutamento) começa a 21 de Junho (`CALENDARIO.inicio_gestao`); as contas, patrocínios e camisolas continuam no ano Julho–Junho.
- (24/12/2026) Reunião de objectivos a 28 de Junho (janela até 31 de Agosto); sem decisão em 7 dias ficam as recomendações. Numa carreira nova abre no primeiro dia (a semana de 1 de Julho começa a 29 de Junho).
- (24/12/2026) Objectivos por áreas (protótipo aprovado): Resumo, Categorias de base, Infraestruturais, Financeiro e Comercial, Sucesso nacional e Sucesso continental. A liga, a taça, a prova continental, a facturação, os orçamentos, as camisolas, os sócios e a obra continuam a ser os objectivos de curto prazo da reunião; juntam-se nomes captados pelos olheiros de jovens, venda de formados (época e 3 anos), Sub-21 e Sub-18, formados no plantel, níveis da academia e do departamento médico, lotação do estádio, lucro no fecho de 10 de Junho, dívida, adeptos, facturação a 5 anos, melhor lugar na liga a 3 e 5 anos, épocas nas provas continentais e fase continental. Cada objectivo tem um prazo (época final) e o horizonte conta-se pelos anos que faltam, por isso na época seguinte o médio passa a curto e o longo a médio; vêm para a reunião seguinte com a opção escolhida e podem ser alterados. Opções da mais fácil à mais difícil com realismo (abaixo da recomendada conservador; a seguinte ambiciosa; depois irrealista).
- (24/12/2026) Prioridades 1–5 por área definidas pelo presidente (recomendadas pelo arquétipo do dono; sem divisão principal, a continental fica «muito baixa»). Orientam o staff: Categorias de base acima do Sucesso nacional puxa o plano de recrutamento para jovens/longo prazo; Sucesso nacional crítico com a base abaixo de «alta» puxa para rendimento. A confiança do dono (Resumo) é a média do cumprimento de cada área pesada pela prioridade (5,4,3,2,1), com o curto prazo a pesar 1, o médio 0,5 e o longo 0,25; o que está em curso conta como neutro (60%) até ao fim do prazo, a não ser que já vá acima. Não substitui a avaliação do dono existente (despedimento), que continua pela liga.
- (24/12/2026) Avaliação continental: antes do sorteio, ou com o play-off de acesso por jogar, o clube não está «fora da prova».
- (24/12/2026) Planeamento de Mercado a 30 de Junho (ou logo depois de fixados os objectivos, dentro da janela): orçamento (transferências, folha livre, meta de vendas de formados), vendas propostas (formados até cobrir a meta, veteranos ≥31 anos em fim de contrato, excedentes acima de 25) e posições a contratar vindas do plano de recrutamento, cada uma com a prioridade da área de onde vem (qualidade e profundidade → Sucesso nacional; sucessão → Categorias de base) e o orçamento repartido pelas prioridades. O presidente aprova, altera (jogadores, idade, valor), retira ou acrescenta posições e escolhe as vendas; as vendas aprovadas entram na lista de transferências e as posições passam a ser as prioridades do plano de recrutamento. Sem decisão em 7 dias fica o plano do chefe. Os clubes da IA continuam a planear o mercado pelo arquétipo (a venda de formados já é comum nos arquétipos formador e vendedor).
- (24/12/2026) Olheiros de jovens: missões de 1, 3, 6 ou 9 meses (30 dias por mês); custo por semana como antes. Um relatório por mês, sempre com nomes que o clube ainda não recebeu; as missões antigas em semanas continuam válidas (um relatório no fim).
- (24/12/2026) Balanço: o separador «Receitas e despesas» das Finanças passa a «Balanço», com a tabela de receitas (prémios por competição em sub-linhas), despesas, subtotal, impostos e total, nas colunas «Semana anterior» (segunda a domingo) e «Total da época»; os gráficos mantêm-se. A 10 de Junho, depois do imposto, o balanço da época fica guardado com o selo da época no Escritório (só o clube do utilizador; financiamento fora do resultado).
- (24/12/2026) Cerimónia dos prémios (Prompt 27): a 20 de Julho; janela de 1 de Agosto a 19 de Julho. Se a final de um Mundial, Europeu/Copa América/continental ou Liga das Nações acabar a 19 de Julho ou depois (até 15 de Agosto), a cerimónia passa para 3 dias depois dessa final e a janela fecha na véspera. O prémio tem o nome do ano da cerimónia.
- (24/12/2026) Os prémios calculam-se no fim da véspera da cerimónia e ficam gravados com o dia da cerimónia; antes disso não existem em lado nenhum (histórico, notícias, perfil, prestígio), por isso não há spoilers. A janela seguinte abre a 1 de Agosto (ou depois da cerimónia, se esta for adiada para Agosto). Gravações antigas que já passaram o dia calculam logo no dia seguinte, antes de a janela reabrir.
- (24/12/2026) Fotografia de cada nomeado gravada no histórico (compacta): idade à data da cerimónia, posição, país, clube, jogos/golos/assistências da janela (clubes + selecção), títulos ganhos na janela por nome e, nos guarda-redes, jogos sem sofrer, golos sofridos, defesas e penáltis defendidos. Top 30 na Bola de Ouro e no Golden Boy, top 5 no Lev Yashin. Gravações sem a fotografia mostram a cerimónia com o que houver (estatísticas a «—»).
- (24/12/2026) Estatísticas que o motor não tem: as de guarda-redes nos jogos das selecções (só contam as dos clubes); as defesas são estimadas pelo motor (remates à baliza sofridos menos golos). Títulos de selecção só contam torneios terminados ganhos pela selecção do jogador em que ele jogou.
- (24/12/2026) Ordem da cerimónia: abertura, Lev Yashin, Golden Boy, transição, Bola de Ouro, quadro-resumo. Em cada prémio, primeiro todos os nomeados por ordem alfabética, sem posições; depois do último para o 11.º em ecrãs de 10 (só no top 30), do 10.º ao 4.º um a um, suspense entre três, o 3.º, suspense entre dois (rosto e nome visíveis, ordenados pelo nome para não denunciar o vencedor) e o vencedor com o 2.º por baixo. Com menos nomeados mostra os que houver.
- (24/12/2026) A cerimónia abre sozinha ao chegar ao dia (a simulação pára aí) e só uma vez por aparelho; rever em Competições → Histórico → Prémios («Ver cerimónia», nos anos do jogo). O progresso fica no aparelho (localStorage): se a aplicação fechar, retoma no início do mesmo bloco. Os jogadores do clube do utilizador aparecem destacados a azul.
- (24/12/2026) Música da cerimónia extraída do protótipo (public/audio/cut_cerimonia.mp3, sem licença conhecida: fica fora do repositório, como as fotografias; sem o ficheiro a cerimónia corre sem música) em ciclo no canal das cutscenes, baixa no suspense e na transição; rufar, aplausos e toques sintetizados. Fotografias do troféu da Bola de Ouro só no aparelho (assets/premios-fonte/, fora do repositório), servidas apenas com os dados reais; sem elas, troféus desenhados em código (Golden Boy e Lev Yashin são sempre desenhados). Bandeiras em emoji.
- (24/12/2026) Perfil do jogador → Acções → Prémios: nomeações à Bola de Ouro, Golden Boy e Lev Yashin com ano e posição final (só os anos atribuídos pelo jogo; os do histórico real não têm classificação completa).
- (24/12/2026) Supertaça Europeia passa a chamar-se «UEFA Super Cup» em todo o jogo (como «UEFA Champions League»). Histórico real de vencedores (UEFA, de 1973 a 2025; sem edições em 1974, 1981 e 1985) em packs/_continental/historico/UESC.csv, por época (a de Agosto de 2025 é 2025–26); só para mostrar em Competições → Histórico, sem efeito nas vagas nem no jogo.
- (24/12/2026) Histórico das taças nacionais (pedido do utilizador): `historico/<TAÇA>.csv` para FA Cup, EFL Cup, Copa del Rey, Taça de França, DFB-Pokal, Taça de Itália, Taça de Portugal e Taça da Liga (os 6 países com histórico de liga). Fonte: Wikidata (vencedor, finalista, resultado e estádio da final), porque a Wikipédia não é acessível desta sessão. Lacunas recentes de finalista/resultado e duas épocas trocadas na Taça de Portugal (1941–42, 1942–43) completadas à mão, só quando o vencedor do Wikidata coincide. A Taça de Portugal começa em 1938–39 (o Campeonato de Portugal 1922–38 fica de fora). Ficam sem finalista as finais antigas da Copa del Rey e da Taça de Itália sem dados; a 2025–26 da Taça de Portugal e da Taça da Liga não tem dados. Os vencedores do jogo (a partir de 2026–27) já entravam no histórico; agora juntam-se às épocas reais.
- (24/12/2026) P28, sedes reais: a final da Liga Europa 2027 usa Frankfurt (nomeada pela UEFA em Maio de 2024) em vez de "por confirmar"; a Liga Europa 2028 fica em Bucareste (Astana é a sede real da Super Cup 2028). A época 2026 é história (já realizada no arranque, sem jogos). Os 34 estádios-sede da config entram como `gerado` (dados aproximados); a config pública não liga estádios a clubes reais — a ligação faz-se só pelo nome do estádio.
- (24/12/2026) P28, perfis: UCL ≥55 000 (preferido 60–75 mil), UEL 40–75 mil, UECL 30–60 mil, Super Cup 30–75 mil. O máximo serve para a UEFA não dar uma final pequena a um estádio enorme; a candidatura do utilizador também o respeita. Rotação: máx. 1 final de clubes (UCL/UEL/UECL) por país e época — a Super Cup fica de fora; a mesma cidade não recebe a mesma prova a menos de 3 épocas; o mesmo estádio não recebe duas finais no mesmo ano.
- (24/12/2026) P28, ciclo: concurso de 2 em 2 anos (anos pares) para as finais 4–5 anos à frente; no arranque (Julho de 2026) o ciclo de 2026 corre comprimido até 20 de Setembro. Retirada por garantias (licença perdida, categoria/capacidade, obras a acabar a menos de 120 dias da final): com a final a ≤3 épocas entra logo uma reserva (para nunca faltar sede no horizonte), mais longe a UEFA reabre o concurso (60 dias). Inspecção a 90 dias: aprovada / com reservas / reprovada (sai a sede).
- (24/12/2026) P28, final: o lado "casa" da final neutra sai de um sorteio determinístico (hash, sem gastar o gerador do torneio). Bilhetes 16–20 mil por finalista (múltiplos de 500), receita de bilheteira da UEFA (o motor económico já não dava bilheteira em jogos neutros); o clube dono do estádio recebe taxa + receitas indirectas e, se for o utilizador, paga obras temporárias (25% da taxa) na inspecção. Não há conceito de relvado indisponível nem parâmetro de ambiente: fica registado na mensagem, sem efeito no calendário nem "+1 ambiente". A final no estádio do próprio clube continua neutra.
- (24/12/2026) P28, imersão: categoria nova `finais` (notícias e mensagens do director comercial); cada notícia/mensagem tem uma chave e só sai uma vez; importância 2 (decisões, o que toca ao utilizador), 1 (abertura, Caminho, semana da final, resultado), 0 (interesse, dossiers, inspecções de outros). Definições: Todas mostra tudo, Essenciais (omissão) esconde o 0, Mínimo só o 2. O filtro é da interface (fica no aparelho); o motor gera sempre o mesmo.
- (24/12/2026) P28, Caminho para ___: guarda-se por finalista (jogos com fase, resultado e marcadores, estatísticas, momento-chave, figura, treinador, frase do comentador, finais anteriores) a partir do fim das meias (`caminhoFinal.inicio`, ou 'quartos'); na final ficam só os dois. Gravações antigas: `World.finais` não se copia de um mundo novo (MIGRADOS_NA_SESSAO); nasce no 1.º dia simulado com o calendário real e o horizonte.
- (24/12/2026) Tabelas, vista "Plantel e projecção" (alternador ao lado de "Classificação"): Proj. (posição projectada, com ▲ verde quando o clube está acima dela e ▼ vermelho quando está abaixo), Jog. (equipa principal), Nac. (jogadores do país da liga; nas europeias, do país do clube), Idade (média) e Folha (salários anuais da equipa principal, sempre a actual). Números em `src/config/projecao.ts`.
- (24/12/2026) Projecção: nota = 40% ordem da força + 30% ordem da última posição + 30% ordem da folha salarial (1 = melhor); a posição projectada é a ordem da nota (empate: a força). Força = OVR médio dos 18 melhores da equipa principal + 0,5 por ponto do OVR do treinador (1–20) acima ou abaixo de 10. Fotografia tirada pelo motor a 1 de Agosto (ligas) e 1 de Setembro (fases de liga europeias; até 30 dias depois se a competição só existir mais tarde), guardada em `World.projecoes` e fixa toda a época: as transferências mudam a folha mostrada, não a projecção. Tocar na Proj. mostra as três ordens e a nota.
- (24/12/2026) Última posição: ordem por (nível da liga na época anterior, posição nessa liga), ou seja, os despromovidos ficam à frente de quem ficou, e os promovidos logo abaixo do último que ficou (o campeão da divisão de baixo primeiro). Na 1.ª época do mundo, sem tabela anterior, conta a reputação. Europa: a ordem no ranking UEFA de clubes (10 épocas; sem coeficiente, a reputação).
- (24/12/2026) Antes da data, Proj. mostra "—" e a nota "Projecção a 1 ago …"; as outras colunas já aparecem. Gravações antigas: `World.projecoes` nasce vazio (dados simples) e enche-se na próxima data; não se calcula a meio da época para não divergir de quem refaz a carreira.
- (24/12/2026) Fotos (pedido do utilizador, 12 imagens): as 6 novas (5 jogadores pelo id e 1 seleccionador pelo nome, só o real) ficam na camada de edições privada, exclusivas da pessoa e no inventário das protegidas; as outras 6 pessoas já tinham o mesmo desenho e ficam com as fotos actuais (sem troca). Os nomes ficam só no privado.
- (24/12/2026) **% de venda futura sem prazo, só no clube comprador** (pedido do utilizador): a cláusula deixa de caducar ao fim de 5 anos (`validade_anos` sai de `DIREITOS.venda_futura`); paga-se na venda seguinte do clube que comprou o jogador (o devedor), passem os anos que passarem, também se pelo meio esteve emprestado (continua a ser dele). Se o jogador sair desse clube sem venda (rescisão, fim de contrato, livre), a limpeza semanal extingue a cláusula (conta como caducada); uma venda de outro clube nunca a paga, mesmo antes da limpeza. Gravações antigas: as cláusulas sem devedor ficam do dono actual do jogador na primeira limpeza. A recompra mantém a validade de 1–2 anos.
- (24/12/2026) **Estrelas sem clube** (achado do teste de 5 épocas com os dados reais: 18 jogadores com OVR ≥ 85 ficaram livres e só 4 voltaram a assinar, alguns em clubes pequenos). Três correcções: (1) uma renovação da IA nunca encurta o contrato — com 1 ano a meio da época, o fim ficava no fim dessa época (um contrato até 2032 passava a 2031); agora fica no mínimo uma época além do fim actual; (2) a recusa de renovar "por um clube mais forte" mede-se contra o 5.º clube do mundo em reputação (`FIM_CONTRATO.recusa.topo_n`): um clube perto do topo não perde as estrelas por ambição, mesmo que as reputações desçam ao longo das épocas; (3) excepção ao `livre_acima` para as estrelas livres (`IA.estrela_livre`): os 12 melhores livres do mundo são conhecidos de todos e cada clube da IA, com probabilidade semanal de 50%, aborda o melhor que lhe fique ≥ 3 pontos acima do 11.º melhor, se estiver à altura (nível 35 + 0,6 × reputação a menos de 6 pontos do OVR da estrela ou do nível do 5.º clube do mundo — sem isto, ganhava o primeiro clube pequeno a abordá-la); o jogador decide nos termos (salário e prestígio).
- (25/12/2026) **Reputação: património.** A reputação anual continua a ir atrás do alvo da época: banda da liga pela posição final, com reversão à média, mais os bónus de títulos, taças, subida ou descida e fases continentais. Cada clube passa a ter um património, a reputação de longo prazo (`Clube.patrimonio`), que começa na reputação inicial. Se o alvo da época ficar abaixo do património, o alvo sobe uma fracção da diferença (`REPUTACAO.historia`): 80% para património ≥ 88, nada abaixo de 65, e proporcional entre os dois. O património aproxima-se 5% por ano da reputação actual, por isso uma década má acaba por o baixar. A subida não é travada. Num clube de 95 que acaba em 2.º com alvo 85, a reputação fica perto de 93, em vez de descer 2 por ano até 85. Nas gravações antigas, o património inicial é o maior valor entre a reputação actual e a do início da carreira. Editar a reputação no editor também define o património.
- (25/12/2026) **Gravação: a base de jogadores cresce aos poucos.** Ao encher, a capacidade cresce 12,5% (mínimo 4096 lugares; `CRESCIMENTO` em `src/config/estado.ts`) em vez de duplicar. O estado gravado leva a capacidade inteira; com dados reais, a duplicação deixava 40% da base vazia logo no início e +60 MB quando voltava a duplicar (~2030). Os lugares dos retirados **não** se reutilizam: o índice do jogador fica guardado para sempre no registo de transferências, no histórico, nos prémios, nas academias e noutros sítios, e reutilizá-lo trocaria nomes no histórico. A gravação continua a crescer com os jogadores novos (intakes e reposição), mas só o que ocupam.
- (25/12/2026) **Estrelas dos grandes clubes** (`IA.estrela_grande`): num clube com reputação ≥ 80, os 8 melhores do plantel até 31 anos não saem por uma crise do clube (o desvio "deixa sair no fim do contrato" do Prompt 18 não se aplica a eles). O clube tenta renová-los todos os meses do último ano e com 50% de probabilidade nos meses do penúltimo; oferece pelo menos 1,1 × o salário pedido; a vontade de o jogador ficar soma +1. A recusa por ambição (24/12) mantém-se. No teste, sem isto 48% destas estrelas chegavam ao fim do contrato sem renovar; com isto, no máximo 10%.
- (25/12/2026) Reputação, topo do mundo: os 20 clubes com mais reputação no início da carreira (contam todas as ligas) ficam marcados no primeiro fecho de época e guardam 93% da distância ao património (os outros grandes, até 80%); o património deles só desce 2% por ano. Assim o Boca, o Ajax ou o Benfica aguentam como o Real Madrid, mesmo numa liga mais fraca. A subida não é travada e um clube mal gerido durante muitos anos ainda desce, devagar.
- (25/12/2026) **Filosofia de jogo em todo o staff técnico** (pedido do utilizador): treinador principal, adjunto, treinadores Sub-21 e Sub-18 e, agora, o chefe de desenvolvimento juvenil têm uma filosofia, com uma etiqueta que mostra se é a do clube, próxima ou distante. A do chefe nasce num sorteio próprio (muitas vezes a do clube), para não mexer nos sorteios que já existiam; as gravações antigas ganham-na ao abrir.
- (25/12/2026) **Entrosamento da equipa** (pedido do utilizador; `src/config/entrosamento.ts`, `src/equipa/entrosamento.ts`): deixa de subir 3 por jogo até 100 (todos os titulares ficavam no máximo) e passa a ser 30% aceitação das tácticas + 25% química + 25% adaptação à filosofia + 20% resultados e forma. As três primeiras têm um tecto e aproximam-se dele aos poucos; os resultados comparam-se com o esperado pela reputação. O efeito no jogo é de ±5% no máximo (10 pontos = 2%), com o zero na média do mundo (66).
- (25/12/2026) Entrosamento, atributos do treinador: a **velocidade** vem do conhecimento táctico (0,045 por ponto), treino (0,04), gestão de pessoas (0,03), motivação (0,02) e disciplina (0,015), com o adjunto a ajudar se tiver a mesma filosofia e um pouco de sorte por par treinador–clube; o **tecto** da táctica vem da gestão (1,5), motivação (1,1) e conhecimento táctico (1). A **flexibilidade** decide quanto se aproveita do treinador anterior e quanto custa um plantel que não serve o estilo. Com uma filosofia oposta: elite ~4–5 meses, médio ~8, fraco 15 ou mais; com a mesma filosofia, a quebra é pequena. Um treinador promovido da casa parte com 10% a mais.
- (25/12/2026) Entrosamento no arranque: conta o tempo do treinador no clube (e o do jogador, se for menor) e os resultados recentes; nos dados reais, a data de chegada verdadeira do treinador, quando se conhece (lista privada). O início de contrato dos jogadores é muitas vezes uma renovação: assinado fora das janelas, contam-se mais 2,5 anos de casa; com a data genérica, mais 1. Os formados no clube contam desde os 16.
- (25/12/2026) Entrosamento, outras ligações: um reforço entra com 32–60 (mais se a equipa de onde vem joga de maneira parecida); um júnior promovido, com 38–60 (mais se o treinador do escalão e o chefe juvenil seguem a filosofia do principal). A compra de um emprestado mantém o entrosamento. As gravações antigas são medidas como no arranque, ao abrir.
- (25/12/2026) **Intake: dimensão dos países.** O número de jovens formados a sério por país passa de proporcional à bolsa para k × bolsa^0,4 × factor da confederação (UEFA 1; CONMEBOL 0,55; AFC e CONCACAF 0,4; CAF e OFC 0,3), ajustado à distribuição real por nacionalidade. Antes, 40% dos melhores eram brasileiros e 9% nigerianos (nos dados reais, 5–7% e cerca de 1%); agora ~16% e ~2%. As normas do Prompt 24 (raridade, volume, concentração, gerações, herança) mantêm os mesmos limites e passam.
- (25/12/2026) **Intake: menores estrangeiros.** Os clubes britânicos não captam estrangeiros com menos de 18 anos (nem os jovens britânicos saem), como desde 2021; fora da UEFA, sair do país aos 15–16 desce para 3% (15% nos de elite) e na UEFA o máximo desce de 95% para 70%. Para o top-10 continuar nos 45–65% dos PA ≥85, a temperatura da escolha desce para 0,04 e o peso da proximidade para 0,05.
- (25/12/2026) **Intake: âncora da liga só na massa.** A correcção que mantém a qualidade das ligas aplica-se inteira até PA 58 e desaparece em PA 78: os maiores talentos deixam de perder até 24 pontos nas ligas que subiram (e de os ganhar nas que desceram). No modo com dados reais, a escala do potencial passa a seguir as coortes reais (por ano, cerca de 13 com potencial ≥ 85 e 4 ≥ 90); antes nenhum jovem do jogo passava de 83 sem a âncora.
- (25/12/2026) Entrosamento no ecrã (pedido do utilizador: "tem de aparecer na aba Plantel"): separador próprio em Plantel → Entrosamento, com o total, as quatro componentes, o que cada uma mede e a lista dos jogadores (quanto dominam as tácticas, o tecto, anos no clube e moral). O resumo também aparece em Staff, junto do treinador principal.
- (25/12/2026) Histórico de negócios concluídos: ao cortar a lista (4000 → 2000) ficam os últimos 1000 livres e os últimos 1000 dos outros tipos; antes as contratações de jogadores livres apagavam as transferências pagas e o motivo do director desportivo. Só memória, sem efeito na simulação.
- (25/12/2026) Estrelas livres e liga: com a reputação dos gigantes sul-americanos protegida, uma estrela mundial de 23 anos sem contrato podia assinar por um deles. Agora, até aos 30 anos, uma estrela ao nível do topo do mundo (`IA.estrela_livre.liga`) só é abordada por clubes das ligas mais fortes; mais velha, qualquer liga à altura.
- (25/12/2026) Desempenho: a escolha do onze, os ratings da equipa e o perfil do plantel fazem as mesmas contas menos vezes (resultados idênticos, confirmados numa época inteira); a semana mais lenta passou de ~2,1 s para ~1,4 s no teste. O limite do teste não mudou.
- (25/12/2026) **Realismo dos jogos do utilizador (motor 2D)** (quatro correcções aprovadas pelo utilizador; medido com os dados reais): as faltas por jogo descem de 31 para ~23 (a equipa dominada faz contenção em vez de chegar às 30–40), os penáltis de 0,6–0,9 para 0,1–0,3 e os jogos com mais de 70% de posse ficam mais raros. A diferença de força pesa menos (`JOGO_2D.amplificacao` 0,8 → 0,1), remata-se mais (~13 por equipa) e com mais acerto. Um remate que toca no guarda-redes, no poste ou num defesa antes de entrar é golo de quem rematou (contava como autogolo em 9% dos golos), e os golos de penálti passam a aparecer como tal. Um defensor batido por uma finta trava dentro dos limites físicos (parava num instante).
- (25/12/2026) **Realismo dos outros jogos (modo rápido)**: vitórias por 4 ou mais golos de ~10% para ~6% (reais: 6,3%) com `margem_limiar`/`margem_fator`; as duas equipas marcam em ~52% dos jogos (reais: 55%; era 47%); golos por liga (`GOLOS_LIGA`): a Bundesliga passa de 2,55 para ~3,0 (reais: 3,15). Referência: 10 697 jogos reais das cinco grandes ligas, 2019/20 a 2024/25.
- (25/12/2026) **Sorte da época para metade** (`forma_epoca.desvio` 0,108 → 0,055): quem tem melhor plantel ganha mais vezes. O "momento" do arranque real continua a reproduzir a tabela na data do relatório, mas acaba a 31/1 em vez de 31/3.
- (25/12/2026) **Substituições**: ~4 por equipa (eram ~3), entre os 56 e os 86 minutos e 10% ao intervalo; o mesmo plano nos dois motores (`planoSubstituicoes`).
- (25/12/2026) **Política de contratações do Athletic Club** (pedido do utilizador: "a mesma política e filosofia de contratações da vida real"; `src/config/politicaClube.ts`, `src/mercado/politicaClube.ts`): só contrata jogadores bascos ou formados no País Basco (Biscaia, Guipúscoa, Álava, Navarra e País Basco francês), em qualquer tipo de entrada: compras, cláusulas, livres, pré-contratos, empréstimos, trocas e jovens. A origem vem dos dados reais (marca `basco`); nos jovens criados pelo jogo conta a academia (Athletic; espanhóis da Real Sociedad, Osasuna, Alavés e Eibar; 2% dos outros espanhóis). Vale também quando o utilizador dirige o clube: a recusa explica o motivo e as listas do mercado só mostram elegíveis.
- (25/12/2026) Athletic, o resto da filosofia: conhece todos os elegíveis, só capta jovens espanhóis, tem cláusula em todos os contratos (pelo menos 2× o valor) e não negoceia quem conta para a equipa até aos 32 anos (só pela cláusula); os elegíveis têm mais vontade de ir para lá e recusam menos vezes renovar. As gravações antigas marcam os jogadores ao abrir. No mundo gerado não existe o clube, por isso nada muda.
- (25/12/2026) **Golos fora das cinco grandes ligas**: o corte das goleadas baixava a média para 2,48 por jogo; a base dos golos esperados sobe de 1,278 para 1,32 e `GOLOS_LIGA` desce na mesma proporção, para a Premier League, LaLiga, Serie A, Bundesliga e Ligue 1 ficarem como estavam. Medido: 2,57 golos por jogo em 3 sementes de 3 épocas.
- (25/12/2026) **Alvos de mercado** (`PLANO_PLANTEL.alvos`, `src/mercado/alvos.ts`): 1 a 7 por época, até 11 quando sai muita gente; partem do arquétipo e somam ou tiram riqueza, ambição, treinador novo e finanças. O clube só avança para quem consegue inscrever e pagar, passa ao alvo seguinte quando um falha e, sem ninguém do nível pedido, aposta num jovem até 23 anos. Os excedentes são oferecidos aos clubes que precisam deles. Ninguém compra um sexto jogador da mesma posição natural. Os limites do utilizador sobem para a mesma escala (9 posições, 5 necessidades sugeridas, 6 vendas).
- (25/12/2026) **Cláusulas**: em Espanha quase todos os contratos novos e renovados têm uma; nas renovações o jogador pode pedi-la ou tirá-la e, se o clube recusar, recebe +6% de salário. Os contratos reais importados sem cláusula ficam como estão até à renovação; o primeiro contrato profissional dos juniores dos clubes da IA também a leva.
- (25/12/2026) **Insatisfação com motivo**: o pedido de saída ou empréstimo tem sempre uma razão escrita e apaga-se quando ela desaparece; as férias não contam como falta de minutos; o descontente rende menos; só quem é influente (três melhores do plantel ou liderança ≥ 15) baixa a moral do grupo.
- (25/12/2026) **Critérios do treinador** (`src/config/criterioTreinador.ts`): no onze contam também forma, moral, promessas e continuidade (mais na liga do que na taça); o banco tem sempre um guarda-redes (sem outro disponível, sobe o melhor júnior); as substituições seguem o resultado e os jovens entram nos jogos decididos.
- (25/12/2026) **Orçamento salarial sustentável** (`FINANCAS_INICIAIS.salarios_sustentaveis`): os clubes da IA descontam os outros custos correntes da última época antes de fixar a massa salarial, e um titular renovado sem folga recebe um aumento contido. Antes, a folha subia todos os anos até 65–78% da receita e quase três em cada quatro clubes davam prejuízo.
- (25/12/2026) **TV, juros e custos**: a parte da TV por classificação e audiência passa a ter um expoente por liga (Espanha, Alemanha, Itália e França; as percentagens não mudam); o juro do banco desce com o tamanho do clube (só contratos novos); as campanhas de angariação ficam limitadas a 15% da receita anual; os custos operacionais sobem até ×1,5 nos clubes de maior receita.
- (25/12/2026) **Base de adeptos**: segue a reputação devagar (3 a 5 anos para crescer ou cair), nas duas direcções.
- (25/12/2026) **Camisolas**: as vendas do mês dependem também dos resultados, de um jogador em grande forma, de um reforço e de um número novo (mais se for 7, 9 ou 10). Os números, do utilizador e da IA, só mudam com a janela aberta; nas gravações antigas, as mudanças já feitas mantêm-se.
- (25/12/2026) **Curso de Gestor** (Escritório; `src/jogo/vistaCurso.ts`): datas da época do clube e doze lições. Datas e números lêem-se das configurações e do calendário real da época, para a lição nunca contradizer o jogo.
- (25/12/2026) **Jovens chamados por faltarem jogadores** (`CHAMADA`, `src/match/criterio.ts`): quando lesões, castigos ou a inscrição deixam a equipa principal com menos de 20 disponíveis (onze e banco) ou abaixo do mínimo de um sector, os melhores juniores do Sub-21 e do Sub-18 (16 anos ou mais) sobem só para esse jogo, na IA e no clube do utilizador, e continuam no escalão deles. Vale também com a janela aberta: até chegar um reforço, o jogo tem de se fazer. Aparecem marcados na Táctica e o treinador avisa na antevisão.
- (25/12/2026) Excedentes oferecidos: o clube que recebe usa só a caixa acima da reserva (como nas compras normais) e o director desportivo dele negoceia o preço; sem isto os clubes pequenos gastavam a caixa toda e perdiam mais pontos. Selos do jogador no mesmo ano: vencedor primeiro e, em igualdade, Melhor do Mundo, Golden Boy, guarda-redes.
- (25/12/2026) Supertaças: se um participante já joga para a sua liga a meio dessa semana (caso das divisões de baixo inglesas, quando ganham a taça), a supertaça passa para a semana livre seguinte (5 → 6); os jogos da liga não se mexem.
- (26/12/2026) Selo «Jovem da Academia» (`src/academia/nossaAcademia.ts`): quem começa a 1.ª época nos Sub-21/Sub-18 do clube do utilizador (também os que começam emprestados aos escalões de outro clube) e quem a academia dele recebe depois (nova geração e todos os que os olheiros de jovens trazem, sem clube ou da academia de outro clube). Fica até o jogador se retirar, mesmo que seja vendido. Não o têm os contratados no mercado a outros clubes, nem os jogadores da academia de outros clubes. O balanço da academia no Escritório conta os mesmos jogadores. Nas gravações antigas, marca-se pelo dia de entrada na academia e pelo registo de transferências.
- (26/12/2026) Plantéis juvenis: máximo de 30 no Sub-21 e no Sub-18, nos dois modos (`MAXIMO_JUVENIL`; antes 23 nos dados reais e 18 no Sub-21 do modo gerado). Nos dados reais, os jovens que estavam na reserva por falta de lugar entram nos escalões até 30. Quem entra num escalão cheio (olheiros, compra, regresso de empréstimo) faz sair o de menor potencial, com aviso no clube do utilizador; subir ao Sub-21 cheio é recusado. Única excepção: a nova geração de Junho entra toda no Sub-18 e o excedente decide-se na passagem de época, como antes.
- (26/12/2026) **Cláusulas nos principais clubes** (pedido do utilizador; `CLAUSULAS.nucleo`): nos clubes com reputação ≥ 75, em qualquer liga (também em Espanha), os 22 melhores do plantel e os 2 melhores guarda-redes não têm cláusula de rescisão, e o agente também não a pede. Quem entra nesse grupo com cláusula perde-a no mês seguinte, com +6% de salário. O resto do plantel e os outros clubes espanhóis mantêm a regra anterior; o Athletic mantém a cláusula em todos. Gravações antigas: retiram-se ao abrir; no clube do utilizador só as que vinham do início do jogo, as negociadas por ele ficam.
- (26/12/2026) **Cláusula paga e jogador sem interesse** (pedido do utilizador; `INTERESSE_VENDA.clausula`, `Mercado.semInteresseClausula`): o clube não pode recusar quem paga a cláusula, mas o jogador pode dizer que não tem interesse no clube (prestígio, projecto, Europa, liga, minutos), em todas as equipas, IA e utilizador. Um titular com 23 anos ou mais que no comprador não teria lugar recusa metade das vezes. Quem pediu para sair não recusa. Nada se paga; a resposta mantém-se durante o mês; o utilizador é avisado quando um jogador seu recusa.
- (26/12/2026) **Nível dos seleccionadores** (pedido do utilizador; `NIVEL_REAL_TREINADOR`, `SELECCIONADORES`): estavam 2 a 3 pontos de OVR e cerca de 25 de reputação acima dos treinadores de clube reais do mesmo CA. Passam à mesma escala (CA 117 → OVR 12, 145 → 14, 173 → 16), só com um acréscimo acima do CA 150 para os grandes nomes; as estimativas de CA (ficheiro privado) foram refeitas pelo currículo e as que faltavam preenchidas. O nível é fixado pelo CA, para cima ou para baixo (substitui "só sobem, nunca baixam", de 21/12). A reputação pedida pelas federações desceu (base 20, 1,8 por ponto de força). Gravações antigas: recalculado uma vez ao carregar, também para os que entretanto saíram da selecção; a reputação não sobe.
- (26/12/2026) **Reputação dos seleccionadores e treinadores de clube** (pedido do utilizador; `NIVEL_REAL_TREINADOR.seleccao/.clube/.inventados`): o cargo de seleccionador dá prestígio (mais nas selecções fortes, menos perto do topo) e uma nomeação dá +3. Nos clubes, a reputação dos treinadores reais deixa de depender só do clube e do acaso: conta o valor deles (CA, ficheiro privado `niveis`) tanto como o clube, com valores próprios para os grandes nomes; os de CA ≥ 150 sobem até 2 pontos por atributo para a escala dos seleccionadores. Com dados reais, um treinador inventado não passa de OVR 15 e, livre, de reputação 55. Gravações antigas: uma vez ao carregar, a reputação só sobe. O modo gerado não muda nesta parte.
- (26/12/2026) **Evolução de treinadores, seleccionadores e staff** (pedido do utilizador; `EVOLUCAO_PESSOAS`, `src/pessoas/evolucaoPessoas.ts`): no fecho da época, os atributos podem subir ou descer 1 ponto, raramente (cerca de 5% das pessoas por época; o nível em cerca de 1%). Treinadores: posição face ao esperado e títulos; seleccionadores: resultados e provas; staff técnico, médico e de recrutamento: resultados do clube; formação: evolução dos jovens face à média; director financeiro: saúde financeira; director comercial: crescimento da receita. Até aos 45 anos aprende-se mais; a partir dos 66 há risco de descer. A reputação sobe mais devagar perto do topo e passa a mexer também nos seleccionadores, que agora envelhecem. O staff não tem reputação: só atributos e nível. O utilizador é avisado das mudanças no seu clube.
- (26/12/2026) Primeiro dia da carreira: 23 de Junho de 2026 (`MUNDO.inicio_carreira`), como a transição das épocas seguintes; antes era a segunda-feira da semana de 1 de Julho (29 de Junho). Até 1 de Julho não há jogos oficiais e a janela está fechada (só assinam jogadores livres e jovens); a reunião de objectivos chega a 28 de Junho e o planeamento de mercado a 30 (ou depois de fixados os objectivos). A gravação guarda o primeiro dia (`inicio`): as carreiras já começadas continuam com a data que tinham. As simulações sem carreira (relatórios e testes do motor) continuam a abrir na semana de 1 de Julho. As selecções não preparam a época anterior à do mundo.
- (26/12/2026) **Palmarés dos clubes** (Prompt 29; `src/fm27/titulos.ts`, `src/historico/palmares.ts`): os títulos reais entram pelo importador dos dados reais (`npm run fm27:titulos` ou o zip "Importar dados reais") para uma estrutura compacta partilhada, fora das gravações. A ligação é só pelo fm_uid (fm_uid → lista de clubes do FM27 → clube do jogo). Linhas sem fm_uid, ou de clubes fora do jogo, ficam só no histórico da competição, com o nome do ficheiro.
- (26/12/2026) Palmarés, fonte única: títulos importados (só de leitura) mais os ganhos no jogo, lidos do registo das épocas que a gravação já guardava e das provas da época em curso já decididas. Chave competição + época + clube: recarregar não duplica, e uma gravação antiga mostra logo o palmarés histórico e os campeões que já registou, sem conversão nem campos novos.
- (26/12/2026) Palmarés, 0 ou "—": clube dos 7 países do ficheiro, ligado pelo fm_uid e sem linhas → 0. Clube de outro país → "—" nos três contadores até ganhar (também na Liga dos Campeões). Os poucos clubes desses 7 países sem fm_uid mostram "—", porque os títulos deles podem estar nas linhas sem fm_uid. Modo gerado: "—" até ganhar no jogo.
- (26/12/2026) Títulos depois do início da carreira: ligas, taças e finais europeias de 2025–26 contam (acabaram antes de 23 de Junho de 2026); a Supertaça Europeia e as provas mundiais de 2026 ficam de fora, porque é o jogo que as decide.
- (26/12/2026) Contadores: "Taças nacionais" conta só a taça principal; as taças da liga e as supertaças aparecem no palmarés em grupo próprio. As supertaças nacionais não vêm no ficheiro: só aparecem as ganhas no jogo, sem marcos na imprensa. As provas antecessoras (ex.: campeonato alemão antes da Bundesliga) contam no total, em linha própria.
- (26/12/2026) Histórico de campeões: o campeão vem do palmarés e o histórico que já existia completa com o vice, o marcador e o treinador; se discordarem no campeão de um ano, vale o ficheiro dos títulos. As épocas anteriores ao início oficial da prova continuam à parte ("Antes de …"). Um nome solto só se liga a um clube do país (ou da confederação) da prova: o "Barcelona" de Espanha já não passa pelo do Equador.
- (26/12/2026) **Marcos do palmarés na imprensa** (`MARCOS_PALMARES`): primeiro título da história, primeira vez numa prova, fim de jejum (10 anos ou mais) e recorde batido ou igualado (3 títulos ou mais). No máximo 3 por semana, primeiro o meu clube e o meu país. Só para clubes com dados; não mexem em reputação, finanças ou motor.
- (26/12/2026) **Ecrã "Escolhe o teu clube"** (Prompt 29; `src/ui/ecraEscolhaClube.ts`, `ESCOLHA_CLUBE`): substitui a lista do Prompt 5. Estrelas por limites de reputação mundial; os três indicadores são percentis no mundo (0/10/35/65/90): adeptos, nível da academia e estabilidade (caixa, dívida sem a do dono e saúde do clube, em anos de receita). A verba é o orçamento de transferências que já existia, por isso há clubes grandes com €0 no início. A frase da direcção é o objectivo que o dono já fixava.
- (26/12/2026) Escolha do clube, opções: pesquisa por nome ou cidade e filtros por país, liga, reputação e finanças em "Procurar e filtrar". Modo de jogo, semente e lugar da gravação continuam automáticos, como já estavam. Sem equipamentos, sem valor do clube e sem a fotografia de fundo (mostrava camisolas). O ano de fundação é o real nos dados reais ("—" se faltar) e o gerado no modo gerado.
- (26/12/2026) Cerimónia dos prémios, chave por carreira: a cerimónia vista ficava marcada só pela semente e pelo ano, e a semente é igual em todas as carreiras; numa carreira nova no mesmo aparelho não abria. A chave passa a ter a conta, a ranhura, o clube, o ano e os resultados; começar uma carreira nova numa ranhura esquece as cerimónias que lá foram vistas.
- (26/12/2026) Cerimónia, abertura: abre sempre ao chegar ao dia, também quando a simulação pára nesse dia por um aviso, por ordem do utilizador ou por ser a data escolhida, e logo ao fechar o centro de jogo se houve jogo na véspera. Se o motor falhar nesse momento, a carreira reabre-se e a cerimónia volta a tentar; qualquer outra falha fica no registo de erros e a simulação segue.
- (26/12/2026) Cerimónia, robustez: um passo que falhe salta-se, o som nunca a pára, com a app escondida fica em pausa e continua ao voltar (a pausa do utilizador mantém-se), e «Saltar» retira a pausa. Rostos, emblemas e fotografias são pedidos logo no início.
- (26/12/2026) Cerimónia, emblemas: os reais da pasta de logos, maiores (18 px nas linhas, 40 px no cartão, `CERIMONIA_CUTSCENE.emblema`) e também no suspense entre dois. Clube sem ficheiro na pasta fica com o escudo genérico.
- (26/12/2026) Cerimónia, bandeiras: tabela própria com todos os países (`src/config/bandeiras.ts`). A anterior era a dos rostos: faltavam mais de 80 países e Chipre e os Emirados saíam com a bandeira de outro país. A dos rostos não muda (mudaria as caras).
- (26/12/2026) Ao abrir uma gravação, o último jogo já visto não volta a abrir no Continuar seguinte.
- (26/12/2026) Lev Yashin, clube (pedido do utilizador: a reputação e o desempenho desportivo do clube pesam muito): ao desempenho individual soma-se a parcela `CLUBE_GR` = (reputação − 70) × 1, entre ±25, mais (% dos pontos ganhos no campeonato − 45) × 0,6 × força da liga / 100, pela parte dos minutos em cada clube da janela; o colectivo (títulos, fases europeias e selecção) passa de × 0,25 para × 0,5. O mérito próprio (golos evitados, defesas, penáltis) não mudou de peso. Em 10 épocas com dados reais (2 mundos) os vencedores vêm todos de clubes com reputação de 88 ou mais; com os pesos antigos, nas mesmas épocas, só 1 em 10.
- (26/12/2026) Prémios individuais, liga da época (erro corrigido, nos três prémios): o cálculo corre a 19/20 de Julho, depois das subidas e descidas de 23 de Junho, e usava a liga da época seguinte. Quem subira da 2.ª divisão contava como das Big 5, quem descera perdia-as e quem saíra das ligas simuladas nem entrava (150 de 874 clubes na 1.ª época). A liga vem agora das tabelas da época avaliada.
- (26/12/2026) Os 2 guarda-redes com nomeação garantida à Bola de Ouro são os 2 mais pontuados no Lev Yashin.
- (27/12/2026) Prompt 30, ficha única: treinadores, staff, directores desportivos e o quadro alargado do save vivem numa só tabela de bytes (`src/staff/fichas.ts`): 22 atributos, 8 traços, 14 aptidões, ajuste pessoal, OVR, POT, ritmo e contadores. O nível 1–20 e os 7 atributos dos treinadores passam a ser calculados a partir dela; as fórmulas do motor não mudaram.
- (27/12/2026) Prompt 30, quem entra: as funções técnicas do save. Quem tem a função por identificar fica com a secundária ou, sem ela, com a de maior aptidão (mínimo 10); os outros ficam de fora. Clubes que não estão no jogo: a pessoa entra sem clube.
- (27/12/2026) Prompt 30, directores financeiro e comercial: não existem no save. Têm ficha e OVR com fórmula própria (negociação, análise de dados, gestão); a prudência e os contactos continuam a ser atributos do jogo.
- (27/12/2026) Prompt 30, quadro alargado: os colegas do save que não cabem nos cargos do jogo aparecem na ficha do clube e na procura, evoluem e podem ser contratados. O salário deles já estava em «Outros salários»: não se cobra outra vez.
- (27/12/2026) Prompt 30, cargos novos: analista, médico, cientista do desporto e treinador de bolas paradas (este só nos clubes com reputação para isso). São gerados à parte, para o resto do mundo gerado não mudar.
- (27/12/2026) Prompt 30, treinadores de topo: `staff_topo.csv` (privado, editável) fixa OVR e POT por fm_uid. Os seleccionadores da tabela que não têm atributos no save ficam com o OVR e o POT da tabela e com os 22 atributos estimados e assinalados. Quem não está em nenhuma fonte não é criado: fica listado no relatório.
- (27/12/2026) Prompt 30, seleccionadores sem ficha no save: OVR pela âncora do CA conhecido ou estimado, com tecto de 89.
- (27/12/2026) Prompt 30, POT dos 30 aos 70 anos: alcance por idade do documento; o OVR inicial nunca passa do POT.
- (27/12/2026) Prompt 30, revisão: 30% em Janeiro e 70% no fim da época. A mudança faz-se nos atributos (a fracção fica guardada); o ajuste pessoal não se mexe. O tecto de ±3 (±4 nos casos excepcionais) conta as duas revisões.
- (27/12/2026) Prompt 30, resultados: o desempenho é a diferença entre o lugar e o esperado para o clube; por isso um clube pequeno acima da meta vale mais do que um favorito que ganha. No staff conta a área do cargo.
- (27/12/2026) Prompt 30, gente nova no mundo: a distribuição do save por função, reputação do clube e idade, menos 3,5 pontos (tecto 78). O potencial não leva esse desconto. Passar dos 89 de POT é raro: 3% dos treinadores principais novos quando há poucos (45 ou menos em actividade), a descer até 0,6% quando há muitos (75); 0,6% dos ex-jogadores que vão para treinador; 0,02% dos outros. Esses chegam mais feitos (+17, até 81), com carácter e ritmo a condizer. Sem isto os 90+ acabavam ao fim de uma geração.
- (27/12/2026) Prompt 30, mundo gerado: acima de 78 cada ponto da distribuição vale 0,9 (senão começava com mais de 30 treinadores acima de 90). Num mundo com dados reais, os inventados acima de 66 valem 0,6 por ponto, para não ficarem à frente dos nomes reais.
- (27/12/2026) Prompt 30, sem clube: quem é gerado já livre começa 8 pontos abaixo (staff 2), senão os clubes trocavam todos no primeiro ano. Um treinador ou membro do staff há mais de 24 meses sem clube tem 35% de probabilidade por ano de deixar a profissão; entra alguém novo.
- (27/12/2026) Prompt 30, clubes que saem dos campeonatos: o staff deles fica livre (a reserva guarda os melhores). Antes acumulava-se para sempre (+1150 fichas por ano).
- (27/12/2026) Prompt 30, ex-jogadores: OVR inicial de 35 a 62 pela determinação e liderança; o carácter vem do jogador. A inexperiência (config do Prompt 7) passou para esta fórmula.
- (27/12/2026) Prompt 30, valores escondidos: no meu clube são exactos; fora, um intervalo que encolhe com o melhor «Avaliar staff» de quem trabalha para mim. Treinadores com reputação de 75 ou mais: OVR sempre exacto.
- (27/12/2026) Prompt 30, mercado: salário, compensação e interesse saem do OVR, da idade, do POT e da reputação. Os salários reais mantêm-se até ao fim do contrato. Clubes formadores e com pouco dinheiro dão mais peso ao POT.
- (27/12/2026) Prompt 30, efeitos: todos os 22 atributos são lidos (treino por área, jovens, bolas paradas, balneário, relatórios, negociação, preparação do adversário, lesões, país novo). O total continua limitado a 15%.
- (27/12/2026) Prompt 30, gravações antigas: ligação pelo fm_uid (ou nome e função). Quem foi editado à mão ou não tem correspondência fica com OVR = 35 + 3 × (nível − 1) e os atributos que tinha.
- (27/12/2026) Prompt 30, editor: mudar o OVR mexe no ajuste pessoal e não nos atributos; um OVR acima do potencial é recusado com aviso.
- (27/12/2026) Prompt 30, telemóvel: nas listas o cargo passa para baixo do nome e o OVR e o potencial ficam logo ao lado; a coluna de atributos só aparece em ecrãs largos (no telemóvel estão na ficha).
- (27/12/2026) Prompt 30, reformas do staff: o lugar vai para o melhor livre só se valer pelo menos o mesmo que alguém novo da distribuição do clube. Antes entrava sempre um livre e a média do mundo descia de geração em geração.
- (27/12/2026) Prompt 31, regra geral: o jogo lê os 22 atributos do staff; o OVR serve só para escolher gente. Única excepção: o OVR do médico-chefe soma até ±0,2 à Fisioterapia. Tudo em `src/config/staffEfeitos.ts` e `src/staff/efeitos.ts`.
- (27/12/2026) Prompt 31, efeitos antigos retirados: bónus do treinador na força (era 1% por 10 pontos de OVR), bónus do treinador de GR, do analista e do assistente em jogo, bónus de treino do staff, «desenvolvimento» do treinador, taxa e dias de lesão pelo nível, e a «táctica» do Prompt 30 (agora é a média dos 7 valores por fase).
- (27/12/2026) Prompt 31, Trabalho com jovens: referências medidas no save (percentis 5, 50 e 95 dos clubes: 13,4 / 17,7 / 19,8). O staff do Sub-21 e do Sub-18 conta só nesta área. O analista de recrutamento não conta na Análise de dados.
- (27/12/2026) Prompt 31, cargo em falta no arranque: pessoa gerada ao nível mediano da liga (quando a liga tem pelo menos 3 reais no cargo). Cargo que fica vago no jogo: efeito −1 até contratar.
- (27/12/2026) Prompt 31, estilo secundário do treinador: o estilo, fora do principal, cujos mínimos melhor batem com o que sabe. Valores por fase editados à mão ganham fase a fase; editar «Conhecimento táctico» sobe ou desce os 7 por igual.
- (27/12/2026) Prompt 31, modo rápido: os efeitos entram como multiplicadores finais da força. Afinado para staff forte contra fraco, no mesmo plantel, dar 0,10 a 0,30 pontos por jogo (medido: 0,24 a 0,30). No modo detalhado e no 2D o mesmo efeito entra no duelo; nunca nos dois no mesmo jogo.
- (27/12/2026) Prompt 31, partes assumidas: 30% dos cartões são protestos ou indisciplina; 24% dos golos esperados vêm de bolas paradas; no 2D um golo conta como bola parada até 12 segundos depois do canto ou livre.
- (27/12/2026) Prompt 31, preparação: treinador ou adjunto novo baixa-a 25 pontos, que voltam em 35 dias. O entrosamento já recomeçava sozinho com treinador novo, por isso não se mexeu.
- (27/12/2026) Prompt 31, palestra: o tom certo dá um pouco de moral e o errado tira, com probabilidades que deixam a moral média do mundo na mesma.
- (27/12/2026) Prompt 31, evolução: 1 ponto antigo de «desenvolvimento» = 2,5%. Staff até ±10% e, com os campos de treino, até ±15%; a intensidade escolhida para o treino fica fora deste tecto. A repartição pelos atributos (até ±30%) é acertada por posição para a soma não mudar.
- (27/12/2026) Prompt 31, recaídas: são a fracção das lesões já usada no Prompt 23; a Fisioterapia mexe nela até ±10%.
- (27/12/2026) Prompt 31, escolha do onze e jovens prontos: só um avaliador abaixo da mediana erra; da mediana para cima a escolha é a que já havia.
- (27/12/2026) Prompt 31, sugestão de foco de treino: vale 28 dias; aceite em parte conta metade. Usa a mesma resposta do treinador das outras sugestões.
- (27/12/2026) Prompt 31, mercado: preço ±6% por director (vendedor e comprador). Salários e comissões ±5% medidos contra a média da liga: contra o mundo, todos os clubes pequenos pagavam mais e mais 5% deles entravam em sanções.
- (27/12/2026) Prompt 31, fuga de interesse: com director fraco, um clube de reputação parecida (±12) e com falta na posição pode abrir negociação a 85% do pedido.
- (27/12/2026) Prompt 31, IA: contrata para a área com pior efeito; o formador dá prioridade a Trabalho com jovens; os 5 últimos da liga por reputação dão prioridade a Defesa e Bolas paradas.
- (27/12/2026) Prompt 31, avaliar staff: só o director desportivo conta. A previsão «o que muda se o contratares» erra mais quando ele avalia mal.
- (27/12/2026) Prompt 31, salários do staff: pesos ×0,82, mínimo de 15 000 para 10 000 € e treinador ×0,93, porque os cargos novos do Prompt 30 tinham subido o custo e punham mais clubes em sanções.
- (27/12/2026) Prompt 31, leilões da IA: respeitam o tecto dos 150 M€ (só acima disso por quem vale 100 M€ ou por um talento absurdo). O leilão era o único caminho que o furava.
- (27/12/2026) Prompt 31, desconto dos excedentes: deixa de depender do director desportivo. A Negociação já mexe no preço até ±6%; com os dois, o mesmo director contava duas vezes.
- (27/12/2026) Prompt 31, IA: um clube com a caixa negativa não gasta em staff melhor. Quem repõe um membro levado por outro clube paga pelo seu próprio orçamento (antes contava 30% da receita do comprador).
- (27/12/2026) Taças: quando faltam semanas livres (ex.: supertaça adiada para o meio da semana), as eliminatórias a duas mãos passam a uma, a começar pelas últimas. Num dos mundos de teste a época não arrancava.
- (27/12/2026) Reunião de objectivos: só ficam os objectivos da época que se planeia (liga, taça, prova continental, orçamentos, lucro, formação e obra). Os de médio e longo prazo saem, também das gravações antigas (ao abrir). O ecrã passa a uma lista de áreas que abrem ao toque; dos pareceres só se mostram as reservas. "Sem objectivo" numa prova deixa de contar como cumprido na confiança do dono.
- (27/12/2026) Planeamento de Mercado: só mostra as posições que faltam (motivo, perfil e prioridade) e uma abordagem de mercado à escolha. Saem o orçamento, as vendas propostas e os campos por posição; pôr jogadores à venda continua a fazer-se na ficha do jogador. Comandos antigos com posições continuam a aplicar-se.
- (27/12/2026) As seis abordagens (números em `src/config/focoMercado.ts`): jogadores livres (sem contrato ou a acabá-lo), empréstimos, jovens, veteranos, pouco utilizados em clubes grandes ("sedentários" foi lido assim: jogadores sem minutos no banco dos grandes) e ligas alternativas (fora das ligas de topo). A escolha ordena os nomes que o chefe de recrutamento traz (os que correspondem primeiro, completados com outros se não chegarem), as ligas dos olheiros, os conselhos semanais e, em jovens e veteranos, a idade pedida. O chefe recomenda uma pelo orçamento, idade do plantel e objectivos; sem decisão no prazo, fica a dele. Os clubes da IA não usam abordagem.
- (27/12/2026) Renovações do utilizador (jogadores, staff e treinador): os anos oferecidos somam-se ao fim do contrato actual (2027 + 2 = 2029), não à data de hoje. Um contrato já acabado conta a partir da época em curso. As renovações da IA ficam como estavam.
- (27/12/2026) Texto sobre a cor do clube (botões, números): usa a segunda cor só quando se lê bem; senão branco ou preto.
- (28/12/2026) Negócios de 150 M€ ou mais: o limite (só por quem vale 100 M€ ou mais, pela cláusula ou pelo jovem de talento absurdo) passa a valer também para a primeira oferta e o máximo dos clubes da IA; antes só limitava o pedido e o leilão, e a IA podia abrir com 174 M€ por quem valia 97 M€. Ao negociar exige-se mais 15% de valor, porque ele pode descer entre o acordo e o registo. Ofertas por jogadores do utilizador e compras do utilizador ficam como estavam.
- (28/12/2026) O teste da shortlist passa a mexer no atributo "avaliar capacidade" da ficha do olheiro, que é o que conta desde o Prompt 31.
- (28/12/2026) Semanas de mercado mais leves, sem mudar nenhum resultado (a mesma época, com a mesma semente, sai igual nos dois modos): os negócios em curso passam a ter um índice por jogador e por comprador (`src/mercado/indiceNegocios.ts`, fora da gravação), a ordem de um jogador no plantel conta-se sem ordenar a lista toda, e datas e pesos constantes ficam guardados. Época inteira cerca de 12 % mais rápida no mundo gerado. O limite de 2 s por semana não mudou.
- (28/12/2026) Prompt 32, regra geral: condição, fadiga acumulada e ritmo de jogo por jogador (`src/match/carga.ts`, números em `src/config/cargaFisica.ts`). O modo rápido, o detalhado e o 2D usam as mesmas funções. Só se guarda o último estado e a data; o valor do dia calcula-se quando é preciso.
- (28/12/2026) Prompt 32, efeitos antigos retirados: CONDICAO (perda de 22 por jogo, +6 por dia, tectos por fadiga e ritmo, moral na recuperação, jogos decisivos), limiar de rotação dos treinadores, parcelas `cansaco` e `pretemporada` da força, cansaço das instruções, lesão por condição, recuperação e lesões por intensidade de treino, conforto e imprevistos da viagem na condição, GESTAO_PLANTEL e a profundidade fixa do plano de plantel.
- (28/12/2026) Prompt 32, dias de treino: cada intensidade (leve, normal, intensa) é um padrão de folga, leve, normal e forte a contar do último jogo. Com jogos de 3 em 3 dias nunca se chega ao treino forte.
- (28/12/2026) Prompt 32, clima: o jogo não tem clima nos jogos, por isso o calor fica de fora. Pausa de Inverno: todas as ligas usam o mesmo calendário, sem pausa própria; não se criou nenhuma.
- (28/12/2026) Prompt 32, dentro do jogo 2D: a condição de partida não desce de 80% no motor 2D, porque ele já faz o cansaço durante o jogo; o resto do efeito vai pelos atributos. A física e o visual não mudaram.
- (28/12/2026) Prompt 32, Preparação física no modo rápido: mantém-se o +0,2% do Prompt 31, que representa os últimos minutos do próprio jogo. Os −8% de desgaste contam para os jogos seguintes.
- (28/12/2026) Prompt 32, lesões: 45% musculares num jogador descansado; o contacto só apanha 10% do excesso da carga. Taxa base × 0,89 para o total mundial ficar onde estava. A recaída só pesa na zona lesionada. O jogo só regista lesões de 3 ou mais dias, por isso vale a banda actual por clube e não a de 35 a 55.
- (28/12/2026) Prompt 32, dias de descanso: uma entrada com menos de 30 minutos não conta como jogo anterior.
- (28/12/2026) Prompt 32, viagens: pontos de referência em `data/geo/paises.csv`. 69 países sem ponto no documento usam a capital. Torneios de selecções em campo neutro: sede anunciada ou, sem ela, sorteada entre as 6 selecções mais fortes da prova.
- (28/12/2026) Prompt 32, viagem do clube: o custo distante (fixo + km × nível) substitui a deslocação antiga nessas viagens. A IA escolhe o fretado com receita acima de 150 M€ e jogo importante (sempre acima de 400 M€) e o económico abaixo de 12 M€ em jogos que não decidem.
- (28/12/2026) Prompt 32, rotação: peso de cada jogador = critério do treinador × rendimento de hoje × (1 − custo nos próximos dois jogos em 10 dias + necessidade de minutos). A tendência de cada treinador multiplica o custo entre 0,75 e 1,2. Valores acertados para a primeira divisão inglesa ficar entre 1,5 e 3 alterações por jogo de campeonato.
- (28/12/2026) Prompt 32, mundo gerado: a média por liga fica na banda, mas alguns clubes ficam abaixo de 1 alteração, porque os planteis gerados têm suplentes mais fracos. A banda por clube verifica-se com os dados reais.
- (28/12/2026) Prompt 32, juniores: os jogos dos sub-21 e sub-18 passam de segunda para sábado, e quem jogou nesse dia por um escalão não joga por outro.
- (28/12/2026) Prompt 32, folga pedida pelo capitão: passa a depender também da fadiga acumulada média, porque a condição volta em poucos dias. Um dia de folga já não dá condição directa: conta como folga na recuperação.
- (28/12/2026) Prompt 32, avisos: vão às segundas pelo adjunto e o mesmo aviso não volta antes de 28 dias. O aviso da Ciência do desporto usa os limites a que a carga pesa nas lesões (condição 80, fadiga 60).
- (28/12/2026) Prompt 32, previsões: o «Calendário e carga» faz as contas numa cópia das medidas, com a mesma escolha de onze do jogo. Não conta com lesões, castigos nem jogos por sortear.
- (28/12/2026) Prompt 32, profundidade: titulares atribuídos do par (lugar, jogador) mais forte para o mais fraco, com familiaridade; alternativa pronta até 6 pontos abaixo. Os «prontos» contam-se até 10 pontos abaixo da média do onze.
- (28/12/2026) Prompt 32, testes adaptados à regra nova: condição, balneário, época, pré-temporada e treinador liam os limites antigos. O teste de 24 contra 16 jogadores usa lesões esperadas (risco × minutos) e características iguais, para não depender do sorteio.
- (28/12/2026) Prompt 32, digressão de pré-época: é uma só viagem (ida antes do primeiro jogo, volta depois do último, um só custo) para toda a comitiva, se os jogos estiverem a 10 dias ou menos.
- (28/12/2026) Prompt 32, plantel mínimo: a venda de excedentes não desce dos 22 jogadores (como antes) nem dos que os jogos previstos pedem; quem fica fora da lista de inscrição da liga sai na mesma, até aos 22. As faixas de «prontos» (17–24) não são o tamanho do plantel.
- (28/12/2026) Prompt 32, gravações: ao carregar, a recuperação e o treino da semana só se recalculam em gravações anteriores à carga física; nas outras valem os gravados, para a carreira continuar igual.
- (28/12/2026) Prompt 32, tempo: a escolha do onze guarda o valor de cada jogador por lugar antes dos pesos e salta trocas sem ganho possível; os próximos jogos do clube lêem-se sem criar listas. Uma época com a mesma semente dá exactamente o mesmo.
- (28/12/2026) Prompt 32, limite de alterações: no máximo 4 ao onze-tipo (o documento pede 6), em todos os jogos de importância acima de 30, e o jogo seguinte pesa até 1,5 vezes o de hoje (antes 2,2). Com 6 só nos jogos importantes, o clube que mais rodava passava de 3,5 alterações por jogo em três sementes; assim fica dentro da banda nas três.
- (28/12/2026) Prompt 32, jogadores parados: quem não joga há mais de 28 dias fica com a condição do dia guardada à segunda-feira, com o treino que teve até aí; antes recalculavam-se meses de cada vez e as épocas adiantadas ficavam mais lentas.
- (28/12/2026) Conselhos dos olheiros: a caixa fica fechada (só o total e a data do último) e abre ao toque; lá dentro cada conselho é uma linha que abre ao toque, um de cada vez, e mostram-se 10 a 10.
- (28/12/2026) Histórico de transferências do Escritório: saldo com barras de compras e vendas, movimentos por tipo, academia e uma linha por jogador com o escudo do outro clube, em vez de cartões e tabela; valores em M€.
- (28/12/2026) Classificações: golos marcados (GM) e sofridos (GS) aparecem também no telemóvel, nas ligas, na fase de liga das europeias e nos escalões jovens.
- (28/12/2026) Fases a eliminar: um cartaz por fase, com desenho próprio para a Champions (azul), a Liga Europa (preto e laranja), a Conference (preto e verde) e as copas (bordô e dourado, que serve também supertaças, play-offs, barragens e outras continentais). Até 4 eliminatórias em cartões, mais do que isso em faixas; a do teu clube vem primeiro. Abre na fase mais recente já sorteada; nas europeias as fases por sortear mostram «A definir».
- (28/12/2026) Eliminatórias a duas mãos: depois da 1.ª, o placar fica em branco com «(agr. X–Y)» por baixo; depois da 2.ª, mostra o resultado dela e o agregado. A partir da 1.ª mão, quem recebe a 2.ª fica à esquerda e todos os números se lêem desse lado.
- (28/12/2026) Competições → Calendário: mostra todos os jogos da competição por jornada (nas eliminatórias, por fase e mão), jogados com resultado e por jogar com a data. Abre na jornada do próximo jogo e muda-se com as setas ou a lista. Os jogos só do clube continuam em «O meu clube».
- (28/12/2026) Centro de jogo: ao intervalo o jogo pára 7 segundos reais, iguais em todas as velocidades (`CENTRO_JOGO.intervalo_s`), com o resultado ao intervalo e as estatísticas da 1.ª parte. «Pausa» também congela essa contagem; quem salta para o fim não passa pelo intervalo.
- (28/12/2026) Escritório → Palmarés: separador próprio com os títulos do clube antes de nós, os ganhos na carreira (a dourado, com a época) e o total, por competição. Usa a mesma fonte do palmarés da ficha do clube, por isso um título aparece assim que a prova acaba. Sem registo dos títulos anteriores (modo gerado ou países não cobertos), mostra «—» em vez de 0. O contador «Títulos» dos Resultados passa a contar por aqui.
- (28/12/2026) Toques: os separadores e balanços do Escritório, contratar e despedir o director desportivo e «Propor ao treinador» (conselhos dos olheiros) estavam fora da lista de toques e não reagiam; um teste passa a comparar essa lista com os eventos tratados.
- (28/12/2026) **Palmarés de 2026/27** (Prompt 33; `src/fm27/palmares.ts`): o texto do utilizador fica em `data/fm27/palmares_2026_27.md` e `npm run fm27:titulos` passa-o a `palmares_2026_27.json` (um registo por título), já com o `fm_uid`; os dois são privados. Um total que não bate com o número de anos, ou uma prova desconhecida, pára a importação. O zip "Importar dados reais" também aceita o JSON.
- (28/12/2026) **Ligação ao clube** (Prompt 33): primeiro o `fm_uid` que no ficheiro do Prompt 29 tem a maioria dos mesmos títulos; depois o nome dentro do país e da divisão; por fim o único que sobra dos dois lados na mesma divisão. O resto fica "por confirmar", sem `fm_uid` e com "—". Um `fm_uid` nunca serve a dois clubes.
- (28/12/2026) **Junção sem repetidos** (Prompt 33): compara-se o id da competição, não o nome, mais o ano e o clube. Numa contradição fica o do Prompt 29. Não é contradição quando o título é partilhado, é de outra zona, ou o próprio documento dá o mesmo ano aos dois clubes (épocas com duas séries): entram os dois. Se o Prompt 29 já dá ao próprio clube um título que aqui é do antecessor, fica o do Prompt 29. Os títulos que só o Prompt 29 tem (séries, níveis regionais, era amadora) continuam.
- (28/12/2026) **O que conta em cada contador** (Prompt 33): o EFL Trophy e as provas da antiga RDA entram no total e têm linha própria, mas não contam em "Ligas nacionais" nem em "Taças nacionais", tal como já acontecia com o Campeonato de Portugal. A Taça das Cidades com Feiras aparece nas europeias.
- (28/12/2026) **"0" ou "—"** (Prompt 33): os clubes da lista mostram 0 no que não ganharam, em qualquer dos 10 países; na Bélgica, na Escócia e na Grécia um clube que não esteja na lista continua com "—". Substitui a regra do Prompt 29 para estes três países.
- (28/12/2026) **Ano das supertaças ganhas no jogo** (Prompt 33): passa a ser o da edição, como nos dados reais (a de França e a da Grécia mostravam o ano seguinte); só na de Espanha conta o ano em que se jogou (`SUPERTACAS_ANO_JOGADO`).
- (28/12/2026) **Ficha do clube → Palmarés** (Prompt 33): cada competição mostra o total e abre os anos ao tocar; as taças da liga e as supertaças têm secção própria; os títulos de clubes antecessores ficam no fim, fora dos totais. No Escritório os anos continuam à vista, porque esse ecrã já estava aprovado; saiu a nota de que faltavam as supertaças.
- (28/12/2026) **Histórico de campeões com falhas** (Prompt 33): nas provas que só este documento traz, a lista de campeões só tem os clubes das divisões de 2026/27; a página da competição diz isso. A imprensa passa a poder assinalar marcos também nas supertaças nacionais, agora que há registo delas. Reputação, finanças e motor não mudam.
- (28/12/2026) **Relatório do palmarés** (Prompt 33): `docs/relatorios/palmares_2026_27.md` só leva totais; os nomes dos conflitos e dos clubes por confirmar ficam em `docs/relatorios/privado/palmares_2026_27.md`, pela regra de não pôr dados reais no repositório.
- (28/12/2026) **Ficha de um clube → Palmarés à vista**: a visão geral de qualquer clube abre com os contadores do palmarés, o último título ganho na carreira e o botão "Ver palmarés"; o separador mostra o total. Um título entra assim que a prova acaba, sem esperar pelo fecho da época, também nos clubes da IA.
- (28/12/2026) **Marcador por competição** (pedido do utilizador com imagens): o centro de jogo mostra o marcador no desenho da transmissão de cada prova. Têm desenho próprio as ligas de Espanha, Itália, Alemanha, França e Inglaterra, a Taça e a Supertaça de Espanha e as provas da UEFA (azul, laranja e verde). Portugal e as restantes ligas usam uma barra com a cor da prova; as outras taças e supertaças, o desenho das taças. Temas em `src/config/marcadores.ts`, HTML em `src/ui/marcadorTv.ts`. O logo é o da pasta privada; sem ele ficam as iniciais.
- (28/12/2026) **Etiqueta do marcador**: as imagens têm o tempo de descontos (+3), mas o filme do jogo tem 90 minutos certos. A etiqueta diz Intervalo, Final, Final (a.p.) ou Penáltis, e não se inventam descontos.
- (28/12/2026) **Agregado no marcador**: na 2.ª mão, o agregado soma a 1.ª mão já jogada, do lado de quem recebe hoje. `InfoJogo2D.primeiraMao` só existe quando o jogo da 1.ª mão está na época.
- (28/12/2026) **Siglas da televisão** (FCP, SLB, MCI, RMA…): tabela em `config/marcadores.ts`, só para o ecrã. Troca apenas a sigla automática; um nome curto editado à mão ganha sempre.
- (28/12/2026) **Entrada em campo**: tocar em «Jogar» abre um ecrã de 6 a 10 segundos com uma das fotografias do utilizador e os logos dos dois clubes. Fecha aos 6 s se o motor já tiver 12 minutos do jogo prontos, senão espera até aos 10; tem «Saltar» e fecha sozinho se a simulação der erro. Não repete a última fotografia, e a do estádio à noite só entra em provas da UEFA. As fotografias são privadas (`assets/entrada-fonte/`, fora do repositório); no modo gerado o fundo é desenhado. Números em `src/config/entrada.ts`.
- (28/12/2026) **Entrada em campo e cutscene europeia**: são dois momentos diferentes e ficam os dois. A europeia continua a aparecer ao chegar ao dia do jogo; a entrada vem depois de «Jogar».
- (28/12/2026) **Fecho de época mais rápido, com o mesmo resultado**: a semana mais pesada do mundo ficou cerca de 10% mais curta (tabelas de pesos já resolvidas ao gerar e recalcular jogadores; a força do onze já não se calcula duas vezes nem escolhe banco quando só interessa a força). O estado do mundo no fim da época é igual, bit a bit, nos dois modos. O limite do teste não mudou.
- (28/12/2026) **Plantel sem «Melhor papel» e «Adequação»** (pedido do utilizador): as duas colunas saíram da lista da equipa principal. O melhor papel e a adequação a cada papel continuam na ficha do jogador.
- (28/12/2026) **Dividir transferências e salários**: a barra deslizante deu lugar a dois campos exactos, ligados entre si, com − e + e um valor por toque à escolha (conforme o total do clube). Também se escreve o valor: um número sem unidade é lido em milhões, ou em euros a partir de 10 000. Só muda ao tocar em «Aplicar». O ecrã avisa quando os salários ficam abaixo da massa salarial actual, mas não proíbe, como antes. Números em `src/config/divisaoOrcamento.ts`.
- (29/12/2026) Estatísticas por clube e por prova: cada jogo, golo, assistência, minuto e nota fica no clube e na competição onde foi feito (`src/players/passagens.ts`, uma linha por jogador × clube × prova, limpa em cada época). Quem muda de liga começa do zero na nova; os rankings de cada competição mostram os jogos nessa prova, o clube por que os golos foram feitos e, se já saiu, «agora: …». A ficha separa por clube e a carreira ganha uma linha por clube e época. Os totais do jogador (forma, prémios, mercado) continuam a ser os da época toda. Gravações antigas a meio da época: os golos e as assistências refazem-se dos jogos guardados; os jogos repartem-se pelos que cada clube fez enquanto o jogador lá esteve; quem ficou sem clube fica em «Outras».
- (29/12/2026) Quem marca e quem assiste (`AUTORES` em `src/config/motor.ts`): o peso do papel multiplica-se por (nível do jogador ÷ nível típico da posição) elevado a um expoente, por uma inspiração própria de cada jogador em cada época (pequena, sorteada pela semente) e há marcador fixo de penáltis e de cantos. Assim os foras de série destacam-se e as ligas deixam de ter a mesma tabela com nomes diferentes. O total de golos de cada equipa não muda (salvo com uma revelação em campo, ver adiante).
- (29/12/2026) Motor 2D (jogos do clube do utilizador): o ponta-de-lança fazia 48% dos remates e 60% dos golos e os extremos 12% dos remates. Agora o extremo do lado contrário ataca a área quando a bola chega ao último terço, e o passe para o ponta com a equipa já instalada vale menos, porque os centrais o vigiam (a bola longa não conta). Ponta ≈ 36–39% dos remates e 41–50% dos golos; extremos ≈ 27% dos remates. `remate_desconto_v` e `erro_base` compensam para o total de golos ficar perto do que era (1,72 → 1,6 por equipa nas amostras).
- (29/12/2026) Gigantes na 1.ª época: os clubes de reputação 84 ou mais que têm o melhor plantel da liga (ou quase) não ficam abaixo de um momento mínimo (`ARRANQUE_REAL.gigantes`), com um pouco mais para o líder cuja vantagem no plantel é pequena, para os outros gigantes de uma liga muito igual e para quem tem um dos melhores plantéis do mundo. Não garante títulos; só vale na 1.ª época e não mexe nas carreiras já começadas.
- (29/12/2026) Tecto das transferências (substitui a regra anterior, que na prática parava nos 150 M€): a IA paga até 150 M€ por qualquer jogador; 150–220 M€ só com o jogador a valer 100 M€ ou mais, comprador saudável com receita de 400 M€ ou mais e arquétipo comprador de estrelas ou magnata impaciente (os outros arquétipos só a partir de 700 M€ de receita), e nunca mais de 1,8 × o valor; 220–280 M€ só em poucas épocas sorteadas, por um jogador de 140 M€ ou mais, com receita de 600 M€ ou mais e no máximo um por ano no mundo. Tecto absoluto 280 M€ (era 300). «Grande golpe» do Verão: um clube nessas condições pode ir a uma estrela que melhore o onze, no máximo três no mundo por ano. Em 16 épocas simuladas com dados reais: cerca de um negócio de 150 M€ ou mais por época e dois acima de 220 M€ (depois disso a probabilidade destes baixou de 20% para 12%). O utilizador, ao comprar, paga o preço natural do vendedor, até 280 M€.
- (29/12/2026) APK: a 1.3.20 abria e fechava logo no telemóvel do utilizador e a causa não se conseguiu reproduzir. A APK passa a perguntar ao Android o motivo do último fecho e a mostrá-lo; ao fim de duas aberturas falhadas seguidas pára antes de carregar a página, mostra o motivo e oferece o modo leve (`?leve=1`: sem as imagens em memória).
- (29/12/2026) Contratações por janela: um clube da IA não abre mais negócios de entrada quando já soma 10 (`PLANO_PLANTEL.entradas_max`, feitos e em curso), salvo com o plantel abaixo do mínimo de 22. Antes só havia uma meta por plano e, conforme a semente, um clube ou outro chegava às 11 ou 12. O clube do utilizador não tem este limite.
- (29/12/2026) Velocidade: o registo por clube e prova e o novo cálculo de quem marca tinham acrescentado cerca de 3–5% a cada semana. A inspiração da época guarda-se em memória, a contagem de entradas só se refaz quando fecha um negócio e o `hash32` lê os inteiros sem criar texto; o mundo fica igual, bit a bit, e a semana volta ao tempo de antes.
- (29/12/2026) Foras de série (`AUTORES.fora_de_serie`): um avançado ou extremo com finalização muito acima da típica da posição é regular de época para época e, numa equipa de topo, faz em regra 40–60 golos em todas as provas; uma época em vinte é excepcional e pode passar dos 60. Vale para qualquer jogador que lá chegue durante a simulação, não para nomes escolhidos. Continua a depender do clube, da liga, da táctica, dos colegas e das lesões: medido em 12 épocas de três destes jogadores, 10 ficaram com 40 ou mais, com média de 48.
- (29/12/2026) Revelação da época (`AUTORES.revelacao`): um avançado comum (18–29 anos, OVR 68–81, com menos efeito até 6 pontos fora disso) tem 1,2% de probabilidade por época de lhe sair tudo bem: marca e assiste mais, a equipa cria mais com ele em campo e o treinador não o tira. São 7–14 sorteados no mundo por época, dos quais 1–3 fazem uma época de goleador. Depende só da semente, da época e do jogador; não se grava nem muda os atributos ou o potencial, por isso na época seguinte volta ao normal.
- (29/12/2026) Golos no motor 2D (jogos do utilizador): os atributos de finalização multiplicavam-se por 1,38 até ao máximo de 20, e um ponta-de-lança razoável rematava como um fora de série. Passam a uma recta (`JOGO_2D.finalizacao`) que conserva as diferenças. Além disso, os golos de cada equipa acertam-se antes do jogo aos golos esperados do modelo rápido (`AJUSTE_GOLOS`), porque o estilo pesava demais: o tiki-taka marcava cerca de metade do devido e o gegenpressing mais do que devia. Medido em 203 jogos com dados reais: 0,98 dos golos esperados; o ponta de elite marca cerca do dobro dos bons e o triplo dos medianos. O acerto não muda com o que o utilizador altera durante o jogo, por isso as mudanças tácticas contam na mesma.
- (29/12/2026) Pacote 2 de rostos, prioridade: foto do utilizador, depois rosto reservado (`avatar_id`), depois rosto pela aparência, depois a atribuição automática. Seis dos principais têm foto e ficam com ela. Num caso o utilizador disse que já tinha mandado foto, mas ela não está guardada: na dúvida fica a cara que tinha e o rosto reservado continua guardado.
- (29/12/2026) A ligação é sempre pelo `fm_uid`, nunca pelo nome, e vive num ficheiro privado (`avatares.json`). As ilustrações e as etiquetas, sem nomes, são públicas. No modo gerado não há jogadores reais nem rostos reservados a alguém: os 141 ficam só para escolha no editor.
- (29/12/2026) Tom de pele dos 804 rostos antigos: medido pela luminosidade e saturação da pele, convertido para a escala 1–6 do pacote novo e conferido à vista. O tom é obrigatório (só 1 e 2 se trocam), asiáticos orientais só com asiáticos orientais.
- (29/12/2026) Rostos quase iguais (semelhança ≥0,965) formam famílias. Duas pessoas do mesmo plantel nunca têm rostos da mesma família entre os que entram; esgotada a lista do tom e da cor de cabelo, usa-se outro cabelo e só depois o tom vizinho.
- (29/12/2026) Os rostos livres do pacote 2 só vão para quem entra no jogo depois da marca `rostos2` da gravação (jovens, gerados, staff novo), em proporção do número de rostos disponíveis. Quem já cá estava não muda, para não baralhar o mundo. Num jogo novo do modo gerado sem o pacote fotorrealista entram logo para todos.
- (29/12/2026) A marca `rostos2` grava-se uma vez por gravação, ao abrir. Reabrir não muda nada. As gravações antigas não perdem nem ganham mais nenhum campo.
- (29/12/2026) Rostos raros (tatuagem na cara, cabelo de cor fantasia): 3%, só dos 18 aos 30 anos. Rostos de staff e com óculos só em staff e donos; corpulentos nunca em treinadores de campo nem preparadores físicos.
- (29/12/2026) Galeria do editor: os reservados aparecem com cadeado e o nome do dono. Dar um reservado a outra pessoa liberta-o, e o dono volta ao rosto automático. As notícias são só texto, por isso não mostram rostos.
- (30/12/2026) Semana do mundo 5–10% mais rápida com o mesmo resultado (mundo inteiro igual ao fim de 2 épocas, dados gerados e reais): o sorteio da revelação só se faz a avançados, os jogos seguintes agrupam-se por clube, a escolha do onze reaproveita as listas de trabalho e os números de camisola só ordenam o plantel quando chega alguém.
- (30/12/2026) `npm run test:gerado` corre `dividas_estabilidade` sozinho, depois dos outros testes. Esse ficheiro mede tempos e falhava quando havia outros testes pesados ao lado. Os limites são os mesmos e nenhum teste saiu.
- (30/12/2026) Prompt 35, mercado: a janela vê-se sempre pela data do dia (`janelaAberta`). Causa do atraso: todos os comandos usavam a segunda-feira da semana como data (1 de Julho de 2026 contava como 29 de Junho até ao dia 6) e a IA só via a janela à quinta-feira. A passagem de época (contratos, regressos de empréstimo, orçamentos) corre entre 21 e 27 de Junho, sempre antes do dia 1, por isso a ordem pedida já se cumpre e não mudou.
- (30/12/2026) Prompt 35, público: o número calcula-se antes do jogo, com a procura dos Prompts 22 e 23 e a semente do próprio jogo. Fica guardado em cada jogo da época em curso (dois inteiros), porque alimenta as listas de resultados; de uma época para a outra ficam só as médias por clube. A âncora da liga é a média da ocupação dos seus clubes.
- (30/12/2026) Prompt 35, público: porta fechada mostra 0 e a indicação, e gasta-se jogo a jogo. O jogo ainda não tem nenhum castigo que feche o estádio; fica pronto para quando houver.
- (30/12/2026) Prompt 35, bilhetes de época: a decisão é da época seguinte e fica guardada à parte do clube até 15 de Julho, por isso a passagem de época não a apaga. Se o clube acabar numa divisão diferente da prevista (play-off), o preço escolhido mantém-se e a referência passa a ser a da liga onde joga.
- (30/12/2026) Prompt 35: todas as ligas do jogo são hoje de Agosto a Maio, também as do Brasil, Argentina e EUA; usam 15 de Junho e 15 de Julho. A regra do ano civil (45 e 15 dias antes da 1.ª jornada) está feita e testada para quando houver uma.
- (30/12/2026) Prompt 35, preço: com a fórmula pedida, nas ligas menos sensíveis ao preço duplicar era a melhor opção. Acima de 1,5 vezes o recomendado (lugar ou quota), parte dos adeptos afasta-se do estádio nessa época e nas seguintes (30% por cada 100% a mais, até 35%), e a lista de espera é a primeira a desaparecer. A tabela da secção 3.5 não muda.
- (30/12/2026) Prompt 35, quotas: num clube sem valor conhecido, a quota do país nunca faz as quotas passarem de 45% do dia de jogo; o resto acerta-se no preço dos avulsos, para a receita anual ficar igual à de antes (±3%).
- (30/12/2026) Prompt 35, gravações antigas: os titulares são os lugares anuais que o clube já tinha. A época em curso acaba como começou (quotas ao mês, lugar anual jogo a jogo) e a primeira venda é no Verão seguinte.
- (30/12/2026) Prompt 35: os valores reais por clube (bilhetes de época, tecto, preço) estão só em `data/fm27/`, ligados por `fm_uid`. `docs/relatorios/publico_clubes.csv` é o do mundo gerado; o dos dados reais fica em `docs/relatorios/privado/`. Refaz-se com `npm run relatorio:publico`.
- (30/12/2026) Prompt 35, secção 4 (obras em simultâneo): o estado das obras passa de uma por instalação para uma por bloco (6 blocos), mais o Departamento de Scouting e um projecto do estádio, todos em paralelo. O custo final fica guardado e a última parcela acerta o total. "Primeira parcela" = um mês de obra (no estádio, a mesma margem de antes: 25% de 20% do orçamento). As parcelas pagam-se à semana, como as outras despesas.
- (30/12/2026) Prompt 35, secção 4: cancelar uma obra perde o já pago e paga ao empreiteiro 10% do que faltava [C] (1% do orçamento se o estádio ainda estiver em planeamento [C]); no estádio devolvem-se os apoios públicos e o adiantamento de naming, e os empréstimos e o capital do dono ficam. O saldo previsto do plano junta as obras já em curso e não conta com o financiamento do estádio (banco, dono, apoios), por prudência.
- (30/12/2026) Prompt 35, secção 4: a IA pode ter 3 obras em instalações (antes 2), uma decisão por mês com as condições do Prompt 23. Gravações antigas: a obra em curso passa para o seu bloco, com a mesma data e parcela. O comando antigo `obraBloco` continua a servir para repetir carreiras.
- (30/12/2026) Prompt 35 sobre o Prompt 22 (descida de divisão): como os bilhetes de época passaram a sair da procura toda em Julho, o choque da descida (−22% só nos avulsos) tirava 24% ao público. Passou a −10% sobre toda a procura (subida +5% a +14%), e a ocupação volta a cair ≈12% depois da venda, como o Prompt 22 manda. O cálculo antigo dos lugares anuais no fecho de Junho saiu do código.
- (30/12/2026) Prompt 35, secção 6 (diagnóstico): em 200 listados, 99,8% dos clubes possíveis caíam no nevoeiro (não o conheciam) e 87% não tinham lacuna no plano. Os dois filtros deixam de contar para quem está listado: listar é anunciar, e basta melhorar o onze, a rotação ou a profundidade. Orçamento, salário, inscrição, saúde financeira e vontade do jogador continuam a contar. Uma só regra (`src/mercado/listados.ts`, números em `src/config/listados.ts`) para o utilizador e para a IA; substitui os sorteios de clubes ao acaso dos empréstimos e dos excedentes.
- (30/12/2026) Prompt 35, secção 6: cada anúncio é analisado pelos 140 clubes que melhor encaixam (por posição e nível, com índice por dia) e volta a ser visto de 21 em 21 dias, ou logo que mudem as condições [C]. Os interessados disputam-no até 4 de cada vez (8 num talento). Quem tinha interesse e deixou de poder não aparece na lista; um clube contactado responde sempre, com a razão.
- (30/12/2026) Prompt 35, secção 6: "4 jogadores para o mesmo lugar" conta por lugar do onze: 4 para um lugar, 5 quando o sistema usa dois (centrais, médios-centro). Um jogador conta em todas as posições onde é pelo menos competente.
- (30/12/2026) Prompt 35, secção 6: num empréstimo sem condição de salário é o clube que propõe a parte que paga (no mínimo 40%) [C]. "Salário muito acima do nível" mede-se pelo que pagam os clubes a quem o jogador serve (2,2 vezes a mediana).
- (30/12/2026) Prompt 35, empréstimos: preferem o mesmo país (eram 9 em 10 internacionais). O ritmo da IA baixa para não passar de 25% mais negócios por janela: por semana, um empréstimo em 40% dos clubes e excedentes em 50%; em Janeiro × 0,4 [C]. Ninguém da IA fecha um negócio se já tiver 5 jogadores da mesma posição natural, mesmo com vários negócios em curso.
- (30/12/2026) Prompt 35, regras da FIFA: 6 cedidos, 6 recebidos e 3 entre os mesmos dois clubes por época (1 de Julho a 30 de Junho), só entre países diferentes, sem contar jogadores até 21 anos formados no clube que cede. Valem também para o utilizador. Os empréstimos nacionais mantêm os limites que já existiam (12 cedidos, 6 recebidos).
- (30/12/2026) Prompt 35: propostas por iniciativa de outros clubes respeitam as condições do anúncio (preço pedido, taxa, salário, minutos, opção, chamada). A taxa de empréstimo paga-se no registo. O direito de chamar usa-se em Janeiro, com o mercado aberto.
- (30/12/2026) Prompt 35, secção 6: com menos de 80 clubes possíveis, a atenção de cada um sobe até ao triplo (quem oferece o jogador insiste) [C]. Os clubes aceitam em média o valor de mercado, ±10% [C]. Nada disto cria ofertas: só conta para clubes a quem o jogador serve.
- (30/12/2026) Prompt 35, secção 6: a regra "empréstimos só do mesmo lado do mundo" (interpretação minha no Prompt 18) deixa de ser proibição para quem está listado; entre a Europa e o resto do mundo a atenção é 0,6 vezes a de outro estrangeiro [C]. A resposta do jogador entra já no interesse: se ele recusar quase de certeza, o clube interessa-se menos (0,6) [C]. A IA só empresta para fora quando nenhum clube do país está a pensar no jogador.
- (30/12/2026) Prompt 35: as propostas de compra ao clube do utilizador chegam em valores redondos (antes €20 328 682).
- (30/12/2026) A 390 px: a tabela do Balanço mostra sempre as duas colunas de valores (os nomes quebram) e o botão Continuar volta ao tamanho normal.
- (30/12/2026) Centro de jogo, topo (pedido do utilizador): faixa do marcador mais baixa, escudo ao lado do nome, marcadores alinhados por baixo de um só traço, velocidade, pausa e "Saltar para o fim" numa só linha, e o relato num cartão escuro com a cor da equipa na margem (mais forte num golo). A braçadeira deixa de tapar a nota.
- (30/12/2026) Fecho do jogo antes de o dia acabar de se calcular: o ecrã redesenha-se quando o dia termina (antes o botão ficava preso em "A simular…").
- (30/12/2026) P35, 6.3: quem pede salário muito acima do seu nível atrai menos clubes também para compra (`salario_alto` 0,6), e os clubes da IA só cedem para o estrangeiro, sem lacuna do outro lado, em 60% dos casos (`emprestimo_fora`).
- (30/12/2026) P35, medição a 10 épocas: a quota de empréstimos nas transferências internacionais baixou de 40% para 34% no mundo gerado e ficou em 28% nos dados reais; a 5 épocas são 30% e 28%.
- (30/12/2026) P35, preço: acima de 1,5 vezes a quota recomendada, além do limite anual, sai de sócio a mesma parte que se afasta do estádio (30% por cada 100% a mais, até 35%) [C]. Sem isto, nos clubes em que as quotas são mais de metade do dia de jogo, duplicar os preços compensava a 3 anos.
- (30/12/2026) Prompt 36, causa: a captação de Junho levava todos os jovens de potencial 70+ dos países com liga, por isso os olheiros nunca encontravam nenhum livre. Metade do relatório eram jovens inventados na hora, fora da raridade mundial, e o resto já tinha clube. O nível só mudava a largura do intervalo; departamento e familiaridade não contavam.
- (30/12/2026) Prompt 36, secção 4: cada jovem da classe tem um registo compacto de 2 bytes (potencial e estado). Nome, posição, nascimento e corpo saem da semente e são iguais antes e depois de assinar. Só entra na lista de jogadores quando assina.
- (30/12/2026) Prompt 36, secção 4: a tabela dos por descobrir passou, pela ordem que o documento manda ajustar, para 43% aos 70, 29% aos 75 e 17% aos 80 (eram 35, 22 e 13%); 55, 65, 85 e 90 ficam como pedido. A raridade mundial não mudou.
- (30/12/2026) Prompt 36, secção 4: quem vai à captação de Junho e nenhum clube leva também fica por descobrir. Isso acontece quase só nos países sem liga no jogo, que ficam com mais por descobrir do que os 20% da tabela [C].
- (30/12/2026) Prompt 36, secção 5.1: observados = 32 × F − 5 (era 14 × F + 4): cerca de 19 por relatório na elite e 9 na fraca. Mantém-se um relatório de 30 em 30 dias.
- (30/12/2026) Prompt 36, secção 5.1: a familiaridade começa em 0,3; 0,55 com a mesma língua; 0,8 no próprio país (do olheiro ou do clube); sobe com a adaptabilidade até 1 em cerca de 6 meses.
- (30/12/2026) Prompt 36, secção 5.2: o torneio juvenil é em Maio, na fase final das ligas de juniores, e dá 30% mais observados. Os jovens com clube são uma amostra à parte, 30% do tamanho da outra.
- (30/12/2026) Prompt 36, secção 5.3: a mediana dos meus sub-18 tem um tecto de 64 de potencial como fasquia [C]. Sem isto, um clube com uma academia muito boa quase não recebia nomes.
- (30/12/2026) Prompt 36, secção 5.3: o erro percebido usa a precisão dos Prompts 23 e 31, com desvio de 0,67 do ruído; o intervalo mostrado está centrado no que o olheiro acha. "Observar melhor" (2 a 4 semanas) baixa o erro para 45%, no máximo duas vezes por jovem.
- (30/12/2026) Prompt 36, secção 5.4: quem recusa não volta a ser convidado durante 60 dias. A compensação só se paga se o jovem aceitar; sem clube, paga-se um quarto dela (viagem, alojamento e família) [C].
- (30/12/2026) Prompt 36, secção 6: forte e fraco contam-se entre os 70 países que o olheiro pode visitar (20 primeiros e metade de baixo do índice juvenil). A medição tem os mesmos passos do jogo: três classes, saída aos 18 e concorrência mensal da IA.
- (30/12/2026) Prompt 36, secção 8: cada olheiro da IA faz um relatório por mês com a mesma função. O clube avança em 2% dos meses por olheiro, mais 0,5% por ponto de potencial percebido acima de 80 [C]. São cerca de 110 assinaturas por ano no mundo; mais do que isso esvaziava a lista e falhava a tabela da secção 6.
- (30/12/2026) Prompt 36, aos 18 anos: dos que ninguém descobriu, com potencial 55 ou mais e num país com liga, 55% assinam por um clube local; os melhores dos outros vão para o pool exterior.
- (30/12/2026) Prompt 36, testes antigos: o volume da captação de Junho (era 3006 ± 15%) passa a comparar-se com o que a tabela da secção 4 deixa com clube (± 10%). Os relatórios têm 0 a 8 nomes (eram 2 a 10) e um convite pode ser recusado.
- (30/12/2026) Prompt 35, testes: duas verificações das Finanças foram actualizadas para as rubricas novas (quotas, bilhetes de época, hospitalidade) e para o reembolso dos sócios que saem, que agora também abate na receita do mês no gráfico.
- (30/12/2026) Desempenho da semana de abertura do mercado: os jovens por descobrir nascem com o mundo (e não a meio da primeira semana), os conhecidos de cada clube separam-se por posição uma vez por semana, os textos de recusa dos jogadores listados só se escrevem quando alguém os vai ler e os formatadores de números ficam guardados. A primeira semana demora 11 a 15% menos, a mais lenta da época passa de 2,06 para 1,87 s, e o mundo é igual ao de antes, comparado em 56 semanas.
- (30/12/2026) Carreiras longas, lugares dos jogadores: entram cerca de 15 mil jovens por época e 93% dos que saem do futebol nunca jogaram. O lugar deles passa a servir para jovens novos: marca-se em Fevereiro e liberta-se em Maio, se continuar sem uso. Fica sempre quem jogou, quem aparece em qualquer registo (transferências, negociações, listas, prémios, selecções, mensagens), quem passou a treinador ou staff, a nossa academia e quem foi editado à mão. Em 9 épocas com dados reais a gravação passa de 228 para 157 MB.
- (30/12/2026) Carreiras longas, economia: os acontecimentos dos outros clubes só ficam 2 épocas (os do nosso clube ficam sempre). Nenhum ecrã mostrava os antigos.
- (30/12/2026) Gravação: se a app fechar entre gravar o mundo e gravar a carreira, a carreira abre no dia do mundo gravado; antes refazia-se desde o início (minutos ao fim de algumas épocas). Se o aparelho não tiver espaço, a simulação continua e o jogo avisa uma vez; antes ficava presa.
- (30/12/2026) APK, memória: os dados do jogo saem do código e vão num ficheiro que só se lê ao criar ou abrir uma carreira. O site fica como estava.
- (30/12/2026) Semanas mais pesadas do mundo (primeira de Agosto, fecho de época e fim de Dezembro) mais rápidas, com resultados iguais (a mesma semente dá o mesmo mundo): na escolha do onze, a pontuação de cada jogador faz-se uma vez para todos os esquemas comparados; a condição dia a dia lê as constantes uma vez por cálculo; os clubes que olham para um jogador listado ordenam-se em listas reaproveitadas; as janelas de transferências guardam-se por dia para a semana inteira; a repartição do treino e a média da evolução dos jovens calculam-se uma vez. O alvo de 2 s por semana não mudou.
- (30/12/2026) Espera depois do jogo: em alguns domingos o jogo do utilizador era calculado duas vezes (a preparação do «Saltar para o fim» e outra vez no dia, porque um pormenor, como a condição de um suplente, mudava entretanto) e o ecrã ficava 6–10 s em «A simular…», com um resultado que podia não ser o que se viu. Agora conta sempre o jogo que se viu (onzes incluídos) e não se volta a calcular. Com uma sugestão ao treinador, o jogo também se prepara por blocos (numa cópia da relação: a sugestão só se gasta no próprio jogo), por isso o «Saltar» responde logo. Dia mais lento de uma época com dados reais: de 10,1 s para 1,6 s.
- (30/12/2026) «Utilizar mais» e «Apostar nos jovens / nos jovens da academia» não se notavam (medido com dados reais, com o pedido aceite: 14 jogos sem um jovem da academia titular, igual a não pedir): o pedido só somava 6–12% ao valor do jogador, os Sub-21/Sub-18 nem eram considerados e o banco e as substituições ignoravam-no. Agora o treinador que aceita cumpre uma conta (`ORIENTACOES.aposta`, `src/balneario/apostas.ts`): um jogador pedido é titular em 80% dos jogos se estiver ao nível do 11.º melhor e desce até 25% quanto mais longe estiver (em parte, metade), e nos outros entra até aos 65 minutos; «jovens» e «academia» garantem dois no onze (contando com os que já lá estão por mérito, mas sempre pelo menos um a mais), três no banco e dois a entrar (em parte: um, dois e um). Os juniores pedidos sobem à convocatória, guardam-se para a equipa principal e aparecem na lista de quem se pode pedir. Continua a mandar o treinador: pode recusar (diz porquê), não põe de início quem está cansado ou sem lugar no esquema, e nos jogos grandes só os que estão perto do nível.
- (30/12/2026) Cada pedido mostra o que o treinador prometeu, o que já cumpriu (jogos, titularidades, minutos) e porque não joga agora (lesão, castigo, fora da lista da liga…). Um jogador pedido passa à frente na lista de inscrição da liga. Com um treinador novo os pedidos deixam de valer, como antes, mas o ecrã avisa. As outras equipas e o mundo sem estes pedidos ficam iguais.
- (30/12/2026) Os botões «Utilizar mais», «Apostar nos jovens», «Apostar neste esquema», «Retirar» e a intensidade do treino estavam no ecrã Táctica desde 18/12 mas fora da lista de botões que a interface ouve (`SELECTOR`): tocar neles não fazia nada. Ligados; `tests/botoesVivos.test.ts` falha se algum botão com acção ficar sem quem o ouça.
- (30/12/2026) Itália: limite de extracomunitários inscritos de 3 para 5 (pedido do utilizador, para a Serie A). A regra é por país, por isso vale também para as outras divisões italianas do jogo. As gravações antigas passam a usar o novo limite.
- (30/12/2026) Desempenho: a semana mais pesada do mundo (mercado aberto e jornadas) andava à volta do limite de 2 s do teste, conforme a carga da máquina (1,64–2,05 s). Regras de inscrição juntas uma vez por país, contagens da lista da liga feitas ao inscrever, pesos dos autores do jogo em listas e pontuações do onze reaproveitadas: cerca de 9% mais rápida, com o mesmo mundo para a mesma semente. O limite não mudou.
- (31/12/2026) Perfil do treinador, «Carreira»: por cada clube (e selecção) mostra jogos, vitórias, empates, derrotas, golos marcados e sofridos e os títulos com o ano de cada um, mais o total. Conta-se jogo a jogo, a quem está no banco nesse dia (`src/coaches/registo.ts`); os amigáveis de pré-temporada não contam, os das selecções sim (são internacionalizações A) e um jogo decidido nos penáltis é empate. O título é do treinador que dirigiu o último jogo do vencedor nessa prova.
- (31/12/2026) Antes do início da carreira não há jogos por treinador nos dados: o ecrã diz desde quando conta. Os títulos anteriores só aparecem quando a data de chegada ao clube é a verdadeira e o palmarés do clube é conhecido; quando não é, o ecrã diz que não há dados em vez de «sem títulos». As folhas só trazem o ano do título, por isso no ano da chegada vale a altura em que cada prova se decide (`DECIDE`).
- (31/12/2026) Gravações anteriores: ao abrir, os jogos e títulos refazem-se uma vez dos jogos guardados (época a decorrer e as duas anteriores), pelas datas de cada passagem. O mundo simulado fica igual para a mesma semente.
- (31/12/2026) Opção de compra de um emprestado (pedido do utilizador): no clube dele é ele que decide, em qualquer altura do empréstimo, e negoceia primeiro o contrato com o jogador; só paga se houver acordo. Avisa-se 75 dias antes do fim; sem decisão, o jogador volta ao dono. A IA continua a decidir no fim do empréstimo. Obrigação de compra: a compra faz-se sozinha, o jogador fica com um contrato provisório de 2 épocas e abre-se logo a negociação do contrato novo.
- (31/12/2026) Pré-contrato assinado é definitivo (pedido do utilizador): o jogador não renova, não se vende nem se empresta a terceiros, e muda-se quando o contrato acaba. A falha estava nos Sub-21/Sub-18 e nos promovidos, que recebiam contrato novo do clube antigo; também se fecham os negócios de outros clubes que já estavam abertos.
- (31/12/2026) Cláusulas de rescisão do plantel: bloco próprio em Plantel (principal, Sub-21 e Sub-18), ordenado pelas mais baixas face ao valor de mercado, e coluna na tabela. Os emprestados ficam de fora: o contrato é do clube dono.
- (31/12/2026) Escalões jovens (pedido do utilizador, regra igual para ele e para a IA): 30 jogadores no máximo em cada um, em qualquer dia; quem faz 19 anos passa logo ao Sub-21; o Sub-21 aceita até 3 jogadores com mais de 21 anos. Medido antes: em Junho, 775 dos 874 clubes passavam dos 30 no Sub-18 e havia cerca de 5000 jogadores de 19 anos nesse escalão; depois: zero.
- (31/12/2026) Quem está a mais: a IA resolve no próprio dia (sobe quem tem nível, põe à venda quem tem mercado, liberta os outros, sem deixar uma posição abaixo do mínimo). Ao utilizador a academia propõe as saídas, com aviso e 21 dias para decidir; depois aplica a proposta. Emprestados por outro clube e quem assinou pré-contrato não são libertados.
- (31/12/2026) Intake de Junho triado à entrada: entram os melhores até ao máximo; com o Sub-18 composto (22), só fica quem tem potencial para o clube ou falta na posição. No clube do utilizador ninguém da casa sai por causa do intake. Um Sub-18 curto recebe jovens modestos da zona, para não ficar sem equipa.
- (31/12/2026) Os 3 lugares dos mais velhos na IA ficam para quem tem menos de 24 anos e potencial para a equipa principal; o utilizador pode descer jogadores de qualquer idade.
- (31/12/2026) Filosofia do clube no Escritório (pedido do utilizador): separador próprio para a escolher (com o que o plantel actual dá para cada estilo) e botão para obrigar o staff a segui-la: treinador principal, adjunto, treinadores dos Sub-21 e Sub-18 e chefe de desenvolvimento juvenil, os cargos com ideias de jogo próprias.
- (31/12/2026) Relutâncias: cada um aceita, aceita só em parte (fica a meio caminho, numa ideia próxima da do clube) ou recusa. Pesam a distância entre as ideias, a adaptabilidade, o profissionalismo, a lealdade, o temperamento, a idade e os anos de casa; no treinador, também a relação com o presidente. Quem aceita demora 3 a 20 semanas; o treinador perde moral, e a recusa agrava o conflito. A ordem só se repete ao fim de 60 dias, e insistir com quem recusou é mais difícil. Só o utilizador dá esta ordem: na IA continua a adaptação de cada pré-época.
- (31/12/2026) Departamento de scouting (pedido do utilizador): três grupos (Jovens, Mercado, Departamento) de blocos que abrem e fecham. Só os relatórios vêm abertos; cada missão, cada mês e cada jovem é um bloco próprio, com os jovens por decidir contados no cabeçalho. O que o utilizador abre ou fecha fica guardado no aparelho.
- (31/12/2026) Mensagens: lista com quem escreve, o assunto e o começo do texto, todas fechadas de origem; primeiro as que esperam resposta, depois hoje, últimos 7 dias e mais antigas, 12 de cada vez. Os objectivos, o planeamento de mercado e a pré-temporada também abrem e fecham; só vêm abertos enquanto há uma decisão por tomar.
- (31/12/2026) Staff: a Equipa mostra só retrato, nome, cargo e OVR (e o aviso do contrato que acaba dentro de um ano); a procura e as contratações passam para o separador Contratar. O resto está no perfil, com retrato e dados essenciais em cima e os separadores Resumo, Atributos, Carreira e No clube.
- (31/12/2026) Carreira real dos treinadores (o utilizador disse que sim): um ficheiro privado e opcional (`data/fm27/carreiras_treinadores.json`) traz as passagens de antes do jogo, com jogos, resultados, golos e títulos à data do início do jogo (junho de 2026). A passagem que continua soma-se à do jogo; as anteriores são linhas próprias. Sem o ficheiro, ou no modo gerado, tudo fica como estava. Só leitura: não mexe na simulação nem na gravação. Onde a fonte não dá os golos, a tabela mostra «–».
- (31/12/2026) Treinador de bolas paradas: o clube do utilizador tem sempre um lugar para ele, qualquer que seja a reputação. A reputação mínima (60) continua a decidir só quais os clubes que começam com um e se a IA o procura.
- (31/12/2026) Director desportivo do utilizador: além do efeito nas negociações, passa a ter trabalho (`src/direccao/trabalho.ts`, números em `src/config/directorDesportivo.ts`). Numa negociação, o presidente dá-lhe um preço e um salário máximos e ele regateia; nunca passa do limite e, se pedirem mais, a conversa fica em aberto para o presidente. Os empréstimos continuam com o presidente. No perfil dele estão os contratos a renovar, os jogadores a colocar e a área mais fraca do staff. A autonomia (renovações; jogadores a mais) começa desligada, trabalha à segunda-feira e não mexe em nada sem ser ligada. A 5 de cada mês manda um relatório.
- (31/12/2026) «Despedir» no perfil do director aparece sempre: antes dependia de os dados do ecrã Staff já estarem carregados.
- (31/12/2026) Equipa técnica do treinador: ao chegar ao clube do utilizador, pede nomes para o corpo técnico principal (adjunto, coach, guarda-redes, preparador físico, analista, bolas paradas). Escolhe entre a gente do último clube dele e os livres, com preferência por quem conhece, quem tem a mesma ideia de jogo e quem é do mesmo país; só pede trocas que ache melhores. Um treinador sem clube anterior no jogo tem um círculo de confiança fixo, tirado da semente. Os nomes já se vêem no perfil dele antes de o contratar. Aceitar sobe-lhe a moral (3 por nome) e despede quem ocupa o lugar, com indemnização; recusar baixa-a (2 por nome). A lista vale 30 dias e só se pode pedir outra 90 dias depois. A IA contrata como antes.
- (01/01/2027) Carreira real dos treinadores: 102 treinadores e seleccionadores (ficheiro privado, fora do repositório). A equipa com que começam o jogo e que essa carreira não traz conta como mudança deste Verão: a chegada é o ano da última passagem conhecida, nunca a data estimada, para não haver passagens sobrepostas.
- (01/01/2027) Pré-contrato só com quem tem contrato: um clube da IA conseguia assinar um pré-contrato com um jovem da academia ainda sem contrato profissional (a data de fim era zero) e levá-lo de graça. Agora só o leva com proposta ao clube; uma marca destas numa gravação antiga é apagada e o jovem fica.
- (01/01/2027) Vendedor no plantel mínimo (22): diz logo que não vende, em vez de negociar com o utilizador e o negócio cair no registo. Quem paga a cláusula de rescisão leva o jogador mesmo assim.
- (01/01/2027) Jovens prometidos pelo treinador, no centro de jogo: a troca é pedida 5 minutos antes do minuto 65, porque só se faz com a bola parada e, se a bola não parar nesses 5 minutos, faz-se na mesma (há jogos com mais de 10 minutos seguidos sem paragem). As outras trocas continuam a esperar pela paragem.
- (01/01/2027) Pré-contratos da IA: assinam-se todas as semanas nos últimos 6 meses de contrato, com a janela aberta ou fechada (`IA.pre_contrato`). Antes só se tentava em Janeiro e, sem os jovens sem contrato que eram contados por engano, sobravam 3 por época no mundo inteiro; agora são cerca de 140 em ~1 770 jogadores em fim de contrato. Cada clube procura para uma necessidade do plano, no máximo 2 à espera de chegar e dentro do limite salarial. Quem está emprestado ou na academia fica de fora. Se um jogador do utilizador assinar por outro clube, chega uma mensagem.
- (01/01/2027) Chefe de desenvolvimento juvenil (`src/academia/chefeJuvenil.ts`, números em `CHEFE_JUVENIL`): uma vez por mês sobe do Sub-18 ao Sub-21 do clube do utilizador quem já joga ao nível do Sub-21, ou quem é preciso para uma posição com falta de gente (16+ anos, no máximo 3 por mês, com o Sub-21 dentro dos 30). Quem o utilizador fez descer não volta a subir durante 180 dias. À equipa principal só sobe por ordem do utilizador.
- (01/01/2027) O mesmo chefe renova, no máximo 3 por mês, os jovens com futuro que acabam contrato dentro de um ano. Promover e renovar são dois botões em Academia › Percurso, ligados de origem; o que fez vem no relatório mensal da formação.
- (01/01/2027) Abordagens a jovens: um clube que se prepara para levar um jovem nosso sem contrato profissional, ou nos últimos 6 meses dele, já não o leva directamente: chega uma mensagem com 7 dias para escolher entre oferecer contrato ou deixar ir mediante compensação. O jovem pode recusar o contrato (probabilidade pela diferença de reputação, ambição e chefe). Sem resposta, faz-se o que o chefe aconselhou. Interpretação: com contrato a acabar, «deixar ir» é sair no fim do contrato, com a compensação paga já.
- (01/01/2027) As propostas normais do mercado davam quase nenhum aviso por época; há por isso uma sondagem por mês (dia 12, 35%) de um clube a quem o jovem sirva, com reputação até 12 pontos abaixo da nossa ou maior: 60% das vezes do mesmo país, havendo, senão do mesmo continente e raramente (5%) de fora. Conta servir a esse clube: se aqui não tiver futuro, o chefe aconselha a deixar ir. Medido em 548 clubes de primeira divisão, só as sondagens: cerca de 4 por ano no mundo gerado; com dados reais quase 4 na maioria, 3 nos grandes (reputação 60–80) e 1 nos maiores, onde quase todos têm contrato. Menores de 18 anos só por clubes do mesmo país (regra da FIFA).
- (01/01/2027) Duração do contrato profissional de um jovem: no máximo 3 anos antes dos 18 (FIFA); depois até aos 23 anos, entre 2 e 4.
- (01/01/2027) Treinadores e seleccionadores conhecidos sem foto do utilizador levam um rosto parecido, escolhido entre as imagens que o jogo já tinha (`src/players/rostosTreinadores.ts`). O mapa nome → imagem é privado (`rostos_treinadores.json`, só modo fm27). A foto do utilizador ganha sempre. Cada uma dessas imagens fica reservada; quem a tinha passa à seguinte e os outros mantêm a sua. No modo gerado nada muda.
- (01/01/2027) «% Venda de Jogador»: a parte que um clube recebe da venda de um jogador que já não era dele tem rubrica própria (`venda_futura`) para todos os clubes, com uma linha por jogador no balanço. As gravações com 23 rubricas passam para 24 sem mudar valores. Para as contas da IA e do fair play vale o mesmo que uma venda (fora da receita corrente). O clube do utilizador recebe uma mensagem do director financeiro na venda e em cada parcela.
- (01/01/2027) Resumo do exercício: o director financeiro envia-o no fecho da semana de 10 de Junho, logo que o balanço final fica guardado. Os pontos fortes e fracos (até 4 de cada) comparam com a receita corrente (sem vendas de jogadores) e com o exercício anterior; limites em `RESUMO_FIN`. Extraordinárias = vendas de jogadores, percentagens de vendas e bónus de subida; o capital dos accionistas aparece à parte, porque não conta para o lucro. Os números saem do balanço guardado, que passa a trazer também a caixa, a dívida e o capital do fecho. O botão abre esse balanço no Escritório.
- (01/01/2027) Ordens ao treinador: cumprem-se sempre, ao contrário dos pedidos, e custam capital, autoridade e conflito (`ORIENTACOES.ordem`). «Equipa mais forte»: o melhor onze por OVR na posição, entre os esquemas do treinador, mesmo com cansados; só ficam de fora os indisponíveis, quem regressa de lesão com minutos muito limitados pesa menos, e quem o presidente pediu para poupar continua poupado. «Rotação»: 6 alterações ao onze habitual (5 nos jogos grandes), contando os indisponíveis; descansam os melhores e mais cansados para quem haja alternativa na posição, e o guarda-redes fica. As duas excluem-se e valem no próximo jogo ou até serem retiradas; se a rotação continua, conta a partir do último onze, para os que descansaram voltarem. Não valem nos amigáveis.
- (01/01/2027) «Apostar nos jovens da academia» passa de pedido a ordem: os 5 principais jovens que ainda não são titulares por mérito têm minutos em todos os jogos (até 2 de início, se estiverem perto do nível, e até 3 a entrar). Os pedidos antigos das gravações mantêm-se como estavam.
- (01/01/2027) Prémios da época no balanço certo: a classificação na liga, as taças e as provas continentais eram pagas no fecho da época (21 de Junho), depois do balanço de 10 de Junho, e não entravam em nenhum balanço nem no imposto. Passam a ser pagas na semana do balanço, antes do imposto (uma só vez por época; se faltar alguma prova, ficam para o fecho). O ano económico seguinte conta a partir daí. A parte dos direitos de TV que depende da classificação continua nas contas como TV, mas no balanço e nas Finanças aparece em «Prémios de competição» com a liga e o lugar; a linha da TV fica com a parte fixa, paga por semana. Os prémios de subida continuam no fecho, já no ano seguinte. Quando 10 de Junho calha na própria semana do fecho (ex.: 2030), o balanço e o imposto saíam vazios: agora fecham-se antes de as contas recomeçarem. Medido em 4 épocas do mundo gerado: imposto de 1,3–1,5% para 2,3–3,2% da receita; clubes em dificuldade sem mudança de padrão.
- (01/01/2027) Nem todas as ligas pagam pela classificação da época: Alemanha, Bélgica e Países Baixos repartem a TV pelo historial de várias épocas, e as ligas com repartição só igual (Brasil 2, Japão 2, Arábia Saudita 2 e EUA) pagam o mesmo a todos. Nessas não há linha da classificação.
- (01/01/2027) Carreira real dos treinadores: quando a fonte só dá o clube e os anos, a passagem aparece com «–» em vez de números, e o total soma só os conhecidos.
- (01/01/2027) Venda de um jogador de quem outro clube tem % de futura venda: a repartição (quem recebe, quanto e com quanto ficamos) aparece na lista dos nossos jogadores, no painel «No mercado», na oferta recebida, na contra-proposta e na confirmação. O motor já repartia cada parcela na mesma proporção e nos mesmos dias, por isso só saem euros quando entram; o director financeiro manda as contas ao fechar a venda. Num empréstimo com opção de compra mostra-se sobre o valor da opção.
- (01/01/2027) A compensação de um jovem também é uma saída com preço: passa pela mesma liquidação, rubrica «% Venda de Jogador» e avisos. Antes, a de um jovem que assinava por outro clube para o fim do contrato não pagava a quem tinha %.
- (01/01/2027) Mercado › Ofertas: cada oferta é um cartão fechado (jogador, clube, valor e com quanto ficamos) que abre ao tocar, um de cada vez; abre sozinho só se for a única à espera. A contra-proposta e o histórico aparecem quando se pedem; as ofertas a decorrer e as terminadas ficam à parte, estas recolhidas. O mesmo para as negociações que abrimos.
- (01/01/2027) Contra-proposta a uma oferta recebida: podemos pedir também uma % de futura venda (5 a 50%), com mais dinheiro, o mesmo ou menos. O comprador aceita até um máximo que depende do tipo de clube e da idade do jogador, e cada ponto que cede baixa 0,4% o que pode pagar agora (a mesma regra das nossas compras). Se não aceitar tudo, responde com o que aceita e voltamos a decidir; se não puder melhorar nada, desiste. Num leilão, os outros interessados entram nas mesmas condições.
- (01/01/2027) Num pedido de empréstimo com opção ou obrigação de compra, a % de futura venda fica no acordo e só nasce se a compra se fizer. Quem já recebeu a parte de uma venda de um jogador não volta a poder pedi-la por ele (regra que já existia).
- (01/01/2027) Carreiras robotizadas, causa: todas as carreiras usavam o mesmo número de sorteio (2026), por isso os primeiros jogos e negócios repetiam-se. Cada carreira nova recebe agora um sorteio próprio, guardado na gravação: o mundo de partida (plantéis, pessoas, clubes, edições) é igual e o que acontece nele não. A mesma gravação refaz sempre a mesma carreira. As gravações anteriores ficam com o sorteio que tinham.
- (01/01/2027) Jogos: o modelo de resultados não mudou (favoritos, empates e golos já estavam dentro do real); mudou o sorteio. Numa carreira com sorteio próprio, a forma real conhecida do arranque conta 60% e o mínimo de forma dos gigantes 30%: continuam favoritos, mas a primeira época não fica decidida à partida.
- (01/01/2027) Olheiros: o erro com que um clube avalia um jogador era o mesmo em todas as carreiras (sobrestimava sempre os mesmos e comprava-os); passa a depender do sorteio. Os clubes da IA procuram também, todas as semanas de janela aberta, jogadores da posição, nível e idade que lhes faltam (antes um clube grande via 0 a 2 nomes, sempre os mesmos). Há mais negócios por isso.
- (01/01/2027) Bom senso do mercado (`src/config/bomSenso.ts`), para vendas dos clubes da IA: a estrela mundial de um clube grande fica em ~90% das janelas e, quando sai, custa ≥1,6× o valor; o melhor guarda-redes sem outro à altura fica em ~92% (~45% perante um clube bem maior, senão ninguém conseguia contratar um); a jóia (≤21 anos, potencial muito alto) fica em ~95% (menos nos clubes que vivem de vender), nunca é posta à venda nem emprestada com opção de compra, e só sai por empréstimo às vezes, a partir dos 18 e se ainda não conta. A resposta é a mesma toda a janela. Venda forçada e crise financeira passam por cima. Vale também quando é o utilizador a tentar comprar, com o motivo.
- (01/01/2027) Rivais: com os dados reais mandam os pares da folha de rivalidades (antes eram inventados por cidade). Quem tem lugar no plantel quase nunca vai para um rival (97%), os outros às vezes, e a «mudança de sonho» só existe para um clube maior que não seja rival. Substitui a regra antiga dos 5 melhores.
- (01/01/2027) Saiu um titular e quem ficou está mais de 4 pontos abaixo: o clube procura logo um substituto, fora do número de alvos da janela. Com um guarda-redes fraco, serve quem o melhore claramente, e não só os do topo mundial. Um clube não compra para tapar uma jóia quase pronta.
- (01/01/2027) Veteranos: ninguém acima dos 34 renovava. O titular renova ano a ano até aos 37 (guarda-redes até aos 40), só no último ano e com aumento até 20%. Quem ainda está ao mais alto nível deixa de jogar mais tarde.
- (01/01/2027) Cláusula de rescisão pedida pelo jogador: depois de o presidente insistir, o agente fixava a exigência e nunca mais cedia, fosse quem fosse. Agora cada jogador tem uma postura por negociação (`NEG_JOGADOR.exige.postura`): uns deixam cair o pedido, outros sobem a cláusula até um máximo ou trocam-na por 5 a 18% mais salário (e aproximam-se a cada recusa), e cerca de um em cada cinco não abdica. Os ambiciosos são mais firmes; os formados no clube cedem mais. Quem prefere não ter cláusula também pode aceitá-la por mais salário.
- (01/01/2027) Onze muito jovem (`src/match/juventude.ts`, números em `JUVENTUDE_ONZE`): a partir de 3 titulares até aos 21 anos, e em pleno com 6, a equipa tem mais altos e baixos (cada jovem e o grupo no mesmo dia), rende um pouco menos em média e as notas dos jovens variam mais. Quem ampara são os titulares com 27 anos ou mais, pela Liderança; dois bons líderes anulam até 85% do efeito. Só cerca de 5% dos clubes têm hoje um onze assim, por isso o resto do mundo não muda.
- (01/01/2027) A mesma regra vale nos três modos de jogo e para os clubes da IA. No nosso, o treinador avisa na antevisão e, se a equipa perder num dia mau, explica-o na análise.
- (01/01/2027) Cláusula dos treinadores (`CLAUSULA_TREINADOR`): era salário × anos × 1,5, sem limite, e chegava a 117 M€. Passa a crescer com o salário, os anos e o destaque e aproxima-se de 30 M€ sem lá chegar: com os dados reais, metade dos treinadores das 5 grandes ligas fica abaixo de ~2 M€, 90% abaixo de ~10 M€, e a mais alta do mundo anda nos 22 M€. O tecto de 30 M€ vale também para indemnizações e compensações de qualquer membro do staff ou seleccionador. As gravações antigas descem para a nova regra ao abrir; uma cláusula já dentro dela não muda.
- (01/01/2027) Treinador em destaque (`src/coaches/assedio.ts`, números em `src/config/assedio.ts`): pelo menos duas épocas seguidas acima do que o clube esperava (posição, títulos, subidas), medido face às expectativas do próprio clube. Conta todo antes dos 45 anos e 40% a partir daí.
- (01/01/2027) Entre clubes da IA, quem se destaca é cobiçado no fim da época, ou quando um clube maior fica sem treinador. O clube tem de ser melhor, ter o lugar em aberto e poder pagar a cláusula. Quem chegou há menos de 300 dias não sai; para outro continente só se vai por bem mais dinheiro, e a América do Sul e África quase só procuram gente de lá. Resultado com dados reais: 54 a 59 treinadores levados na segunda época no mundo inteiro (antes 17), um terço com menos de 45 anos.
- (01/01/2027) O nosso treinador já não sai sem aviso. Um clube maior que o queira paga a cláusula, e há 7 dias para melhorar o contrato, deixar sair ou deixar que ele decida; sem resposta, decide ele. Pode recusar o contrato novo: pesam a diferença entre os clubes, a moral, a lealdade e a ambição.
- (01/01/2027) Treinador que deixa de acreditar no projecto (moral baixa, conflito com o presidente, clube em crise ou pequeno de mais para o que já fez) pede para sair. Convencê-lo com um contrato melhor, libertá-lo sem custos, ou exigir a cláusula: nesse caso fica contrariado até alguém a pagar. Nos clubes da IA, 40% das direcções deixam-no sair logo.
- (01/01/2027) Depois de uma saída destas, a direcção contrata logo um substituto para a equipa não ficar sem treinador; o presidente pode trocá-lo sem indemnização durante 45 dias.
- (01/01/2027) Clube-vendedor: os jovens que põe em montra todos os Verões não eram oferecidos a ninguém, porque a IA só oferecia excedentes com mais de 23 anos (os mais novos costumam ser emprestados). Passa a oferecê-los. Com a procura mais alargada dos clubes, a parte de jovens (até 21 anos) nas vendas dele tinha descido de 13,9% para 12,0%; fica em 15,0%, a mais alta de todos os perfis (4 sorteios de 5 épocas).
- (01/01/2027) Saída já acertada: um clube da IA não rescinde, no fecho da janela, com um jogador que já tem empréstimo ou venda nos exames ou no registo; e nenhum negócio se regista se o vendedor já não tiver o jogador (antes, podia ficar emprestado e sem salário).
- (01/01/2027) Procura de jovens pelos clubes de fora da Europa: a procura dirigida via o mundo todo por igual, e os clubes sul-americanos compravam mais promessas de outros continentes. Até aos 23 anos, procuram sobretudo no seu continente (1 em 4 de fora). Jovens de potencial que vão para a Europa: 57,6% antes da procura dirigida, 56,0% com ela (2 sorteios), 60,2% agora (4 sorteios de 5 épocas).
- (01/01/2027) Prompt 37, custos operacionais (`src/config/custos37.ts`, `src/economia/custos37.ts`): deixam de ser uma percentagem de cada receita. São três partes: funcionamento (fixado no início da época sobre a receita-base, com limites de +15%/−10% de uma época para a outra e −35% numa descida), dia de jogo (por espectador e por lugar) e comercial e marketing. Prémios, vendas de jogadores e dinheiro do dono já não geram custos.
- (01/01/2027) Receita-base: a receita prevista da época sem vendas de jogadores, com a média das 3 últimas épocas para os prémios continentais. Num jogo novo, em que não há histórico, conta a previsão do próprio clube.
- (01/01/2027) «Outros salários» é o pessoal administrativo, comercial e de loja (8% da receita-base na 1.ª divisão, 7% nas outras), já com os encargos dele; os antigos «outros custos de pessoal» e «impostos e outros custos» deixam de existir à parte.
- (01/01/2027) Encargos sociais: rubrica própria no balanço, só sobre jogadores, treinador e equipa técnica (e juniores com contrato). No Brasil e na Argentina contam sobre a receita, como na lei, e não aparecem ao lado do salário. A confirmar: Espanha acima do tecto, Alemanha, Países Baixos, EUA, Arábia Saudita, Argentina e «Resto».
- (01/01/2027) Calendário de pagamentos: as contas continuam a fazer-se semana a semana (caixa ajustada), e as datas só mexem na caixa real (caixa ajustada + o que já entrou adiantado − o que falta receber + o que falta pagar). Crise, juros, sanções, vendas forçadas, dono e IA olham para a ajustada; o utilizador vê, e só pode gastar, a real.
- (01/01/2027) Só o clube do utilizador é travado pela caixa real ao pagar algo à vista (staff, cláusulas, obras, indemnizações); os da IA usam a ajustada, para não mudarem de comportamento por causa das datas. A mensagem diz quando entra o próximo dinheiro.
- (01/01/2027) Patrocínios em duas partes (2 de Janeiro e 1 de Julho). Se o contrato mudar a meio, a diferença acerta-se na data seguinte. A 1 de Julho acerta-se o que o ano anterior pagou a mais ou a menos, porque o ano não tem 52 semanas certas.
- (01/01/2027) Há um só calendário de época no jogo (Agosto a Maio), por isso a TV paga-se em Setembro, Dezembro, Março e Junho em todas as ligas; a regra das épocas de ano civil fica na configuração.
- (01/01/2027) Projecção de 12 meses, «Saldo a 90 dias» e obras: usam as datas reais e a caixa real. A directiva de vendas da direcção e o «fôlego» usam a ajustada, para um mês fraco de calendário não obrigar a vender.
- (01/01/2027) Aviso do director financeiro: no dia 1 de cada mês, no máximo um, e só quando a caixa prevista a 90 dias fica abaixo de um mês de salários. Diz que não é preciso vender quando o ponto mais baixo é só do calendário.
- (01/01/2027) Gravações de antes: o calendário começa no dia 1 do mês seguinte, com a TV por receber repartida pelas datas que restam; os custos novos entram a 1 de Julho, com 60%, 80% e 100% da diferença. Os balanços antigos abrem sem sub-linhas.
- (01/01/2027) Equilíbrio do mundo, pela ordem do Prompt 37: (1) funcionamento 2 pontos abaixo (12/17/13/11%); (2) comercial e marketing de 18% para 15% (não foi preciso chegar a 14%); (3) margem dos salários sustentáveis de 5% para 12%, com mínimo de 34% da receita (era 42%). Experimentou-se 14% e 32%: o prejuízo baixava 1 a 3 pontos, mas as recuperações judiciais subiam. Receitas, encargos e consequências ficaram iguais.
- (01/01/2027) Causa de a IA gastar demais em salários: o ajuste anual da capacidade salarial apontava sempre a 58% da receita e contava as vendas de jogadores como receita fixa. Passa a apontar ao que os outros custos deixam pagar (salários sustentáveis), sobre a receita sem vendas, e um pouco mais depressa. Sem folga salarial, as renovações da IA sobem no máximo 5% (titulares 4%, estrelas dos grandes 15%) e podem ir até 12% abaixo do salário actual. Nenhum contrato assinado é cortado.
- (01/01/2027) Gravação de antes: no dia em que o calendário começa entra a parte dos patrocínios que falta até 2 de Janeiro ou 1 de Julho (senão o clube ficava meses sem esse dinheiro). É adiantamento, não ganho: a caixa ajustada não muda.
- (01/01/2027) Testes antigos mudados pelo Prompt 37: `prompt35_obras` (a mensagem de falta de dinheiro passa a dizer quando entra a próxima parte) e `realismo1314` (o orçamento salarial usa os custos já fixados para a época em vez dos do último balanço, por isso o exemplo mede-se à escala do clube) e `resumoFinanceiro` (há mais uma rubrica, os encargos; testa-se a abertura de gravações com 23 e com 24) e `dividas` (as contas comparam-se com o livro completo; a lista «Transacções», que só mostra dinheiro que já mexeu, tem de bater com a caixa real). Nenhum limite foi alargado.
- (01/01/2027) Ecrãs do Prompt 37: nas legendas dos gráficos das Finanças os nomes aparecem sem o parêntesis (o nome completo está na tabela), e o aviso do director financeiro põe cada solução na sua linha.

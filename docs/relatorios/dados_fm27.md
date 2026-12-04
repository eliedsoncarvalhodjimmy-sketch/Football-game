# Dados do FM27 — relatório

> Uso pessoal. Este relatório público não tem listas de jogadores; essas estão em `docs/relatorios/privado/` (fora do repositório).

## Bloco 1 — atributos e OVR

Jogadores principais lidos: 21 425 (rejeitados por posição desconhecida: 0). Colunas de atributos do CSV sem correspondência: nenhuma.

### Correspondência dos atributos (escala 1–20, sem conversão)

| CSV | Jogo | | CSV | Jogo |
|---|---|---|---|---|
| crossing | Cruzamento  | | dribbling | Drible  |
| finishing | Finalização  | | heading | Cabeceamento  |
| long_shots | Remate de longe  | | marking | Marcação  |
| off_the_ball | Movimentação sem bola  | | passing | Passe  |
| penalty_taking | Penáltis  | | tackling | Desarme  |
| vision | Visão  | | handling | Pega  |
| aerial_reach | Jogo aéreo  | | command_of_area | Comando da área  |
| communication | Comunicação  | | kicking | Pontapé  |
| throwing | Lançamento com a mão  | | anticipation | Antecipação  |
| decisions | Decisões  | | one_on_ones | Um-contra-um  |
| positioning | Posicionamento  | | reflexes | Reflexos  |
| first_touch | Primeiro toque  | | technique | Técnica  |
| flair | Criatividade  | | corners | Cantos  |
| teamwork | Trabalho de equipa  | | work_rate | Capacidade de trabalho  |
| long_throws | Lançamentos longos  | | eccentricity | Excentricidade  |
| rushing_out | Saídas  | | punching | Socar  |
| acceleration | Aceleração  | | free_kick_taking | Livres  |
| strength | Força  | | stamina | Resistência  |
| pace | Velocidade  | | jumping_reach | Impulsão  |
| leadership | Liderança  | | balance | Equilíbrio  |
| bravery | Coragem  | | aggression | Agressividade  |
| agility | Agilidade  | | natural_fitness | Forma física natural  |
| determination | Determinação  | | composure | Compostura  |
| concentration | Concentração  | | consistency | Consistência (oculto) |
| dirtiness | Jogo sujo (oculto) | | important_matches | Jogos importantes (oculto) |
| injury_proneness | Propensão a lesões (oculto) | | versatility | Versatilidade (oculto) |

52 colunas mapeadas. Derivados (não existem no CSV): **Passe longo** = 0,50 × Passe + 0,25 × Técnica + 0,25 × Visão; **Jogo com os pés** = 0,33 × Pontapé + 0,33 × Primeiro toque + 0,33 × Passe; **Bolas paradas** = 0,50 × Cantos + 0,50 × Livres. Gerados com semente = fm_uid: profissionalismo e ambição (ligeiramente correlacionados com a determinação), adaptabilidade, pressão (ligeiramente correlacionada com jogos importantes). Altura: gerada a partir da impulsão e da posição (marcada "gerada" na ficha). Pés esquerdo e direito 1–20 do CSV; o menor é o pé fraco.

### OVR: fórmula e qualidade do ajuste

OVR = 2,35 + 0,4867 × (b0 + Σ peso × atributo + peso_pf × pé fraco), limitado a 1–100. Âncoras: titular médio das 5 grandes ligas (CA mediano 139) → 70; média dos 10 melhores do mundo (CA 184.2) → 92. O CA só serviu para os pesos; não entra no motor. Potencial = 2,35 + 0,4867 × PA, nunca abaixo do OVR, máximo 95.

R² entre o CA e o OVR (inteiro) nos jogadores principais:

| Grupo | Jogadores | R² | Mínimo | Resultado |
|---|---:|---:|---:|---|
| GR | 2122 | 0,981 | 0,85 | cumpre |
| DC | 3851 | 0,978 | 0,95 | cumpre |
| Laterais (DD/DE + ALD/ALE) | 3349 | 0,953 | 0,95 | cumpre |
| MDC | 1966 | 0,968 | 0,95 | cumpre |
| MC | 2450 | 0,967 | 0,95 | cumpre |
| MO | 1421 | 0,965 | 0,95 | cumpre |
| Extremos (ED/EE) | 3511 | 0,960 | 0,95 | cumpre |
| PL | 2755 | 0,968 | 0,95 | cumpre |

Os alas (ALD/ALE) sozinhos ficam em 0,945 (399 jogadores, poucos para um ajuste próprio tão preciso); juntos com os laterais, o grupo cumpre. Sem o pé fraco, laterais, médios, extremos e pontas de lança ficavam entre 0,93 e 0,95: o pé fraco é a variável que falta aos atributos visíveis para explicar o CA.

### Pesos do OVR por grupo de posições (CA por ponto de atributo)

| Atributo | GR | DC | LAT | ALA | MDC | MC | MO | EXT | PL |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Cruzamento | · | 0,19 | 0,36 | 0,19 | 0,25 | 0,36 | 0,56 | 0,83 | 0,39 |
| Drible | 0,02 | 0,16 | 0,37 | 0,80 | 0,20 | 0,33 | 0,56 | 0,94 | 0,83 |
| Finalização | · | 0,19 | 0,44 | 0,39 | 0,24 | 0,43 | 0,65 | 0,42 | 1,17 |
| Primeiro toque | 0,25 | 0,27 | 0,49 | 0,65 | 0,81 | 1,18 | 0,94 | 0,76 | 0,87 |
| Cabeceamento | 0,00 | 0,92 | 0,34 | 0,29 | 0,27 | 0,24 | 0,33 | 0,20 | 0,63 |
| Passe | 0,43 | 0,30 | 0,48 | 0,75 | 0,68 | 0,80 | 0,68 | 0,21 | 0,38 |
| Remate de longe | · | 0,22 | 0,22 | 0,29 | 0,46 | 0,41 | 0,38 | 0,29 | 0,37 |
| Desarme | · | 0,86 | 0,67 | 0,37 | 0,90 | 0,51 | 0,21 | 0,43 | 0,14 |
| Marcação | · | 1,45 | 0,35 | 0,46 | 0,58 | 0,41 | 0,17 | 0,21 | 0,11 |
| Técnica | 0,04 | 0,15 | 0,58 | 0,54 | 0,51 | 0,64 | 0,93 | 0,63 | 0,41 |
| Antecipação | 0,48 | 0,81 | 0,59 | 0,31 | 0,82 | 0,57 | 0,50 | 0,49 | 0,63 |
| Compostura | 0,31 | 0,23 | 0,29 | 0,16 | 0,41 | 0,52 | 0,53 | 0,44 | 0,67 |
| Concentração | 0,93 | 0,66 | 0,65 | 0,79 | 0,40 | 0,33 | 0,30 | 0,28 | 0,26 |
| Decisões | 1,87 | 1,95 | 1,29 | 1,06 | 1,69 | 1,31 | 0,87 | 0,80 | 0,81 |
| Determinação | · | · | 0,03 | 0,02 | 0,08 | 0,05 | 0,03 | 0,07 | 0,03 |
| Liderança | 0,30 | 0,32 | 0,24 | 0,11 | 0,28 | 0,20 | 0,21 | 0,14 | 0,23 |
| Movimentação sem bola | · | 0,23 | 0,34 | 0,41 | 0,28 | 0,48 | 0,44 | 0,34 | 0,83 |
| Posicionamento | 0,68 | 1,53 | 0,68 | 0,29 | 0,67 | 0,41 | 0,17 | 0,25 | 0,23 |
| Trabalho de equipa | 0,30 | 0,10 | 0,34 | 0,51 | 0,29 | 0,40 | 0,29 | 0,44 | 0,24 |
| Visão | 0,17 | 0,16 | 0,19 | 0,46 | 0,66 | 0,86 | 0,68 | 0,45 | 0,27 |
| Agressividade | · | 0,04 | · | 0,14 | 0,07 | 0,05 | 0,03 | 0,04 | 0,04 |
| Capacidade de trabalho | 0,17 | 0,34 | 0,41 | 0,56 | 0,67 | 0,59 | 0,53 | 0,42 | 0,30 |
| Aceleração | 1,02 | 1,14 | 1,87 | 2,23 | 1,05 | 1,34 | 1,80 | 2,23 | 1,85 |
| Agilidade | 1,35 | 1,06 | 1,00 | 1,10 | 1,09 | 1,15 | 1,16 | 1,17 | 0,79 |
| Equilíbrio | 0,28 | 0,29 | 0,32 | 0,11 | 0,43 | 0,33 | 0,42 | 0,32 | 0,37 |
| Impulsão | 0,06 | 1,23 | 0,40 | 0,24 | 0,34 | 0,21 | 0,26 | 0,14 | 0,73 |
| Resistência | 0,21 | 0,53 | 1,47 | 1,43 | 0,88 | 1,14 | 1,13 | 1,37 | 0,96 |
| Velocidade | 0,43 | 0,95 | 1,46 | 1,45 | 0,99 | 1,02 | 1,67 | 2,13 | 1,35 |
| Força | 0,67 | 1,01 | 0,72 | 0,93 | 0,78 | 0,63 | 0,47 | 0,59 | 0,83 |
| Reflexos | 1,70 | 0,04 | · | · | 0,10 | 0,00 | 0,12 | · | · |
| Jogo aéreo | 1,06 | · | · | · | · | · | · | · | · |
| Comando da área | 0,93 | · | 0,19 | · | 0,11 | · | · | 0,03 | 0,02 |
| Pega | 1,37 | 0,03 | 0,09 | · | · | 0,04 | 0,10 | 0,06 | · |
| Um-contra-um | 0,54 | 0,08 | · | 0,33 | · | · | 0,07 | 0,04 | · |
| Pontapé | 0,82 | · | · | 0,35 | 0,00 | 0,11 | 0,18 | · | · |
| Comunicação | 0,72 | 0,02 | · | · | 0,09 | 0,11 | 0,06 | · | 0,01 |
| Cantos | 0,08 | 0,40 | 0,28 | 0,25 | 0,20 | 0,17 | 0,04 | 0,09 | 0,29 |
| Livres | 0,01 | 0,02 | 0,18 | 0,15 | 0,21 | 0,21 | 0,26 | 0,24 | 0,15 |
| Penáltis | 0,06 | 0,19 | 0,14 | 0,33 | 0,14 | 0,15 | 0,22 | 0,23 | 0,18 |
| Lançamentos longos | · | 0,11 | 0,07 | · | 0,27 | 0,21 | 0,10 | 0,25 | 0,20 |
| Criatividade | · | 0,00 | 0,19 | 0,38 | 0,14 | 0,11 | 0,11 | 0,19 | 0,19 |
| Coragem | 1,05 | 0,38 | 0,42 | · | 0,15 | 0,14 | 0,19 | 0,21 | 0,14 |
| Forma física natural | · | 0,05 | 0,09 | 0,15 | 0,07 | 0,06 | 0,05 | 0,05 | 0,06 |
| Excentricidade | 0,02 | · | · | · | 0,03 | · | · | · | 0,11 |
| Saídas | 0,01 | · | 0,04 | · | 0,12 | · | · | 0,06 | · |
| Socar | 0,04 | 0,03 | 0,04 | · | · | · | 0,08 | 0,04 | 0,02 |
| Lançamento com a mão | 0,41 | · | · | 0,00 | 0,02 | 0,10 | 0,13 | 0,07 | 0,08 |
| Pé fraco | 0,53 | 0,98 | 1,11 | 1,12 | 1,21 | 1,35 | 1,42 | 1,19 | 1,36 |
| *constante b0* | -112,7 | -112,5 | -106,3 | -110,0 | -108,7 | -110,3 | -112,6 | -112,3 | -109,9 |

Posições → grupo: GR → GR, DC → DC, DD → LAT, DE → LAT, ALD → ALA, ALE → ALA, MDC → MDC, MC → MC, MO → MO, ED → EXT, EE → EXT, PL → PL.

### Pesos dos papéis (adequação; sem alterações neste bloco)

Os papéis continuam a definir a adequação que o motor usa. Os atributos novos entram no motor no Bloco 3 (tabela de acções).

| Papel | Posições | Pesos (5 essencial … 1 marginal) |
|---|---|---|
| Guarda-redes clássico | GR | Reflexos 5, Um-contra-um 4, Pega 4, Jogo aéreo 4, Comando da área 4, Posicionamento 4, Comunicação 3, Concentração 3, Compostura 3, Agilidade 3, Antecipação 2, Decisões 2, Jogo com os pés 1, Pontapé 1, Impulsão 1 |
| Guarda-redes líbero | GR | Um-contra-um 5, Reflexos 4, Jogo com os pés 4, Comando da área 4, Antecipação 4, Pontapé 3, Decisões 3, Compostura 3, Aceleração 3, Pega 3, Jogo aéreo 3, Comunicação 2, Velocidade 2, Agilidade 2 |
| Central defensivo | DC | Marcação 5, Desarme 5, Posicionamento 5, Cabeceamento 4, Força 4, Concentração 4, Impulsão 3, Antecipação 3, Agressividade 2, Compostura 2, Decisões 2, Velocidade 2, Equilíbrio 2, Determinação 1 |
| Central construtor | DC | Desarme 4, Marcação 4, Posicionamento 4, Passe 4, Compostura 4, Passe longo 3, Primeiro toque 3, Antecipação 3, Decisões 3, Concentração 3, Cabeceamento 3, Visão 2, Técnica 2, Força 2, Velocidade 2 |
| Lateral defensivo | DD, DE | Desarme 4, Marcação 4, Posicionamento 4, Antecipação 3, Concentração 3, Velocidade 3, Aceleração 3, Resistência 3, Trabalho de equipa 2, Passe 2, Cruzamento 1, Equilíbrio 1, Força 1 |
| Lateral ofensivo | DD, DE | Cruzamento 4, Resistência 4, Velocidade 4, Aceleração 3, Drible 3, Passe 3, Capacidade de trabalho 3, Desarme 3, Trabalho de equipa 2, Movimentação sem bola 2, Marcação 2, Posicionamento 2, Primeiro toque 2, Técnica 2 |
| Ala (linha de 3) | ALD, ALE | Resistência 5, Cruzamento 4, Capacidade de trabalho 4, Velocidade 4, Aceleração 3, Drible 3, Passe 3, Movimentação sem bola 3, Trabalho de equipa 3, Desarme 2, Marcação 2, Posicionamento 2, Primeiro toque 2, Agilidade 1 |
| Trinco | MDC | Desarme 5, Posicionamento 5, Marcação 4, Antecipação 4, Concentração 3, Capacidade de trabalho 3, Agressividade 3, Força 3, Decisões 3, Trabalho de equipa 3, Resistência 3, Passe 2, Compostura 2 |
| Médio construtor recuado | MDC | Passe 5, Passe longo 4, Visão 4, Decisões 4, Compostura 4, Primeiro toque 3, Técnica 3, Posicionamento 3, Antecipação 3, Desarme 2, Trabalho de equipa 2, Concentração 2 |
| Box-to-box | MC | Resistência 5, Capacidade de trabalho 5, Passe 3, Desarme 3, Movimentação sem bola 3, Antecipação 3, Decisões 3, Trabalho de equipa 3, Determinação 3, Remate de longe 2, Finalização 2, Velocidade 2, Aceleração 2, Força 2, Primeiro toque 2 |
| Médio criativo | MC | Passe 5, Visão 5, Técnica 4, Primeiro toque 4, Decisões 4, Compostura 3, Drible 3, Movimentação sem bola 3, Passe longo 3, Antecipação 2, Remate de longe 2, Agilidade 2 |
| Médio de cobertura | MC | Posicionamento 4, Desarme 4, Trabalho de equipa 4, Capacidade de trabalho 4, Decisões 3, Passe 3, Antecipação 3, Concentração 3, Resistência 3, Marcação 3, Compostura 2, Primeiro toque 2 |
| 10 clássico | MO | Visão 5, Passe 5, Técnica 5, Primeiro toque 4, Decisões 4, Compostura 4, Drible 3, Movimentação sem bola 3, Agilidade 3, Remate de longe 3, Finalização 2, Bolas paradas 2 |
| Segundo médio que entra na área | MO | Movimentação sem bola 5, Finalização 4, Antecipação 4, Compostura 3, Primeiro toque 3, Remate de longe 3, Drible 3, Aceleração 3, Passe 3, Capacidade de trabalho 3, Decisões 3, Técnica 2, Resistência 2 |
| Extremo clássico | ED, EE | Cruzamento 5, Velocidade 5, Aceleração 5, Drible 4, Técnica 3, Primeiro toque 3, Agilidade 3, Movimentação sem bola 3, Resistência 2, Passe 2, Capacidade de trabalho 2 |
| Extremo invertido | ED, EE | Drible 5, Finalização 4, Remate de longe 4, Aceleração 4, Velocidade 4, Técnica 4, Agilidade 4, Primeiro toque 3, Movimentação sem bola 3, Compostura 3, Passe 2, Decisões 2 |
| Finalizador | PL | Finalização 5, Movimentação sem bola 5, Compostura 4, Antecipação 4, Primeiro toque 3, Cabeceamento 3, Aceleração 3, Velocidade 3, Equilíbrio 2, Decisões 2, Técnica 2, Agilidade 2 |
| Falso 9 | PL | Primeiro toque 5, Passe 4, Visão 4, Técnica 4, Decisões 4, Movimentação sem bola 4, Compostura 4, Drible 3, Finalização 3, Agilidade 3, Antecipação 3, Trabalho de equipa 3 |
| Pivô | PL | Força 5, Cabeceamento 5, Impulsão 4, Equilíbrio 4, Primeiro toque 3, Finalização 3, Trabalho de equipa 3, Compostura 2, Movimentação sem bola 2, Passe 2, Antecipação 2, Agressividade 1 |
| Avançado de pressão | PL | Capacidade de trabalho 5, Resistência 5, Agressividade 4, Aceleração 4, Trabalho de equipa 4, Antecipação 3, Velocidade 3, Finalização 3, Movimentação sem bola 3, Determinação 3, Desarme 2, Força 2 |

### Modos

No modo `fm27`, o OVR de todos os jogadores (os do FM27 e os gerados desse modo: academias, clubes sem dados) usa esta fórmula. No modo `gerado` fica a fórmula aprovada antes (adequação aos papéis) e nenhum número derivado do FM entra no jogo — ver DECISIONS.md.

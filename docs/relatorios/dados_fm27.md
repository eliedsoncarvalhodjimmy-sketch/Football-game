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

## Bloco 2 — importação e plantéis

Gerado por `src/cli/fm27-relatorio.ts`. As listas (clubes ajustados, cinco clubes completos, donos externos) estão no relatório privado.

### Leitura do CSV

| Medida | Lido | Esperado |
|---|---:|---:|
| jogadores | 46 297 | 46 297 |
| colunas | 76 | 76 |
| ligas | 46 | 46 |
| clubes | 818 | 818 |
| principal | 21 425 | 21 425 |
| secundarios | 24 872 | 24 872 |
| emprestimos | 2614 | 2614 |

Avisos: cores por confirmar ou desconhecidas em 19 clubes (ficam cinzento/branco).

### Clubes

- 874 clubes nas ligas (antes 872; BEL1 18, BEL2 12, FRA3 18, TUR1 18): 870 reais das folhas e 4 gerados (AFR1 4).
- Com jogadores do FM27: 811. Reais sem jogadores do FM27 (plantéis gerados): 59 (19 "sem clube no FM27" e os da EUR1/AFR1, fora do save). Clubes do FM27 sem clube no jogo, ignorados: 7 (153 jogadores).
- Correspondências por confirmar: 4 (BRA2 ×3, COL1 ×1; lista no relatório privado). Rivalidades ligadas pelos nomes: 1079; marcados "(fora do jogo)" nas folhas, sem ligação: 204; sem nome exacto no mundo: 5.
- Diferenças face ao mundo gerado (872 clubes): a reputação média das ligas fica assim (reais → gerados):

| Liga | Clubes | Reputação média real | Gerada | Máx. real | Máx. gerada |
|---|---:|---:|---:|---:|---:|
| AFR1 | 24 | 55 | 47 | 74 | 69 |
| ARG1 | 30 | 55 | 58 | 83 | 83 |
| AUT1 | 12 | 46 | 49 | 69 | 70 |
| BEL1 | 18 | 51 | 52 | 72 | 75 |
| BEL2 | 12 | 34 | 31 | 55 | 40 |
| BRA1 | 20 | 67 | 67 | 84 | 84 |
| BRA2 | 20 | 45 | 44 | 70 | 58 |
| COL1 | 20 | 46 | 49 | 71 | 66 |
| CRO1 | 10 | 42 | 46 | 64 | 68 |
| CZE1 | 16 | 44 | 51 | 64 | 69 |
| DEN1 | 12 | 48 | 50 | 63 | 64 |
| ECU1 | 16 | 43 | 46 | 65 | 62 |
| ENG1 | 20 | 72 | 73 | 95 | 93 |
| ENG2 | 24 | 53 | 52 | 80 | 66 |
| ENG3 | 24 | 38 | 38 | 61 | 49 |
| ENG4 | 24 | 32 | 30 | 50 | 40 |
| ESP1 | 20 | 64 | 68 | 90 | 92 |
| ESP2 | 22 | 42 | 45 | 70 | 57 |
| EUR1 | 20 | 49 | 50 | 65 | 72 |
| FRA1 | 18 | 56 | 65 | 88 | 91 |
| FRA2 | 18 | 42 | 39 | 73 | 52 |
| FRA3 | 18 | 28 | 28 | 57 | 42 |
| GER1 | 18 | 66 | 69 | 94 | 92 |
| GER2 | 18 | 47 | 49 | 65 | 65 |
| GER3 | 20 | 33 | 37 | 44 | 51 |
| GRE1 | 14 | 46 | 52 | 67 | 74 |
| ITA1 | 20 | 63 | 70 | 87 | 97 |
| ITA2 | 20 | 40 | 44 | 55 | 59 |
| JPN1 | 20 | 50 | 54 | 66 | 68 |
| JPN2 | 20 | 38 | 40 | 56 | 48 |
| KOR1 | 12 | 49 | 50 | 64 | 63 |
| KSA1 | 18 | 51 | 51 | 79 | 76 |
| KSA2 | 18 | 32 | 29 | 46 | 40 |
| MEX1 | 18 | 60 | 57 | 81 | 77 |
| NED1 | 18 | 56 | 54 | 83 | 82 |
| NED2 | 20 | 36 | 30 | 50 | 45 |
| NOR1 | 16 | 44 | 47 | 61 | 64 |
| POL1 | 18 | 44 | 48 | 60 | 64 |
| POR1 | 18 | 61 | 55 | 86 | 87 |
| POR2 | 18 | 35 | 32 | 57 | 45 |
| SCO1 | 12 | 48 | 49 | 76 | 74 |
| SCO2 | 10 | 32 | 26 | 53 | 39 |
| SUI1 | 12 | 49 | 52 | 64 | 70 |
| TUR1 | 18 | 48 | 55 | 77 | 76 |
| TUR2 | 20 | 33 | 35 | 62 | 48 |
| UAE1 | 14 | 44 | 46 | 63 | 60 |
| URU1 | 16 | 39 | 44 | 72 | 67 |
| USA1 | 30 | 52 | 54 | 64 | 72 |

### Jogadores

| Grupo | Jogadores |
|---|---:|
| Equipas principais (FM27) | 21 176 |
| Equipas principais geradas (clubes sem dados) | 1575 |
| Sub-21 reais / gerados | 7815 / 8640 |
| Sub-18 reais / gerados | 10 789 / 6737 |
| Reserva compacta (reais) | 6364 |
| **Total no mundo** | **64 148** |

Estimativa do prompt: ~53 000 (21 400 principais + 18 400 juniores reais + 13 200 gerados), antes dos clubes fora do CSV e da reserva. Juniores gerados nos clubes com dados (abaixo do mínimo de 18): 12 731.

- Plantel principal ajustado em 78 clubes: 50 completados (menos de 22), 28 acima de 35 (214 desceram ao sub-21, 4 ficaram listados).
- Nacionalidade por confirmar ("id N"): 107. Estimados pelas fórmulas do jogo: salário 965, valor 2950, contrato 925.
- Empréstimos: 2612 (2236 na principal, 376 nos secundários); dono no jogo 2213, dono fora do mundo 399 → 252 donos externos criados ("clube fora do mundo", sem liga nem plantel). No mundo, no início: 2612 empréstimos activos. Nenhum jogador em dois plantéis: verificado.

### Memória, gravação e tempo

| Medida | Valor | Orçamento |
|---|---:|---|
| Ler os pacotes (com packs-fm27) | 1209 ms | — |
| Construir o mundo (clubes, jogadores, academia, economia) | 5482 ms | — |
| Heap depois de construir | 393,5 MB | — |
| Jogadores (arrays tipados, capacidade) | 35,7 MB | — |
| Fotografia dos jogadores (binário / gzip) | 18,9 MB / 3,3 MB | ~20 MB por época |
| Fotografia depois de 52 semanas (gzip) | 4,6 MB | — |
| Histórico de uma época (gzip) | 147 KB | — |
| Semana do mundo (média / p99 / máx., 52 semanas) | 342 / 825 / 825 ms | < 2 s |
| Heap no fim | 448,9 MB | — |
| Problemas de integridade e vagas | 0 | 0 |

A gravação do jogo é o registo (semente, clube, comandos), de poucos KB; a fotografia binária dos jogadores mede o que custaria guardar o estado completo. Em 25 épocas, com o histórico podado e uma fotografia por época, fica bem abaixo de 500 MB.


## Bloco 4 — calibração nos dois modos, finanças por rácio e estabilidade

Sem nomes de clubes nem de jogadores. A lista dos clubes cujo orçamento salarial das folhas difere da massa real está no relatório privado (`docs/relatorios/privado/bloco4_financas.md`, fora do repositório). As decisões estão no DECISIONS 260.

### 10 000 jogos por motor (ligas de nível 1, semente fixa)

| Modo | Motor | Golos | Casa | Empates | 0-0 |
|---|---|---|---|---|---|
| gerado | rápido | 2,57 | 44,9 % | 24,5 % | 8,0 % |
| gerado | detalhado | 2,59 | 45,6 % | 24,4 % | 7,3 % |
| fm27 | rápido | 2,50 | 44,6 % | 26,8 % | 8,3 % |
| fm27 | detalhado | 2,61 | 44,1 % | 28,8 % | 7,8 % |

- **Bandas dos testes (Prompt 2):** golos 2,4–2,8, casa 41–49 %, empates 22–30 %, 0-0 5–10 %. O detalhado fica a menos de 0,15 golos do rápido. Tudo passa nos dois modos.
- **Penáltis:** convertidos ~0,79 (banda 0,70–0,84). Nos desempates, ~0,74 (banda 0,68–0,82).
- **Empates:** o fm27 tem 2–4 pontos percentuais mais do que o gerado. As ligas reais são mais equilibradas: as diferenças de força entre equipas são menores. Não há parâmetros comuns que ponham os dois modos dentro de 25–27 %. Os dois ficam dentro das bandas dos testes.

### Épocas (3 épocas, todas as ligas, semente 2026)

| Modo | Golos | Casa | Empates | 0-0 | 5+ golos |
|---|---|---|---|---|---|
| gerado | 2,60 | 45,2 % | 24,7 % | 7,5 % | 12,3 % |
| fm27 | 2,52 | 44,7 % | 26,3 % | 8,3 % | 11,5 % |

As 6 sementes ficam dentro das bandas de campeões e de resultados da Fase 1 nos dois modos. Antes de mexer em parâmetros mostrei as causas:
- **5+ golos no gerado:** a base 1,31 dava 13,3 %; voltou a 1,278.
- **0-0 no fm27:** ficava em 8,71 % (limite 8,7 %); o ρ passou de −0,01 a 0.

### Sensibilidade

+6 pontos em cada um dos 59 atributos (50 visíveis e 9 ocultos) mexe na acção ou no efeito certo, no sentido certo. No jogo:
- +6 em finalização dá mais golos;
- +6 em reflexos dá menos golos sofridos;
- as bolas paradas da geração acompanham cantos e livres.

### 20 épocas

| Modo | OVR médio dos 18 melhores (ligas de nível 1) | Integridade, sem NaN | Administrações |
|---|---|---|---|
| gerado | deriva ≤ 3 (+1,9) | sim | raras |
| fm27 | deriva ≤ 3 | sim | raras |

- **Causa da deriva inicial no fm27 (+3,7):** as academias sorteavam o potencial na escala do gerado (p99 89, p99,9 98), muito acima dos juniores reais do FM27 (p99 77, p99,9 85).
- **Correcção:** o intake do fm27 passa à escala dos juniores reais (`ESCALA_TABELA_FM`). Passa a ficar em p50 51, p90 67, p99 77, p99,9 83, contra 52, 65, 77, 85 dos reais.

### Finanças do fm27 por rácio

Os dados das folhas ficam como vêm; o motor adapta-se:
- **Adeptos activos:** a base é o número mostrado; as receitas e a assistência usam activos = base até 2 M e 2 M × (base/2 M)^0,5 acima disso.
- **Massa salarial:** manda a soma dos salários do FM27; o orçamento das folhas fica como referência na ficha.
    - Em 735 de 870 clubes difere mais de 25 %: em 698 a massa real fica abaixo, em 37 acima. A mediana é 0,51× o orçamento.
- **Dívida inicial:** o banco fica até 1,2× a receita e o excesso é do dono. O juro e o prazo são por rácio: o serviço anual não passa de 12 % da receita.
- **Sanções:** por rácio, com uma folga herdada que desce até zero em 10 épocas.
- **Injecção do dono:** pode cobrir a massa salarial acima de 0,7× a receita.

| Uma época no fm27 | Antes | Depois |
|---|---|---|
| Administrações | 46 | 0 |
| Recuperações judiciais | 36 | 0 |
| Proibições de contratar | 362 | 24 |
| Pontos retirados | 171 | 12 |
| Clubes com caixa negativa | 71 | 19 |

### Modos e ficheiros

- **Sem a importação** (`packs-fm27/` ausente): o modo fm27 corre exactamente como o gerado, com um aviso.
- **Testes:** os mesmos testes correm em gerado, em fm27 e em fm27 sem os ficheiros.
- **Fora do repositório (`.gitignore`):** `data/fm27/`, `packs-fm27/`, `docs/relatorios/privado/` e `logos/`.

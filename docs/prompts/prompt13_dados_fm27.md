# FutCEO — Prompt 13: dados do FM27, novos atributos e academias reais (v2, calibrado)

> Cópia corrigida com as respostas à PARAGEM 0 (Dezembro de 2026). Alterações marcadas com *(corrigido)*.

> Cola isto numa sessão do Claude Code, no branch de trabalho. Antes, coloca em `data/fm27/`: `futceo_jogadores_fm27.csv` e `fm27_mapa_clubes.csv` (proposta de correspondência de clubes). Cada bloco termina numa PARAGEM: mostra o resultado e espera a minha aprovação.
> Se a sessão ficar longa, pára na PARAGEM 2 e abre uma sessão nova para os blocos 3 e 4 (cola este documento e diz "continua no Bloco 3"). Um commit por bloco aprovado.

## 0. Regras
- NÃO refaças o que está aprovado. Isto altera jogadores, plantéis, academia e motor.
- Números, pesos e limites em `src/config/`; interpretações em `DECISIONS.md`.
- Motor puro e determinístico (semente). Semana mundial abaixo de 2 s. Testes anteriores verdes.
- Uso pessoal: o CSV e o mapa de clubes não vão para repositórios nem publicações públicas. Confirma o `.gitignore` para `data/fm27/` e para qualquer ficheiro derivado (importações, saves de teste, relatórios com listas de jogadores).
- **Modo publicável:** uma opção `DATA_SOURCE = fm27 | gerado` em `src/config/`. Com `gerado`, o jogo corre sem nenhum dado do FM e sem alterar código (jogadores, nomes e números gerados pelo motor). Os testes correm nos dois modos. Se o jogo for publicado, só o modo `gerado` vai no pacote.
- Os ficheiros `.xlsx` antigos do projecto NÃO são entrada: têm OVR provisório (38 + 0,2582 × CA, máximo ~88), alturas e valores estimados. A única fonte é o CSV.
- A escala antiga de ~23 000 jogadores deixa de ser limite.
- Fala comigo em português de Portugal.

## 1. O ficheiro (confirma estes números na leitura)
Verificados antes de escrever este documento; se a leitura der outra coisa, pára e diz-me.
- 46 297 jogadores, 46 ligas, 818 clubes, 76 colunas, `fm_uid` único. Todos os clubes têm equipa principal.
- `equipa`: "principal" (21 425) ou começada por "secundária" (24 872).
- Secundários: 14 839 até 18 anos, 8 120 dos 19 aos 21, 1 913 com 22 ou mais.
- 965 com salário 0 ou vazio; 2 952 sem valor; 925 sem `contrato_fim`; 2 pares com o mesmo nome e data de nascimento (`fm_uid` diferentes: ficam os dois); 1 149 com liga aproximada (676 ECU1 e 473 KSA2).
- Nenhum contrato termina antes de 1 de Julho de 2026 e nenhum começa depois do arranque do save.
- Idades de 15 a 49. `idade` do ficheiro vale para a data do save; recalcula-a de `data_nascimento` na data de início do mundo (config).
- **Empréstimos (2 614):** `clube` é o clube ONDE JOGA e `clube_dono` é o dono (nunca iguais). 2 238 estão na principal e 376 nos secundários. Em 396 o dono não existe no CSV (clube fora das 46 ligas). Nos secundários que não são empréstimos, `clube` é o clube-mãe da equipa B.
- **Nacionalidade:** 162 nomes de país em inglês *(corrigido: os 182 contavam os 20 ids "id N")* (incluindo England, Scotland, Wales e Northern Ireland como países distintos) e 108 jogadores com valor não resolvido do tipo "id 25" (20 ids diferentes).
- **Tamanho das equipas principais:** mediana 25. 53 clubes com menos de 22 (o extremo é Najran, KSA2, com 6) e 28 com mais de 35 (o extremo é o Independiente del Valle, ECU1, com 75). Ver 2.2.
- **Nomes de clubes do FM:** muitos vêm com nomes alternativos (ex.: ITA1 "Blu-neri Milano" = Inter, "Casciavit Milano" = Milan, "Capitolini Celesti" = Lazio, "Lago" = Como; ESP1 "Real Hispalis" = Betis; BRA1/BRA2 por siglas). Ver `fm27_mapa_clubes.csv`.

## Bloco 0 — Diagnóstico (só ler)
Em até 40 linhas: lista actual de atributos e onde cada um é lido (motor rápido, detalhado, 2D, treinador, evolução, valor, scouting, interface); estrutura actual dos plantéis, sub-18, sub-21 e prospectos; formato do save; clubes do jogo sem correspondência no CSV e vice-versa (usa o mapa, não o adivinhes); como o jogo trata hoje empréstimos e clubes donos fora do mundo; plano de ficheiros e de migração.
**PARAGEM 0.**

## Bloco 1 — Atributos
Escala 1–20 sem conversão. Arrays tipados (Uint8Array). Os 52 atributos do CSV estão todos cobertos na tabela.

| Grupo | CSV → jogo |
|---|---|
| Técnicos | crossing→cruzamento, dribbling→drible, finishing→finalização, first_touch→primeiro toque, heading→cabeceamento, long_shots→remate de longe, marking→marcação, passing→passe, tackling→desarme, technique→técnica |
| Bolas paradas | corners→cantos, free_kick_taking→livres, penalty_taking→penáltis, long_throws→lançamentos longos |
| Mentais | aggression→agressividade, anticipation→antecipação, bravery→coragem, composure→compostura, concentration→concentração, decisions→decisões, determination→determinação, flair→criatividade, leadership→liderança, off_the_ball→sem bola, positioning→posicionamento, teamwork→trabalho de equipa, vision→visão, work_rate→capacidade de trabalho |
| Físicos | acceleration→aceleração, agility→agilidade, balance→equilíbrio, jumping_reach→impulsão, natural_fitness→forma física natural, pace→velocidade, stamina→resistência, strength→força |
| Guarda-redes | aerial_reach→jogo aéreo, command_of_area→comando da área, communication→comunicação, eccentricity→excentricidade, handling→pega, kicking→pontapé, one_on_ones→um-contra-um, punching→socar, reflexes→reflexos, rushing_out→saídas, throwing→lançamento com a mão |
| Ocultos | consistency→consistência, dirtiness→jogo sujo, important_matches→jogos importantes, injury_proneness→propensão a lesões, versatility→versatilidade |

- Gerados (não vêm no CSV): profissionalismo, ambição, adaptabilidade, pressão. Semente = `fm_uid`; correlacionar de leve com determinação (profissionalismo, ambição) e jogos importantes (pressão).
- Derivado: passe longo = 0,5 passe + 0,25 técnica + 0,25 visão. O antigo "jogo com os pés" do GR = média de pontapé, primeiro toque e passe. "Bolas paradas" antigo é substituído pelos quatro.
- Altura: não vem no ficheiro; gerar a partir da impulsão e posição, marcada "gerada".
- Pés: pe_esquerdo e pe_direito (1–20).
- Posições: GK→GR, DC→DC, DR→DD, DL→DE, WBR→ALD, WBL→ALE *(corrigido; também nas secundárias: "DR;WBR" fica DD natural com ALD secundária)*, DM→MDC, MC→MC, AMC→MO, AMR e MR→ED, AML e ML→EE, STC→PL. A primeira é a natural; as secundárias dão familiaridade.
- OVR (1–100): calculado dos atributos pelos pesos de posição, calibrado contra CA (melhores do mundo 90–93; titular europeu médio ~70). Não usar CA/2.
- **Aceitação do OVR:** a relação entre o OVR calculado e o CA (jogadores da principal, por grupo de posição: GR, DC, laterais, MDC, MC, MO, extremos, PL) tem de ter R² ≥ 0,95 nos jogadores de campo e ≥ 0,85 nos GR. Uma regressão linear simples dos atributos sobre o CA já dá 0,95–0,97 (GR 0,85), por isso é um piso realista. Se ficar abaixo, mostra a causa.
- Potencial: função monótona de PA na mesma escala, nunca abaixo do OVR, máximo 95. O CA não entra no motor.

**PARAGEM 1:** tabela de pesos por posição e papel, dispersão CA vs OVR com os R², 20 jogadores de exemplo e os 20 melhores.

## Bloco 2 — Importação e plantéis
### 2.1 Importador
- Script em Node que valida o CSV e gera `players.csv` por pacote de país. Prioridade: edições manuais > FM27 > gerado.
- Idade calculada de `data_nascimento` na data de início do mundo (config).
- **Clubes:** usa `fm27_mapa_clubes.csv` como proposta. Estados: "automática", "manual (confirmar)" (95 clubes; todos os nomes alternativos do FM e as siglas do Brasil), "SEM clube no FM27" (19), "clube FM27 SEM clube no jogo" (7, em ECU1 e KSA2) e "liga fora do save" (AFR1 e EUR1). `id_clube_folhas` é o id das folhas do projecto, que pode não ser o id do jogo: liga pelo nome. Nunca adivinhar correspondências duvidosas: lista as "manual" que não encontres e espera a minha confirmação.
- Mapa editável também para países (nomes em inglês do FM → países do jogo) e ligas. Os 108 jogadores com "id N": nacionalidade pelo país do clube, marcada "por confirmar".
- Salário 0 ou vazio, valor vazio e `contrato_fim` vazio: calcular pelas fórmulas do jogo (Prompt 6b; contrato de 1 a 3 anos conforme idade e estatuto) e marcar "estimado".
- **Empréstimos:** o jogador pertence à lista do clube onde joga; `clube_dono` guarda o dono. Se o dono não existe no jogo (396 casos), cria um dono externo mínimo ("clube fora do mundo") só para o regresso no fim do empréstimo. Nenhum jogador entra em dois plantéis.
- Contratos e estatuto importados.
- Clubes e ligas do jogo sem dados continuam gerados.
- *(acrescentado)* **Tamanho das ligas:** segue-se o mapa (FM27 e decisões do utilizador) em BEL1 (18), BEL2 (12), FRA3 (18) e TUR1 (18). Antes de mexer, mostrar o impacto no calendário, nas subidas/descidas e nas vagas europeias; se for grande, parar e perguntar.
- *(acrescentado)* **AFR1** não tem dados do FM: fica como está e sai deste prompt. Os 7 clubes do FM27 sem clube no jogo ignoram-se por agora.
- *(acrescentado)* **Correspondências manuais:** as 95 confirmadas como estão no mapa; BRA2 Athletic, Novorizontino e Londrina, e COL1 Internacional de Bogotá usam-se e ficam "por confirmar" no relatório.
- *(acrescentado)* **Clubes reais (obrigatório):** no modo FM27 não há clubes fictícios. `data/fm27/clubes_reais_folhas.csv` (870 clubes: cidade, estádio, cores, rivais, reputação, donos, orçamentos, patrocinador) dá os clubes do jogo: liga pelo `id_liga` e pelo nome (não pelos ids das folhas); os clubes do jogo que não existam no CSV ficam gerados; os do CSV sem equivalente criam-se; tudo fora do repositório. Mostrar na PARAGEM 2 as diferenças face aos 872 clubes gerados.
- *(acrescentado)* **Gravações:** guardar a origem dos dados e a assinatura do CSV; recusar com aviso quando não batem.

### 2.2 Plantel principal
- Os "principal" ficam na equipa principal, qualquer que seja a idade.
- Menos de 22 (53 clubes): completar com os melhores secundários de 19+ do clube.
- Mais de 35 (28 clubes): os excedentes de menor pontuação com 21 ou menos descem ao sub-21; os restantes ficam como "excedentes" (listados para empréstimo ou venda). Mostra a lista dos clubes afectados.

### 2.3 Academia (secundários, por idade)
- **Sub-18:** 15–18 anos. **Sub-21:** 19–21 anos.
- Máximo 23 por escalão, mínimo 18 (config).
- Escolher os melhores de cada clube:
  - sub-18: pontuação = 0,35 OVR + 0,65 potencial;
  - sub-21: pontuação = 0,6 OVR + 0,4 potencial.
- Primeiro garantir 3 GR, 6 defesas, 6 médios e 3 avançados (se existirem); depois por pontuação.
- "Fora da curva": jogador de sub-18 com OVR e potencial acima do nível do sub-18 do clube pode ir para o sub-21.
- Falta de jogadores: gerar até 18, marcados "gerado", nunca melhores do que a mediana dos reais desse clube e escalão (sem reais, usar a reputação do clube).
- Excedentes de 15–17: vão para a reserva compacta e saem pela proposta do gestor na passagem de época *(corrigido: os prospectos não se reintroduzem — Prompt J1)*.
- Excedentes de 18–21 e secundários de 22+ não promovidos: reserva compacta do clube, disponível para empréstimo, venda ou promoção.
- Nenhum jogador real é apagado.

### 2.4 Estimativa a confirmar
Com 23/18: ~21 400 principais + ~18 400 juniores reais + ~13 200 juniores gerados ≈ **53 000** (antes de ajustes e dos clubes fora do CSV). Mostra os números reais, memória, tamanho do save e tempo de carregamento. Se passar os orçamentos (~20 MB por época, <500 MB em 25 épocas), propõe: registo compacto para reservas e clubes distantes, carregamento por país, ou mínimo de 16. Não cortes sem me perguntar.

**PARAGEM 2:** relatório de importação, correspondências por confirmar, empréstimos (quantos, donos externos criados), 5 clubes completos (grande, médio, pequeno, com poucos juniores, com muitos), totais e benchmark.

## Bloco 3 — Atributos nas fórmulas
Valor da acção = soma ponderada dos atributos. Duelo = 0,5 + K × (ataque − defesa), com K e limite de ±10 já aprovados. Pesos iniciais em `src/config/accoes.ts`:

| Acção | Quem ataca / executa | Quem se opõe |
|---|---|---|
| Passe curto | passe .45, decisões .2, técnica .15, visão .1, trabalho de equipa .1 | antecipação .4, posicionamento .4, concentração .2 |
| Passe longo | passe longo .5, visão .3, técnica .2 | antecipação .4, posicionamento .4, impulsão .2 |
| Recepção | primeiro toque .6, compostura .2, equilíbrio .2 | agressividade .3, marcação .4, capacidade de trabalho .3 |
| Drible | drible .35, agilidade .2, aceleração .15, equilíbrio .1, técnica .1, criatividade .1 | desarme .45, posicionamento .2, agilidade .15, antecipação .1, força .1 |
| Corrida em profundidade | sem bola .35, velocidade .3, aceleração .25, antecipação .1 | posicionamento .35, velocidade .3, concentração .2, marcação .15 |
| Cruzamento | cruzamento .65, técnica .2, decisões .15 | posicionamento .4, marcação .35, antecipação .25 |
| Duelo aéreo | cabeceamento .35, impulsão .35, força .15, coragem .15 | impulsão .35, cabeceamento .25, marcação .2, coragem .1, força .1 |
| Choque / proteger a bola | força .45, equilíbrio .35, coragem .2 | força .4, agressividade .3, desarme .3 |
| Finalização | finalização .5, compostura .25, técnica .15, sem bola .1 | GR: reflexos .4, um-contra-um ou posicionamento .35, pega .15, concentração .1 |
| Remate de longe | remate de longe .65, técnica .25, criatividade .1 | GR: reflexos .45, posicionamento .35, pega .2 |
| Isolado | finalização .4, compostura .35, drible .15, decisões .1 | um-contra-um .5, saídas .2, reflexos .2, decisões .1 |
| Penálti | penáltis .6, compostura .3, pressão .1 | reflexos .5, antecipação .3, agilidade .2 |
| Livre directo | livres .7, técnica .2, compostura .1 | GR: posicionamento .4, reflexos .4, comunicação .2 (barreira) |
| Canto | cantos .75, técnica .25 | segue para duelo aéreo |
| Lançamento longo | lançamentos longos .85, força .15 (só acima de um mínimo) | segue para duelo aéreo |
| Cruzamento sobre o GR | — | jogo aéreo .4, comando da área .35, coragem .1, comunicação .15 |
| Saída em profundidade | — | saídas .5, aceleração .25, decisões .25 |
| Reposição do GR | pontapé (longa) ou lançamento com a mão (curta) .7, decisões .3 | pressão adversária |
| Pressão | capacidade de trabalho .35, resistência .25, trabalho de equipa .2, agressividade .2 | compostura .4, primeiro toque .3, decisões .3 |

### Efeitos que não são duelos
- **Escolher segurar ou socar:** socar alto aumenta a tendência de socar; pega decide se a defesa dá ressalto.
- **Excentricidade:** mais acções de risco do GR, boas e más.
- **Criatividade:** mais tentativas de jogadas imprevistas; com decisões baixas, mais perdas.
- **Agressividade, jogo sujo e desarme:** faltas e cartões; desarme alto reduz faltas.
- **Consistência:** variação do rendimento de jogo para jogo.
- **Jogos importantes e pressão:** finais, derbies, decisões e penáltis (±5% no máximo).
- **Determinação:** reacção em desvantagem. **Liderança e comunicação:** moral e erros colectivos.
- **Concentração e decisões:** erros, sobretudo nos últimos 15 minutos.
- **Resistência, forma física natural, capacidade de trabalho:** cansaço e recuperação.
- **Propensão a lesões e forma física natural:** risco e duração das lesões.
- **Versatilidade e adaptabilidade:** penalização fora de posição e aprendizagem de posições e tácticas.
- **Pé fraco:** penaliza passe, cruzamento e remate com esse pé.
- **Profissionalismo e ambição:** evolução, renovações e transferências.

### Integração
- Motor detalhado e 2D usam as acções; o modo rápido usa ratings de equipa calculados com os mesmos atributos (não duplicar fórmulas).
- **Desempenho:** pré-calcular o valor de cada acção por jogador (cache) e o rating de cada equipa uma vez por semana ou quando mudar o plantel, a táctica ou o onze. Com ~53 000 jogadores, nada se recalcula por lance se o atributo não mudou.
- O treinador escolhe marcadores de penáltis, livres, cantos e lançamentos pelo atributo; eu posso alterar no meu clube.
- Actualizar evolução, envelhecimento, intake e geração para todos os atributos, com perfis por posição e idade.
- Scouting e nevoeiro cobrem os novos atributos. Interface: ficha por grupos, legível a 390 px.
- Migração: saves antigos continuam a abrir, com aviso; os dados reais só entram em jogos novos.

**PARAGEM 3:** lista de cada atributo e onde é lido (nenhum pode ficar sem uso), e 2 relatos de jogo com lances explicados.

## Bloco 4 — Calibração e testes
- Teste de sensibilidade por atributo: subir 6 pontos muda a métrica esperada no sentido certo, em amostra grande.
- 10 000 jogos nos dois modos dentro das bandas do Prompt 2 (~2,6 golos, casa ~45%, empates 25–27%, penálti ~0,76).
- 6 sementes: bandas de campeões da Fase 1. Se falharem, mostra a causa antes de mexer em limites.
- 20 épocas: deriva do OVR ≤ 3, 0 posições em falta, academias entre os limites, os dados reais não colapsam face aos gerados.
- Determinismo, integridade (`fm_uid` único, ninguém em dois plantéis, empréstimos com dono válido, idades dentro do escalão), memória, save e semana mundial no telemóvel/tablet.
- Os mesmos testes correm com `DATA_SOURCE = gerado`, sem nenhum ficheiro do FM presente.

**PARAGEM FINAL:** relatório em `docs/relatorios/dados_fm27.md`, testes verdes e commit.

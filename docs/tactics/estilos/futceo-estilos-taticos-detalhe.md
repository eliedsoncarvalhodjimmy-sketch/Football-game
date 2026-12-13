# FutCEO — Guia Táctico por Estilo (Motor 2D/3D)

Documento de apoio ao motor de simulação. Para cada um dos 8 estilos: ideia, formações, movimentos e posicionamento por fase, jogadas ensaiadas, perfis ideais, confrontos, texto de comentário e adaptação à qualidade do plantel.

**Regra de ouro:** este documento descreve o COMPORTAMENTO (quem se move para onde, quando e porquê). Os NÚMEROS (linha defensiva, largura, intensidade de pressão, risco de passe, etc.) vivem só na secção 8 de `futceo-motor-2d-tactico.md` (tabela 8.1). Aqui não se repete nenhum valor dessa tabela. Quando este documento diz "linha alta" ou "pressão intensa", o motor lê o valor na 8.1.

Fases usadas (as mesmas do motor): `ATQ_CONSTRUCAO`, `ATQ_CRIACAO`, `ATQ_FINALIZACAO`, `TRANS_ATQ_DEF`, `DEF_ORGANIZADA`, `TRANS_DEF_ATQ`, `BOLA_PARADA`.

---

## 0. Conhecimento Táctico (CT) — atributo do treinador

### 0.1 O que é
O CT é um atributo **do treinador**, de 1 a 20. Mede quanto o treinador compreende e consegue organizar e ensinar as ideias de um estilo. Decide **que fases do estilo a equipa consegue aplicar como desenhado**. Não é um atributo do jogador: os jogadores executam com os seus atributos mentais e técnicos e com a familiaridade com o estilo (ver 0.5).

### 0.2 Um valor por fase (decisão do Eliedson)
O treinador tem **sete valores de CT**, um por fase do jogo: construção, criação, finalização, perda da bola, defesa organizada, recuperação e bola parada. Assim um treinador pode ser muito bom a organizar o bloco defensivo e fraco a montar a pressão. Isto dá perfis de treinador diferentes e decisões reais ao contratar.

Cada fase de cada estilo tem um **CT mínimo**. O treinador aplica a fase como desenhada se o seu CT dessa fase atingir o mínimo.

Relação com o Prompt 7: o atributo `táctica` que já existe passa a ser a média destes sete valores (ou é substituído por eles). **Decisão pendente do Eliedson.**

### 0.3 Os cinco níveis

| Nível | CT | Nome | O que o treinador consegue |
|---|---|---|---|
| 1 | 1–5 | Iniciado | Só dá instruções simples. A equipa joga por intuição e perde referências quando a fase muda. |
| 2 | 6–9 | Básico | Organiza as tarefas simples da fase. Falha as transições. |
| 3 | 10–12 | Competente | Monta as rotinas do estilo e lê as transições. Erra em situações novas. |
| 4 | 13–16 | Avançado | Antecipa, prepara jogadas ensaiadas e ajusta durante o jogo. |
| 5 | 17–20 | Mestre | Constrói sistemas complexos e a equipa executa-os com autonomia. |

### 0.4 O que acontece abaixo do mínimo
1. **A fase não desaparece: degrada.** O motor troca para o comportamento de recurso indicado na tabela de cada estilo (a "queda"). Quanto maior a diferença para o mínimo, mais forte a degradação (proporcional, não tudo-ou-nada).
2. **A fase mais exigente trava o estilo.** Um estilo só rende por inteiro se todas as suas fases-chave estiverem acima do mínimo.
3. **As jogadas ensaiadas só disparam** se o CT do treinador na fase da jogada atingir o mínimo dessa jogada.
4. **Efeitos na simulação** (valores em config): posição sem bola mais imprecisa, atraso na reacção a gatilhos e menor sincronia da linha defensiva.

### 0.5 O que fica do lado dos jogadores
- **Familiaridade com o estilo** (o "entrosamento com a táctica" do Prompt 2, 1.3): sobe com jogos e treino nesse estilo e desce se deixa de ser usado. A subida depende do `oc_adaptabilidade` do jogador e da qualidade táctica do treinador.
- **Atributos mentais** (`decisoes`, `posicionamento`, `antecipacao`, `trabalho_equipa`, `concentracao`, `sem_bola`): determinam o quão bem cada jogador executa o que o treinador desenhou. Cada estilo valoriza uns mais que outros (secção 5 de cada estilo).
- O elo mais fraco de uma zona (defesa, meio, ataque) conta além da média: um jogador muito abaixo numa posição-chave gera falhas locais.

### 0.6 Escada de dificuldade dos estilos
| Exigência de CT | Estilos |
|---|---|
| Baixa | Jogo Direto, Bloco Médio-Baixo |
| Média | Contra-ataque, Pelas Alas, Catenaccio |
| Alta | Gegenpressen, Tiki-Taka |
| Muito alta | Futebol Total |

O Catenaccio é de exigência média porque a organização é rígida e repetitiva, mas um erro de concentração custa golo.

### 0.7 Mudar de estilo
O treinador mantém o seu CT, mas a **familiaridade dos jogadores** com o novo estilo arranca baixa. Trocar de estilo a meio da época tem custo. A subida é mais rápida nos estilos de CT baixo.

### 0.8 Como o treinador evolui
Evolução proposta (a validar): experiência em jogos e anos de carreira, cursos e licenças (Prompt 7), e estudo de adversários. Treinadores jovens têm CT baixo em fases que nunca praticaram.

---

## Modelo de cada estilo (modelo fixo)

Cada secção tem: 1) Ideia e origem, 2) Formações típicas, 3) Movimentos por fase (com CT mínimo), 4) Jogadas ensaiadas, 5) Perfis ideais, 6) Pontos fortes, fracos e confrontos, 7) Comentário e imprensa, 8) Adaptação à qualidade do plantel.

**Sobre os confrontos (secção 6 de cada estilo):** descrevem tendências como testes de validação (ex.: "contra X, esperar mais bolas perdidas em zona Y"). Não são bónus nem penalizações codificadas. O resultado sai da simulação; os testes confirmam que a tendência aparece.

**Sobre o "CT mín." nas tabelas:** é o CT mínimo do **treinador** nessa fase.

**Sobre as jogadas ensaiadas:** são extensões da secção 11 (pattern plays) do documento principal. Cada uma tem identificador, gatilho, passos, CT mínimo e como falha. O ID segue o formato `ESTILO-NN`.

---

# 1. Tiki-Taka (posse e jogo de posição)

## 1.1 Ideia e origem
Ganhar pelo controlo da bola: se a bola é nossa, o adversário não ataca. Passes curtos, triângulos por todo o campo, equipa compacta para estar sempre perto da bola. Vem do futebol total holandês, refinado no Barcelona de Cruyff e Guardiola e na Espanha de 2008–2012. A ideia central não é "passar muito", é **mover o adversário até abrir um espaço** e só então penetrar.

## 1.2 Formações típicas
- 4-3-3 com trinco (o clássico): defesa a 4, um pivô, dois interiores, três da frente.
- 4-3-3 com falso 9: o avançado recua e arrasta um central.
- 3-4-3 com losango no meio: uma linha de 3 constrói, o meio faz losango.
- 4-2-3-1 de posse: dois médios recuados fazem de apoio constante.

## 1.3 Movimentos e posicionamento por fase

| Fase | Posicionamento e movimentos | CT do treinador (mín.) | Queda se faltar CT |
|---|---|---|---|
| `ATQ_CONSTRUCAO` | GR joga como 11.º jogador (oferece linha de passe). Centrais abrem em largura. Trinco desce entre os centrais ou fica à frente deles. Laterais sobem para largura média. Interiores ficam nos "meios-espaços" (entre lateral e centro). Triângulos em todas as zonas: cada portador tem 2 opções de passe a distâncias curtas. | Alto (14) | Passes laterais em excesso, perde-se a bola em zona perigosa ("posse estéril"). |
| `ATQ_CRIACAO` | Extremos abrem em largura para esticar a linha. Falso 9 ou avançado recua para criar superioridade no meio. Interior do lado fraco entra por dentro. Rotações: lateral e extremo trocam de lugar, interior ocupa a posição do extremo. Objectivo: o adversário contrai e abre-se um corredor. | Alto (15) | Todos pedem a bola ao pé, nenhum corre em profundidade: ataque lento e previsível. |
| `ATQ_FINALIZACAO` | Entrada em triângulo na área: passe de ruptura para um corredor aberto, ou passe de trás para um chegador. Extremo do lado fraco ataca o segundo poste. Pelo menos 3 jogadores na área em cruzamento baixo. | Médio-alto (13) | Remate de fora sem ângulo, poucos jogadores na área. |
| `TRANS_ATQ_DEF` | Pressão imediata à perda ("regra dos 5–6 segundos"): os 2–3 mais próximos fecham o portador, os outros bloqueiam linhas de passe. Os defesas sobem em bloco para não deixar espaço atrás. | Alto (14) | Equipa desfaz-se: uns pressionam, outros recuam, abrem-se buracos. |
| `DEF_ORGANIZADA` | Bloco médio-alto, compacto. Pressão com gatilho: passe para trás, mau primeiro toque ou lateral encurralado. Defender em zona, com cobertura mútua. | Médio (11) | Linha desalinhada, jogadores soltos de marcação. |
| `TRANS_DEF_ATQ` | Recuperada a bola, não se corre às cegas: o 1.º passe vai para o apoio mais próximo e a equipa volta à construção. Se o adversário estiver desorganizado, um passe vertical rápido. | Médio (11) | Contra-ataque desorganizado, a bola perde-se logo. |
| `BOLA_PARADA` | Ofensivas: jogadas curtas ensaiadas (não cruzamento directo). Defensivas: marcação mista. Ver 1.4. | Médio (10) | Cruzamentos simples. |

## 1.4 Jogadas ensaiadas

**TIKI-01 — Saída em triângulo com GR** *(ATQ_CONSTRUCAO)*
- Gatilho: pressão alta do adversário com 2 avançados.
- Passos: GR passa ao central aberto → central devolve ou toca ao trinco, que desceu entre centrais → o lateral desmarca-se em largura → passa a bola ao interior no meio-espaço, que já chegou livre.
- CT do treinador (mín.): 14. Falha se o GR tiver `passe`/`tecnica` baixos ou se o trinco não ler a pressão.
- Falha: bola perdida no 1.º passe, ocasião de golo para o adversário.

**TIKI-02 — Terceiro homem** *(ATQ_CRIACAO)*
- Gatilho: adversário fecha o meio.
- Passos: A toca a B (interior) que "agarra" o marcador → B devolve a um C que vem de trás em corrida → C recebe de frente com espaço.
- CT do treinador (mín.): 15. Exige `sem_bola` e `antecipacao` do C.
- Falha: C não corre, B fica preso com bola e marcado.

**TIKI-03 — Sobreposição e recuo** *(ATQ_FINALIZACAO)*
- Gatilho: extremo isolado no corredor, lateral livre.
- Passos: extremo corta para dentro e atrai o lateral adversário → lateral sobe por fora (sobreposição) → receber e cruzar rasteiro à entrada da área onde chega um interior.
- CT do treinador (mín.): 13. Exige `cruzamento` no lateral e `sem_bola` no interior.
- Falha: o cruzamento sai alto para um avançado sem apoio.

**TIKI-04 — Canto curto** *(BOLA_PARADA)*
- Gatilho: canto ofensivo.
- Passos: batedor toca curto a um colega que vem ao encontro → troca de passes para mudar o ângulo → cruzamento rasteiro ao poste ou remate de fora.
- CT do treinador (mín.): 10.
- Falha: adversário recupera a bola e sai em contra-ataque (risco real).

## 1.5 Perfis ideais por posição

| Posição | Atributos-chave | Notas |
|---|---|---|
| GR | `passe`, `tecnica`, `compostura`, `gr_jogo_pes` | Joga com os pés; não pode ter medo da bola. |
| DC | `passe`, `primeiro_toque`, `compostura`, `decisoes`, `antecipacao` | Central construtor, não apenas "duro". |
| Lateral | `passe`, `resistencia`, `sem_bola`, `trabalho_equipa` | Sobe e desce; precisa fôlego. |
| Trinco / pivô (MDC) | `passe`, `visao`, `posicionamento`, `decisoes`, `desarme` | A peça mais crítica: lê pressão e distribui. |
| Interior (MC) | `primeiro_toque`, `passe`, `visao`, `sem_bola`, `tecnica` | Sem pressa na decisão, pouco físico. |
| Extremo | `drible`, `agilidade`, `primeiro_toque`, `trabalho_equipa` | Alarga o campo e ataca o 1×1. |
| Falso 9 | `passe`, `visao`, `primeiro_toque`, `sem_bola`, `tecnica` | Joga de costas e liga. |

Físico pesa pouco; técnica e leitura de jogo pesam muito. Altos fortes de cabeça não são prioridade.

## 1.6 Pontos fortes, fracos e confrontos
- **Fortes:** controlo da bola, poucos remates sofridos, boa recuperação por pressão imediata.
- **Fracos:** perda de bola na construção (ocasiões contra), vulnerável ao contra-ataque e a bolas longas nas costas da linha alta.
- **Teste (tendência):** contra Contra-ataque e Jogo Direto espera-se mais ocasiões de contra-golpe sofridas; contra Bloco Médio-Baixo espera-se muita posse e poucos remates de qualidade se o CT for baixo.

## 1.7 Comentário e imprensa
- Comentador: "Estão a mover o adversário de um lado para o outro, à procura da brecha." / "A equipa respira pelo trinco."
- Imprensa em derrota por contra-golpes: "Posse sem ideias." Em vitória por goleada: "Uma exibição de manual."

## 1.8 Adaptação à qualidade do plantel
- **Plantel de topo (tecnica/passe altos):** estilo ideal; o limite passa a ser o CT.
- **Plantel médio:** exige treino longo; atenção à saída de bola. Mais simplificações: menos rotações, mais passe seguro.
- **Plantel fraco:** má ideia. Falta técnica para suportar a pressão, perde bola em zona perigosa. Alternativa: jogo de posse "light" com saídas simples, sem GR no jogo curto.

---

# 2. Gegenpressen (contra-pressão)

## 2.1 Ideia e origem
"O melhor criador de jogo é a perda de bola do adversário": recuperar a bola imediatamente, perto da baliza adversária, quando ele está mais desorganizado. Origem em Rangnick e no Dortmund de Klopp, depois o Liverpool. A equipa ataca já a pensar na perda: cada passe tem em vista o que acontece logo a seguir. O custo é o desgaste físico.

## 2.2 Formações típicas
- 4-3-3 compacto (Liverpool).
- 4-2-3-1 com dois pivôs de corrida.
- 4-4-2 com dois avançados que pressionam em pinça.
- 3-4-3 intenso.

## 2.3 Movimentos e posicionamento por fase

| Fase | Posicionamento e movimentos | CT do treinador (mín.) | Queda se faltar CT |
|---|---|---|---|
| `ATQ_CONSTRUCAO` | Construção rápida, menos paciente que o Tiki-Taka. Bola vai cedo para a frente, com apoios próximos para poder pressionar a perda. Equipa sobe junta (distância entre linhas curta). | Médio (11) | Linhas esticadas, a pressão à perda fica sem apoios. |
| `ATQ_CRIACAO` | Passes verticais rápidos, bola no pé a avançados e extremos, que combinam em 2 toques. Laterais sobem para cruzar. O 10 faz pressão à saída do adversário na própria transição. | Médio-alto (13) | Passes longos desligados, perde-se a organização. |
| `ATQ_FINALIZACAO` | Cruzamentos rasteiros, remate à entrada da área, segundas bolas: 3–4 jogadores perto da área para disputar o ressalto. | Médio (12) | Poucos jogadores na zona do ressalto, o contra-pressing desaparece. |
| `TRANS_ATQ_DEF` | **Fase-chave.** O mais próximo da bola fecha o portador; dois jogadores bloqueiam as opções de passe mais perigosas (frente e lado); os restantes encurtam e apertam. Defesa sobe para encurtar o campo. Se não recupera em poucos segundos, recua organizadamente. | Alto (16) | Pressão desordenada, o adversário sai a jogar por entre os pressionadores. |
| `DEF_ORGANIZADA` | Bloco médio-alto, pressão em armadilhas: induz o passe para o lateral e fecha-o (gatilho de pressão lateral). Linhas muito juntas. | Alto (15) | Linhas separadas, buracos entre elas. |
| `TRANS_DEF_ATQ` | Se recupera bem alto: 2–3 toques para a baliza. Se recupera em zona baixa: sai com um ou dois passes verticais, sem tentar controlar. | Médio-alto (13) | A saída é lenta ou imprecisa, perde-se a vantagem da recuperação. |
| `BOLA_PARADA` | Ofensivas: cruzamentos directos, segundas bolas. Defensivas: zona + um marcador no 1.º poste. | Médio (10) | — |

## 2.4 Jogadas ensaiadas

**GEGEN-01 — Armadilha no lateral** *(DEF_ORGANIZADA)*
- Gatilho: passe do central adversário para o lateral junto à linha.
- Passos: extremo fecha o lateral por dentro (corta o passe interior) → interior desliza para cobrir a linha de passe atrás → pivô fecha a linha para o médio → o lateral fica sem soluções e perde ou devolve.
- CT do treinador (mín.): 15. Exige `antecipacao`, `trabalho_equipa`, `resistencia`.
- Falha: se o extremo chega tarde ou o interior não desliza, o adversário sai pelo interior.

**GEGEN-02 — Pressão em pinça ao GR/centrais** *(DEF_ORGANIZADA)*
- Gatilho: GR adversário recebe passe atrás ou central com mau primeiro toque.
- Passos: avançado A pressiona o central e corta uma linha; avançado B salta para o outro central; o extremo fecha o lateral; o GR é forçado a chutar longe.
- CT do treinador (mín.): 14. Exige `aceleracao`, `velocidade` nos avançados.
- Falha: GR adversário joga curto com facilidade e a equipa fica "ultrapassada" sem recompor.

**GEGEN-03 — Roubo e remate imediato** *(TRANS_DEF_ATQ)*
- Gatilho: bola recuperada na zona de pressão (terço final).
- Passos: o recuperador toca ao mais próximo → passe vertical ao avançado → remate ou assistência em 2–3 toques, com 3 jogadores já em corrida para a área.
- CT do treinador (mín.): 13. Exige `primeiro_toque`, `finalizacao`, `decisoes`.
- Falha: toque a mais permite que o adversário recomponha.

**GEGEN-04 — Cruzamento e segunda bola** *(ATQ_FINALIZACAO)*
- Gatilho: lateral/extremo com espaço.
- Passos: cruzamento tenso à zona do penálti → dois atacantes disputam o primeiro contacto → médio chega à entrada da área para o ressalto → remate ou novo cruzamento.
- CT do treinador (mín.): 12.
- Falha: sem jogador na entrada da área, o ressalto vai para o adversário e sai em contra.

## 2.5 Perfis ideais por posição

| Posição | Atributos-chave | Notas |
|---|---|---|
| GR | `reflexos`, `jogo_aereo` (saída da baliza), `compostura` | Guarda-redes que cobre a linha alta. |
| DC | `velocidade`, `antecipacao`, `desarme`, `concentracao` | Rápidos, recuperam espaço nas costas. |
| Lateral | `resistencia`, `velocidade`, `cruzamento`, `trabalho_equipa` | Sobem e voltam constantemente. |
| MDC/MC | `resistencia`, `desarme`, `agressividade`, `trabalho_equipa`, `antecipacao` | Motores do contra-pressing. |
| Extremo | `velocidade`, `resistencia`, `drible`, `trabalho_equipa` | Atacam e pressionam. |
| Avançado | `aceleracao`, `resistencia`, `finalizacao`, `determinacao` | Primeiro defensor. |

Físico e mentalidade pesam muito; é o estilo mais exigente em `resistencia` e `forma_fisica_natural`.

## 2.6 Pontos fortes, fracos e confrontos
- **Fortes:** golos de transição, pressão eficaz contra equipas que saem a jogar, imposição do ritmo.
- **Fracos:** desgaste (mais lesões e quebra no fim), vulnerável quando a pressão é ultrapassada (campo aberto atrás), mau em duas jornadas por semana.
- **Teste (tendência):** contra Tiki-Taka espera-se jogo de roubos e perdas altas dos dois lados; contra Jogo Direto, a pressão é "saltada" com bolas longas; no 2.º tempo, a intensidade baixa com `resistencia` baixa.

## 2.7 Comentário e imprensa
- Comentador: "Não deixam a bola respirar!" / "Perdeu a bola e já tem três à volta."
- Imprensa: "Rock and roll futebolístico" em vitória; "equipa partida" em derrota.

## 2.8 Adaptação à qualidade do plantel
- **Topo:** ideal se tiver fundo físico e rotação; senão cai de rendimento no fim.
- **Médio:** muito eficaz porque a intensidade compensa diferenças técnicas, mas pede plantel profundo.
- **Fraco:** funciona em jogos curtos, mas o desgaste e as lesões cobram preço; precisa rotação, difícil com plantel curto.

---

# 3. Contra-ataque

## 3.1 Ideia e origem
Ceder a bola de propósito, defender compacto e atacar com velocidade o espaço que o adversário deixa quando perde a bola. A eficiência está em chegar à baliza em poucos passes. Usado pelo Real Madrid de Mourinho, pela Grécia de 2004, pelo Leicester de 2016 e pela Argentina de Scaloni em certos jogos. O estilo mais "psicológico": paciência para esperar, frieza para atacar.

## 3.2 Formações típicas
- 4-4-2 compacto com dois avançados rápidos.
- 4-2-3-1 com um 10 que pica a profundidade.
- 4-3-3 com extremos rápidos e médio de transição.
- 5-3-2 com laterais-alas que arrancam.

## 3.3 Movimentos e posicionamento por fase

| Fase | Posicionamento e movimentos | CT do treinador (mín.) | Queda se faltar CT |
|---|---|---|---|
| `ATQ_CONSTRUCAO` | Não procura controlar. Quando tem a bola em zona baixa, procura passe vertical cedo ao avançado de apoio. Se a pressão for forte, recorre ao pontapé longo. | Baixo (8) | Passes longos sem destino. |
| `ATQ_CRIACAO` | Poucos toques. O 10 e os extremos ficam à frente da linha da bola, prontos a correr. Os avançados "vivem" no ombro dos centrais adversários. | Médio (11) | Avançados saem cedo em fora-de-jogo. |
| `ATQ_FINALIZACAO` | Ataque em superioridade numérica rápida (3×2, 2×1). Passe de ruptura e remate imediato ou cruzamento rasteiro, sem pausa. | Médio-alto (13) | Decisão tardia, a defesa adversária recompõe. |
| `TRANS_ATQ_DEF` | Recuo rápido ao bloco: não pressiona alto. Retarda o portador com um jogador (para os colegas recuarem) e os restantes formam o bloco. | Médio (11) | Equipa fica partida: uns recuam, outros esperam, abre-se corredor. |
| `DEF_ORGANIZADA` | Bloco médio-baixo, duas linhas de quatro, apertadas, com o espaço entre elas curto. Orientação para as alas: fechar as faixas laterais, forçar o jogo para zonas sem perigo. Dois avançados recuam para defender no meio-campo. | Médio (12) | Espaços entre linhas, o adversário recebe de frente. |
| `TRANS_DEF_ATQ` | **Fase-chave.** A recuperação tem de dar um destino em 1–2 passes: o recuperador procura o avançado ou o extremo em corrida. O avançado mais próximo "arranca" ao primeiro sinal. Os médios acompanham em apoio, sem sobrecarregar. | Alto (15) | Passe de saída falha, o contra morre. |
| `BOLA_PARADA` | Defensivas: marcação sólida mista. Ofensivas: jogo directo na área. | Baixo (9) | — |

## 3.4 Jogadas ensaiadas

**CONTRA-01 — Passe vertical ao avançado em corrida** *(TRANS_DEF_ATQ)*
- Gatilho: recuperação no meio-campo com adversário subido.
- Passos: recuperador levanta a cabeça → passe longo e tenso ao espaço onde o avançado já arrancou → avançado domina e finaliza ou assiste o colega que o acompanha.
- CT do treinador (mín.): 15. Exige `visao`, `passe_longo` (ou `passe`), `velocidade` e `sem_bola`.
- Falha: avançado em fora-de-jogo ou passe excessivo, GR apanha a bola.

**CONTRA-02 — Dupla de avançados em "V"** *(ATQ_FINALIZACAO)*
- Gatilho: dois avançados contra dois centrais.
- Passos: avançado A arrasta um central para a faixa → avançado B corta para o espaço deixado → recebe e finaliza, ou passa ao A em diagonal.
- CT do treinador (mín.): 13.
- Falha: os dois correm para a mesma zona, ficam marcados.

**CONTRA-03 — Condução do médio** *(TRANS_DEF_ATQ)*
- Gatilho: o adversário perdeu a bola, defesa subida e descoberta.
- Passos: médio conduz a bola 20–30 m com os extremos a abrir em largura → quando o central sai para o fechar, passa ao extremo mais livre → cruzamento ou remate.
- CT do treinador (mín.): 14. Exige `drible`, `decisoes`, `aceleracao`.
- Falha: condução prolongada, a defesa recompõe.

**CONTRA-04 — Bola longa para o corredor** *(ATQ_CONSTRUCAO)*
- Gatilho: GR ou central recupera sob pressão.
- Passos: passe longo e diagonal ao extremo que corre atrás da defesa → extremo domina e cruza para o chegador.
- CT do treinador (mín.): 10.
- Falha: passe sem destino, devolve a posse.

## 3.5 Perfis ideais por posição

| Posição | Atributos-chave | Notas |
|---|---|---|
| GR | `reflexos`, `pontapé` (distribuição longa), `comando_area` | Distribui rápido. |
| DC | `marcacao`, `posicionamento`, `desarme`, `concentracao` | Disciplinados; velocidade ajuda. |
| Lateral | `resistencia`, `velocidade`, `posicionamento` | Sobem no contra, mas cobrem. |
| Médio de ligação | `passe`, `visao`, `desarme`, `decisoes` | Primeiro passe após a recuperação. |
| Extremo | `velocidade`, `aceleracao`, `drible`, `finalizacao` | O alvo do contra. |
| Avançado | `velocidade`, `sem_bola`, `finalizacao`, `compostura` | Frieza, tem de aproveitar a única oportunidade. |

## 3.6 Pontos fortes, fracos e confrontos
- **Fortes:** eficaz contra equipas dominadoras que sobem muito; poucas ocasiões precisas para fazer golos; boa performance fora de casa.
- **Fracos:** dependente de oportunidades de transição; difícil quebrar equipas que se retraem; sofre se a defesa for ultrapassada.
- **Teste (tendência):** contra Tiki-Taka e Gegenpressen, espera-se menos posse mas golos de transição; contra Bloco Médio-Baixo, as oportunidades secam (ninguém avança), e jogo tende ao empate.

## 3.7 Comentário e imprensa
- Comentador: "Deixa o adversário vir e depois mata." / "Num instante, três contra dois!"
- Imprensa: "Pragmatismo letal" em vitória; "equipa sem iniciativa" quando perde.

## 3.8 Adaptação à qualidade do plantel
- **Topo:** ideal contra rivais ainda mais fortes em posse (ex.: jogos grandes). Aproveita extremos rápidos.
- **Médio:** estilo de eleição para vencer favoritos; precisa de 2–3 jogadores rápidos e um bom passador.
- **Fraco:** o melhor "estilo-surpresa", pois não exige técnica de posse. Funciona se houver velocidade na frente.

---

# 4. Catenaccio

## 4.1 Ideia e origem
"O ferrolho": organização defensiva rígida, com um jogador livre atrás da linha (líbero), marcações individuais e golos nascidos de contra-golpes ou bolas paradas. Origem na Itália de Nereo Rocco e de Helenio Herrera (Inter dos anos 60). Hoje a versão moderna é uma defesa a cinco ou a quatro muito disciplinada. A ideia: o melhor ataque é não sofrer golos.

## 4.2 Formações típicas
- 5-3-2 (líbero + dois centrais marcadores, alas).
- 5-4-1 em bloco baixo.
- 3-5-2 defensivo com alas que recuam.
- 4-4-1-1 em modo ultra-defensivo.

## 4.3 Movimentos e posicionamento por fase

| Fase | Posicionamento e movimentos | CT do treinador (mín.) | Queda se faltar CT |
|---|---|---|---|
| `ATQ_CONSTRUCAO` | Saída simples, sem risco: o líbero ou o central com mais técnica sai com a bola, o resto mantém a estrutura. Quando há pressão, chuta longe. | Baixo (7) | Perde bola em zonas perigosas. |
| `ATQ_CRIACAO` | Muito poucos jogadores sobem. Avançado de referência segura a bola; um segundo avançado ou médio chega em apoio. Alas sobem só quando há segurança. | Médio (10) | Avançado isolado, bola devolvida. |
| `ATQ_FINALIZACAO` | Remate ao primeiro sinal; cruzamento para o avançado de referência. Poucos na área para não expor a defesa. | Médio (10) | Remates sem qualidade. |
| `TRANS_ATQ_DEF` | Recuperação imediata ao bloco, sem pressão alta. Todos ficam atrás da linha da bola. | Médio (11) | Jogadores ficam para trás e deixam espaço. |
| `DEF_ORGANIZADA` | **Fase-chave.** Linha de 5 atrás, médios apertados, marcação individual na zona perigosa (cada defesa tem a "sua" referência). Líbero cobre os erros e varre a área. Ninguém sai da posição sem cobertura. Dois linhas de passe fechadas: as de dentro. | Alto (14) | Marcações trocadas, espaço no meio, golo por falha de concentração. |
| `TRANS_DEF_ATQ` | Contra-ataque simples: 2–3 jogadores saem; o resto mantém a estrutura. O passe vai ao avançado de referência. | Médio (11) | Contra desligado e perdido. |
| `BOLA_PARADA` | Ofensivas: aproveita ao máximo (cabeceadores altos). Defensivas: marcação individual à zona mais perigosa. | Médio (11) | — |

## 4.4 Jogadas ensaiadas

**CATEN-01 — Líbero a varrer** *(DEF_ORGANIZADA)*
- Gatilho: avançado adversário passa o central marcador ou recebe nas costas.
- Passos: o líbero, que joga um passo atrás, cobre o espaço → antecipa o passe ou corta o remate → o central que foi batido recupera posição.
- CT do treinador (mín.): 14. Exige `antecipacao`, `posicionamento`, `compostura`.
- Falha: líbero lento ou mal posicionado, golo.

**CATEN-02 — Troca de marcação** *(DEF_ORGANIZADA)*
- Gatilho: os avançados adversários trocam de lugar.
- Passos: central e lateral comunicam e trocam referências sem deixar o avançado livre → o líbero fecha a diagonal.
- CT do treinador (mín.): 13. Exige `trabalho_equipa`, `concentracao`, `lideranca` no líbero.
- Falha: dois defesas vão para o mesmo avançado, outro fica solto.

**CATEN-03 — Contra-golpe a três** *(TRANS_DEF_ATQ)*
- Gatilho: recuperação na zona defensiva.
- Passos: passe longo ao avançado de referência → segundo avançado e ala sobem em apoio → remate ou cruzamento; o resto mantém a estrutura.
- CT do treinador (mín.): 11.
- Falha: avançado isolado sem apoio, perde a bola.

**CATEN-04 — Bola parada defensiva em bloco** *(BOLA_PARADA)*
- Gatilho: canto ou livre ofensivo do adversário.
- Passos: marcação individual aos cabeceadores perigosos, dois jogadores no primeiro poste, um líbero na entrada da área, um no limite para sair em contra.
- CT do treinador (mín.): 11.
- Falha: marcação trocada, golo de cabeça.

## 4.5 Perfis ideais por posição

| Posição | Atributos-chave | Notas |
|---|---|---|
| GR | `reflexos`, `comando_area`, `comunicacao`, `jogo_aereo` | Comanda a defesa. |
| Líbero | `antecipacao`, `posicionamento`, `compostura`, `decisoes`, `lideranca` | O cérebro da defesa. |
| Central marcador | `marcacao`, `desarme`, `forca`, `salto`, `concentracao` | Duros e disciplinados. |
| Ala/lateral | `resistencia`, `trabalho_equipa`, `posicionamento` | Sobem e recuam o jogo todo. |
| Médio | `desarme`, `trabalho_equipa`, `passe`, `resistencia` | Filtram o jogo. |
| Avançado de referência | `forca`, `cabeceio`, `finalizacao`, `compostura` | Segura a bola, ganha duelos. |

## 4.6 Pontos fortes, fracos e confrontos
- **Fortes:** poucos golos sofridos, ideal para proteger resultado, pouca exigência técnica, boa nas decisões em eliminatórias.
- **Fracos:** poucos golos marcados, depende de bolas paradas, mal-visto pela imprensa, difícil recuperar de um golo sofrido cedo.
- **Teste (tendência):** contra Tiki-Taka: muita posse adversária mas poucas ocasiões claras; contra Gegenpressen: aguenta a pressão se tiver boa saída longa; contra equipas "pelas alas": fica exposto ao cruzamento se os alas recuarem tarde.

## 4.7 Comentário e imprensa
- Comentador: "Ninguém passa por aqui." / "Autocarro estacionado... e com cinco defesas!"
- Imprensa: "Cimento" em jogo feio; "mestres da resistência" em vitória.

## 4.8 Adaptação à qualidade do plantel
- **Topo:** raramente necessário, mas útil em eliminatórias e para defender vantagens.
- **Médio:** aposta segura contra rivais mais fortes, desde que haja bons centrais.
- **Fraco:** excelente ponto de partida: o CT exigido é média e a defesa organizada compensa falta de qualidade individual. Cuidado com a falta de golo.

---

# 5. Jogo Direto

## 5.1 Ideia e origem
Chegar à área adversária no menor número de passes, saltando o meio-campo: bola longa para o avançado alto, segundas bolas, cruzamentos e bolas paradas. Tradição britânica ("kick and rush", Wimbledon "Crazy Gang", Stoke de Pulis, Sam Allardyce). Eficiência pela simplicidade: menos passes, menos erros no meio-campo, mais bola perto da baliza.

## 5.2 Formações típicas
- 4-4-2 clássico com avançado alvo e avançado móvel.
- 4-4-1-1 com avançado de referência e segundo avançado.
- 4-5-1 com avançado-alvo isolado e médios que chegam.
- 3-5-2 com dois avançados e alas de cruzamento.

## 5.3 Movimentos e posicionamento por fase

| Fase | Posicionamento e movimentos | CT do treinador (mín.) | Queda se faltar CT |
|---|---|---|---|
| `ATQ_CONSTRUCAO` | Pouca construção: GR e centrais lançam longo ao avançado-alvo. Médios sobem em bloco logo a seguir ao lançamento, para disputar a segunda bola. | Baixo (6) | Bola longa sem apoio, devolve a posse. |
| `ATQ_CRIACAO` | O avançado-alvo ganha ou prolonga a bola de cabeça; o segundo avançado e os médios atacam a "queda" (segunda bola). Extremos abrem para o cruzamento. | Médio (9) | Falta de apoio ao alvo, perde-se o duelo. |
| `ATQ_FINALIZACAO` | Cruzamentos de laterais e de linha final para os cabeceadores. Chegada de médios à entrada da área. Remates de fora após ressalto. | Médio (10) | Cruzamentos sem destinatário. |
| `TRANS_ATQ_DEF` | Recuo organizado ao bloco médio, sem gegenpressing. Os dois avançados ficam à frente para o lançamento seguinte. | Baixo (8) | Defesa exposta com avançados ainda subidos. |
| `DEF_ORGANIZADA` | Bloco médio, duas linhas de quatro. Defende o jogo aéreo e ganha duelos. Linha defensiva relativamente baixa. | Baixo-médio (9) | Duelos perdidos, segunda bola para o adversário. |
| `TRANS_DEF_ATQ` | Recuperada a bola, lança logo longo ou ao extremo; não faz construção. | Baixo (7) | — |
| `BOLA_PARADA` | Ponto forte: cantos e livres laterais para cabeceadores, lançamentos longos de linha lateral (arremesso longo) e jogada simples com 2–3 pessoas. | Médio (10) | Cruzamentos sem direcção. |

## 5.4 Jogadas ensaiadas

**DIRETO-01 — Alvo e queda** *(ATQ_CRIACAO)*
- Gatilho: GR ou central com a bola e avançado-alvo desmarcado.
- Passos: lançamento longo ao avançado-alvo → ele ganha de cabeça ou segura de costas → o segundo avançado e dois médios atacam a "queda" da bola → remate ou passe ao extremo.
- CT do treinador (mín.): 9. Exige `cabeceio`, `forca` no alvo e `sem_bola` nos que chegam.
- Falha: médios chegam tarde, adversário recupera a segunda bola.

**DIRETO-02 — Cruzamento ao segundo poste** *(ATQ_FINALIZACAO)*
- Gatilho: extremo ou lateral com espaço na linha lateral.
- Passos: cruzamento tenso ao segundo poste → avançado-alvo desvia de cabeça para a zona do penálti → segundo avançado ou médio finaliza.
- CT do treinador (mín.): 10. Exige `cruzamento`, `cabeceio`, `sem_bola`.
- Falha: cruzamento muito curto, GR sai e agarra.

**DIRETO-03 — Arremesso longo na área** *(BOLA_PARADA)*
- Gatilho: lançamento de linha lateral no terço final.
- Passos: lateral com arremesso longo → cabeceadores ocupam o primeiro e segundo poste → um desvia, o outro finaliza.
- CT do treinador (mín.): 8. Exige jogador com `forca` para o arremesso.
- Falha: a defesa antecipa e corta.

**DIRETO-04 — Bola nas costas do lateral** *(ATQ_CRIACAO)*
- Gatilho: lateral adversário avançado.
- Passos: extremo rápido dá o movimento de ruptura → passe longo à diagonal → extremo cruza ou remata.
- CT do treinador (mín.): 9.
- Falha: passe longo demais, sai pela linha de fundo.

## 5.5 Perfis ideais por posição

| Posição | Atributos-chave | Notas |
|---|---|---|
| GR | `pontapé`, `comando_area`, `jogo_aereo` | Lançamentos longos precisos. |
| DC | `cabeceio`, `salto`, `forca`, `marcacao` | Dominam o jogo aéreo. |
| Lateral | `cruzamento`, `resistencia`, `forca` (arremesso) | Sobem e cruzam. |
| Médio de choque | `desarme`, `forca`, `agressividade`, `resistencia`, `trabalho_equipa` | Ganham segundas bolas. |
| Extremo | `cruzamento`, `velocidade`, `resistencia` | Servem os cabeceadores. |
| Avançado-alvo | `cabeceio`, `forca`, `salto`, `finalizacao`, `equilibrio` | O jogador central do estilo. |

## 5.6 Pontos fortes, fracos e confrontos
- **Fortes:** pouco CT exigido, funciona com plantel pouco técnico, perigoso em bolas paradas, resiste à pressão alta (salta-a).
- **Fracos:** muita bola perdida, pouco controlo do jogo, dependência do avançado-alvo e de cruzamentos, previsível.
- **Teste (tendência):** contra Gegenpressen, salta a pressão com bola longa; contra Bloco Médio-Baixo, perde a maior parte dos duelos aéreos se os defesas forem altos; contra Tiki-Taka, cede muita posse mas ganha em bolas paradas.

## 5.7 Comentário e imprensa
- Comentador: "Mais uma bola para a área... a defesa afasta." / "O avançado ganhou o duelo aéreo."
- Imprensa: "Futebol à antiga" ou "directo e eficaz", conforme o resultado.

## 5.8 Adaptação à qualidade do plantel
- **Topo:** raramente a primeira escolha, mas útil como plano B quando se está a perder.
- **Médio:** bom se houver um avançado dominante no ar e laterais que cruzam.
- **Fraco:** o mais simples de operar. Rende com físico e altura, mesmo com técnica fraca.

---

# 6. Pelas Alas

## 6.1 Ideia e origem
Esticar o campo e atacar pelas faixas laterais para cruzar (ou para cortar para dentro). O meio-campo serve de ligação; as alas são o motor. Tradição do futebol inglês (extremos clássicos de Matthews e Finney), brasileiro (Garrincha) e do "4-4-2 com alas" do Man United de Ferguson (Beckham, Giggs). Variante moderna: extremos invertidos e laterais que fazem de extremo.

## 6.2 Formações típicas
- 4-4-2 com dois extremos clássicos.
- 4-3-3 com extremos abertos e laterais que sobem.
- 3-5-2 com alas de corrida (wing-backs).
- 4-2-3-1 com dois extremos e um 10.

## 6.3 Movimentos e posicionamento por fase

| Fase | Posicionamento e movimentos | CT do treinador (mín.) | Queda se faltar CT |
|---|---|---|---|
| `ATQ_CONSTRUCAO` | Laterais abertos desde cedo, extremos próximos da linha. O meio faz passes de ligação para o lado. Centrais com bola para um lado, o lateral dá apoio. | Médio (10) | Bola presa no meio, os extremos sem serviço. |
| `ATQ_CRIACAO` | **Fase-chave.** Extremo recebe e provoca o 1×1; lateral sobe em sobreposição (overlap) ou por dentro (underlap). Médio-interior apoia o lado da bola para criar superioridade. | Médio-alto (12) | Extremo isolado, perde-se a bola em 1×2. |
| `ATQ_FINALIZACAO` | Cruzamento ao primeiro poste (rasteiro/tenso), ao segundo poste (alto) ou recuo para a entrada da área. 3 jogadores na área (avançado, extremo do lado fraco, médio a chegar). | Médio-alto (12) | Cruzamento sem destinatário. |
| `TRANS_ATQ_DEF` | Os extremos recuam para ajudar os laterais; o lado da bola fecha. Risco: os laterais subidos deixam o corredor. | Médio (11) | Corredor lateral aberto, contra-ataque adversário pelo lado. |
| `DEF_ORGANIZADA` | Bloco médio, duas linhas de quatro, extremos a recuar para a linha de médios. Evita ser desequilibrado pelos corredores. | Médio (10) | Laterais ficam em 2×1 constantemente. |
| `TRANS_DEF_ATQ` | Passe rápido ao extremo, que corre pela linha; o lateral acompanha. | Médio (11) | Saída lenta, perde-se a vantagem. |
| `BOLA_PARADA` | Cantos curtos para ganhar ângulo de cruzamento; livres laterais cruzados. | Médio (10) | — |

## 6.4 Jogadas ensaiadas

**ALAS-01 — Sobreposição clássica** *(ATQ_CRIACAO)*
- Gatilho: extremo com a bola e lateral livre atrás.
- Passos: extremo conduz para dentro, atrai o lateral adversário → lateral sobe por fora (overlap) → recebe e cruza ao segundo poste.
- CT do treinador (mín.): 12. Exige `sem_bola` e `resistencia` no lateral, `cruzamento` no recebedor.
- Falha: o extremo perde a bola ao conduzir, ou o lateral sobe sem cobertura e sofre o contra.

**ALAS-02 — Extremo corta para dentro** *(ATQ_FINALIZACAO)*
- Gatilho: extremo "invertido" (pé forte do lado contrário) com espaço.
- Passos: corta para dentro em diagonal → remata ao poste distante ou passa ao avançado → o lateral sobe para ocupar a faixa e puxar o marcador.
- CT do treinador (mín.): 12. Exige `drible`, `remate_longe`, `finalizacao`.
- Falha: corte previsível, defesa fecha.

**ALAS-03 — Mudança de flanco** *(ATQ_CRIACAO)*
- Gatilho: adversário carrega num lado.
- Passos: médio ou central faz um passe longo diagonal ao extremo do lado oposto, que está livre → 1×1 imediato ou cruzamento.
- CT do treinador (mín.): 13. Exige `visao`, `passe_longo`, `trabalho_equipa`.
- Falha: passe demasiado lento, a defesa tem tempo para deslizar.

**ALAS-04 — Recuo à entrada da área** *(ATQ_FINALIZACAO)*
- Gatilho: extremo chega à linha de fundo com defesa em pânico.
- Passos: em vez de cruzar alto, recua rasteiro para um médio que chega de trás → remate de primeira.
- CT do treinador (mín.): 13. Exige `sem_bola` e `remate_longe` no médio.
- Falha: médio atrasado, bola afasta.

## 6.5 Perfis ideais por posição

| Posição | Atributos-chave | Notas |
|---|---|---|
| Lateral/ala | `resistencia`, `velocidade`, `cruzamento`, `trabalho_equipa`, `sem_bola` | Percorre a faixa toda. |
| Extremo | `drible`, `velocidade`, `aceleracao`, `cruzamento`, `agilidade` | 1×1 e cruzamento. |
| Médio-interior | `passe`, `visao`, `resistencia`, `trabalho_equipa` | Liga os lados. |
| Avançado | `cabeceio`, `finalizacao`, `salto`, `sem_bola` | Finaliza os cruzamentos. |
| DC | `marcacao`, `salto`, `concentracao` | Defendem o espaço deixado pelos laterais. |

## 6.6 Pontos fortes, fracos e confrontos
- **Fortes:** cria desequilíbrios, muitas ocasiões de cruzamento, abre defesas fechadas.
- **Fracos:** os corredores laterais ficam vulneráveis ao contra-ataque; depende de extremos de qualidade; previsível se o avançado não for bom de cabeça.
- **Teste (tendência):** contra Bloco Médio-Baixo, os cruzamentos são a arma; contra Catenaccio, cruzamentos para centrais altos rendem pouco; contra Contra-ataque, os corredores deixados pelos laterais são explorados.

## 6.7 Comentário e imprensa
- Comentador: "Sobe pela direita... cruzamento!" / "O lateral a chegar à linha de fundo."
- Imprensa: "Alas incendiárias" ou "cruzamentos inconsequentes".

## 6.8 Adaptação à qualidade do plantel
- **Topo:** excelente se houver dois extremos de qualidade e laterais com fôlego.
- **Médio:** funciona bem com um bom par de extremos e um avançado alto.
- **Fraco:** possível, mas dependente de um ou dois jogadores decisivos nas faixas. Sem eles, perde sentido.

---

# 7. Futebol Total

## 7.1 Ideia e origem
Qualquer jogador de campo pode ocupar qualquer posição: quando um sai da sua zona, outro ocupa-a, e a equipa mantém o equilíbrio. Espaço é criado e ocupado dinamicamente, a equipa joga comprimida (pressão alta e linha alta, para reduzir o campo) ou expandida (largura máxima no ataque). Origem no Ajax e na Holanda de Rinus Michels e Cruyff (anos 70). É o estilo que exige mais da inteligência e versatilidade dos jogadores.

## 7.2 Formações típicas
- 4-3-3 fluido (base Ajax).
- 3-4-3 com laterais-médios.
- 4-2-3-1 com 10 e extremos que trocam de posição.
- Base flexível: o desenho muda conforme a fase (ex.: 4-3-3 a defender, 3-2-5 a atacar).

## 7.3 Movimentos e posicionamento por fase

| Fase | Posicionamento e movimentos | CT do treinador (mín.) | Queda se faltar CT |
|---|---|---|---|
| `ATQ_CONSTRUCAO` | Estrutura em rotação: o lateral entra no meio, o trinco abre para o lado, o central sobe com a bola. A bola circula por zonas livres. Cada jogador pode pegar na bola de qualquer zona. | Alto (15) | Rotações desencontradas, dois jogadores na mesma zona. |
| `ATQ_CRIACAO` | **Fase-chave.** Rotação posicional: quem abandona uma zona é substituído por um colega (ex.: o lateral sobe e o médio cobre a faixa). O extremo entra por dentro, o avançado recua e o interior ataca a área. Criam-se superioridades constantes. | Muito alto (17) | Posições vazias, a equipa fica desequilibrada à perda. |
| `ATQ_FINALIZACAO` | Cinco ou seis jogadores em zona de ataque, vindos de posições diferentes (lateral, médio, extremo, avançado). Chegadas de segunda linha. | Alto (15) | Ataque sem alvo claro. |
| `TRANS_ATQ_DEF` | Pressão imediata, mas com "cobertura rotativa": o jogador mais próximo pressiona, o mais livre ocupa a posição vazia. Mantém o equilíbrio apesar da rotação. | Muito alto (17) | Buracos nas zonas deixadas, o adversário explora. |
| `DEF_ORGANIZADA` | Linha alta e compacta, comprimir o campo, pressão colectiva. Cada um defende a zona em que está, independentemente da posição "de origem". | Alto (15) | Linha desalinhada, jogadores presos à posição de origem. |
| `TRANS_DEF_ATQ` | Saída em passe rápido e triangulação, com rotações imediatas. | Alto (14) | Perde-se a organização na saída. |
| `BOLA_PARADA` | Soluções variadas (curtas, cruzadas), sem fórmula fixa. | Médio (11) | — |

## 7.4 Jogadas ensaiadas

**TOTAL-01 — Troca de posições (rotação lateral-médio)** *(ATQ_CRIACAO)*
- Gatilho: lateral sobe com a bola e fecha-se o corredor.
- Passos: lateral entra por dentro e ocupa o lugar do médio → o médio abre na faixa → o extremo corta para dentro e ocupa a zona do 10 → o 10 sobe a área.
- CT do treinador (mín.): 17. Exige `decisoes`, `sem_bola`, `trabalho_equipa`, `antecipacao`.
- Falha: dois jogadores na mesma zona, outra zona fica vazia, a perda de bola deixa buraco.

**TOTAL-02 — Central avança ao meio** *(ATQ_CONSTRUCAO)*
- Gatilho: adversário recua e o corredor central está livre.
- Passos: central conduz a bola para o meio-campo → médio recua a cobrir a posição do central → equipa ganha uma opção extra no meio.
- CT do treinador (mín.): 15. Exige `tecnica`, `primeiro_toque`, `compostura` no central e `posicionamento` no médio.
- Falha: central perde a bola e a defesa fica exposta.

**TOTAL-03 — Avançado recua, interior ataca** *(ATQ_FINALIZACAO)*
- Gatilho: o avançado está marcado por dois centrais.
- Passos: avançado recua e leva um central → interior sobe pelo espaço criado → recebe passe filtrado e finaliza.
- CT do treinador (mín.): 15. Exige `visao`, `passe`, `sem_bola`.
- Falha: o central não segue o avançado, o interior não encontra espaço.

**TOTAL-04 — Pressão de bloco alto com cobertura** *(DEF_ORGANIZADA)*
- Gatilho: GR/central adversário com bola.
- Passos: avançado pressiona; extremo fecha o lateral; interior sobe para fechar o médio; o trinco sobe para o espaço entre linhas; a linha defensiva sobe em bloco.
- CT do treinador (mín.): 15.
- Falha: linha defensiva não sobe junta, passe nas costas.

## 7.5 Perfis ideais por posição
O estilo pede jogadores polivalentes com **inteligência e técnica** acima de tudo. Uma boa base é o `familiaridade` por posição "competente" em pelo menos 2 posições.

| Posição | Atributos-chave | Notas |
|---|---|---|
| GR | `jogo_pes`, `compostura`, `comunicacao`, `reflexos` | Participa na circulação, cobre a linha alta. |
| DC | `passe`, `tecnica`, `velocidade`, `antecipacao`, `decisoes` | Capaz de sair a jogar e acompanhar. |
| Lateral | `passe`, `tecnica`, `resistencia`, `sem_bola`, `decisoes` | Joga como médio. |
| Médio | `passe`, `visao`, `decisoes`, `trabalho_equipa`, `resistencia` | Polivalente. |
| Extremo/avançado | `tecnica`, `drible`, `sem_bola`, `decisoes`, `finalizacao` | Trocam de posição. |

Quase todos os atributos mentais e técnicos pesam; é o estilo com menos "especialistas" e mais "completos".

## 7.6 Pontos fortes, fracos e confrontos
- **Fortes:** imprevisível, difícil de marcar, equilibrado nas duas fases, pode adaptar-se em jogo.
- **Fracos:** exige CT muito alto e plantel de qualidade e polivalente; caro; desequilíbrios graves se a rotação falhar.
- **Teste (tendência):** com CT alto, domina equipas fixas; com CT baixo, a equipa desorganiza-se e rende menos que estilos simples. Este é o estilo que mais "pune" CT insuficiente.

## 7.7 Comentário e imprensa
- Comentador: "Já não se sabe quem é lateral, quem é médio!" / "Rotação perfeita."
- Imprensa: "Futebol de outro planeta" ou "caos tático" (quando falha).

## 7.8 Adaptação à qualidade do plantel
- **Topo:** apenas com plantel muito completo e treinador com `táctica` alta; é o estilo-premium.
- **Médio:** não recomendado; a falta de polivalência custa muito.
- **Fraco:** a evitar. A versão "light" é mexer só em 1–2 rotações simples (ex.: lateral para dentro), sem o estilo completo.

---

# 8. Bloco Médio-Baixo

## 8.1 Ideia e origem
Duas linhas compactas (4+4 ou 5+4) recuadas, com o espaço entre elas e entre os jogadores curto, a negar espaço entre linhas e a esperar o erro. A equipa defende em zona, não vai buscar a bola alto e deixa a posse ao adversário. Muito usado pelo Atlético de Madrid de Simeone, pelo Burnley de Dyche e pelas selecções "pequenas" contra "grandes". Mistura de organização com paciência.

## 8.2 Formações típicas
- 4-4-2 em duas linhas.
- 4-5-1 compacto.
- 5-4-1 em bloco baixo.
- 4-4-1-1 com segundo avançado a recuar.

## 8.3 Movimentos e posicionamento por fase

| Fase | Posicionamento e movimentos | CT do treinador (mín.) | Queda se faltar CT |
|---|---|---|---|
| `ATQ_CONSTRUCAO` | Saída simples e segura; se a pressão aperta, bola longa para o avançado. Poucos jogadores sobem. | Baixo (6) | Perdas de bola na saída. |
| `ATQ_CRIACAO` | Passe vertical ao avançado ou ao extremo; poucos apoios. O objectivo é chegar ao último terço rápido ou ganhar faltas/cantos. | Baixo-médio (9) | Ataque sem ideias. |
| `ATQ_FINALIZACAO` | Remates quando há espaço, cruzamentos para o avançado, bolas paradas. | Médio (10) | — |
| `TRANS_ATQ_DEF` | Todos recuam ao bloco, sem pressão. É a fase mais rápida e sempre ensaiada. | Médio (10) | Alguém fica adiantado, abre-se brecha. |
| `DEF_ORGANIZADA` | **Fase-chave.** Duas linhas compactas, distâncias curtas entre linhas e entre jogadores. A linha desliza em bloco para o lado da bola. Não sai individualmente para pressionar; pressão apenas no portador que entra na zona. Fecha o espaço entre linhas e a zona central da área. | Médio-alto (13) | Espaços entre linhas, o adversário recebe de frente. |
| `TRANS_DEF_ATQ` | Recuperada a bola, 1–2 passes verticais ao avançado ou aos extremos; sem arriscar em zona baixa. | Médio (10) | Perde-se a bola logo após a recuperação. |
| `BOLA_PARADA` | Defensivas: zona + marcação mista; ofensivas: o jogo aéreo é uma arma. | Médio (10) | — |

## 8.4 Jogadas ensaiadas

**BLOCO-01 — Deslizar em bloco** *(DEF_ORGANIZADA)*
- Gatilho: adversário muda o jogo de um lado para o outro.
- Passos: toda a equipa desliza lateralmente (linhas ligadas) → o lado oposto fecha por dentro → o extremo do lado fraco entra para o meio.
- CT do treinador (mín.): 13. Exige `concentracao`, `trabalho_equipa`, `posicionamento`.
- Falha: a linha desliza desencontrada, abre-se um corredor entre centrais.

**BLOCO-02 — Armadilha de fora-de-jogo** *(DEF_ORGANIZADA)*
- Gatilho: passe para as costas da linha.
- Passos: a linha defensiva sobe em bloco ao sinal do líder → o avançado fica em fora-de-jogo.
- CT do treinador (mín.): 14. Exige `lideranca`, `concentracao`, `comunicacao`.
- Falha: um defesa não sobe e deixa o avançado em jogo, 1×1 com o GR.

**BLOCO-03 — Passe vertical de saída** *(TRANS_DEF_ATQ)*
- Gatilho: recuperação a meio campo.
- Passos: passe vertical ao avançado de apoio → extremo sobe em apoio → finalização ou falta.
- CT do treinador (mín.): 10.
- Falha: avançado isolado.

**BLOCO-04 — Bola parada ofensiva de cabeça** *(BOLA_PARADA)*
- Gatilho: livre lateral ou canto.
- Passos: cruzamento tenso ao primeiro poste → central sobe e desvia → avançado finaliza.
- CT do treinador (mín.): 10.
- Falha: a defesa antecipa e afasta.

## 8.5 Perfis ideais por posição

| Posição | Atributos-chave | Notas |
|---|---|---|
| GR | `reflexos`, `comando_area`, `jogo_aereo`, `concentracao` | Comanda a defesa. |
| DC | `marcacao`, `posicionamento`, `concentracao`, `salto`, `forca` | Disciplinados. |
| Lateral | `posicionamento`, `resistencia`, `trabalho_equipa` | Mantêm a linha. |
| Médio central | `desarme`, `posicionamento`, `trabalho_equipa`, `resistencia` | Fecham o espaço. |
| Extremo/ala | `resistencia`, `trabalho_equipa`, `velocidade` | Recuam e saem em contra. |
| Avançado | `forca`, `cabeceio`, `finalizacao`, `compostura` | Segura e finaliza. |

O estilo valoriza **disciplina** mais do que talento: `concentracao`, `trabalho_equipa` e `posicionamento` pesam mais do que `drible` ou `visao`.

## 8.6 Pontos fortes, fracos e confrontos
- **Fortes:** poucos golos sofridos, exigência técnica baixa, rentável com plantel limitado, ótimo contra rivais mais fortes.
- **Fracos:** pouca produção ofensiva; pressão constante cansa e acaba por ceder; dependente de um golo cedo; pode sofrer com remates de fora.
- **Teste (tendência):** contra Tiki-Taka: muita posse adversária, poucos remates de qualidade; contra Pelas Alas: cruzamentos em quantidade, mas a defesa ganha o jogo aéreo; contra Jogo Direto: duelos aéreos equilibrados.

## 8.7 Comentário e imprensa
- Comentador: "Duas linhas de quatro, ninguém passa." / "Sem espaço entre linhas."
- Imprensa: "Muralha" em resultado positivo; "equipa medrosa" quando perde.

## 8.8 Adaptação à qualidade do plantel
- **Topo:** usado contra rivais iguais ou em eliminatórias; não é o primeiro estilo.
- **Médio:** equilibrado e seguro; o clássico de equipas de meio da tabela.
- **Fraco:** primeira escolha para sobreviver: exige pouco CT e poucas qualidades técnicas. Para pontuar, precisa de bolas paradas e de um avançado decisivo.

---

## Anexo: tabela-resumo de CT mínimo por estilo (fases-chave)

| Estilo | Fase-chave | CT mín. do treinador na fase-chave | CT recomendado nas restantes fases |
|---|---|---|---|
| Jogo Direto | `ATQ_FINALIZACAO` / bolas paradas | 10 | 8 |
| Bloco Médio-Baixo | `DEF_ORGANIZADA` | 13 | 10 |
| Catenaccio | `DEF_ORGANIZADA` | 14 | 11 |
| Contra-ataque | `TRANS_DEF_ATQ` | 15 | 12 |
| Pelas Alas | `ATQ_CRIACAO` | 12 | 11 |
| Gegenpressen | `TRANS_ATQ_DEF` | 16 | 14 |
| Tiki-Taka | `ATQ_CRIACAO` | 15 | 14 |
| Futebol Total | `ATQ_CRIACAO` / `TRANS_ATQ_DEF` | 17 | 15 |

Os valores são ponto de partida para calibrar com testes (secção 12 do documento principal). Todos vão para config.

## Notas para o Code
1. Os números de comportamento (linha, largura, pressão, risco) vêm da tabela 8.1 do documento principal. Nada aqui os duplica.
2. As jogadas ensaiadas devem ser registadas como extensões da secção 11 com os IDs aqui definidos.
3. O CT é atributo do **treinador**, com sete valores (um por fase). Não existe CT por jogador. Os jogadores usam atributos mentais e familiaridade com o estilo.
4. O texto de comentário e imprensa é só ponto de partida de tom; o catálogo final de frases é do Prompt 5/9.

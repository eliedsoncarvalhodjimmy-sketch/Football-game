# FutCEO — Anexo E: Dribles, técnica de bola, movimentação e corpo do jogador

Anexo ao motor 2D/3D. Complementa o Anexo D (jogadores articulados) e substitui a secção D2 (boneco procedural) quando houver modelo real. Referências visuais anexas: `referencia-pose-campo.jpg` (três poses de jogador de campo: pé sobre a bola, remate, condução) e `referencia-pose-gr.jpg` (guarda-redes: posição de espera, mergulho horizontal, defesa alta). O Code deve abri-las e usá-las como alvo de aspecto e de pose.

Regras gerais deste anexo:
- Os números de parâmetros de estilo (linha, pressão, risco) continuam só na secção 8 do documento principal. Aqui ficam tempos, ângulos e trajectórias de movimento. Todos os valores vão para config; são propostas a calibrar.
- Prioridades: **E** = essencial (implementar na primeira passagem), **X** = extra (só depois de os E estarem bons).
- Convenções: referencial local do jogador com +x para a frente (para onde olha), +y para a esquerda, +z para cima, origem no chão sob o centro da bacia. Metros, graus, milissegundos. Bola: Ø 0,22 m, 0,43 kg (Anexo C). H = altura do jogador (por defeito 1,80 m): todas as medidas do corpo são fracções de H.

---

## E1. Fisionomia e esqueleto

### E1.1 Aspecto-alvo (imagens de referência)
O aspecto das imagens é de modelo humano 3D **realista e proporcionado**, não de cilindros nem de bonecos de desenho. Pontos a respeitar:
- Corpo atlético, com músculo visível em braços e pernas, ombros mais largos do que as ancas, pescoço definido, cabeça proporcionada (não grande).
- Camisola de gola em V com bordo de cor contrastante e punhos listados; calções largos até ao joelho; meias altas com duas riscas; chuteiras de cano baixo com atacadores. As cores vêm do clube (shader por zonas, Anexo D).
- Luvas e camisola de manga comprida no guarda-redes, com joelheiras.
- Cabelo com volume e cor própria, e tom de pele variável (6 tons). Barba opcional.
- Pose natural: peso numa perna, ombros inclinados, mãos relaxadas e nunca coladas ao corpo, cabeça a olhar para a bola ou para o alvo.

### E1.2 Dois caminhos para o corpo (o Code decide e diz-me)
O aspecto das imagens exige um **modelo com malha e pesos de pele** (skinning). O boneco procedural do protótipo (segmentos rígidos) não chega lá. Caminhos:
- **A. `character.fbx` (Mixamo, 65 ossos, nomes `mixamorig:`)** como corpo base, com camisolas, calções e meias aplicados por shader. Compatível com todas as animações Mixamo de futebol.
- **B. Modelo humano próprio, low-poly, riggado com o mesmo esqueleto Mixamo.** Mais trabalho, mais controlo.
Em ambos: se o Code não conseguir carregar o FBX no telemóvel dentro do orçamento, converte para GLB e usa LOD.

### E1.3 Orçamento e LOD (22 jogadores + 3 árbitros em móvel)
| Nível | Quando | Triângulos | Esqueleto |
|---|---|---|---|
| LOD0 | câmara perto (baliza, repetição) | até 8 000 | completo, dedos |
| LOD1 | câmara lateral normal | até 2 500 | sem dedos (1 osso por mão) |
| LOD2 | campo todo | até 700 | esqueleto simplificado (14 ossos) |
Total no ecrã: no máximo 150 000 triângulos. Rostos só em LOD0; em LOD1 e LOD2 são só cor de pele e cabelo.

### E1.4 Proporções (fracções de H)
| Segmento | Fracção de H | Para H = 1,80 m |
|---|---|---|
| Cabeça (altura) | 0,13 | 0,23 m |
| Pescoço | 0,05 | 0,09 m |
| Tronco (bacia aos ombros) | 0,30 | 0,54 m |
| Coxa | 0,245 | 0,44 m |
| Canela | 0,246 | 0,44 m |
| Pé (comprimento) | 0,150 | 0,27 m |
| Braço (ombro a cotovelo) | 0,172 | 0,31 m |
| Antebraço | 0,146 | 0,26 m |
| Mão | 0,108 | 0,19 m |
| Largura de ombros | 0,26 | 0,47 m |
| Largura de ancas | 0,19 | 0,34 m |
Centro de massa a cerca de 0,55 H. Altura dos jogadores: 1,65 a 1,95 m; guarda-redes 1,80 a 2,00 m. Variação de corpo (ectomorfo, mesomorfo, endomorfo): escala da largura de ombros e ancas entre 0,90 e 1,10; relação pernas/tronco entre 0,97 e 1,03. A altura e a constituição vêm dos atributos físicos (`forca`, `altura_cm`).

### E1.5 Esqueleto e limites das articulações
Ossos (nomes Mixamo): `Hips`, `Spine`, `Spine1`, `Spine2`, `Neck`, `Head`; por lado: `Shoulder`, `Arm`, `ForeArm`, `Hand` (e dedos só em LOD0), `UpLeg`, `Leg`, `Foot`, `ToeBase`.

| Articulação | Movimento | Limite (graus) | Notas |
|---|---|---|---|
| Bacia (Hips) | rotação em torno de z (yaw) | ±45 | Conduz as viragens; a bacia vira antes dos ombros |
| Coluna (3 ossos) | flexão à frente | −10 a +45 | Inclinação à frente aumenta ao acelerar e ao rematar |
| | inclinação lateral | ±25 | Compensa o apoio numa perna |
| | torção | ±40 (repartida pelos 3 ossos) | Diferença bacia-ombros ("X-factor") até 25° |
| Pescoço | flexão | −40 a +50 | |
| | rotação | ±70 | |
| Cabeça | olha para o alvo antes do corpo | até 30° adicionais | Alvo: bola, colega, baliza |
| Ombro | flexão (braço à frente) | −50 a +180 | |
| | abdução (braço ao lado) | 0 a +170 | |
| Cotovelo | flexão | 0 a +150 | Nunca hiperestende |
| Pulso | flexão/extensão | ±60 | |
| Anca | flexão | −20 a +120 | |
| | abdução | −30 a +45 | |
| | rotação | ±40 | |
| Joelho | flexão | 0 a +140 | Nunca abaixo de 0 |
| Tornozelo | dorsiflexão / plantarflexão | −20 a +50 | |
| Dedos do pé | flexão | 0 a +50 | |
Restrições: a velocidade angular máxima de cada articulação segue a velocidade do jogador (atributos `aceleracao`, `agilidade`). Nenhum pé penetra o chão.

### E1.6 As poses das imagens de campo (alvos de pose)
Valores aproximados lidos das imagens, em graus. "Perna de apoio" é a que está no chão.

**Pose 1 — pé sobre a bola, mãos nas ancas (controlo e domínio de bola)**
| Parte | Valor |
|---|---|
| Tronco | vertical (flexão 0 a 5), cabeça a olhar em frente |
| Perna de apoio | joelho 5 a 10, quase esticada, peso todo nela |
| Perna sobre a bola | anca flexão 50, joelho 70, tornozelo plantarflexão 20; planta do pé em cima da bola |
| Braços | ombro abdução 35, cotovelo 100, mãos nas ancas |

**Pose 2 — remate (momento do balanço)**
| Parte | Valor |
|---|---|
| Tronco | flexão 10 à frente, torção 20 para o lado do remate, ombros contra-rodados em relação à bacia |
| Perna de apoio | joelho 30, pé ao lado da bola |
| Perna de remate | anca extensão 20 (para trás), joelho 100, tornozelo plantarflexão 30 |
| Braço contrário | abdução 80, cotovelo 160 (quase esticado), estendido para fora para equilíbrio |
| Braço do remate | cotovelo 60, junto ao corpo |
| Cabeça | para baixo, olhos na bola |

**Pose 3 — condução em corrida baixa**
| Parte | Valor |
|---|---|
| Tronco | flexão 20 à frente, cabeça levantada a olhar para a frente |
| Perna da frente | anca flexão 60, joelho 80, pé a tocar a bola |
| Perna de trás | anca extensão 15, joelho 50, a empurrar |
| Braços | cotovelos 90, em oposição às pernas |

### E1.7 As poses do guarda-redes (imagem de referência)
**Posição de espera:** joelhos flexão 60 a 70, pés afastados 1,3 vezes a largura de ombros, tronco flexão 25, braços à frente com cotovelo 90, mãos abertas à altura da barriga, peso nas pontas dos pés, luvas visíveis.
**Mergulho horizontal:** corpo quase paralelo ao chão (roll 70 a 85 para o lado do mergulho), braços esticados por cima da cabeça (ombro flexão 170), a mão da frente em direcção à bola, pernas atrás com joelho flexão 20 a 30, cabeça a olhar para a bola.
**Defesa alta com uma mão:** braço de defesa esticado (ombro flexão 175), tronco em arco com inclinação lateral 30, perna de impulso esticada e a outra dobrada, cabeça virada para a bola.

### E1.8 Cara e rostos: decisão pendente
O Prompt 9 usa rostos cartoon (zip Face2.0) para fichas e menus. As imagens de referência são realistas. Em jogo, a cara só se vê em LOD0 (câmara perto). Proposta: no 3D da partida o rosto é realista simplificado (textura base por tom de pele, olhos e cabelo), e o cartoon fica só nos menus. **Decisão tua:** manter os dois (cartoon nos menus, realista no campo) ou usar um só estilo.

---

## E2. Movimentação e ocupação de espaço

Objectivo: os jogadores não correm todos para a bola nem ficam parados à espera dela. Cada um **ocupa uma zona**, **move-se por uma razão** e **mantém distâncias úteis** aos colegas. Esta secção descreve como se escolhem e executam esses movimentos. Os números de linha, largura e intensidade por estilo vêm da secção 8 do documento principal; o guia táctico (`futceo-estilos-taticos-detalhe.md`) diz o que cada estilo pede em cada fase.

### E2.1 Grelha de ocupação
O campo (105×68 m) divide-se numa grelha de **5 corredores × 6 faixas**.
- Corredores (de lado a lado): lateral, meio-espaço, central, meio-espaço, lateral.
- Faixas (de baliza a baliza): defensiva, de construção, intermédia, de criação, de finalização, área.
Cada jogador tem uma **célula alvo** dada pela formação e pela fase. Em cada instante ocupa uma célula; a escolha da próxima é a "ocupação".

### E2.2 Regras de ocupação
1. **Um jogador por célula**, excepto em jogadas ensaiadas que indicam outra coisa (por exemplo, dois avançados em V).
2. **Distância mínima entre colegas de 6 m** fora da área e 4 m dentro dela, para evitar aglomeração. Quando dois estão mais perto, o de menor prioridade de ocupação cede.
3. **Distância de apoio ao portador:** pelo menos dois colegas entre 8 e 18 m, a ângulos diferentes (cerca de 45° entre si em relação à bola), para haver sempre triângulo. Mais afastados só em estilos de jogo directo.
4. **Largura:** pelo menos um jogador em cada corredor lateral na fase de criação e finalização (estilos de largura), ou dois nos meios-espaços (estilos de posse).
5. **Cobertura:** a defender, cada jogador cobre a zona atrás do colega mais próximo da bola.
6. **Compensação:** quando um colega sobe e deixa um corredor vazio, o mais próximo assume-o (obrigatório no Futebol Total; opcional nos restantes, segundo o CT do treinador).

### E2.3 Função de ocupação (como o motor escolhe a célula)
Cada jogador, a cada decisão (respeitando o compromisso de 0,8 a 1,5 s), pontua as células à volta da âncora com esta soma de termos (pesos em config, por estilo e por função):
- **proximidade à âncora** (a formação manda);
- **espaço livre** (distância ao adversário mais próximo; quanto mais livre melhor);
- **linha de passe aberta** desde o portador;
- **distância ao portador** (apoio: ideal entre 8 e 18 m);
- **separação dos colegas** (penaliza ficar a menos de 6 m);
- **ameaça** (valor da célula para criar golo);
- **risco** (perda de bola ali custa quanto).
O desvio máximo da âncora é limitado por função (Anexo A, linhas de marcação). Os atributos `posicionamento`, `sem_bola`, `decisoes` e `antecipacao` determinam o quão bem o jogador avalia estes termos (ruído menor com atributos altos).

### E2.4 Movimentos sem bola (catálogo)
Cada movimento tem gatilho, trajecto relativo, velocidade (fracção da velocidade máxima, vmax), duração, atributos e falha.

| Movimento | Gatilho | Trajecto e velocidade | Duração | Atributos | Falha |
|---|---|---|---|---|---|
| **Desmarcação de apoio** | Portador sob pressão | Aproximação em diagonal ao portador, ficando fora da linha do defesa; 0,6 vmax | 0,8–1,5 s | `sem_bola`, `antecipacao` | Fica na linha de passe, bola interceptada |
| **Desmarcação de ruptura** | Linha defensiva adversária desprotegida | Arranque em profundidade, ao espaço atrás da linha; 1,0 vmax; começa com um "check" (pequeno passo atrás) | 1–2,5 s | `aceleracao`, `sem_bola` | Fora-de-jogo |
| **Diagonal** | Defesa fechada no centro | Saída da zona central para o corredor lateral, cortando a linha do defesa; 0,8 vmax | 1–2 s | `sem_bola`, `velocidade` | Arrasta marcador sem proveito |
| **Check to ball** | Avançado marcado de costas | Dois passos para a bola e depois vira; 0,5 vmax e depois 0,9 | 1–1,8 s | `primeiro_toque`, `forca` | Recebe de costas sem espaço |
| **Afastar para arrastar** | Colega vai receber noutro lado | Corrida para fora da zona de jogo para levar um marcador consigo; 0,9 vmax | 1,2–2 s | `trabalho_equipa`, `sem_bola` | O marcador não segue |
| **Sobreposição** | Extremo com bola e lateral livre atrás | Corrida por fora do portador, 1,0 vmax; ao passar, 1–2 m de largura | 1,5–2,5 s | `resistencia`, `velocidade` | Falta de cobertura se perder a bola |
| **Subposição** | Extremo em largura, espaço por dentro | Corrida por dentro do portador | 1,5–2 s | `sem_bola`, `decisoes` | Fecha o espaço do extremo |
| **Ocupar o meio-espaço** | Fase de criação (estilos de posse) | Entrada lenta no corredor entre lateral e centro; 0,4 vmax | 1–2 s | `posicionamento`, `visao` | Fora de posição se o adversário fecha |
| **Mudança de ritmo** | Defesa adversária adormecida | Passo lento durante 2 s e arranque a 1,0 vmax | 0,5–1 s | `aceleracao` | Marcador acompanha |
| **Cobertura defensiva** | Colega sai para pressionar | Recuo e deslize atrás dele a 0,7 vmax, a 4–8 m | 1–1,5 s | `posicionamento`, `concentracao` | Espaço atrás do pressionador |
| **Compensação** | Colega sobe e deixa vazio um corredor | Ocupar o corredor vazio; 0,8 vmax | 1–2 s | `decisoes`, `trabalho_equipa` | Dois jogadores na mesma zona |
| **Segurar a linha** | Bola longe | Pequenos passos laterais, mantendo o alinhamento com os colegas; 0,3 vmax | contínuo | `concentracao` | Linha desalinhada |
| **Apoio de profundidade** | Portador com espaço à frente | Corrida atrás do portador, em linha com a baliza; 0,9 vmax | 1–2 s | `resistencia` | Chega tarde |
| **Entrada na área** | Cruzamento ou finalização | Corrida de chegada para primeiro poste, segundo poste ou recuo; 1,0 vmax, chegada sincronizada com a bola | 1,5–2 s | `sem_bola`, `antecipacao` | Chega antes ou depois da bola |

### E2.5 Marcação (a defender)
- **Individual:** o defesa fica entre o avançado e a baliza, a 1 a 2 m, ligeiramente do lado da bola; segue-o em todos os movimentos. Atributo: `marcacao`.
- **Zona:** o defesa guarda uma célula; reage ao que entra nela. Atributos: `posicionamento`, `concentracao`.
- **Mista:** zona na fase normal; individual nas bolas paradas.
- **Pressão:** só se o gatilho do estilo estiver activo (Anexo A e guia táctico).

### E2.6 Transições de formação
Ao mudar de fase (com bola para sem bola e vice-versa), os jogadores movem-se das posições actuais para as novas em **1,5 a 3 s**, com perfis de aceleração suaves e sem passar uns pelos outros (separação de 1,5 m durante a transição).

### E2.7 Testes de ocupação
Com 200 jogos headless: distância média entre colegas fora da área ≥ 6 m; cada fase sem mais de uma célula com dois jogadores durante mais de 2 s; ninguém corre para a bola sem a função o pedir (percentagem de jogadores a menos de 10 m da bola não excede o valor do documento principal); linha defensiva alinhada dentro de 2 m.

---

## E3. Dribles, técnica de bola e remates (catálogo)

### E3.0 Modelo comum de cada gesto técnico
Cada gesto é uma **máquina de estados** com fases temporais (em ms), contactos pé–bola, ângulos do corpo, duelo e falha. Notação:
- **Pé:** D = direito, E = esquerdo, "forte"/"fraco" = pé preferido/não preferido do jogador.
- **Parte do pé:** int = interior, ext = exterior, pt = peito do pé (laços), sola, cal = calcanhar, pta = ponta.
- **Posição relativa da bola** (referencial local do jogador, +x frente, +y esquerda): `bola(x,y)` em metros.
- **v** = velocidade da bola após o toque (m/s). **vj** = velocidade do jogador.
- **Duelo:** o defesa à distância d < 1,5 m tenta desarmar; probabilidade de sucesso do atacante dada em E5.
- **Prioridade:** E = essencial na primeira entrega; X = extra, depois.

Regra geral: a bola **nunca fica colada** ao pé. Entre toques corre sozinha (física a 120 Hz, atrito de relva); cada toque dá-lhe um impulso. A distância bola–jogador em condução normal é de 0,3–0,6 m e sobe com a velocidade.

### E3.1 Dribles base (prioridade E)

#### D1. Condução curta (close control)
- **Quando:** espaço apertado, adversário a 1,5–4 m, vj ≤ 4 m/s.
- **Atributos:** `drible`, `controlo`, `agilidade`, `equilibrio`.
- **Fases:** preparação (0–80 ms: corpo ligeiramente inclinado, tronco 10° à frente) → toque (80–140 ms: pé em contacto) → deslize (140–360 ms: bola rola 0,3 m) → próximo toque. Cadência: um toque a cada 0,30–0,40 s.
- **Toques:** alternados int D / int E ou ext D / ext E; parte int/ext conforme a direcção; `bola(0,35; ±0,08)`; v = vj + 0,5 m/s.
- **Corpo:** tronco inclinado 10–15° à frente; joelhos flectidos 20–30°; braços abertos a 20° para equilíbrio; cabeça a alternar bola e campo (olhar o campo a cada 2.º toque se `visao` alta).
- **Duelo:** baixo risco (ver E5); pontua a protecção de corpo.
- **Falha:** toque pesado (bola a 0,9 m+), o defesa pode ganhar a bola.
- **Prioridade:** E.

#### D2. Condução em velocidade (carry)
- **Quando:** espaço aberto à frente, vj de 6 a vmax.
- **Atributos:** `velocidade`, `drible`, `aceleracao`.
- **Fases:** toque longo (0–100 ms) → corrida livre sem tocar (100–600 ms) → toque (600–700 ms). Cadência: um toque a cada 0,6–0,9 s.
- **Toques:** pt com D/E alternado, `bola(0,9–1,6; 0)`; v = vj + 2 a 3 m/s; empurrão ligeiramente para o lado de fora do defesa mais próximo.
- **Corpo:** tronco 15–20° à frente; passada alongada; braços em fase com as pernas; cabeça mais levantada.
- **Duelo:** a bola está longe do pé, o defesa em corrida pode interceptar; probabilidade sobe se o toque é demasiado longo.
- **Falha:** bola demasiado longa → fica solta; o jogador perde 10–20 % de velocidade ao recuperar.
- **Prioridade:** E.

#### D3. Controlo orientado (first touch direccional)
- **Quando:** recepção com adversário em pressão; decide-se a direcção antes do toque.
- **Atributos:** `primeiro_toque`, `controlo`, `antecipacao`, `visao`.
- **Fases:** leitura (−300 a 0 ms: cabeça gira, corpo orienta-se) → amortecimento (0–60 ms: pé recua 10–20 cm) → desvio (60–140 ms: superfície do pé redireciona a bola 30–90° do eixo de chegada) → continuação (140+ ms).
- **Toques:** superfície int, ext ou sola, ou coxa/peito se a bola vem alta; v de saída = 40–60 % da velocidade de chegada, em direcção ao espaço livre.
- **Corpo:** corpo semiaberto (45° em relação ao passe), peso no pé de apoio; tronco sobre a bola.
- **Duelo:** o adversário que pressiona chega 0,3–0,6 s depois; um bom controlo orientado anula a pressão.
- **Falha:** bola salta (2 m ou mais) ou foge; perda de 0,4–0,8 s.
- **Prioridade:** E.

#### D4. Protecção de bola (shielding)
- **Quando:** adversário nas costas ou ao lado, a menos de 1,2 m; objectivo de ganhar tempo/falta.
- **Atributos:** `forca`, `equilibrio`, `controlo`, `resistencia`.
- **Fases:** entrada (0–200 ms: corpo roda 90° para pôr o corpo entre bola e defesa) → manutenção (200 ms–2 s: pé afastado ao longe do adversário mexe a bola em pequenos toques de 0,15 m) → saída (viragem ou passe).
- **Toques:** sola ou ext do pé mais afastado; `bola(0,25; lado oposto do defesa)`.
- **Corpo:** anca baixa (flexão de joelhos 35–45°), cotovelo mais próximo do adversário afastado a 90° (legal: sem empurrar), centro de gravidade baixo.
- **Duelo:** ganha quem tem mais `forca`+`equilibrio` combinados com peso; tempo máximo de protecção = 2–4 s antes do adversário ganhar a posição.
- **Falha:** sofre falta (15 %) ou perde a bola.
- **Prioridade:** E.

### E3.2 Fintas (prioridade E, excepto onde indicado)

#### F1. Finta de corpo (body feint)
- **Quando:** defesa a 1,5–2,5 m, em aproximação; atacante quer ir para o lado oposto.
- **Atributos:** `drible`, `agilidade`, `equilibrio`, `decisoes`.
- **Fases:** simulação (0–180 ms: ombro e tronco fazem queda de 25–30° para o lado A; pé de apoio planta-se) → reacção do defesa (180–260 ms: desloca peso para o lado A) → saída (260–420 ms: empurra a bola para o lado B com o ext do pé B; acelera).
- **Toques:** um toque; ext do pé B; `bola(0,45; ±0,5)`; v = 4–6 m/s.
- **Corpo:** pelve a 15° de rotação; peso muda de pé em 100 ms; cabeça segue a direcção da simulação.
- **Duelo:** sucesso depende de `drible` vs. `marcacao`, `antecipacao` e da aproximação do defesa (maior velocidade do defesa = mais fácil enganá-lo, mas menos tempo).
- **Falha:** o defesa não cai e fecha; atacante tem de proteger a bola.
- **Prioridade:** E.

#### F2. Pedalada (step-over)
- **Quando:** defesa a 1,5–2,2 m, atacante em condução lenta/média (vj 3–6 m/s), muitas vezes pela ala.
- **Atributos:** `drible`, `agilidade`, `tecnica`.
- **Fases:** pé de fora sobe e contorna a bola por cima, da direita para esquerda (0–150 ms; pé passa a 8–15 cm acima da bola sem a tocar) → pé volta ao chão do lado oposto (150–250 ms) → o outro pé empurra a bola com ext na direcção oposta ao movimento da pedalada (250–380 ms) → arranque (380 ms+).
- **Toques:** um toque, ext do pé oposto; `bola(0,5; ∓0,4)`; v = 4–7 m/s.
- **Corpo:** tronco enviesa-se na direcção simulada; anca roda; olhar segue a bola e depois o espaço.
- **Duelo:** efectivo contra defesas com `marcacao` baixa e impulsivos; defesas com `antecipacao` alta não caem.
- **Falha:** pedalada demasiado lenta; defesa corta a trajectória.
- **Prioridade:** E (uma e duas pedaladas encadeadas = X).

#### F3. Corte (interior / exterior)
- **Quando:** atacante vem em condução na lateral ou de frente; quer mudar bruscamente de direcção a 45–90°.
- **Atributos:** `drible`, `agilidade`, `velocidade`.
- **Fases:** aproximação (0–150 ms: passada curta) → plantar (150–220 ms: pé de apoio planta-se a 30–40 cm da bola) → corte (220–320 ms: pt/int ou ext do outro pé desvia a bola 45–90°) → aceleração.
- **Toques:** corte interior: int do pé D (se desvia para a esquerda) ou ext do pé E; `bola(0,3; ±0,3)`; v = 4–6 m/s. Corte exterior: ext do pé D para a direita.
- **Corpo:** tronco reclinado 20° para o lado da viragem; velocidade perdida 20–30 % na viragem; o apoio absorve a mudança de direcção (joelho 50° de flexão).
- **Duelo:** igual a F1; o defesa em corrida frontal é mais vulnerável.
- **Falha:** escorregão (`equilibrio` baixo + relva molhada): jogador perde bola e 0,5 s.
- **Prioridade:** E.

#### F4. Meia-lua (half-turn / inside-out turn)
- **Quando:** atacante com defesa a seguir-lhe de lado ou atrás; quer virar e proteger.
- **Atributos:** `drible`, `agilidade`, `equilibrio`.
- **Fases:** toque int ou ext sob a bola (0–120 ms) → rotação de 180° em 2–3 passos (120–500 ms) → bola mantém-se junto ao pé arrastado pela sola (movimento semicircular de raio 0,6 m).
- **Toques:** sola ou ext; v = vj + 1 m/s; duas a três micro-tocas.
- **Corpo:** pelve em rotação contínua (180° em 400 ms); cabeça roda primeiro; braços a 45° de afastamento para equilíbrio.
- **Duelo:** protegida pelo corpo; falha com defesa muito perto (< 0,8 m).
- **Falha:** perde a bola na rotação.
- **Prioridade:** E.

#### F5. Tesoura (scissors)
- **Quando:** atacante em cima da bola, defesa de frente a 1,5–2 m; objectivo de ganhar espaço de lado.
- **Atributos:** `drible`, `tecnica`, `agilidade`.
- **Fases:** pé A passa por cima da bola (0–130 ms, sem a tocar) e aterra do outro lado → pé B passa por cima na outra direcção (130–260 ms) → pé A toca com ext e arranca (260–400 ms).
- **Toques:** um toque final de ext; `bola(0,5; ±0,4)`; v = 3–5 m/s.
- **Corpo:** tronco inclinado em direcção oposta ao toque final; ritmo constante de dois passos curtos e um longo.
- **Duelo:** como a pedalada.
- **Falha:** pé prende a bola; o jogador cai ou o defesa corta.
- **Prioridade:** X.

### E3.3 Dribles avançados (prioridade X, na segunda entrega)
Todos exigem `drible` e `tecnica` elevados (ver mínimos em E5) e têm maior risco de perda que os básicos. Só os jogadores com o `atributo_especial` ou `drible ≥ 15` os tentam; a IA escolhe-os quando a recompensa esperada (espaço ganho, humilhação do defesa, ganho de moral) justifica o risco.

#### A1. Elástico (flip-flap)
- **Quando:** defesa a 1,5–2 m, atacante em condução lenta/média.
- **Fases:** ext empurra a bola para fora (0–120 ms; 20–25 cm) → sola do mesmo pé recolhe a bola para dentro, num movimento de rabo (120–230 ms) → int do pé arrastado finaliza o toque para o lado oposto (230–340 ms).
- **Toques:** três contactos seguidos no mesmo pé (ext → sola/int → int); `bola(0,4; ±0,3)`; v final = 4–6 m/s.
- **Corpo:** tronco inclinado para a bola; anca faz torção de 10–15°; pé em chicote com amplitude de 50 cm.
- **Falha:** bola escapa na recolha (30 % se a técnica é baixa).

#### A2. Chapéu (lob over the defender)
- **Quando:** defesa muito perto (< 1,5 m) com peso avançado; baliza ou espaço vazio atrás.
- **Fases:** pé sob a bola (0–100 ms) → toque ascendente com pt (100–160 ms) → corrida em volta do defesa (160–600 ms) → recuperação da bola no ressalto.
- **Toques:** pt + sola; v = 5–7 m/s, ângulo de 50–60°, altura máxima 1,8–2,2 m, alcance 3–4 m.
- **Corpo:** corpo recuado 5–10°; pé de apoio a 20 cm da bola; antever o ponto de queda.
- **Falha:** bola sobe demais e fica fora de alcance, ou o defesa corta.

#### A3. Caneta (nutmeg)
- **Quando:** defesa em posição de pernas abertas (a distância entre os pés > 40 cm), de frente.
- **Fases:** finta de tronco (0–120 ms) → toque rasteiro entre as pernas com int ou pt (120–180 ms) → corrida por um dos lados (180–500 ms) → recuperação da bola.
- **Toques:** um toque, v = 4–6 m/s, trajectória rasteira.
- **Corpo:** corpo desloca-se para o lado oposto ao do toque.
- **Falha:** defesa fecha as pernas (probabilidade função de `antecipacao`).

#### A4. Roleta / Marseillaise (360° spin)
- **Quando:** defesa a 1–1,5 m, atacante em espaço apertado, protegendo a bola do lado de fora.
- **Fases:** sola pisa a bola (0–100 ms) → rotação do corpo em 360° em torno do pé de apoio (100–400 ms) enquanto o outro pé arrasta a bola em arco → saída pelo lado oposto (400–550 ms).
- **Toques:** sola → ext; duas a três micro-tocas; raio do arco = 0,5 m.
- **Corpo:** rotação do corpo de 360° em 300 ms, cabeça roda primeiro; centro de gravidade baixo.
- **Duelo:** forte protecção durante a rotação; vulnerável na saída.
- **Falha:** perda de equilíbrio (`equilibrio < 10` com 20 % de chance).

#### A5. Calcanhar (back-heel flick)
- **Quando:** atacante de costas para o seu alvo ou a mudar a bola para o colega atrás; também para enganar o defesa.
- **Fases:** pé passa por cima da bola e toca com o calcanhar (0–180 ms) → bola rola para trás/lado 2–4 m (180 ms+).
- **Toques:** calcanhar; v = 4–8 m/s.
- **Corpo:** pé de apoio plantado; o outro faz uma extensão para trás de 40–60°; tronco ligeiramente à frente.
- **Falha:** toque fraco, bola fica dentro da zona do defesa.

### E3.4 Remates e passes (prioridade E salvo indicação)

#### R1. Remate rasteiro (low driven shot)
- **Quando:** em posição de remate no interior da área ou na zona de criação, ângulo 20–60° para a baliza, defesa/GR em posição aberta.
- **Atributos:** `finalizacao`, `remate_forca`, `compostura`.
- **Fases:** aproximação (−400 a −120 ms: 2–3 passos, 15–25° de ângulo ao eixo da bola) → apoio (−120 a 0 ms: pé de apoio planta-se a 25–30 cm ao lado da bola, ponta alinhada com a direcção do remate) → balanço (−60 a 0 ms: perna de remate recua até ao máximo de ~60° de extensão da anca) → contacto (0–10 ms) → seguimento (10–250 ms: perna acompanha 90° e pé cai).
- **Toque:** pt, centro da bola ligeiramente acima do meio; v = 18–30 m/s consoante `remate_forca`; ângulo de elevação 2–8°.
- **Corpo:** tronco sobre a bola (ombros à frente), braços abertos para equilíbrio, olhar na bola até ao contacto.
- **Erros:** desvio angular σ = 1° a 8° (função de `finalizacao`, `compostura` e pressão); chance de remate frouxo.
- **Prioridade:** E.

#### R2. Remate colocado (placed shot, finesse)
- **Quando:** posição de remate com GR adiantado ou a um dos lados, entre 8 e 22 m.
- **Atributos:** `finalizacao`, `compostura`, `tecnica`.
- **Fases:** como R1, mas com toque int do pé; contacto de 12–15 ms; seguimento curto.
- **Toque:** int, v = 15–22 m/s; trajectória em arco para um dos cantos (direcção ± 3° com precisão elevada); pode ter efeito (rotação lateral 6–12 rev/s).
- **Corpo:** pé de apoio mais perto da bola; tronco ligeiramente inclinado.
- **Prioridade:** E.

#### R3. Passe de primeira (one-touch pass)
- **Quando:** colegas em linha de passe com adversário em pressão; combinações de parede.
- **Atributos:** `passe`, `primeiro_toque`, `visao`, `decisoes`.
- **Fases:** leitura antes da recepção (−400 ms) → posicionamento do corpo (−150 ms) → contacto (0–10 ms) → seguimento.
- **Toque:** int (curto) ou pt (médio), v = 8–18 m/s; erro angular σ = 1° a 6°.
- **Corpo:** pé de apoio apontado ao alvo; ombros alinhados.
- **Falha:** passe fraco ou desviado → interceptado.
- **Prioridade:** E.

#### R4. Passe longo (long ball / switch)
- **Quando:** mudança de flanco, bola em profundidade; fase de construção em estilos directos.
- **Atributos:** `passe`, `visao`, `remate_forca`, `tecnica`.
- **Fases:** aproximação de 3–4 passos; contacto com pt/int baixo da bola; seguimento largo (a perna sobe acima do quadril).
- **Toque:** v = 22–30 m/s, ângulo 30–45°, alcance 30–60 m, tempo de voo 2,5–4 s.
- **Corpo:** tronco recuado 5–10°; pé de apoio ao lado; braços equilibram.
- **Falha:** bola curta ou larga; destinatário não alcança.
- **Prioridade:** E.

#### R5. Cruzamento (X — essencial em Pelas Alas, E)
- **Quando:** extremo/lateral com bola na faixa de criação em corredor lateral.
- **Tipos:** rasteiro (v 14–20 m/s), tenso (18–24 m/s, 1–2 m de altura), em arco (20–26 m/s, 30–40°).
- **Corpo:** como R4 mas com seguimento cruzado.
- **Prioridade:** E para estilos com extremos; X nos restantes.

---

## E4. Contacto pé–bola, cinemática e integração

### E4.1 Evento de contacto
Cada toque é um **evento** `{t, jogador, pé, parte, ponto_na_bola, vel_pé, direcção, impulso}`.
- O motor de jogo decide **o quê** (gesto, direcção, força). A animação decide **como parece**. O contacto só ocorre quando o pé (osso `Foot`/`Toe`) está a menos de 0,15 m do centro da bola, **dentro de uma janela de ±40 ms** do instante calculado. Se a animação não chega a tempo, o toque é adiado até 80 ms e depois falha (toque mal executado).
- Impulso: `v_bola = e·v_pé·(m_pé/(m_pé+m_bola)) + componente de controlo`, com restituição e = 0,5–0,7 (superfície do pé), massa efectiva do pé 7 kg para passe/remate. Spin segundo o ponto de contacto (acima/abaixo/lado do centro).

### E4.2 Sincronização animação–bola
1. Cada gesto tem **três âncoras temporais**: início do movimento, **instante de contacto** e fim da recuperação (as fases em ms de E3).
2. O clip (Mixamo/captura/procedural) é **reescalado no tempo** para que o contacto coincida com o instante calculado (limites 0,75× a 1,3× de velocidade).
3. **IK de dois ossos** (anca–joelho–tornozelo) coloca o pé no ponto de contacto; ponto alvo = ponto na bola + normal × raio. Peso do IK 0→1 nos 120 ms antes do contacto e 1→0 nos 150 ms depois.
4. **Foot lock:** o pé de apoio fica preso ao solo (sem deslizar) enquanto o peso está nele; só se liberta nas mudanças de passada.
5. **Blending:** transições entre estados (correr→finta→correr) com 80–150 ms de cross-fade; não são permitidos saltos de pose. O olhar (`LookAt`) segue a bola nos toques e o campo nas corridas livres.
6. **A bola nunca fica presa ao pé.** Fora dos contactos é um corpo físico independente (120 Hz, atrito de rolamento 0,3 m/s², arrasto do ar, ressalto de 0,6–0,75).
7. **Colisão corpo–corpo:** cápsulas (raio 0,25 m) com separação suave; empurrar é limitado por `forca`; falta se o contacto exceder o limite e a intenção for desarmar pelas costas (ver regras de faltas do documento principal).

### E4.3 Variação por jogador
Para cada jogador, parametrizar sem animações novas:
- **Cadência de toque** e **distância da bola** (por `drible` e `controlo`).
- **Amplitude** das fintas (por `agilidade`).
- **Postura:** altura H (1,65–1,95 m), massa e largura de ombros escalam o esqueleto (E1.4); estilo de corrida (leve/pesado) altera passada e inclinação em ±10 %.
- **Pé forte:** o gesto usa o pé preferido; o pé fraco aumenta o erro angular e reduz `v` em 10–30 %.

### E4.4 Movimento do corpo em campo (resumo)
- Acelerar/travar: curvas de aceleração e travagem por `aceleracao`; raio de viragem mínimo cresce com a velocidade (a 8 m/s, ≥ 3 m).
- Inclinação do corpo para dentro da curva proporcional a v²/r.
- Cabeça e olhar: antes da recepção olha o campo; no toque olha a bola; ao decidir passe olha o alvo 200 ms antes.

---

## E5. Atributos → probabilidade de sucesso

Todas as probabilidades usam a forma geral `p = clamp(base + Σ w_i·(attr_i − 10)/10 + modificadores, 0,02, 0,98)`, com atributos de 1–20, e com ruído aleatório com semente reprodutível.

| Gesto | Atributos (peso) | Base | Modificadores |
|---|---|---|---|
| D1 Condução curta | drible 0,15; controlo 0,10; agilidade 0,05 | 0,85 | −0,10 se pressão < 1,5 m; −0,05 se pé fraco |
| D2 Condução rápida | drible 0,10; velocidade 0,10; controlo 0,05 | 0,80 | −0,15 se terreno molhado |
| D3 Controlo orientado | primeiro_toque 0,15; controlo 0,10; antecipação 0,05 | 0,75 | −0,15 por bola alta/rápida; −0,10 sob pressão |
| D4 Protecção | força 0,12; equilíbrio 0,10; controlo 0,08 | 0,60 | + peso relativo ao adversário |
| F1 Finta de corpo | drible 0,15; agilidade 0,10; decisões 0,05 | 0,45 | − marcação do defesa × 0,15 |
| F2 Pedalada | drible 0,15; técnica 0,10; agilidade 0,05 | 0,40 | − antecipação do defesa × 0,15 |
| F3 Corte | drible 0,12; agilidade 0,12; velocidade 0,06 | 0,50 | −0,10 se o defesa já está em corrida lateral |
| F4 Meia-lua | drible 0,12; agilidade 0,10; equilíbrio 0,08 | 0,50 | −0,15 se defesa < 0,8 m |
| F5 Tesoura | drible 0,15; técnica 0,10 | 0,35 | — |
| A1 Elástico | drible 0,20; técnica 0,15 | 0,30 | mínimo drible 14 |
| A2 Chapéu | técnica 0,15; drible 0,10; decisões 0,05 | 0,35 | mínimo técnica 13 |
| A3 Caneta | drible 0,12; técnica 0,12; decisões 0,06 | 0,30 | − antecipação do defesa × 0,15 |
| A4 Roleta | drible 0,15; equilíbrio 0,10; agilidade 0,10 | 0,35 | mínimo drible 14 |
| A5 Calcanhar | técnica 0,18; visão 0,07 | 0,55 | — |
| R1 Remate rasteiro | finalização 0,15; remate_força 0,10; compostura 0,10 | 0,55 | −0,10 sob pressão; −0,10 pé fraco |
| R2 Remate colocado | finalização 0,18; compostura 0,12; técnica 0,08 | 0,45 | idem |
| R3 Passe de primeira | passe 0,15; primeiro_toque 0,10; visão 0,05 | 0,70 | −0,10 sob pressão |
| R4 Passe longo | passe 0,15; visão 0,10; remate_força 0,05 | 0,55 | − 0,0025 por metro acima de 40 |
| R5 Cruzamento | cruzamento 0,15; técnica 0,10; visão 0,05 | 0,50 | — |

**Resultado de duelo:** `p_desarme = clamp(0,45 + (marcacao + desarme − drible − agilidade)/40 + (proximidade) , 0,05, 0,90)`. Se o atacante vence, ganha a distância indicada em E3; se perde, a bola fica solta ou o defesa a recupera. **Fadiga** reduz todos os pesos em até 20 %; **moral e confiança** adicionam ±5 %.

**Escolha do gesto (IA):** a IA calcula `valor = p_sucesso · ganho − (1 − p_sucesso) · perda`, em que ganho/perda dependem da zona (perder a bola no meio do campo defensivo custa muito; no terço final pouco). Jogadores mais ousados (traço `criatividade`) aceitam valores menores.

---

## E6. Testes de aceitação

1. **Visual (por gesto):** modo laboratório com um jogador e um defesa passivo; cada um dos 19 gestos executa-se em loop; capturas a 10 imagens/s; verificar manualmente que o contacto ocorre com o pé na bola e sem deslizamento do pé de apoio.
2. **Pose-alvo:** as 3 poses de campo e 3 de GR (E1.6 e E1.7) coincidem com as imagens de referência dentro de ±10° por articulação.
3. **Proporções:** razões de comprimento ósseo dentro de ±3 % da tabela E1.4 para H de 1,65 a 1,95.
4. **Estatística (10 000 repetições por gesto):** a taxa de sucesso por atributo (10, 14, 18) segue a tabela de E5 dentro de ±3 pontos percentuais.
5. **Física:** nenhuma bola com velocidade > 40 m/s; bola em repouso após 60 s; sem penetração bola–relva > 2 cm.
6. **Desempenho:** 22 jogadores com LOD (E1.3), ≥ 30 fps em telemóvel médio; a animação não faz mais de 1,0 ms/jogador/frame.
7. **Ocupação:** os testes de E2.7.
8. **Regressão visual:** capturas de referência guardadas e comparadas por diferença de pixéis (< 5 %).

---

## E7. Ordem de entrega e prioridades

| Fase | Conteúdo | Prioridade |
|---|---|---|
| 1 | Corpo realista com esqueleto e LODs (E1); poses-alvo; contacto e IK (E4) | E |
| 2 | Dribles base D1–D4 e passes/remates R1–R4 | E |
| 3 | Fintas F1–F4 e movimentação sem bola E2 (catálogo completo) | E |
| 4 | Atributos → probabilidades (E5), IA de escolha do gesto | E |
| 5 | Cruzamento R5, tesoura F5, avançados A1–A5 | X |
| 6 | Variações por jogador, extras (pés fracos, fadiga visual), regressão visual | X |

**Notas para o Code**
- Parâmetros de ocupação por estilo: secção 8.1 do documento principal. Coordenadas das jogadas: JSON de estilos.
- As duas imagens de referência (`referencia-pose-campo.jpg`, `referencia-pose-gr.jpg`) definem a **fisionomia-alvo**; os números de E1 são a tradução em ângulos; em caso de conflito, a imagem manda.
- Não copiar activos de EA, Sports Interactive ou terceiros sem licença; animações a partir de Mixamo, captura própria ou procedurais.
- A decisão sobre rostos realistas ou cartoon (E1.8) está em aberto; o corpo é independente dessa decisão.

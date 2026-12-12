# Prompt 18 — IA dos clubes e dos jogadores, fluxos de transferências e motion das negociações

> Relatório final (Bloco 5). Modo gerado, mundo fictício, semente 2026 salvo indicação. O modo fm27 não correu nesta
> sessão: os dados não estavam no contentor (ver secção 8).

Relatórios de cada bloco: `prompt18_blocoB_desvios.md` (Bloco 1), `prompt18_blocoC_minutos.md` (Bloco 2) e
`prompt18_blocoD_fluxos.md` (Bloco 3). Decisões: DECISIONS 283 a 286.

## 1. Desvios por arquétipo (Bloco 1, 5 épocas)

| Arquétipo | Alvo | Taxa medida | Desvios sem motivo |
|---|---|---|---|
| Formador | 10% | 9,8% | 0 |
| Comprador de estrelas | 10% | 9,8% | 0 |
| Analítico | 8% | 8,1% | 0 |
| Magnata impaciente | 12% | 11,7% | 0 |
| Tradicional | 10% | 9,8% | 0 |
| Clube-vendedor | 10% | 10,0% | 0 |

Todos ficam entre 7% e 13%. Motivos mais frequentes: pressão do dono ou dos adeptos, luta pelo título, crise. Os
arquétipos continuam reconhecíveis: o comprador de estrelas compra mais velho (26,4 anos) e mais caro (11,6 M€ por
compra); o formador compra mais novo (22,8) e vende mais sub-21 (19,5% das vendas).

## 2. Minutos e destinos dos jovens (Bloco 2, 5 épocas)

- Sub-21 de potencial nos grandes (reputação ≥ 70) sem lugar de titular: **67%** emprestados ou vendidos na época.
- Destinos: 95% com expectativa de titular (≥ 80% dos minutos), 4% de rotação, 1% com pouco; **nenhuma** saída para um
  destino com menos minutos do que na origem.
- Divisão do destino: 1.ª 181, 2.ª 58, 3.ª 30, 4.ª 9, outra 16.
- Evolução na época: emprestados com ≥ 50% dos minutos **+4,08** de OVR; os que ficam com < 15% dos minutos **+2,65**.
  Nenhum passou o potencial.

## 3. Matriz de fluxos (Bloco 3, 3 épocas; % de cada linha)

| Origem \ destino | n | topo 5 | trampolim | resto da Europa | América do Sul | América do Norte | Golfo | Ásia de Leste | África |
|---|---|---|---|---|---|---|---|---|---|
| topo 5 | 304 | 68 | 9 | 13 | 2 | 5 | 1 | 2 | 0 |
| trampolim | 202 | 46 | 18 | 15 | 3 | 9 | 6 | 1 | 1 |
| resto da Europa | 322 | 35 | 15 | 32 | 4 | 7 | 3 | 4 | 1 |
| América do Sul | 174 | 19 | 13 | 17 | 21 | 13 | 7 | 7 | 2 |
| América do Norte | 94 | 27 | 6 | 7 | 4 | 43 | 9 | 4 | 0 |
| Golfo | 59 | 14 | 3 | 7 | 7 | 5 | 53 | 12 | 0 |
| Ásia de Leste | 78 | 22 | 8 | 14 | 12 | 8 | 6 | 28 | 3 |
| África | 32 | 3 | 13 | 25 | 16 | 13 | 9 | 13 | 9 |

Metas fixadas contigo na Paragem D (teste de 5 épocas, todas cumpridas no gerado):

| Meta | Alvo | Medido (3 épocas) |
|---|---|---|
| Jovens (≤ 23) da América do Sul que mudam de região → Europa | ≥ 55% | 80% |
| Jovens de potencial de fora da Europa → Europa | ≥ 55% | 72% |
| Transferências intercontinentais com destino europeu | ≥ 35% | 42% |
| Saídas relevantes da Europa com 28 anos ou mais | ≥ 50% (gerado) | 23 de 25 |
| Estrelas (OVR ≥ 84, ≤ 29) que saem da Europa | ≤ 1 | 0 |
| Pedidos de saída: perdeu a Europa vs manteve a Champions | ≥ 1,4× | passa em 5 épocas; em 3 épocas 13% vs 11% |

A Premier League compra de todas as regiões (topo 5, trampolim, resto da Europa, América do Sul, América do Norte,
Golfo, Ásia de Leste). Veteranos que saem da Europa vão sobretudo para a MLS (34 de 44).

## 4. Impacto da Champions na atractividade

| Jogador-tipo | Champions vs sem Europa | Liga Europa | Conference | Salário equivalente à Champions |
|---|---|---|---|---|
| 19 anos, ambição 14 | +0,78 | +0,43 | +0,23 | 2,72× |
| 24 anos, ambição 12 | +0,61 | +0,33 | +0,18 | 1,66× |
| 27 anos, ambição 10 | +0,50 | +0,28 | +0,15 | 1,41× |
| 31 anos, ambição 10 | +0,30 | +0,17 | +0,09 | 1,18× |
| 33 anos, ambição 8 | +0,14 | +0,07 | +0,04 | 1,07× |

Um jovem ambicioso aceita quase três vezes menos salário para jogar a Champions; um veterano quase não a valoriza.

## 5. Regressão (6 sementes × 10 épocas, código final)

| Semente | Campeões distintos (média / mín.) | Ligas 10/10 | ENG % europeus | KSA asiáticos | BRA Libertadores |
|---|---|---|---|---|---|
| 7 | 3,75 / 1 | 1 | 37% | 7/10 | 6/10 |
| 11 | 3,50 / 2 | 0 | 47% | 6/10 | 8/10 |
| 23 | 3,12 / 2 | 0 | 33% | 6/10 | 9/10 |
| 42 | 3,88 / 3 | 0 | 33% | 8/10 | 6/10 |
| 99 | 3,50 / 2 | 0 | 27% | 3/10 | 6/10 |
| 2026 | 3,75 / 3 | 0 | 33% | 9/10 | 9/10 |
| **média** | **3,58** | 0,17 | **35,0%** | **6,5** | 7,3 |

- Bandas de campeões: dentro (testes verdes).
- Inglaterra e Arábia: **sem meta** por decisão tua; são consequência da simulação e aparecem só como observação.
- Razão preço/valor (2 épocas, 958 transferências pagas): mediana **1,14**, p5–p95 **0,76–1,72** (faixa 0,6–2,5).

## 6. Estabilidade de 20 épocas e benchmark

| Medida | Antes do Prompt 18 | Depois do Bloco 2 | Depois do Bloco 3 (final) | Alvo |
|---|---|---|---|---|
| Maior deriva do OVR médio de uma 1.ª liga (em qualquer época) | 3,00 | 4,42 | **3,80** | ≤ 3 |
| Grupos de posições abaixo do mínimo, pior época | 39 | 49 | **49** | 0 |
| Plantel mais curto, pior época | 20 | 20 | **20** | ≥ 22 |
| Semana mundial (média) | 307 ms | 333 ms | **332 ms** | < 2 s |

- No código final, a deriva no fim das 20 épocas fica em 2,61 (KSA1); 3,80 é o pico de uma liga numa época intermédia.
- Os dois alvos de plantel **já falhavam antes do Prompt 18** (39 grupos, plantel de 20). O Bloco 2 (mais empréstimos
  de jovens) agravou para 49. É uma pendência (secção 9), não corrigida neste prompt.
- Semana mundial: p99 658 ms, máximo 752 ms (Node, nesta máquina); com o factor ×3 a ×6 do tablet, 1,0 a 2,0 s em média.
- Testes: suite do gerado com 600 verdes e 3 ignorados.

## 7. fps das animações (Bloco 4)

| Ecrã | Momentos | fps medidos |
|---|---|---|
| Telemóvel (390 × 844) | os 7 | 60 |
| Tablet (820 × 1180) | os 7 | 60 |

Medido no Chromium sem aceleração gráfica deste contentor, nas primeiras 30 frames de cada cena. O modo leve (sem
aproximação da fotografia) liga-se sozinho abaixo de 40 fps; não chegou a ligar-se.

## 8. O que não foi testado

- **Dispositivo real**: as animações não correram num telemóvel nem num tablet a sério; os 60 fps são do navegador de
  testes. O tempo da semana no tablet é uma estimativa (×3 a ×6 do Node).
- **Modo fm27**: a suite e a regressão do fm27 não correram nos Blocos 3, 4 e 5, porque os dados não estavam neste
  contentor. Os Blocos 1 e 2 passaram nos dois modos.
- **Fotografias**: o leilão e a apresentação reutilizam fotografias de outros momentos; falta uma fotografia própria.

## 9. Pendências

1. **Plantéis curtos e grupos de posições abaixo do mínimo** (secção 6). Já falhava antes do Prompt 18 e o Bloco 2
   agravou. Proposta: o plano de plantel repõe o mínimo por grupo antes de emprestar um jovem e no fecho da janela.
2. **Deriva do OVR**: o pico de 3,80 numa época intermédia passa o alvo de 3; o fim das 20 épocas fica em 2,61.
3. **Correr o fm27** (suite e regressão) quando os dados voltarem.
4. **Fotografias próprias ou licenciadas** antes de qualquer publicação (`docs/creditos_imagens.md`).

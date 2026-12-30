# Prompt 35: público, bilhetes de época, obras em simultâneo, abertura do mercado e jogadores listados

Mundo gerado, salvo onde se indica "reais" (dados reais, só em agregados). Medido a 30/12/2026.

## 1. Porque é que o mercado abria tarde
Todos os comandos levavam a data da segunda-feira da semana (a 1 de Julho o jogo ainda contava 29 de Junho) e a IA só olhava para a janela à quinta-feira. Agora há uma única regra, pela data do dia. Teste: assina a 1 de Julho e a 1 de Janeiro em 5 anos seguidos, recusa a 30 de Junho e a 31 de Dezembro, nas duas fontes.

## 2. Diagnóstico de 200 listados (secção 6.1): primeiro filtro em que cai cada clube possível
| | Antes, gerado | Antes, reais | Depois, gerado | Depois, reais |
|---|---|---|---|---|
| Não o conhece (nevoeiro) | 99,8% | 99,7% | 0% | 0% |
| Sem lacuna no plano | 0,2% | 0,2% | regra retirada | regra retirada |
| Salário | 0% | 0% | 51,9% | 28,6% |
| Tamanho do plantel e posição | 0% | 0% | 14,9% | 23,4% |
| Reputação ou nível | – | – | 4,7% | 17,9% |
| Orçamento e finanças | 0% | 0% | 1,1% | 6,2% |
| Inscrição na liga (estrangeiros) | 0% | 0% | 0,7% | 5,4% |
| Recusa do jogador | 0% | 0% | 2,8% | 2,2% |
| **Passa em todos** | ≈0% | ≈0% | **23,9%** | **16,3%** |
| Jogadores sem nenhum clube possível | 199 de 200 | 198 de 200 | 15 de 200 | 20 de 200 |

Vistos à parte, antes: sem lacuna 87,5%, plantel 48,9%, recusa 38,9%, salário 35,0%, orçamento 5,1% (gerado).

## 3. Metas da secção 6.4 (5 épocas, clubes grandes, médios e pequenos)
| Listado | Meta | Medido | Interessados | Grande / médio / pequeno |
|---|---|---|---|---|
| Jovem de potencial alto, clube grande | 95% | 99% | 5,7 | 99 / – / – |
| Jovem normal, empréstimo | 80% | **75%** | 2,4 | 95 / 83 / 58 |
| Excedentário a preço justo | 80% | **77%** | 2,2 | 78 / 81 / 70 |
| Excedentário, salário partilhado | 80% | 89% | 2,9 | 97 / 93 / 78 |
| Salário muito acima do nível | 35% | 33% | 0,7 | 31 / 36 / 33 |
| Preço 1,5× | < 15% | 0% | 0 | 0 / 0 / 0 |

Abaixo da meta: jovens (75%) e excedentários a preço justo (77%). A falha está nos clubes pequenos: há poucos clubes abaixo deles onde o jogador caiba. Não forcei ofertas. Lugares acima do limite: 5 em 5 149 entradas.

## 4. Volume e estabilidade (10 épocas, antes → depois)
- Negócios por janela: Verão +11% a +24% no gerado, +13% a +27% nos reais; Janeiro −14% a +12%. Uma janela em 40 passou o limite de 25% (Verão de 2028, reais, +27%).
- Empréstimos nas transferências internacionais: 5 épocas 30% (reais 28%); 10 épocas 34% (antes 40%), reais 28%. A 10 épocas, o gerado fica acima dos 30% pedidos.
- OVR médio das ligas +0,3 (reais +0,5). Clubes em dificuldade 83 → 63 (reais 97 → 96). Campeões diferentes em 6 ligas: 16 → 16 (reais 22 → 21).
- Dia de jogo do mundo por época: −1,2% a +0,5%. Ao preço de referência, nenhum clube desvia mais de 3%.

## 5. Público e bilhetes de época
Todas as ligas a ±10% da âncora. Bilhetes de época dos clubes conhecidos a ±10%; o grande de Lisboa entre 12 e 17 M€ (testes com dados reais). Os 20 maiores do mundo gerado (todos em `publico_clubes.csv`; a versão real é privada):
- Brackcombe Town (ENG1): 95 000 de 95 000, 64 607 b. época a 1 010 € · FC Casteldorato (ITA1): 95 000 de 95 000, 45 585 b. época a 757 € · Brombury United (ENG1): 69 900 de 69 900, 48 342 b. época a 830 € · FC Grüntal (GER1): 64 600 de 64 600, 36 728 b. época a 564 €
- UD Mirallosa (ESP1): 63 400 de 63 400, 45 901 b. época a 800 € · Atlético de Torre de Carvide (POR1): 62 500 de 62 500, 48 072 b. época a 243 € · AS Fonteroc (FRA1): 58 600 de 58 600, 30 839 b. época a 563 € · Racing Club de Saint-Court (FRA1): 58 000 de 58 000, 33 538 b. época a 416 €
- Unión de Puerto Ceibos (ARG1): 56 800 de 56 800, 32 057 b. época a 123 € · Stourmercombe City (ENG1): 54 600 de 54 600, 36 865 b. época a 954 € · Gölkent Belediyespor (TUR1): 54 500 de 54 500, 23 580 b. época a 274 € · Al Sidra Club (KSA1): 54 322 de 54 400, 13 289 b. época a 236 €
- SV Mühlwangen (GER1): 54 000 de 54 000, 29 606 b. época a 681 € · Taşderespor (TUR1): 52 156 de 52 700, 23 419 b. época a 176 € · AS Torrefranco (ITA1): 51 400 de 51 400, 24 264 b. época a 719 € · FC Grokerk (NED1): 51 300 de 51 300, 36 985 b. época a 178 €
- Caldale Albion (ENG1): 50 500 de 50 500, 34 471 b. época a 860 € · AC Valfiore (ITA1): 49 500 de 49 500, 25 536 b. época a 585 € · Ardmuir Academicals (SCO1): 49 200 de 49 200, 26 212 b. época a 117 € · Quendale Athletic (ENG1): 48 300 de 48 300, 33 130 b. época a 917 €

## 6. Tempos (mediana da semana mundial)
Gerado 806 → 877 ms (mercado aberto 1 067 → 1 739; máximo 3 417). Reais 811 → 962 ms (aberto 959 → 1 866; máximo 3 397). Limites: 2 s e 5 s. Uma gravação da versão anterior abre em 4,5 s e segue até à venda de Julho sem receita a dobrar.

## 7. Valores [C] por confirmar (editáveis em `bilhetesEpoca.ts`, `listados.ts`, `negociacao.ts`)
- Do documento: média inglesa 760 €; quota no Brasil 75 €; fracção de bilhetes de época: restantes de Portugal 45%, Espanha 75%, Inglaterra 70%, Países Baixos 75%, França, Escócia, Bélgica, Suíça e MLS 55%, Turquia, Áustria, Dinamarca, Noruega, Grécia, Polónia, Chéquia, Croácia e Japão 45%, Argentina 60%, Brasil 15%, outros 25%.
- Meus, preços: acima de 1,5× o recomendado afastam-se 30% dos adeptos e dos sócios por cada 100% a mais (máximo 35%). Sem isto, duplicar o preço compensava.
- Meus, obras: cancelar custa 10% do que falta (1% se o estádio ainda está em planeamento). Descida de divisão: −10% na procura.
- Meus, listados: 140 clubes analisam cada anúncio, de 21 em 21 dias; atenção até 3× com menos de 80 clubes; valor aceite ±10%; mínimo de 40% do salário; outro continente 0,6; recusa provável 0,6; salário alto 0,6.
- Meus, ritmo da IA: empréstimos 40%, excedentes 50%, Janeiro × 0,4, cedência ao estrangeiro 60%.

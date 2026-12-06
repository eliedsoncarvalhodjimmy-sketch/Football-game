# Prompt 16 — PARAGEM A: Direcção dos clubes

> Modo **gerado** (mundo fictício). Os exemplos com os clubes reais do FM27 ficam em `docs/relatorios/privado/direccao_exemplos_fm27.md` (não vai para o repositório). Regras e números: DECISIONS 269 e `src/config/direccao.ts`.

## 1. Seis clubes de exemplo (3 grandes, 3 pequenos; semente 2026, 3 épocas)

Gerado com `npx tsx scripts/direccao-exemplos.ts 2026 3`.

## Início (semente 2026)

| Clube | Rep. | Dono | Presidente | Arquétipo | Origem | DD | Nível | Neg / Rede / Jov / Plan / Adapt | Origem |
|---|---:|---|---|---|---|---|---:|---|---|
| Atlético de Torre de Carvide | 87 | familia | Tiago Loureedo (47) | Ambicioso | gerado | Gonçalo Teielo (53) | 14 | 14 / 17 / 10 / 13 / 15 | gerado |
| Brackcombe Town | 93 | investimento | Thomas Lingwood (45) | Formador | gerado | James Thornstone (37) | 15 | 20 / 15 / 13 / 14 / 13 | gerado |
| Olmedosa CF | 92 | adeptos | Pablo Serilla (71) | Financeiro prudente | gerado | Raúl Escández (42) | 13 | 13 / 10 / 14 / 12 / 18 | gerado |
| Académico de Póvoa da Fonteira | 38 | adeptos | Nuno Tavilho (43) | Tradicionalista | gerado | Gonçalo Loureota (59) | 11 | 9 / 9 / 16 / 9 / 13 | gerado |
| AFC Stouringham | 60 | investimento | Ben Holstone (48) | Tradicionalista | gerado | George Holson (65) | 11 | 9 / 14 / 7 / 15 / 8 | gerado |
| Deportivo Torredrón | 52 | adeptos | Mario Molados (48) | Vaidoso / mediático | gerado | Raúl Galales (35) | 11 | 14 / 12 / 6 / 11 / 11 | gerado |

## Depois de 3 épocas

| Clube | Rep. | Dono | Presidente | Arquétipo | Origem | DD | Nível | Neg / Rede / Jov / Plan / Adapt | Origem |
|---|---:|---|---|---|---|---|---:|---|---|
| Atlético de Torre de Carvide | 84 | familia | Tiago Loureedo (50) | Ambicioso | gerado | Gonçalo Teielo (56) | 14 | 14 / 17 / 10 / 13 / 15 | gerado |
| Brackcombe Town | 89 | investimento | Thomas Lingwood (48) | Formador | gerado | Domagoj Milević (60) | 12 | 12 / 12 / 14 / 13 / 9 | gerado |
| Olmedosa CF | 86 | adeptos | Pablo Serilla (74) | Financeiro prudente | gerado | Raúl Escández (45) | 13 | 13 / 10 / 14 / 12 / 18 | gerado |
| Académico de Póvoa da Fonteira | 41 | adeptos | Nuno Tavilho (46) | Tradicionalista | gerado | Gonçalo Loureota (62) | 11 | 9 / 9 / 16 / 9 / 13 | gerado |
| AFC Stouringham | 63 | investimento | Ben Holstone (51) | Tradicionalista | gerado | George Holson (68) | 11 | 9 / 14 / 7 / 15 / 8 | gerado |
| Deportivo Torredrón | 50 | adeptos | Mario Molados (51) | Vaidoso / mediático | gerado | Hirazawa Kenta (50) | 13 | 12 / 14 / 13 / 12 / 12 | gerado |

### Histórico

**Atlético de Torre de Carvide**: sem mudanças

**Brackcombe Town**: 2029: o presidente Thomas Lingwood despede o director desportivo James Thornstone (objectivo "título" falhado); 2029: Domagoj Milević é o novo director desportivo (nível 12; o presidente quer outro rumo)

**Olmedosa CF**: sem mudanças

**Académico de Póvoa da Fonteira**: sem mudanças

**AFC Stouringham**: sem mudanças

**Deportivo Torredrón**: 2027: o presidente Mario Molados despede o director desportivo Raúl Galales (objectivo "manutenção" falhado); 2027: Hirazawa Kenta é o novo director desportivo (nível 13; o presidente quer outro rumo)

### Mundo inteiro em 3 épocas

DD despedidos pelo presidente: 193 · DD reformados: 44 · presidentes que perderam eleições: 22 · presidentes reformados: 20 · presidentes nomeados por um dono novo: 76 · clubes: 1048

Exemplos do porquê: "o presidente Sebastián Escales despede o director desportivo Santiago Morizo (objectivo "metade de cima" falhado)"; "o presidente Lewis Thornby despede o director desportivo Callum Morby (objectivo "subida" falhado)"; "o presidente Thabo Nwamoah despede o director desportivo Emmanuel Ikeeze (objectivo "título" falhado)"

## 2. DD fraco contra DD forte

Os dois grupos estão no mesmo mundo. Os clubes das ligas estão ordenados por reputação e alternados: metade tem todos os atributos do DD a 4, a outra metade a 18. "Pago ÷ valor" é a soma das taxas de transferência a dividir pela soma do valor de mercado na semana do negócio.

### Uma época (teste `tests/direccao.test.ts`)

| Grupo | Compras | Pago ÷ valor | Vendas | Recebido ÷ valor |
|---|---:|---:|---:|---:|
| DD 4 | 413 | 1,179 | 520 | 0,973 |
| DD 18 | 580 | 0,967 | 473 | 1,189 |

### Cinco épocas (`npx tsx scripts/direccao-fraco-forte.ts 2026 5`)

| Grupo | Clubes | Compras | Pago ÷ valor | Vendas | Recebido ÷ valor | Saldo médio por clube | Δ reputação | Posição relativa média (0 = 1.º) | DD original ainda no clube |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| DD 4 | 437 | 2894 | 1,14 | 3089 | 1,083 | +1,7 M€ | 0,25 | 0,475 | 246 |
| DD 18 | 437 | 3136 | 1,083 | 2829 | 1,141 | -2,0 M€ | 0,03 | 0,473 | 250 |

Leitura:
- Na primeira época, o DD forte compra cerca de 20% mais barato e vende cerca de 20% mais caro.
- Em 5 épocas a diferença encolhe (pago 1,08 contra 1,14; recebido 1,14 contra 1,08), por duas razões:
  - Muitos DD saem: são despedidos quando o objectivo falha, ou reformam-se. Quem entra é gerado normalmente, e por isso os dois grupos vão-se aproximando.
  - O DD forte acha mais alvos (rede), compra mais e gasta mais. O saldo de transferências fica negativo, e o do fraco positivo, porque o fraco vende mais e compra menos.
- Na classificação o efeito é pequeno (posição relativa 0,473 contra 0,475). O DD mexe no preço e no ritmo das compras, mas a força do plantel continua a ser decidida pelos jogadores, pelo treinador e pelo dinheiro.
- Se quiseres que o DD pese mais na tabela, os números estão em `EFEITO_DD`.

## 3. Regressão das 6 sementes (10 épocas, gerado)

Antes = último commit (sem direcção); depois = Bloco A. Sementes 2026, 7, 11, 42, 99, 123 (`scripts/regressao-sementes.ts`, `scripts/analisar-regressao.py`).

| | Campeões distintos (8 maiores ligas) | Ligas 10/10 | Inglaterra nos europeus | Arábia nos asiáticos | Brasil na Libertadores |
|---|---:|---:|---:|---:|---:|
| Antes | 3,54 | 0,33 | 30,6% | 6,3/10 | 6,7/10 |
| Depois | 3,88 | 0,17 | 30,0% | 5,5/10 | 7,0/10 |

- O alarme da Arábia (3–5) já disparava antes do Bloco A (6,3); com a direcção desce para 5,5, ainda acima da banda. Não mexi em parâmetros por causa disso: fica para decidires.
- Os testes de bandas de `tests/epocas.test.ts` (as mesmas 6 sementes) correm na suite completa.

## 4. Benchmark da semana do mundo (fm27, 2 épocas, semente 2026)

| | Semana média | Semana mais lenta | Heap final |
|---|---:|---:|---:|
| Antes | 381 ms | 1054 ms | 670 MB |
| Depois | 367 ms | 832 ms | 631 MB |

Limite: 2 s por semana. A direcção corre uma vez por época (fecho) e é consultada no mercado por abordagem, sem custo visível.

## 5. Ecrãs

- **Ficha de clube → Visão geral → Direcção:** presidente (nome, idade, perfil, reputação, desde quando), DD (nível e os 5 atributos), a marca "gerado" e o histórico com o porquê.
- **Staff (clube do utilizador):** o DD com o botão Despedir e a lista dos DD livres que aceitam vir (12 no início), com Contratar.

## 6. Pendente

- No clube do utilizador, o DD ainda não aconselha. Os conselhos chegam com o scouting (Bloco B) e a Imprensa (Bloco C).
- As renovações e os empréstimos da IA ainda não usam o DD.
- As reuniões do modo Director ficam por fazer: esse modo não existe, e o utilizador é dono e presidente.

# Prompt 16, PARAGEM D: mercado em directo

Jornalista de mercado, "Here we go!", fugas das negociações do utilizador, Top 50 da janela, Deadline Day e variedade das frases da imprensa (o item 6 do Bloco C, que faltava). As decisões estão em DECISIONS 272 e os números em `src/config/romano.ts`.

Os exemplos completos do modo gerado estão em `prompt16_D_exemplos_gerado.md`. Os do fm27 ficam em `privado/` (fora do repositório).

## Números (semente 2026, janela de Verão de 2026, clube do utilizador na 1.ª liga portuguesa)

| | gerado | fm27 |
|---|---|---|
| Itens do jornalista até meados de Setembro | 222 | 79 |
| Primeiras notícias / erradas (declarado 12 %) | 67 / 7 (10 %) | 25 / 3 (12 %) |
| Here we go! | 7 | 1 |
| Oficiais | 40 | 11 |
| Deadline Day: negócios no dia | 107 | 78 |
| Deadline Day: fatia da janela (com preço; faixa 8–30 %) | 14,4 % | 10,8 % |
| Deadline Day: em pânico (preço ≥ 1,25 × valor) | 26 | 15 |
| Deadline Day: caídos ao fecho | 24 | 39 |
| Semana mundial com a janela aberta (limite 2 s) | média 0,44 s, máx. 0,71 s | média 0,74 s, máx. 1,46 s |
| Fuga numa negociação do utilizador | — | pedido +6,0 % |

Antes do Bloco D, o último dia da janela tinha 9 negócios no fm27, contra 116 no dia mais movimentado (o arranque da janela). Com o adiamento para o último dia e os lances de pânico, o Deadline Day passou a ser o pico (79 contra 42 no fm27, só com negócios que dependem da janela).

## O que funciona

- **Separador Mercado:** o jornalista, com foto (fm27, privada) ou silhueta (gerado).
  - Cada notícia mostra a fase (interesse, conversas, acordo entre clubes, acordo total, HERE WE GO!, oficial, caiu, fuga).
  - O cartão do jogador mostra a posição, a idade, o OVR que sabes e o clube de destino.
  - As notícias que caíram aparecem riscadas. Um rumor errado só aparece depois de cair.
- **HERE WE GO!:** botão verde na barra de cima, que abre o separador Mercado, e conta para o número de novidades da Imprensa.
- **Top 50:**
  - selector de janela e época, recorde absoluto;
  - colunas: jogador, idade, posição, preço, de, para, contrato e OVR (o que sabes);
  - botão para a lista de empréstimos.
- **Deadline Day:** contagem dos dias até ao fecho; depois, a linha do dia hora a hora (contratações, empréstimos, livres, pânico, caídos) e um resumo com a fatia da janela e o maior negócio.
- **Variedade das frases:** 2 ou 3 formas por categoria (relatório, destaques, rumores, tom sobre o clube e jornalista). Nenhuma categoria repete a forma na semana seguinte.

## Testes (`tests/mercadoDirecto.test.ts`, 9)

- Os oficiais e os Here we go! estão no registo de transferências. Interesse, conversas e acordos correspondem a negócios reais (mesmo jogador e comprador).
- A taxa de rumores errados fica entre 5 % e 20 % (declarada 12 %), e todos caem.
- O Here we go! cumpre sempre o critério, no máximo 4 por semana.
- Fuga: descoberta com 7 dias ou mais, sem valores, e o pedido sobe.
- O Top 50 é igual ao registo ordenado, sem empréstimos.
- O Deadline Day é o dia com mais negócios da janela, e a fatia fica dentro da faixa da configuração.
- A semana mundial com a janela aberta fica abaixo de 2 s.
- Frases: nenhuma categoria repete a forma em semanas seguidas, e o texto sobre o clube do utilizador nunca é igual na semana seguinte.

## Pendente / notas

- **Alteração ao motor de mercado:** o adiamento para o último dia (30 dias, 55 %), a queda de 8 % ao fecho e o pânico (6 dias, +20 %) mudam o calendário dos negócios da IA. As suites completas dos dois modos correram em sequência depois desta alteração.
- **Poucos Here we go! no fm27:** há poucos jogadores com OVR acima de 84 a mudar num Verão. O limite está na configuração.
- **Bónus garantidos:** os negócios da IA não os têm, por isso o Top 50 mostra só o valor fixo.

# Prompt 24 — Lacunas dos dados juvenis

Fontes:

- `src/config/juventude/indice_juvenil_paises.csv`: 216 países.
- `src/config/juventude/diaspora_pesos.csv`: 320 pesos.
- Daí sai `src/config/juventude/dados.json`, gerado por `npx tsx scripts/juventude-csv.ts`.

O mapeamento de nomes para os códigos do jogo está em `src/config/juventude/paises.csv`. Esse ficheiro também dá a sub-região e as línguas de cada país.

## Países do jogo que não estão no índice (linha "gerada")

**Nenhum.** Os países que o jogo conhece (as ligas, os países das selecções e o mapa do FM27) estão todos entre os 216 do índice.

Se aparecer algum (por exemplo, num pacote novo), o país recebe uma linha "gerada" (`confianca = gerado`):

- coorte de 6 000;
- cultura e qualidade juvenil pelos valores por omissão da confederação (`juventude.json → classe.defaults_gerado`).

Essa linha pode ser editada no editor (País (juventude)).

## Países do índice que o jogo ainda não usa (52)

PRK, KUW, TJK, MWI, BHR, NAM, BOT, YEM, TKM, NEP, CAM, PAK, NCA, SSD, HKG, ERI, LES, TPE, SWZ, SOL, TAH, PNG, LAO, TLS, MNG, MDV, MRI, DJI, BLZ, VAN, BRB, BHU, BRU, BER, SEY, VIN, SKN, MAC, LIE, BAH, SAM, TGA, GUM, CAY, DMA, VIR, TCA, SXM, VGB, AIA, COK, ASA.

- Geram classes como os outros: o modelo usa os 216.
- Os jovens deles podem ser captados (raramente) ou entrar no pool exterior.

## Diáspora

- **Nomes.** Todos os nomes do ficheiro da diáspora correspondem a um país do índice. Houve um único alias: `Turkiye` → `Türkiye`.
- **Destinos com pesos.** O ficheiro só tem pesos para 14 destinos: os países com quota alta (FRA, SUI, BEL, NED, SWE, GER, AUT, CAN, USA, ENG, DEN, POR, ESP, ITA).
- **Destinos sem pesos.** Os outros países com liga têm quota de 3–6% (Europa) ou 1–3% (resto). Para eles, a origem sorteia-se de pesos genéricos:
  - vizinhos (mesma sub-região ou língua): peso 3;
  - mesma confederação: peso 1;
  - em ambos os casos, multiplicado pela raiz da coorte.
  - Isto está em `Juventude.diasporaGenerica`. Pode ser substituído no editor, com pesos por país.
- **Territórios especiais** (`heranca.json → especiais`):
  - Curaçau e Suriname: formados nos Países Baixos;
  - Aruba: idem, com peso menor;
  - Guadalupe, Martinica e Guiana Francesa: formados em França.
  - Entram com peso alto na diáspora desses países.
- **Lusofonia.** Os 8 países de língua portuguesa entram nos pesos uns dos outros (peso 40) quando o ficheiro não os tem.

## Ranking FIFA

- O ficheiro traz o ranking de Dezembro de 2026.
- Em jogo, usa-se a força das selecções calculada pelo próprio jogo (`MundoSelecoes.forca`, a partir do onze), que substitui a coluna estática.
- O ranking do ficheiro só se usa para uma selecção que o jogo não calcula.

## Confiança

- A coluna `confianca_indices` vem do ficheiro e mostra-se no editor (só leitura).
- Não muda o modelo.

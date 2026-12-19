# Prompt 22 — Economia realista: adeptos, sócios, camisolas, ocupação e comercial

Relatório único do prompt (19/12/2026). Tudo em euros. Valores do editor (financas.csv) têm prioridade sobre os calculados.

## O que mudou

- **Adeptos em 3 camadas** (núcleo, casuais, globais), em milhares, com actualização mensal `x += (alvo−x)(1−e^(−k/12))`,
  velocidades assimétricas e limites anuais (Bloco 8). A satisfação (0–100) entra nos alvos; protesto, boicote (2 meses,
  −20% de assistência) e crise geram notícias.
- **Prestígio S** (títulos nacionais 0,85^anos, europeus 0,90^anos, média de posições), **estrelas** (sobem em 1–2 meses,
  à saída fica 50% do pico) e **presença europeia** (UCL 1 / UEL 0,6 / UECL 0,35).
- **Sócios e lugares anuais** separados: renovação `0,90 + 0,08(sat−50)/50` com 1 ano de atraso, adesões para o alvo,
  quota `€37 · ipc/ipc_GER` (mínimo €15) indexada à inflação efectiva, lista de espera quando esgota.
- **Ocupação por jogo** = (lugares anuais + procura avulsa × forma × adversário × dia × importância × preço^−elasticidade) /
  lotação. Procura calibrada por liga para a ocupação média alvo. Descida: procura avulsa −22% (mediana) → ocupação ≈ −12%.
- **Dia de jogo** = bilhetes + hospitalidade (8–25%) + quotas; continua a bater o matchday das âncoras do Prompt 20.
- **Camisolas**: royalties de 10% sobre o retalho licenciado (camisolas = 35% do retalho, preço realizado 78% da lista,
  8% *authentic* +€45). Clubes globais seguem os fãs activos (^0,8); os outros seguem a base da liga pela reputação actual.
  Sazonalidade mensal (pré-época e Natal). Superestrela +10–60% em 1–2 meses.
- **Comercial em contratos**: principal (3–5 anos), secundários (1–3), equipamento (5–10) e outros. Valor fixado na renovação:
  `base · (rep/100)^1,4 · (1+0,35S) · m_patroc · fator_liga_TV`. Cláusulas: descida −30/−50% (secundários −20%), sem Europa
  −10%, bónus UCL +10–20%, título +5–10%, equipamento +5–15% com êxito. Nada sobe a meio do contrato.
- **Macro por país** (FMI): `m_patroc(ano) = m(ano−1)·(1 + infl_ef + 0,6·cresc + choque)`, choques ±8% raros (6%/ano, ciclos
  de 2–3 anos), choque KSA/UAE em 2026 com recuperação em 2027.
- **UI (Finanças)**: «Adeptos e sócios» (camadas, satisfação, sócios, quota, lugares anuais, fila, ocupação, camisolas/ano) e
  «Receita comercial» (contratos com fim, cláusulas, aviso «expira», total e previsão a 3 anos). A moeda original das âncoras
  deixou de aparecer: só euros.
- **Imprensa**: até 2 notícias por semana dos clubes da liga (recorde de sócios, camisolas esgotadas, boicote, renovações).
- **Aviso** ao utilizador no fecho da época quando um contrato acaba na época seguinte.
- **Editor/exportação** (financas.csv): `fas_nucleo`, `fas_casuais`, `fas_globais`, `socios`, `lugares_anuais`, `fila_espera`,
  `camisolas_ano`, `patrocinio_fim`, `contrato_secundarios(_fim)`, `contrato_equipamento(_fim)`, `contrato_outros`.
- Substituído e removido: crescimento comercial fixo de 4%/ano, bónus/malus de título/descida antigos e renovação com ruído
  de 12%, fórmula antiga do dia de jogo e das camisolas por adepto activo.

## Testes (tests/economia22.test.ts, modo gerado)

| # | Verificação | Resultado |
|---|---|---|
| 1 | Âncoras P20: receita total ±10%; camisolas das âncoras ±15%; royalties Real (76 M€) e Man Utd (41 M€) ±15%; Estugarda ±20% | Real 79,3 M€ (+4%), Man Utd 38,7 M€ (−6%), Estugarda 150 mil |
| 2 | Ocupação média de cada liga ±10% do alvo | todas dentro |
| 3 | A: clube médio ganha a Champions 3 anos | comercial +44% em 5 anos, nunca > +25%/ano; camisolas ≥ +50%; globais +23% |
| 4 | B: gigante falha 5 anos (preços constantes) | comercial −18%; sócios e núcleo quase intactos |
| 5 | C: descida (200 sementes) | comercial −23% (1 ano) / −28% (2 anos); ocupação mediana −11%; sócios −5% a −12% |
| 6 | Superestrela | +10–60% em 2 meses; após a venda fica 40–70% do ganho |
| 7 | Contratos | sem subidas a meio; m_patroc +20% → renovação +20%; prestígio sobe a renovação; cláusula de descida aplicada |
| 8 | Moeda | nenhuma moeda não-€ na vista de Finanças |
| 9 | Determinismo e tempo | mesma semente → mesmos estados; semana abaixo do tecto; passo mensal de todos os clubes < 0,2 s |
| 10 | 30 épocas | sem negativos nem NaN; ninguém acima de 1,5× o Real inicial (em termos reais) sem títulos europeus seguidos |

## Valores [C] (a confirmar)

**Ligas com `economia_v22` de confiança C:** AFR1, ARG1, AUT1, BEL1, COL1, CRO1, CZE1, DEN1, ECU1, EUR1, GRE1, KOR1, NOR1,
POL1, SUI1, UAE1, URU1. **Macro:** médias EUR e AFR (países sem linha própria).

**Âncoras de camisolas/sócios C:** River Plate, Palmeiras, Corinthians, São Paulo, Santos, Al-Hilal, Al-Ittihad, Celtic
(royalty 30%, retalho próprio), Rangers, Galatasaray, Fenerbahçe, Beşiktaş, América, Guadalajara, Cruz Azul.

**Preços de camisola C do documento:** Argentina (€80 fixo), Coreia (€68), Arábia (€75), EAU (€60), México (€69),
Turquia (€75), África (€35).

**Parâmetros do jogo C (src/config/economia22.ts):**
- sócios sem âncora no ano 0 ≤ 2,5× a lotação;
- royalties ≤ 50% do comercial do ano 0 em âncoras ligadas só pela ordem na liga ou sem âncora do Prompt 20 (modo gerado);
- clubes não globais: declive máximo 0,12 (log por ponto de reputação) e razão 0,25–4 face ao ano 0;
- âncora «global» (camisolas pelos fãs): ≥ 500 mil unidades/ano ou reputação ≥ 85;
- outras receitas comerciais com elasticidade 0,5 aos fãs activos;
- expoente do factor TV da liga na renovação: 0,2;
- descida: procura avulsa mediana 0,78 (0,55–0,92); choque de sócios na descida 5,5–10%.

## Notas

- Modo gerado: as âncoras P22 ligam pela âncora do Prompt 20, depois pelo nome no país, por fim pela ordem na liga.
  Quando uma âncora com muitas camisolas cai num clube pequeno (ex.: Inter Miami, Boca), as unidades descem até as
  royalties serem metade do comercial; o total do ano 0 não muda.
- Ligas inferiores: o público médio fica acima do alvo porque as lotações dos dados são grandes (ex.: AFR1, ENG4); o teste
  verifica a ocupação.

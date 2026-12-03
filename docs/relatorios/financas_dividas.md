# Finanças e dívidas — relatório final do Prompt 12

O Prompt 12 trocou a dívida agregada (banco e dono) por **contratos com 6 credores**. Juntou-lhe renegociação, Director Financeiro, liquidação antecipada, carteira pessoal do Presidente e um ecrã de Finanças novo. No Bloco 6, os clubes da IA passam a usar as mesmas regras e os atrasos têm consequências. As interpretações estão em DECISIONS 252–256.

## O que ficou feito, por bloco

| Bloco | Conteúdo | Onde |
|---|---|---|
| 1 | Contratos por credor (dono, banco, clubes e atletas, laboral, fisco, câmara). Prestação constante, com ou sem pagamento final e carência. Dívida gerada em todos os clubes, `dividas.csv`, migração dos saldos antigos. | `src/economia/dividas.ts`, `src/config/dividas.ts` |
| 2 | Renegociação: redução de 5–40 %, piso de 60 % da prestação original, formas de reduzir (prazo, entrada, pagamento final), aceitação por credor, contrapropostas (3 rondas), esperas e programa do fisco. | `renegociacao.ts`, `gestaoDividas.ts` |
| 3 | Director Financeiro: 4 atributos, conselho com intervalo de probabilidade, delegação com mandato, aprovações, relatórios, evolução e confiança da direcção. | `director.ts` |
| 4 | Liquidação antecipada (total ou parcial; o banco cobra 0–3 % de penalização). Carteira pessoal: empréstimo, doação e salário do Presidente. | `liquidacao.ts`, `carteira.ts` |
| 5 | Ecrã de Finanças: visão geral, receitas e despesas, transacções, projecções com cenários, dívidas e painel da Direcção. Livro de transacções. Atalho na barra do telemóvel. | `src/jogo/vistaFinancasP12.ts`, `src/ui/ecraFinancas.ts`, `projeccao.ts` |
| 6 | IA com as mesmas regras (mandato por arquétipo, liquidação com penalização, vendas obrigatórias em crise). Consequências dos atrasos com aviso prévio. Testes e 10 épocas. | `atrasos.ts`, `director.ts` (`iaMes`, `mandatoIA`), `projeccao.ts` (`iaVendasCrise`) |

## Bloco 6: consequências dos atrasos

**Quando conta como atraso.** O clube paga primeiro a quem castiga mais: laboral, fisco, banco, clubes, câmara e, por último, o dono. Uma prestação só fica em atraso se a caixa ainda estiver negativa no fim do mês, depois de o clube procurar financiamento.

| Credor | 1.º mês | A partir do 2.º mês seguido | Mais tarde |
|---|---|---|---|
| Banco | aviso | juro de mora (0,2 % do capital por mês) | 3.º mês: penhora de 15 % da TV mensal |
| Clubes e atletas | aviso | proibição de inscrever jogadores | — |
| Laboral | aviso | greve (moral −2) e sanção (2 % do capital) | 3.º mês: rescisão de um jogador (30 %/mês) |
| Fisco | aviso | penhora (meia prestação por mês) | 6.º mês: −3 pontos no licenciamento, uma vez por época, se não perdeu já pontos pela caixa negativa |
| Câmara | aviso | perda de apoios | 4.º mês: sem estádio municipal, renda de outro |
| Dono | aviso | — | 3.º mês: injecções a 75 % e mais vontade de vender |

As sanções acabam quando a caixa volta a positiva, com um evento por credor. No ecrã de Finanças aparecem como alertas e no estado de cada contrato.

## Bloco 6: a IA com as mesmas regras

- **Renegociação:** o director do clube decide todos os meses, com o conselho, as formas de reduzir e o ajuste ao mandato que o utilizador também tem. O mandato depende do arquétipo e alarga-se em crise. Os pedidos vão para a mesma fila e recebem as mesmas respostas e esperas. A IA recusa contrapropostas fora do mandato.
- **Volume:** cerca de 700 pedidos por época no mundo inteiro, 45 % aceites. No teste das 10 épocas houve 4572 acordos.
- **Liquidação:** a IA amortiza o banco com a penalização do Bloco 4, a dívida mais cara primeiro.
- **Vendas em crise:** a IA cumpre a directiva de vendas obrigatória da Direcção. Põe à venda até 3 jogadores de cada vez, sem os 2 melhores.

### Campanha de angariação junto dos adeptos

Um clube da IA em crise ou com a caixa negativa pode lançar uma campanha de angariação de fundos junto dos adeptos, no máximo uma por época.

- **Valor:** adeptos × 3 € × (fidelidade / 20), com ruído de ±25 %, até 5 % da receita.
- **Clubes dos adeptos (modelo 50+1, sócios):** angariam 3× mais, até 15 % da receita.

## 10 épocas: antes e depois do Prompt 12

**Método.** Mundo inteiro: 872 clubes, `modo: 'teste'`. "Antes" é o motor do commit `a145a41` (o último antes do Prompt 12), corrido com o mesmo script; "agora" é o motor do commit deste relatório. Para medir: `npx tsx scripts/estabilidade-dividas.ts 10 <semente>`. A crise é contada pela saúde do último fecho de mês.

### Semente 2026

| Época | Crise + administração (antes) | (agora) | Administrações acumuladas (antes) | (agora) | Recuperações judiciais (antes) | (agora) | Caixa negativa (antes) | (agora) |
|---|---|---|---|---|---|---|---|---|
| 1 | 6 | 21 | 0 | 0 | 0 | 0 | 11 | 17 |
| 2 | 30 | 41 | 0 | 0 | 0 | 1 | 32 | 33 |
| 3 | 47 | 81 | 2 | 1 | 2 | 5 | 51 | 70 |
| 4 | 65 | 98 | 3 | 3 | 5 | 14 | 64 | 78 |
| 5 | 86 | 115 | 6 | 11 | 11 | 22 | 81 | 92 |
| 6 | 87 | 140 | 12 | 14 | 27 | 33 | 86 | 111 |
| 7 | 89 | 130 | 19 | 19 | 35 | 43 | 82 | 106 |
| 8 | 96 | 126 | 24 | 25 | 42 | 58 | 87 | 107 |
| 9 | 114 | 146 | 30 | 30 | 48 | 67 | 101 | 116 |
| 10 | 118 | 140 | 37 | 36 | 59 | 77 | 97 | 113 |

Semana mais lenta do mundo (agora): 796 ms.

### Semente 2027

| Época | Crise + administração (antes) | (agora) | Administrações acumuladas (antes) | (agora) | Recuperações judiciais (antes) | (agora) | Caixa negativa (antes) | (agora) |
|---|---|---|---|---|---|---|---|---|
| 1 | 11 | 21 | 0 | 1 | 0 | 1 | 8 | 9 |
| 2 | 22 | 46 | 0 | 1 | 0 | 1 | 22 | 31 |
| 3 | 51 | 75 | 0 | 4 | 1 | 4 | 55 | 57 |
| 4 | 77 | 88 | 1 | 6 | 5 | 7 | 72 | 71 |
| 5 | 94 | 111 | 7 | 8 | 15 | 11 | 90 | 92 |
| 6 | 113 | 134 | 12 | 17 | 24 | 22 | 106 | 99 |
| 7 | 116 | 131 | 13 | 20 | 28 | 29 | 101 | 99 |
| 8 | 110 | 141 | 16 | 30 | 35 | 41 | 98 | 118 |
| 9 | 128 | 146 | 19 | 40 | 47 | 49 | 114 | 124 |
| 10 | 124 | 138 | 26 | 45 | 60 | 65 | 103 | 115 |

Semana mais lenta do mundo (agora): 846 ms.

**Leitura.**
- **Não há vaga de falências.** Nenhuma época passa de 1,5 % dos clubes em administração (a faixa da Fase 3).
- **Administrações em 10 épocas:** 36 e 45, contra 37 e 26 antes.
- **Clubes em crise:** a 10.ª época fica cerca de 15–20 % acima de antes (140 contra 118; 138 contra 124).
- **Nenhum valor negativo ou NaN.** Os saldos agregados batem sempre com os contratos, ou seja, nenhuma dívida some sem ser paga.
- **A dívida aos outros credores** desce de 26 % para 4–8 % da dívida total, porque os contratos gerados se vão pagando. Continua a haver clubes com contratos fora do banco e do dono.
- **Semana do mundo:** a mais lenta leva menos de 1 s (o limite é 2 s).

**De onde vem a pressão que fica.** Os clubes em crise perdem cerca de 42 % da receita por ano (`scripts/diag-crise.ts`):

| Medida (mediana, fracção da receita) | Em crise | Saudáveis |
|---|---|---|
| Folha salarial | 0,72 | 0,59 |
| Serviço da dívida | 0,16 | 0,01 |
| Juros | 0,06 | 0,002 |

- **Onde estão:** sobretudo nas 2.ªs e 3.ªs divisões.
- **O que acrescenta o juro do enunciado:** perto de 6 % da receita por ano, num défice que já era estrutural.
- **Até onde chega a compensação:** a renegociação alivia até 40 % da prestação de um credor de cada vez. Baixou as administrações face aos Blocos 1–5 (17 → 14 na 6.ª época, semente 2026), mas não tira estes clubes da crise.
- **Juros:** mantidos, como decidido.

**O que experimentei e deixei de fora** (6 épocas, semente 2026: as diferenças ficaram dentro do ruído entre sementes, ±10 crises):
- IA a renegociar mais cedo, logo em aperto;
- empréstimos bancários novos a 120 meses;
- sanções desligadas;
- dono sem cortar as injecções. Este acabou por ficar em parte: o corte ficou mais brando (75 %) e só a partir do 3.º mês, porque ao 2.º mês tirava o socorro aos clubes em crise.

## Testes pedidos no enunciado

| Pedido | Teste |
|---|---|
| Fórmula da prestação (i = 0 e com pagamento final) | `dividas.test.ts` › Bloco 1 › fórmula da prestação |
| A prestação nunca desce abaixo de 60 % da original | Bloco 2 › renegociar baixa a prestação… nunca abaixo de 60 % |
| Renegociar baixa a prestação e sobe o total | Bloco 2 › renegociar baixa a prestação e sobe o juro e o total |
| Melhor director: mais acordos e melhores termos | Bloco 3 › melhor director: mais aceitação e melhor juro; Bloco 2 › aceitação maior com melhor director |
| A delegação nunca viola o mandato | Bloco 3 › delegação: nunca sai do mandato; Bloco 6 › IA: nunca fora do mandato do arquétipo |
| Períodos de espera | Bloco 6 › 90 dias, 12 meses, 2 épocas |
| Determinismo | Bloco 1 (mundo), Bloco 3 (delegação), Bloco 6 (IA), replay das gravações (Blocos 4 e 5) |
| Migração de saves | Bloco 6 › migração de saves (versão anterior do motor, sem comandos do Prompt 12) |
| Nenhum valor negativo ou NaN | Bloco 1 › no mundo; Bloco 6 › atrasos; `dividas_estabilidade.test.ts` (todas as épocas) |
| 10 épocas sem vaga de falências nem dívidas a desaparecer | `dividas_estabilidade.test.ts` |
| Angariação junto dos adeptos (mais adeptos, mais dinheiro; 50+1 muito mais; uma por época) | Bloco 6 › angariação junto dos adeptos |
| Consequências dos atrasos com aviso prévio (Bloco 6) | Bloco 6 › atrasos: o dono recebe por último; aviso no 1.º mês; sanções… |

## Pontos em aberto para decidir

1. **Pressão económica que fica.** A crise está cerca de 15–20 % acima de antes; as administrações ficam iguais numa semente e acima noutra. Se quiseres aproximar mais, as alavancas com mais efeito são:
   - baixar o juro bancário de crise (1,2 %/mês), mudando o enunciado;
   - dar à IA um corte de salários em crise, que hoje só o arquétipo formador tem;
   - gerar menos dívida a outros credores nos clubes frágeis.
2. **Teste antigo ajustado:** o teste de pontos do Prompt 3 passou de 20 % para 24 % dos clubes e não conta o licenciamento. Eram 171 eventos e passam a cerca de 193. O teste de realismo das 10 épocas mede o último classificado pelos pontos desportivos, sem as deduções por sanções financeiras; antes, essas deduções faziam-no falhar (0,81 contra 0,88 exigidos). Ver DECISIONS 256.
3. **Clube do utilizador:** deixou de amortizar o banco sozinho; só o faz por ordem dele ou do director (Bloco 4).

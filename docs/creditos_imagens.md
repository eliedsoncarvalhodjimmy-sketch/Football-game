# Créditos de imagens — cutscene europeia (Prompt 11)

Imagens e logótipos oficiais da UEFA, fornecidos pelo utilizador para uso privado (`cutscene-realista/assets/` →
`public/cutscene/`). **Antes de qualquer publicação do jogo, substituir por imagens/marcas próprias ou licenciadas**,
mantendo os mesmos nomes de ficheiro.

| Ficheiro | Competição | Uso na cutscene | Licença |
|---|---|---|---|
| `cl_estadio.jpg` | Champions League | Fundo (fotografia aérea nocturna do estádio) | sem licença — uso privado |
| `cl_trofeu.jpg` | Champions League | Troféu (modo "ecrã", máscara) | sem licença — uso privado |
| `cl_bola.png` | Champions League | Marca (bola → logótipo) | sem licença — uso privado |
| `cl_logo.png` | Champions League | Logótipo (já recolorido para fundo escuro) | sem licença — uso privado |
| `el_trofeu.jpg` | Liga Europa | Fundo (troféu, fotografia) | sem licença — uso privado |
| `el_multidao.jpg` | Liga Europa | Faixa de multidão (máscara) | sem licença — uso privado |
| `el_logo.png` | Liga Europa | Logótipo (já recolorido para fundo escuro) | sem licença — uso privado |
| `cut_champions.mp4` | Champions League | Vídeo de abertura ("UEFA Champions League 2026/27 Short Intro", 1280×720, 25 fps, 31,3 s; Prompt 11B) — com som; as imagens acima ficam só para a reserva animada | sem licença — uso privado |

## Escudos dos clubes

Fornecidos pelo utilizador em `assets/escudos-fonte/` (fora do git), processados por `scripts/cutscene/gerar-escudos.ts`
para `public/escudos/` (WebP, ≤ 256×256, ≤ 20 KB, fundo transparente), com a ligação clube → ficheiro em
`public/escudos/escudos.json`. **Ainda não foram enviados ficheiros de escudos**; todos os clubes usam por agora o
escudo genérico (cor do clube + sigla), desenhado em código — nenhuma licença envolvida nesse caso.

## Motion graphics das negociações (Prompt 18, Bloco 4)

Fotografias fornecidas pelo utilizador no protótipo aprovado `futceo-motion-negociacoes.html` (e duas já usadas no
jogo), convertidas para WebP (≤ 120 KB) em `public/img/motion/`. **Sem licença, uso privado: têm de ser substituídas
por imagens próprias ou licenciadas antes de qualquer publicação.** Para trocar (por exemplo por clipes ou fundos
gerados no Higgsfield), basta pôr ficheiros com os mesmos nomes.

| Ficheiro | Momento | Origem | Licença |
|---|---|---|---|
| `motion/mesa.webp` | Mesa de negociação | protótipo (cena 1) | sem licença — uso privado |
| `motion/contraproposta.webp` | Contraproposta | protótipo (cena 2) | sem licença — uso privado |
| `motion/leilao.webp` | Leilão (rival e contagem) | protótipo (cena 1, outro enquadramento); falta uma fotografia própria | sem licença — uso privado |
| `motion/assinatura.webp` | Assinatura | protótipo (cena 3) | sem licença — uso privado |
| `motion/fechado.webp` | Negócio fechado | protótipo (cena 4) | sem licença — uso privado |
| `motion/apresentacao.webp` | Apresentação (grandes contratações) | protótipo (cena 4); falta uma fotografia própria | sem licença — uso privado |
| `motion/divida.webp` | Renegociação de dívida | `img/sala-conselho.jpg` | sem licença — uso privado |

## Cerimónia da Bola de Ouro (Prompt 27)

Fotografias de referência do troféu fornecidas pelo utilizador no protótipo `FutCEO cerimonia Bola de Ouro.html`, guardadas
em `assets/premios-fonte/` (**fora do repositório**) e copiadas para `premios/` só no build com os dados reais (APK). No
modo gerado e no repositório não existem: a cerimónia desenha os troféus em código (SVG). **São imagens de imprensa sem
licença, uso privado: têm de ser substituídas por imagens próprias ou licenciadas antes de qualquer publicação.** Os
troféus do Golden Boy e do Lev Yashin são sempre desenhados em código.

| Ficheiro | Momento | Origem | Licença |
|---|---|---|---|
| `premios/abertura.jpg` | Abertura e título da Bola de Ouro (troféu com o letreiro) | protótipo | sem licença — uso privado |
| `premios/transicao.jpg` | Transição "o momento mais alto da noite" (a mala do troféu) | protótipo | sem licença — uso privado |
| `premios/vencedor.jpg` | Revelação do vencedor (troféu em grande plano) | protótipo | sem licença — uso privado |
| `premios/suspense.jpg` | Suspense (troféu com o rosto tapado) | protótipo | sem licença — uso privado |
| `premios/maos.jpg` | Quadro-resumo (troféu nas mãos, rosto tapado) | protótipo | sem licença — uso privado |

## Entrada em campo antes do jogo (28/12/2026)

Fotografias enviadas pelo utilizador para o ecrã entre «Jogar» e o centro de jogo. Ficam em `assets/entrada-fonte/` (**fora do
repositório**) e são copiadas para `entrada/` só no build com os dados reais (APK). No modo gerado o fundo é desenhado em código
(CSS). **Sem licença, uso privado: têm de ser substituídas antes de qualquer publicação.**

| Ficheiro | Momento | Origem | Licença |
|---|---|---|---|
| `entrada/escadas.jpg` | Subida do túnel para o relvado | enviada pelo utilizador | sem licença — uso privado |
| `entrada/tunel.jpg` | Saída do túnel à noite | enviada pelo utilizador | sem licença — uso privado |
| `entrada/corredor.jpg` | Corredor do túnel, a preto e branco | enviada pelo utilizador | sem licença — uso privado |
| `entrada/relvado.jpg` | Entrada das equipas vista de cima | enviada pelo utilizador | sem licença — uso privado |
| `entrada/noite.jpg` | Estádio em noite europeia (só UEFA) | enviada pelo utilizador | sem licença — uso privado |

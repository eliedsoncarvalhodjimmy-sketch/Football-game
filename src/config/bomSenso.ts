// Bom senso do mercado da IA (01/01/2027, pedido do utilizador: «tem coisas robotizadas»): o que um clube a sério não faz, e a
// variedade entre carreiras. Os sorteios são estáveis durante a janela (insistir na semana seguinte não muda a resposta).
export const BOM_SENSO = {
  /** Estrela: entre os `mundo` melhores do jogo e entre os `top` melhores de um clube com esta reputação. Fica com probabilidade
   *  `fica`; quem pediu para sair, está no último ano de contrato ou passou da `idade` baixa-a. Quando sai, é por ≥ `multiplo` × o
   *  valor e nunca abaixo do `piso` do seu nível (o valor de um veterano cai, a importância não); `pressao`: o que a pressão do
   *  jogador ainda baixa no preço. */
  estrela: { reputacao: 80, mundo: 40, top: 3, fica: 0.9, pediu: 0.35, ultimo_ano: 0.3, idade: 33, veterano: 0.1, multiplo: 1.6, pressao: 0.04,
    piso: [[92, 120e6], [90, 95e6], [88, 75e6], [86, 60e6], [0, 45e6]] as [number, number][], piso_veterano: 0.7 },
  /** O melhor guarda-redes sem outro à altura (a menos de `margem` pontos): não sai sem haver substituto (probabilidade `fica`; para um
   *  clube com mais `maior` pontos de reputação, `fica_maior`, senão ninguém conseguia contratar um); a sair, só por ≥ `multiplo` × o valor. `ultimo_ano`: o que baixa no último ano de contrato (só no Verão; a meio da época não se fica sem ele). Quem precisa de um aceita quem melhore o
   *  seu em `melhoria` pontos. */
  guarda_redes: { margem: 5, fica: 0.92, maior: 8, fica_maior: 0.45, ultimo_ano: 0.15, multiplo: 1.7, melhoria: 3 },
  /** Jóia: até `idade` anos, com potencial ≥ `potencial` e ≥ nível dos titulares + `acima`, num clube com esta reputação. Os
   *  clubes que vivem de vender (`arquetipos_vendem`, abaixo de `reputacao_sempre`) vendem mais vezes, mas caro. Empréstimo: nunca até
   *  `emprestar_idade`, nem quando já está a menos de `pronto` pontos dos titulares; nos outros casos `emprestar` (por janela), sem opção de compra. */
  joia: { idade: 21, potencial: 84, acima: 4, reputacao: 76, fica: 0.95, fica_vendem: 0.55, pediu: 0.25, multiplo: 2.5, piso: 70e6, arquetipos_vendem: ['vendedor', 'formador'], reputacao_sempre: 90,
    emprestar_idade: 17, pronto: 8, emprestar: 0.3,
    /** Não se compra para a posição de uma jóia que já está a menos destes pontos do titular (sucessão e melhorias; não a falta de gente). */
    tapar: 12 },
  /** Rival histórico: quase nunca se vende (ou se paga a cláusula de) quem tem lugar no plantel; os outros, às vezes. */
  rival: { plano: 0.97, outros: 0.6 },
  /** Saiu alguém importante nesta janela e quem ficou está `queda` pontos abaixo: o clube vai buscar um substituto já (até `margem`
   *  pontos abaixo de quem saiu), fora do número de alvos da janela. */
  substituir: { queda: 4, margem: 5, reputacao: 60 },
  /** Para substituir quem saiu, ou com um guarda-redes fraco, os olheiros procuram × vezes mais jogadores da posição por semana. */
  procura_urgente: 3,
  /** Gosto de cada clube: por janela, não se convence com uma parte dos jogadores que lhe aparecem (`recusa`) e avalia os outros com
   *  um desvio (pontos). De quem acabou de assinar um contrato longo (≥ `anos` por cumprir) desiste quase sempre. É o que faz duas carreiras terem mercados diferentes. */
  gosto: { recusa: 0.25, desvio: 3.5, contrato_novo: { anos: 4.5, recusa: 0.7 } },
  /** Um clube rico não paga por um jogador de plantel (profundidade) mais do que esta parte da receita, com um mínimo de `base`. */
  profundidade: { receita: 250e6, maximo: 0.05, base: 40e6 },
  /** Renovar veteranos: o titular do plano renova ano a ano, só no último ano de contrato, até esta idade (antes, ninguém acima dos 34
   *  renovava); o salário não sobe mais do que `aumento`. */
  veterano: { desde: 34, titular: 37, guarda_redes: 40, aumento: 1.2 },
  /** A mudança de sonho (pressão para sair sem estar descontente) pede um clube com pelo menos mais estes pontos de reputação. */
  sonho_reputacao: 3,
};

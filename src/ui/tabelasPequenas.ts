// Tabelas no telemóvel (02/01/2027, pedido do utilizador): num ecrã de 6 a 6,7 polegadas as tabelas com botões passam a
// cartões com tudo à vista (estilo.css, `.tc`). Aqui só se dá a cada célula o nome da coluna e o papel dela.
export function prepararTabelas(alvo: HTMLElement) {
  alvo.querySelectorAll<HTMLTableElement>('table.tc').forEach((t) => {
    const nomes = Array.from(t.querySelectorAll('thead th')).map((h) => h.textContent?.trim() ?? ''), nome = nomes.findIndex((n) => n !== '' && n !== '#');
    t.querySelectorAll<HTMLTableRowElement>('tbody > tr').forEach((tr) => Array.from(tr.cells).forEach((c, k) => {
      if (c.colSpan > 1) { c.classList.add('tc-nome'); return; }
      const texto = c.textContent?.trim() ?? '';
      if (k === nome) c.classList.add('tc-nome');
      else if (k < nome) c.classList.add(c.querySelector('button') ? 'tc-canto' : 'tc-ordem');
      else if (c.querySelector('button, select')) c.classList.add('tc-botao');
      else if (!texto) c.classList.add('tc-vazia');
      else { c.dataset.l = nomes[k]; if (texto.length > 11) c.classList.add('tc-larga'); }
    }));
  });
}

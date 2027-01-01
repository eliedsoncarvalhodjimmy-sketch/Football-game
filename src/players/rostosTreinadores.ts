// Rosto parecido com a pessoa real para treinadores e seleccionadores conhecidos sem foto do utilizador (01/01/2027, pedido do
// utilizador). O ficheiro (packs-fm27/_fm27/rostos_treinadores.json) é privado e só existe no modo fm27: nome → imagem que já faz
// parte do jogo. Uma foto do utilizador ganha sempre. Cada imagem fica reservada: mais ninguém a recebe.
/** 'cr_NN_NN' e 'rNNN': rostos desenhados; 'pNNNN': cara do pack fotográfico. */
export interface IndiceRostosTreinadores { versao: 1; nomes: Record<string, string> }

const IMAGEM = /^(cr_\d{2}_\d{2}|r\d{3}|p\d{4})$/;
export const ficheiroParecido = (r: string) => (r[0] === 'p' ? `rostos-fm27/p/${r.slice(1)}.webp` : `${r[0] === 'r' ? 'rostos' : 'rostos2'}/${r}.webp`);

let porNome = new Map<string, string>();
let reservados = new Set<string>();
/** `chave`: normaliza o nome (a mesma das fotos por nome). */
export function definirRostosTreinadores(ind: IndiceRostosTreinadores | null | undefined, chave: (n: string) => string) {
  const l = Object.entries(ind?.nomes ?? {}).filter(([, r]) => IMAGEM.test(r));
  porNome = new Map(l.map(([n, r]) => [chave(n), `/${ficheiroParecido(r)}`]));
  reservados = new Set(l.map(([, r]) => r));
}
export const rostoParecido = (chave: string): string | null => porNome.get(chave) ?? null;
export const reservadoTreinador = (r: string): boolean => reservados.has(r);
export const haReservados = (): boolean => reservados.size > 0;

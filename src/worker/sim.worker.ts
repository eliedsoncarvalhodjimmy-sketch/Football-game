// Web Worker: o motor corre aqui, fora da thread da interface. Cada pedido tem um id; a resposta final repete-o
// (as mensagens de progresso também, para a barra do ecrã de carregamento).
// Dados reais importados no aparelho (DECISIONS 290): lidos do IndexedDB ANTES de carregar o motor, porque a fonte
// (config/fm27.ts) e a camada do GlobSource decidem-se quando os módulos carregam.
import type { Sessao as TSessao, Etapa } from '../jogo/sessao.ts';
import type { Pedido, Resposta } from './protocolo.ts';
import { lerCamadaDadosReais } from '../dadosReais/armazem.ts';
import { definirDadosReais } from '../dadosReais/runtime.ts';
import { abrirEstados, gravarEstado, chaveEstado } from '../storage/estadoGravado.ts';
import { INTERFACE } from '../config/interface.ts';

/** Semanas seguidas em que o estado não ficou gravado (sem espaço, por exemplo): a interface avisa. */
let semEstado = 0;

const pronta: Promise<TSessao> = (async () => {
  const camada = await lerCamadaDadosReais();
  if (camada) definirDadosReais(camada);
  const [{ GlobSource }, { Sessao }] = await Promise.all([import('../data/GlobSource.ts'), import('../jogo/sessao.ts')]);
  const s = new Sessao(new GlobSource());
  // Estado gravado (18/12/2026): no fecho de cada semana, o estado inteiro vai para o IndexedDB (carregar abre-o).
  void abrirEstados();
  s.aoFimSemana = () => {
    const r = s.registo;
    if (!r || r.semanas % INTERFACE.estado_cada_semanas !== 0) return;
    let g: ReturnType<typeof s.estadoGravado> = null;
    const falhou = (e?: unknown) => { semEstado++; if (e) console.warn('Estado gravado:', (e as Error).message); };
    try { g = s.estadoGravado(); } catch (e) { falhou(e); return; }
    if (!g) return;
    try { void gravarEstado(chaveEstado(r.semente, r.clube, r.sorteio), g.estado).then((ok) => { if (ok) semEstado = 0; else falhou(); }); } catch (e) { falhou(e); } finally { g.repor(); }
  };
  return s;
})();
/** Erro da simulação com o sítio onde aconteceu (ficheiro:linha:coluna do pacote), para o relatório do utilizador. */
function comLocal(e: Error): Error {
  const l = e.stack?.split('\n').map((x) => x.match(/([\w.-]+\.js):(\d+):(\d+)/)).find(Boolean);
  return l ? new Error(`${e.message} [${l[1]}:${l[2]}:${l[3]}]`) : e;
}
const responder = (r: Resposta) => (self as unknown as Worker).postMessage(r);

// 19/12/2026: erros fora de um pedido (arranque, tarefas em fundo) não podem deixar a interface à espera para sempre.
self.addEventListener('unhandledrejection', (ev) => { responder({ id: -1, tipo: 'fatal', msg: String((ev as PromiseRejectionEvent).reason?.message ?? (ev as PromiseRejectionEvent).reason) }); });

self.onmessage = async (ev: MessageEvent<Pedido>) => {
  const p = ev.data;
  let sessao: TSessao;
  try { sessao = await pronta; } catch (e) { responder({ id: p.id, tipo: 'erro', msg: `O motor não arrancou: ${(e as Error).message}` }); return; }
  const prog = (etapa: Etapa, fraccao: number, texto: string) => responder({ id: p.id, tipo: 'progresso', etapa, fraccao, texto });
  const estado = () => responder({ id: p.id, tipo: 'estado', resumo: sessao.resumo(), registo: sessao.registo! });
  try {
    switch (p.tipo) {
      case 'preparar': await sessao.preparar(prog); responder({ id: p.id, tipo: 'ok' }); break;
      case 'novoMundo': responder({ id: p.id, tipo: 'paises', paises: await sessao.novoMundo(p.semente, prog, p.edicoes, p.sorteio) }); break;
      case 'comecar': sessao.comecar(p.clube, p.perfil); estado(); break;
      case 'carregar': await sessao.carregar(p.registo, prog); estado(); break;
      case 'avancar': for (let k = 0; k < p.semanas; k++) sessao.avancar(); estado(); break;
      case 'avancarDia': {
        const antes = sessao.marcasAtencao();
        // Centro de jogo: o filme do jogo do utilizador sai aos pedaços enquanto o dia corre.
        sessao.aoFilme = (parte) => (self as unknown as Worker).postMessage({ id: p.id, tipo: 'filme', parte } satisfies Resposta);
        // «Saltar para o fim» (19/12/2026): o jogo do utilizador joga-se primeiro por blocos (cedendo a vez para ouvir o pedido).
        const ceder = () => new Promise<void>((r) => setTimeout(r, 0));
        const registoAntes = sessao.estadoOutraCompilacao && sessao.registo ? structuredClone(sessao.registo) : null;
        try { await sessao.prepararJogo2D(ceder); sessao.avancarDia(); }
        catch (e) {
          // 19/12/2026: estado aberto de outra compilação e o dia deu erro: refaz-se a carreira com o motor actual e repete-se o dia.
          if (!registoAntes) throw comLocal(e as Error);
          console.warn('Estado de outra compilação deu erro; a refazer a carreira:', (e as Error).message);
          try { await sessao.carregar(registoAntes, prog, { semEstado: true }); await sessao.prepararJogo2D(ceder); sessao.avancarDia(); }
          catch (e2) { throw comLocal(e2 as Error); }
        } finally { sessao.aoFilme = null; }
        const avisos = [...sessao.marcasAtencao()].filter(([k]) => !antes.has(k)).map(([, v]) => v);
        responder({ id: p.id, tipo: 'dia', resumo: sessao.resumo(), registo: sessao.registo!, avisos, semEstado });
        break;
      }
      case 'saltarJogo': sessao.saltarJogo = true; responder({ id: p.id, tipo: 'ok' }); break;
      case 'resumo': estado(); break;
      case 'comando': sessao.comando(p.comando); if (sessao.clube < 0) responder({ id: p.id, tipo: 'edicoes', edicoes: sessao.registo!.edicoes ?? null }); else estado(); break;
      case 'vista': responder({ id: p.id, tipo: 'vista', vista: sessao.vista(p.pedido) }); break;
    }
  } catch (e) {
    responder({ id: p.id, tipo: 'erro', msg: (e as Error).message });
  }
};

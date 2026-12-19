// Cliente do Web Worker: cada pedido devolve uma promessa; as mensagens de progresso vão para um callback.
// 19/12/2026 (travadas e fechos): se o motor morrer (erro fatal, falta de memória) ou ficar sem responder (vigia), os
// pedidos pendentes falham com MotorParou, o worker é recriado e quem ouve `aoMotorParar` volta a abrir a carreira.
import type { Pedido, Resposta } from '../worker/protocolo.ts';
import type { Etapa, ParteFilme } from '../jogo/sessao.ts';
import { VIGIA_MOTOR } from '../config/interface.ts';
import { registarErro } from './registoErros.ts';

type SemId<T> = T extends unknown ? Omit<T, 'id'> : never;
export type Progresso = (etapa: Etapa, fraccao: number, texto: string) => void;

/** Erro de um pedido que se perdeu porque o motor parou (morreu ou ficou preso); o motor já foi recriado. */
export class MotorParou extends Error {}

let worker: Worker;
let seq = 0;
const pendentes = new Map<number, { ok: (r: Resposta) => void; erro: (e: Error) => void; prog?: Progresso; tipo: string; activo: number }>();

/** Centro de jogo: quem recebe o filme do jogo do utilizador enquanto o dia corre. */
let aoFilme: ((parte: ParteFilme) => void) | null = null;
export const ouvirFilme = (f: ((parte: ParteFilme) => void) | null) => { aoFilme = f; };

/** Quem é avisado quando o motor pára e recomeça (a interface volta a abrir a carreira). */
let aoParar: ((motivo: string) => void) | null = null;
export const aoMotorParar = (f: ((motivo: string) => void) | null) => { aoParar = f; };

function criar() {
  worker = new Worker(new URL('../worker/sim.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (ev: MessageEvent<Resposta>) => {
    const r = ev.data;
    if (r.tipo === 'fatal') { parou(`erro no motor: ${r.msg}`); return; }
    const p = pendentes.get(r.id);
    if (!p) return;
    p.activo = Date.now();
    if (r.tipo === 'progresso') { p.prog?.(r.etapa, r.fraccao, r.texto); return; }
    if (r.tipo === 'filme') { aoFilme?.(r.parte); return; }
    pendentes.delete(r.id);
    if (r.tipo === 'erro') p.erro(new Error(r.msg)); else p.ok(r);
  };
  worker.onerror = (ev) => { ev.preventDefault?.(); parou(`o motor falhou: ${ev.message || 'erro desconhecido'}`); };
  worker.onmessageerror = () => parou('mensagem do motor ilegível');
}
criar();

/** O motor parou: falham os pedidos pendentes, o worker recomeça (vazio) e a interface é avisada. */
function parou(motivo: string) {
  registarErro('motor', motivo);
  const ps = [...pendentes.values()];
  pendentes.clear();
  try { worker.terminate(); } catch { /* já morto */ }
  criar();
  for (const p of ps) p.erro(new MotorParou(`O motor parou (${motivo}).`));
  aoParar?.(motivo);
}

// Vigia: um pedido sem resposta nem progresso há demasiado tempo = motor preso (ciclo sem fim, por exemplo).
let ultimaVolta = Date.now();
setInterval(() => {
  const agora = Date.now();
  // A própria vigia atrasou: a página esteve suspensa (ecrã desligado); as contagens recomeçam.
  if (agora - ultimaVolta > VIGIA_MOTOR.suspensa_s * 1000) for (const p of pendentes.values()) p.activo = agora;
  ultimaVolta = agora;
  for (const p of pendentes.values()) {
    const lim = (VIGIA_MOTOR.limite_s[p.tipo] ?? 300) * 1000;
    if (agora - p.activo > lim) { parou(`sem resposta há ${Math.round((agora - p.activo) / 1000)} s (${p.tipo})`); return; }
  }
}, VIGIA_MOTOR.intervalo_s * 1000);

export function pedir<T extends Resposta['tipo']>(p: SemId<Pedido>, prog?: Progresso): Promise<Extract<Resposta, { tipo: T }>> {
  const id = ++seq;
  return new Promise((ok, erro) => {
    pendentes.set(id, { ok: ok as (r: Resposta) => void, erro, prog, tipo: p.tipo, activo: Date.now() });
    try { worker.postMessage({ ...p, id } as Pedido); } catch (e) { pendentes.delete(id); erro(e as Error); }
  });
}

// Para testes no navegador (teste de esforço): simula um motor que morreu.
if (typeof window !== 'undefined') (window as unknown as { __futceoPararMotor?: (m?: string) => void }).__futceoPararMotor = (m = 'teste') => parou(m);

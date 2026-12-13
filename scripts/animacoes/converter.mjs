// Converte o pacote de animações do utilizador ("Soccer Game Pack", FBX do Mixamo) num ficheiro compacto com as
// posições de 19 articulações por clip (public/anim/anims.json), para os cilindros articulados do ecrã do jogo
// (src/ui/animacoes.ts). Os FBX não entram no repositório (42 MB); para voltar a converter:
//   mkdir /tmp/conv && cd /tmp/conv && npm init -y && npm i three@0.170.0
//   node <repo>/scripts/animacoes/converter.mjs <pasta-dos-fbx> <repo>/public/anim/anims.json
// (correr com /tmp/conv como pasta actual, para o Node encontrar o `three`).
// Formato: { fps, juntas: [nomes], clips: { nome: { n, dur, vel, dados } } } — `vel`: [esquerda, frente] da anca em m/s; — `dados` é Int16 em base64, n × juntas × 3
// (x, y, z em mm; Y para cima; o boneco olha para +Z e a esquerda dele é +X; a deslocação horizontal da anca sai,
// porque a posição no campo vem do motor).
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

globalThis.self = globalThis; globalThis.window = globalThis;
// O FBXLoader do three@0.170 falha em 10 dos ficheiros do pacote ("Unknown property type"): estes exportadores deixam
// um rodapé maior do que o previsto e o leitor tenta ler um nó depois do fim. Usa-se uma cópia do leitor que pára
// quando um nó vazio ou ilegível aparece a menos de 400 bytes do fim.
const require = createRequire(`${process.cwd()}/`);
const { AnimationMixer, Vector3 } = await import(pathToFileURL(require.resolve('three')).href);
const orig = require.resolve('three/examples/jsm/loaders/FBXLoader.js');
let src = readFileSync(orig, 'utf8')
  .replace("from '../libs/fflate.module.js'", "from 'three/examples/jsm/libs/fflate.module.js'")
  .replace("from '../curves/NURBSCurve.js'", "from 'three/examples/jsm/curves/NURBSCurve.js'");
const ciclo = `		while ( ! this.endOfContent( reader ) ) {

			const node = this.parseNode( reader, version );
			if ( node !== null ) allNodes.add( node.name, node );

		}`;
if (!src.includes(ciclo)) throw new Error('FBXLoader diferente do esperado (usar three@0.170.0)');
src = src.replace(ciclo, `		while ( ! this.endOfContent( reader ) ) {
			const antes = reader.getOffset();
			let node;
			try { node = this.parseNode( reader, version ); } catch ( e ) { if ( reader.size() - antes < 400 ) break; throw e; }
			if ( node === null && reader.size() - reader.getOffset() < 400 ) break;
			if ( node !== null ) allNodes.add( node.name, node );
		}`);
const copia = `${process.cwd()}/FBXLoaderCorrigido.mjs`;
writeFileSync(copia, src);
const { FBXLoader } = await import(pathToFileURL(copia).href);

const [origem, destino] = process.argv.slice(2);
const JUNTAS = ['Hips', 'Spine2', 'Neck', 'Head', 'HeadTop_End', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand',
  'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'];
const FPS = 20;
const out = { fps: FPS, juntas: JUNTAS, clips: {} };
const v = new Vector3();
for (const f of readdirSync(origem).filter((x) => x.endsWith('.fbx')).sort()) {
  const buf = readFileSync(`${origem}/${f}`);
  let obj;
  try { obj = new FBXLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), ''); }
  catch (e) { console.log('ignorado:', f, String(e.message).slice(0, 80)); continue; } // o "X Bot" (só a malha, FBX 6.1)
  if (!obj.animations.length) { console.log('sem animação:', f); continue; }
  const ossos = JUNTAS.map((n) => { let b = null; obj.traverse((o) => { if (o.isBone && o.name === `mixamorig${n}`) b = o; }); if (!b) throw new Error(`${f}: falta ${n}`); return b; });
  const clip = obj.animations[0], mixer = new AnimationMixer(obj); mixer.clipAction(clip).play();
  const n = Math.max(2, Math.round(clip.duration * FPS) + 1), dados = new Int16Array(n * JUNTAS.length * 3);
  // Velocidade original da anca (m/s; x = esquerda do boneco, z = frente): diz para onde anda cada corrida e a que ritmo.
  mixer.setTime(0); obj.updateMatrixWorld(true); ossos[0].getWorldPosition(v); const x0 = v.x, z0 = v.z;
  mixer.setTime(clip.duration); obj.updateMatrixWorld(true); ossos[0].getWorldPosition(v);
  const vel = [+((v.x - x0) / 100 / clip.duration).toFixed(2), +((v.z - z0) / 100 / clip.duration).toFixed(2)];
  for (let k = 0; k < n; k++) {
    mixer.setTime(Math.min(clip.duration, k / FPS)); obj.updateMatrixWorld(true);
    ossos[0].getWorldPosition(v); const hx = v.x, hz = v.z;
    ossos.forEach((o, j) => { o.getWorldPosition(v); const i = (k * JUNTAS.length + j) * 3;
      dados[i] = Math.round((v.x - hx) * 10); dados[i + 1] = Math.round(v.y * 10); dados[i + 2] = Math.round((v.z - hz) * 10); });
  }
  const nome = f.replace(/\.fbx$/, '').replace(/[()]/g, '').trim().replace(/\s+/g, '_').toLowerCase();
  out.clips[nome] = { n, dur: +clip.duration.toFixed(3), vel, dados: Buffer.from(dados.buffer).toString('base64') };
}
writeFileSync(destino, JSON.stringify(out));
console.log(Object.keys(out.clips).length, 'clips', (JSON.stringify(out).length / 1024).toFixed(0), 'KB');

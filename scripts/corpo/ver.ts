// Vista do corpo convertido (T-pose), com as zonas do equipamento coloridas. Uso: /scripts/corpo/ver.html?lod=0
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
const cv = document.getElementById('c') as HTMLCanvasElement;
const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
const cena = new THREE.Scene(); cena.background = new THREE.Color('#6a9');
const q = new URLSearchParams(location.search), perto = q.get('perto') === '1', ang = Number(q.get('ang') ?? 0);
const cam = new THREE.PerspectiveCamera(perto ? 22 : 30, 1.5, 0.1, 50);
const D = perto ? 2.2 : 5.5, alvoY = perto ? 1.35 : 0.95; cam.position.set(Math.sin(ang) * D, alvoY + 0.1, Math.cos(ang) * D); cam.lookAt(0, alvoY, 0);
cena.add(new THREE.HemisphereLight('#fff', '#475', 1.4)); const sol = new THREE.DirectionalLight('#fff', 1.6); sol.position.set(2, 4, 3); cena.add(sol);
const lod = Number(q.get('lod') ?? 0);
const CORES = ['#c8956e', '#c8102e', '#ffffff', '#c8102e', '#111111', '#c8956e', '#c8956e', '#ffffff', '#ffffff'];
new GLTFLoader().load('/corpo/jogador.glb', (g) => {
  for (let k = 0; k < 2; k++) {
    const o = k === 0 ? g.scene : (await_clone(g.scene));
    o.traverse((m) => {
      const s = m as THREE.SkinnedMesh;
      if (!s.isSkinnedMesh) return;
      s.visible = s.name === `LOD${lod}`;
      const z = s.geometry.getAttribute('_zona'), cor = new Float32Array(z.count * 3), c = new THREE.Color();
      for (let i = 0; i < z.count; i++) { c.set(CORES[z.getX(i)]); cor.set([c.r, c.g, c.b], 3 * i); }
      s.geometry.setAttribute('color', new THREE.BufferAttribute(cor, 3));
      s.material = new THREE.MeshLambertMaterial({ vertexColors: true });
    });
    o.position.x = (k === 0 ? -0.6 : 0.6) * (perto ? 0.55 : 1); o.rotation.y = k === 0 ? 0 : Math.PI;
    cena.add(o);
  }
  r.render(cena, cam); (window as unknown as { pronto: boolean }).pronto = true;
});
import { clone as await_clone } from 'three/examples/jsm/utils/SkeletonUtils.js';

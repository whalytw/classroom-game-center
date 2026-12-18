/* 礦車競速 — JET 4（紫紅色）與 JET 5（五彩繽紛）的噴射火焰
   引擎的渦輪（engine/turbo-visual.js）只有三組火焰材質，這裡在賽道鋪好後補上第四、五組。
   五彩火焰用小小的著色器，顏色沿著火焰流動，不必換模型。 */
import * as THREE from 'three';

const VERT = `varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const FRAG = `varying vec3 vP; uniform float uTime, uWhite, uAlpha;
vec3 hue(float h) { return clamp(abs(mod(h * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); }
void main() { float h = fract(vP.z * .55 + uTime * 1.6 + atan(vP.y, vP.x) * .16); gl_FragColor = vec4(mix(hue(h), vec3(1.), uWhite) * 1.15, uAlpha); }`;
const time = { value: 0 };
const rainbow = (white, alpha) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, toneMapped: false,
  uniforms: { uTime: time, uWhite: { value: white }, uAlpha: { value: alpha } } });

/* 賽道鋪好後呼叫一次：三台車共用同一份火焰材質清單 */
export function addJetFlames(world) {
  const list = world.carts.find(c => c.turbo)?.turbo.flames;
  if (!list || list.length >= 5) return;
  const flat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false });
  list.push([flat('#a800e0', .68), flat('#ff7bff', .85)], [rainbow(.08, .74), rainbow(.5, .9)]);
  world.ownedMaterials.push(...list[3], ...list[4]);
}
/* 等級越高火焰越長越粗 */
const SIZE = [0, 1, 1.08, 1.18, 1.45, 1.8];
export function tuneJetFlames(turbo, tier, elapsed) {
  time.value = elapsed;
  if (tier < 2) return;
  for (const { exhaust } of turbo.pods) if (exhaust.visible) { exhaust.scale.multiplyScalar(SIZE[tier] || 1); exhaust.scale.z *= tier > 3 ? 1.15 : 1; }
}

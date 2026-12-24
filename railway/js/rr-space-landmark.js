/* 礦車競速 — 「宇宙」異次元的巨型標誌物
   - 一顆有光環的巨大行星掛在遠方
   - 一艘四百多公尺長的宇宙戰艦跟軌道並行，引擎發光（以 Meshy AI 生成的模型，見 assets/models/CREDITS.md）
   - 一座巨大的環形太空站閘門：三條軌道從環中間穿過，兩圈環各自慢慢轉，邊上有閃燈
   另外四段風景（銀河、隕石帶、太空轉運站、海洋行星）在 rr-space-voyage.js。
   供 engine/rift-world.js 的 RaceRift({ extras: spaceLandmark }) 使用（宇宙沒有自訂 environment，只加東西）。 */
import * as THREE from 'three';
import { TAU, animate, instanced, courseOf, landmarkSite } from './rr-rift-kit.js?v=rr41';
import { milkyWay, asteroidBelt, transitStation, oceanPlanet, Traffic } from './rr-space-voyage.js?v=rr41';

/* 引擎噴口（模型座標，艦長 240 公尺、艦尾朝 +X）：[y, z, 半徑] */
const ENGINES = [[1.3, 19.2, 5], [1.3, -19.2, 5], [-13.8, 28.7, 6.2], [-13.8, -28.7, 6.2], [-13.8, 11.4, 6.2], [-13.8, -11.4, 6.2], [-25.7, 19.2, 5], [-25.7, -19.2, 5]];
function battleship({ scene, own, course, clock, side, model }) {
  if (!model) return null;
  const L = Math.min(460, course.length * .35), S = L / 240, z = course.along(.52).z, half = 42 * S;
  // 貼著軌道外側：那一段軌道最靠外的地方再往外留空間，高度略低，俯瞰時看得到整片甲板
  let edge = -Infinity, low = Infinity;
  for (const t of course.tracks) for (const p of t.points) if (Math.abs(p.z - z) < L / 2 + 40) { edge = Math.max(edge, p.x * side); low = Math.min(low, p.y); }
  const ship = new THREE.Group();
  ship.name = 'Battleship';
  ship.position.set(side * (edge + half + 26), low - 16, z);
  ship.rotation.set(0, Math.PI / 2, 0); ship.scale.setScalar(S);   // 艦首朝前進方向：先看到發光的引擎，再一路超過它
  for (const part of model.parts) {
    const material = own(part.material.clone());
    material.fog = false; material.color.setScalar(1.35); material.emissive.set('#9fc0ff'); material.emissiveMap = material.map; material.emissiveIntensity = .3;
    const mesh = new THREE.Mesh(part.geometry, material);
    mesh.applyMatrix4(part.matrix); ship.add(mesh);
  }
  // 噴口的光盤＋尾焰
  const flame = own(new THREE.CylinderGeometry(.25, 1, 1, 14, 1, true).translate(0, .5, 0).rotateZ(-Math.PI / 2));
  const jet = animate(own(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, color: '#58c8ff' })), clock,
    'float fk = position.x; transformed.x *= 1. + .12 * sin(clock * 17. + float(gl_InstanceID) * 2.1); vFlame = fk;',
    { varying: 'varying float vFlame;' });
  const compile = jet.onBeforeCompile;
  jet.onBeforeCompile = s => { compile(s); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a *= pow(1. - vFlame, 1.6) * .8;\n#include <opaque_fragment>'); };
  instanced(ship, flame, jet, ENGINES.map(([y, zz, r]) => ({ x: 117, y, z: zz, sx: 46, sy: r * .82, sz: r * .82 })), 'EngineFlames');
  instanced(ship, own(new THREE.CircleGeometry(1, 20).rotateY(Math.PI / 2)), own(new THREE.MeshBasicMaterial({ color: '#d8f6ff', fog: false, toneMapped: false })), ENGINES.map(([y, zz, r]) => ({ x: 116.5, y, z: zz, s: r * .72 })), 'EngineGlow');
  // 航行燈：左紅右綠、艦橋白燈，輪流閃
  const lamps = [];
  for (const k of [-1, 1]) for (const x of [-40, -12, 18, 45]) lamps.push({ x, y: -4, z: k * 41, s: 1.1, colour: k > 0 ? '#ff4d5e' : '#4dff9a' });
  lamps.push({ x: 33, y: 35, z: 0, s: 1.3 }, { x: -119, y: 0, z: 0, s: 1.6, colour: '#7fe0ff' });
  instanced(ship, own(new THREE.SphereGeometry(1, 8, 6)), animate(own(new THREE.MeshBasicMaterial({ fog: false, toneMapped: false })), clock, 'transformed *= .35 + 1.1 * pow(.5 + .5 * sin(clock * 3. - float(gl_InstanceID) * .8), 8.);'), lamps, 'ShipLamps');
  scene.add(ship);
  return ship;
}

export const spaceLandmark = {
  build({ scene, tracks, own, random, world }) {
    const clock = { value: 0 };
    const between = (a, b) => a + (b - a) * random();
    const course = courseOf(tracks, 0);
    const site = landmarkSite(course, .22, 40);
    const C = site.centre;

    /* ---- 環形閘門 ---- */
    // 所有軌道點離中心的最大距離，環要比它大
    let reach = 0;
    for (const path of site.paths) for (const p of path) if (Math.abs(p.z - C.z) < 6) reach = Math.max(reach, Math.hypot(p.x - C.x, p.y + 2 - C.y));
    const R = reach + 26;
    const gate = new THREE.Group();
    gate.name = 'StationGate';
    gate.position.copy(C);
    scene.add(gate);
    const hull = own(new THREE.MeshStandardMaterial({ color: '#c9d3e6', metalness: .75, roughness: .35, emissive: '#1a2240', emissiveIntensity: .5 }));
    const ringA = new THREE.Mesh(own(new THREE.TorusGeometry(R, 3.2, 16, 160)), hull);
    const ringB = new THREE.Mesh(own(new THREE.TorusGeometry(R + 9, 1.6, 10, 160)), hull);
    ringB.position.z = 8;
    const ringC = new THREE.Mesh(own(new THREE.TorusGeometry(R + 9, 1.6, 10, 160)), hull);
    ringC.position.z = -8;
    gate.add(ringA, ringB, ringC);
    // 外圈的艙段（跟著外環轉）
    const pods = [], lamps = [];
    for (let k = 0; k < 24; k++) {
      const a = k / 24 * TAU;
      pods.push({ x: Math.cos(a) * (R + 9), y: Math.sin(a) * (R + 9), z: 0, sx: 7, sy: 5, sz: 22, rz: a, colour: k % 6 ? '#aab6cc' : '#ffcf6b' });
    }
    for (let k = 0; k < 64; k++) {
      const a = k / 64 * TAU;
      lamps.push({ x: Math.cos(a) * (R - 3.6), y: Math.sin(a) * (R - 3.6), z: 0, s: 1.1, colour: k % 2 ? '#64f0ff' : '#ff6bd5' });
    }
    const spinner = new THREE.Group();
    gate.add(spinner);
    spinner.add(instanced(new THREE.Group(), own(new THREE.BoxGeometry(1, 1, 1)), hull, pods, 'GatePods'));
    const lampMesh = instanced(new THREE.Group(), own(new THREE.SphereGeometry(1, 10, 8)), animate(own(new THREE.MeshBasicMaterial({ toneMapped: false })), clock,
      'float lp = float(gl_InstanceID); transformed *= .6 + .7 * pow(.5 + .5 * sin(clock * 4. - lp * .4), 6.);'), lamps, 'GateLamps');
    const lampRing = new THREE.Group();
    lampRing.add(lampMesh);
    gate.add(lampRing);
    // 能量膜：車子穿過時看得到的淡淡光幕
    const veil = new THREE.Mesh(own(new THREE.CircleGeometry(R - 2, 96)), own(new THREE.ShaderMaterial({
      uniforms: { clock }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float clock; varying vec2 vP;
        void main() {
          float r = length(vP) / ${(R - 2).toFixed(1)};
          float w = .5 + .5 * sin(r * 40. - clock * 3.);
          float a = smoothstep(.55, 1., r) * (.08 + .1 * w);
          gl_FragColor = vec4(vec3(.45, .85, 1.) * a, 1.);
        }`
    })));
    gate.add(veil);
    const light = new THREE.PointLight('#8fe6ff', 600, R * 3, 1.3);
    gate.add(light);

    /* ---- 有光環的巨大行星 ---- */
    const side = random() < .5 ? -1 : 1;
    const planet = new THREE.Group();
    planet.name = 'RingedPlanet';
    planet.position.set(C.x + side * 2300, course.maxY + 650, course.length * between(.45, .6));
    planet.rotation.set(.35, between(0, TAU), side * .4);
    scene.add(planet);
    const hueA = new THREE.Color().setHSL(between(0, 1), .55, .6), hueB = new THREE.Color().setHSL(between(0, 1), .45, .35);
    const globe = new THREE.Mesh(own(new THREE.SphereGeometry(900, 64, 32)), own(new THREE.ShaderMaterial({
      uniforms: { clock, a: { value: hueA }, b: { value: hueB }, light: { value: new THREE.Vector3(-1, .4, -.3).normalize() } },
      fog: false, toneMapped: false,
      vertexShader: 'varying vec3 vN, vL, vW; void main() { vN = normalize(mat3(modelMatrix) * normal); vL = position / 900.; vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }',
      fragmentShader: `uniform float clock; uniform vec3 a, b, light; varying vec3 vN, vL, vW;
        void main() {
          float y = vL.y + .04 * sin(vL.x * 9. + clock * .02) + .02 * sin(vL.z * 23.);
          float band = .5 + .5 * sin(y * 26.) * sin(y * 7. + 1.3);
          vec3 c = mix(b, a, band);
          float d = max(dot(vN, light), 0.);
          c *= .12 + .95 * d;
          c += vec3(.4, .6, 1.) * pow(1. - abs(dot(vN, normalize(cameraPosition - vW))), 3.) * .15;
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`
    })));
    globe.renderOrder = -50;
    planet.add(globe);
    const ring = new THREE.Mesh(own(new THREE.RingGeometry(1150, 2050, 128, 1)), own(new THREE.ShaderMaterial({
      uniforms: { a: { value: hueA } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false,
      vertexShader: 'varying float vR; void main() { vR = length(position.xy); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform vec3 a; varying float vR;
        void main() {
          float t = (vR - 1150.) / 900.;
          float bands = .55 + .45 * sin(t * 60.) * sin(t * 13. + 2.);
          float alpha = bands * smoothstep(0., .06, t) * smoothstep(1., .9, t) * (1. - step(.62, t) * step(t, .66)) * .7;
          gl_FragColor = vec4(mix(vec3(1., .95, .85), a, .5) * (.6 + .4 * bands), alpha);
          #include <colorspace_fragment>
        }`
    })));
    ring.rotation.x = Math.PI / 2;
    ring.renderOrder = -49;
    planet.add(ring);

    // 戰艦停在行星的另一側，兩個標誌物不會疊在一起
    const ship = battleship({ scene, own, course, clock, side: -side, model: world.store.cache.get('RR_Battleship') });
    const shipY = ship?.position.y;

    /* ---- 銀河、太空轉運站、海洋行星、隕石帶 ---- */
    const stage = { scene, own, random, tracks, clock }, shipBox = ship ? new THREE.Box3().setFromObject(ship).expandByScalar(9) : null;
    milkyWay(stage, course);
    const station = transitStation(stage, course), ocean = oceanPlanet(stage, course, station.feet, -side);
    // 光環行星的光環很寬：碰到海洋行星就往上抬
    const probe = new THREE.Vector3();
    for (let tries = 0, hit = true; hit && tries < 30; tries++) {
      hit = false; planet.updateMatrixWorld(true);
      for (let k = 0; k < 96 && !hit; k++) for (const r of [1150, 1600, 2050]) if (probe.set(Math.cos(k / 96 * TAU) * r, 0, Math.sin(k / 96 * TAU) * r).applyMatrix4(planet.matrixWorld).distanceTo(ocean.C) < ocean.R + 60) { hit = true; planet.position.y += 70; break; }
    }
    const belt = asteroidBelt(stage, course, shipBox ? [shipBox] : []), traffic = new Traffic(scene, tracks, station, belt);

    return {
      update(seconds) {
        clock.value = seconds;
        if (ship) { ship.position.y = shipY + Math.sin(seconds * .35) * 3; ship.rotation.x = Math.sin(seconds * .22) * .02; ship.updateMatrixWorld(true); }
        ringA.rotation.z = seconds * .05;
        spinner.rotation.z = -seconds * .08;
        lampRing.rotation.z = seconds * .05;
        station.wheel.rotation.z += (seconds * .07 - station.wheel.userData.turn); station.wheel.userData.turn = seconds * .07;
        traffic.update(seconds);
      },
      dispose() {}
    };
  }
};

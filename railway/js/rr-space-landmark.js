/* 礦車競速 — 「宇宙」異次元的巨型標誌物
   - 一顆有光環的巨大行星掛在遠方
   - 一座巨大的環形太空站閘門：三條軌道從環中間穿過，兩圈環各自慢慢轉，邊上有閃燈
   供 engine/rift-world.js 的 RaceRift({ extras: spaceLandmark }) 使用（宇宙沒有自訂 environment，只加東西）。 */
import * as THREE from 'three';
import { TAU, animate, instanced, courseOf, landmarkSite } from './rr-rift-kit.js?v=rr16';

export const spaceLandmark = {
  build({ scene, tracks, own, random }) {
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

    return {
      update(seconds) {
        clock.value = seconds;
        ringA.rotation.z = seconds * .05;
        spinner.rotation.z = -seconds * .08;
        lampRing.rotation.z = seconds * .05;
      },
      dispose() {}
    };
  }
};

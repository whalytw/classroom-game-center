/* 礦車競速 — 異次元主題共用工具（深海、糖果王國、恐龍時代、天空之城、宇宙標誌物都用）
   - courseOf(tracks)：三條漂浮軌道的範圍、沿線取點、跟著軌道起伏的地面高度
   - landmarkSite(course, u)：在第 u（0～1）處放巨型標誌物時，三條軌道穿過的位置（拿來在牆上開洞）
   - animate / instanced / merge：材質加動畫、一次放很多個、幾何合併 */
import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const UP = new THREE.Vector3(0, 1, 0);

/* 在材質的頂點程式裡加一段；fragment 可加在自發光之後 */
export function animate(material, clock, vertex, fragment = null) {
  material.onBeforeCompile = shader => {
    shader.uniforms.clock = clock;
    let vs = 'uniform float clock;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vertex + '\n' + (fragment?.vertex || ''));
    let fs = shader.fragmentShader;
    if (fragment) {
      fs = 'uniform float clock;\n' + (fragment.head || '') + '\n' + fs.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (fragment.body || ''));
      if (fragment.varying) { vs = fragment.varying + '\n' + vs; fs = fragment.varying + '\n' + fs; }
    }
    shader.vertexShader = vs;
    shader.fragmentShader = fs;
  };
  material.customProgramCacheKey = () => vertex + (fragment?.body || '') + (fragment?.vertex || '');
  return material;
}

/* 幾個 BufferGeometry 合成一個（都轉成不共用頂點）；colours 可給每個零件一個顏色（寫進 color 屬性） */
export function merge(parts, own, colours = null) {
  const position = [], normal = [], colour = [], uv = [];
  const c = new THREE.Color();
  const withUv = parts.every(part => part.getAttribute('uv'));
  parts.forEach((part, k) => {
    const g = part.index ? part.toNonIndexed() : part;
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    const p = g.getAttribute('position').array;
    position.push(...p);
    normal.push(...g.getAttribute('normal').array);
    if (withUv) uv.push(...g.getAttribute('uv').array);
    if (colours) { c.set(colours[k]); for (let i = 0; i < p.length; i += 3) colour.push(c.r, c.g, c.b); }
    if (g !== part) g.dispose();
    part.dispose();
  });
  const g = own(new THREE.BufferGeometry());
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  if (colours) g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  if (withUv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

/* 一次放很多個：items = [{ x, y, z, s | sx sy sz, rx ry rz, colour }] */
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Color();
export function instanced(scene, geometry, material, items, name, culled = true) {
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, items.length));
  mesh.count = items.length;
  mesh.name = name;
  items.forEach((it, i) => {
    if (it.q) _q.copy(it.q); else _q.setFromEuler(_e.set(it.rx || 0, it.ry || 0, it.rz || 0, it.order || 'XYZ'));
    _m.compose(_p.set(it.x, it.y, it.z), _q, _s.set(it.sx ?? it.s ?? 1, it.sy ?? it.s ?? 1, it.sz ?? it.s ?? 1));
    mesh.setMatrixAt(i, _m);
    mesh.setColorAt(i, _c.set(it.colour || '#ffffff'));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.frustumCulled = culled;
  scene.add(mesh);
  return mesh;
}

/* 三條軌道的範圍與「跟著軌道起伏的地面」 */
export function courseOf(tracks, below = 40) {
  const middle = tracks[Math.floor(tracks.length / 2)].points;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, length = 0;
  for (const t of tracks) for (const p of t.points) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); length = Math.max(length, p.z);
  }
  const along = u => middle[Math.min(middle.length - 1, Math.max(0, Math.round(u * (middle.length - 1))))];
  const BIN = 20, bins = Math.ceil(length / BIN) + 1;
  const low = new Float32Array(bins).fill(Infinity), left = new Float32Array(bins).fill(Infinity), right = new Float32Array(bins).fill(-Infinity);
  for (const t of tracks) for (const p of t.points) {
    const b = Math.min(bins - 1, Math.max(0, Math.round(p.z / BIN)));
    low[b] = Math.min(low[b], p.y); left[b] = Math.min(left[b], p.x); right[b] = Math.max(right[b], p.x);
  }
  for (let b = 1; b < bins; b++) if (!isFinite(low[b])) { low[b] = low[b - 1]; left[b] = left[b - 1]; right[b] = right[b - 1]; }
  for (let b = bins - 2; b >= 0; b--) if (!isFinite(low[b])) { low[b] = low[b + 1]; left[b] = left[b + 1]; right[b] = right[b + 1]; }
  const smoothLow = Float32Array.from(low, (_, b) => { let v = Infinity; for (let k = -6; k <= 6; k++) v = Math.min(v, low[Math.min(bins - 1, Math.max(0, b + k))]); return v; });
  const at = (arr, z) => { const f = Math.min(bins - 1.001, Math.max(0, z / BIN)), i = Math.floor(f), t = f - i; return arr[i] + (arr[i + 1] - arr[i]) * t; };
  const bumps = [];   // 標誌物底下把地面墊高：{ x, z, rx, rz, y, valley }
  /* valley（可不寫）：墊高的地面遇到軌道時挖成谷地 { gap 地面離軌道至少多深, flat 軌道兩旁多寬維持這個深度, slope 再往外的坡度 } */
  const valleyPoints = b => b.points ??= tracks.flatMap(t => {
    const out = [], q = {}, reach = b.rz * 1.6 + b.valley.flat;
    for (let m = 0; m <= t.length; m += 4) { t.sample(t.start + m, q); if (Math.abs(q.z - b.z) < reach) out.push([q.x, q.y, q.z]); }
    return out;
  });
  const valleyAt = (b, x, z) => { let y = Infinity; const { gap, flat, slope } = b.valley; for (const p of valleyPoints(b)) y = Math.min(y, p[1] - gap + slope * Math.max(0, Math.hypot(p[0] - x, p[2] - z) - flat)); return y; };
  const groundAt = (x, z) => {
    const base = at(smoothLow, z) - below, l = at(left, z) - 45, r = at(right, z) + 45;
    const out = x < l ? l - x : x > r ? x - r : 0;
    let y = base + Math.min(160, out * out * .0016) + 5 * Math.sin(x * .013 + 1.3) * Math.cos(z * .011) + 3 * Math.sin(z * .031 + x * .007) + 1.6 * Math.sin(x * .05 - z * .043);
    for (const b of bumps) {
      const d = Math.hypot((x - b.x) / b.rx, (z - b.z) / b.rz);
      if (d >= 1.6) continue;
      const top = THREE.MathUtils.lerp(b.y, y, THREE.MathUtils.smoothstep(d, .75, 1.6));
      if (top > y) y = Math.max(y, b.valley ? Math.min(top, valleyAt(b, x, z)) : top);
    }
    return y;
  };
  const valleyZone = b => { const P = valleyPoints(b), xs = P.map(p => p[0]), zs = P.map(p => p[2]); return { x: [Math.min(...xs) - 45, Math.max(...xs) + 45], z: [Math.min(...zs), Math.max(...zs)] }; };
  /* 地面到上方軌道還有多高（只看墊高的地方，其他地方回傳 Infinity）：高的植物不要長到軌道上 */
  const headroom = (x, z, y, wide = 12) => {
    let room = Infinity;
    for (const b of bumps) if (b.valley && Math.hypot((x - b.x) / b.rx, (z - b.z) / b.rz) < 1.7) for (const p of valleyPoints(b)) if (Math.hypot(p[0] - x, p[2] - z) < wide) room = Math.min(room, p[1] - y);
    return room;
  };
  return { tracks, middle, along, length, minX, maxX, minY, maxY, groundAt, headroom, valleyZone, bumps };
}

/* 網格的一個方向：平常每格 step 公尺，fine 範圍內 [[從, 到]] 每格 6 公尺 */
function gridLines(from, to, step, fine) {
  const out = [from];
  for (let v = from; v < to - 1e-6;) {
    const zone = fine.find(([a, b]) => v >= a - 1e-6 && v < b - 1e-6), next = zone ? Math.min(v + 6, zone[1]) : Math.min(v + step, ...fine.filter(([a]) => a > v + 1e-6).map(([a]) => a));
    out.push(v = Math.min(next, to));
  }
  return out;
}

/* 地面網格（顏色由 colourAt(x, z, color) 決定）；之後 course.surfaceAt(x, z) 是網格上的實際高度，站在地上的東西用它才不會浮起來 */
export function groundMesh(scene, own, course, material, colourAt) {
  const width = course.maxX - course.minX + 1000, depth = course.length + 1000, cx = (course.minX + course.maxX) / 2, cz = course.length / 2;
  // 要挖谷地的地方網格加密，溝才挖得窄（不然一格 24 公尺，會連旁邊的沉船底下一起挖空）
  const deep = course.bumps.filter(b => b.valley), linesX = gridLines(cx - width / 2, cx + width / 2, width / Math.min(90, Math.ceil(width / 24)), deep.map(b => course.valleyZone(b).x)), linesZ = gridLines(cz - depth / 2, cz + depth / 2, depth / Math.min(320, Math.ceil(depth / 24)), deep.map(b => course.valleyZone(b).z));
  const sx = linesX.length - 1, sz = linesZ.length - 1;
  const g = own(new THREE.PlaneGeometry(width, depth, sx, sz).rotateX(-Math.PI / 2));
  const p = g.getAttribute('position'), colour = [], c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = linesX[i % (sx + 1)], z = linesZ[Math.floor(i / (sx + 1))];
    p.setXYZ(i, x, course.groundAt(x, z), z);
    colourAt(x, z, c);
    colour.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  g.computeVertexNormals();
  course.surfaceAt = (x, z) => {
    const cell = (lines, v) => { let a = 0, b = lines.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (lines[m] <= v) a = m; else b = m; } return [a, THREE.MathUtils.clamp((v - lines[a]) / (lines[a + 1] - lines[a]), 0, 1)]; };
    const [i, u] = cell(linesX, x), [j, v] = cell(linesZ, z), h = (a, b) => p.getY((j + b) * (sx + 1) + i + a);
    return u + v <= 1 ? h(0, 0) + u * (h(1, 0) - h(0, 0)) + v * (h(0, 1) - h(0, 0)) : h(1, 1) + (1 - u) * (h(0, 1) - h(1, 1)) + (1 - v) * (h(1, 0) - h(1, 1));
  };
  const mesh = new THREE.Mesh(g, material);
  mesh.name = 'Ground';
  scene.add(mesh);
  return mesh;
}

/* 在第 u 處放巨型標誌物：三條軌道在那附近的位置（車子會經過的路徑，抬高到車身中間） */
export function landmarkSite(course, u, reach = 90) {
  const zc = course.along(u).z;
  // 每條軌道每 1.5 公尺取一點（軌道控制點太疏，不夠拿來挖洞）
  const paths = course.tracks.map(t => {
    const out = [], q = {};
    for (let m = 0; m <= t.length; m += 1.5) {
      t.sample(t.start + m, q);
      if (Math.abs(q.z - zc) < reach) out.push(new THREE.Vector3(q.x, q.y, q.z));
    }
    return out;
  });
  const near = paths.map(path => path.reduce((a, p) => Math.abs(p.z - zc) < Math.abs(a.z - zc) ? p : a));
  const xs = near.map(p => p.x), ys = near.map(p => p.y);
  const centre = new THREE.Vector3(xs.reduce((a, b) => a + b) / xs.length, ys.reduce((a, b) => a + b) / ys.length, zc);
  const lift = new THREE.Vector3(0, 1.9, 0), probe = new THREE.Vector3();
  // 車子穿過的地方不能有牆：給一個點，看它離任何一條軌道的行車路徑（抬高到車身中間）多近
  const clear = (point, radius) => {
    probe.copy(point).sub(lift);
    return paths.some(path => path.some(q => q.distanceToSquared(probe) < radius * radius));
  };
  return { centre, spreadX: Math.max(...xs) - Math.min(...xs), minY: Math.min(...ys), maxY: Math.max(...ys), clear, near, paths };
}

/* 標誌物附近（離中心 z 在 reach 公尺內）軌道的最低、最高點 */
export function pathSpan(site, reach) {
  let low = Infinity, high = -Infinity;
  for (const path of site.paths) for (const p of path) if (Math.abs(p.z - site.centre.z) < reach) { low = Math.min(low, p.y); high = Math.max(high, p.y); }
  return { low, high };
}

/* 水平方向離每條軌道都至少 d 公尺（放塔、柱子用） */
export function farFromPaths(site, x, z, d) {
  return !site.paths.some(path => path.some(p => Math.hypot(p.x - x, p.z - z) < d));
}

/* 圓形城牆（蛋糕城堡、天空之城）：一圈一圈的牆板，軌道穿過的地方開洞；colour(row, rows, k, n) */
export function ringWall(site, random, { radius, bottom, top, rowH = 2.4, panel = 3.2, depth = 1.8, hole = 6.4, colour }) {
  const C = site.centre, items = [], p = new THREE.Vector3();
  const n = Math.ceil(TAU * radius / panel), rows = Math.ceil((top - bottom) / rowH);
  for (let r = 0; r < rows; r++) {
    const y = bottom + (r + .5) * rowH;
    for (let k = 0; k < n; k++) {
      const a = k / n * TAU, x = C.x + Math.cos(a) * radius, z = C.z + Math.sin(a) * radius;
      p.set(x, y, z);
      if (site.clear(p, hole) || (site.clear(p, hole + 1.8) && random() < .5)) continue;
      items.push({ x, y, z, sx: panel, sy: rowH + .05, sz: depth, ry: -a + Math.PI / 2, colour: colour(r, rows, k, n) });
    }
  }
  return items;
}

/* 軌道穿過圓形城牆的地方（放入口拱門）：[{ x, y, z, q }]，拱門面向行車方向 */
export function doorways(site, radius) {
  const C = site.centre, out = [], ahead = new THREE.Vector3(), from = new THREE.Vector3(), look = new THREE.Matrix4();
  for (const path of site.paths) for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const ra = Math.hypot(a.x - C.x, a.z - C.z), rb = Math.hypot(b.x - C.x, b.z - C.z);
    if ((ra - radius) * (rb - radius) > 0) continue;
    ahead.subVectors(b, a).normalize();
    from.set(b.x, b.y + 1.9, b.z);
    look.lookAt(ahead.clone().add(from), from, UP);
    out.push({ x: from.x, y: from.y, z: from.z, q: new THREE.Quaternion().setFromRotationMatrix(look) });
  }
  return out;
}

/* 跟著鏡頭的粒子（氣泡、糖粉…）：shader 用 cameraPosition 循環，不管開到哪裡身邊都有 */
export function cameraParticles(scene, own, random, { count = 2400, box = 140, clock, pixelRatio, vertexMotion, fragment, colours = null, sizes = [1, 1] }) {
  const pos = new Float32Array(count * 3), seed = new Float32Array(count), tint = new Float32Array(count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    pos[i * 3] = random() * box; pos[i * 3 + 1] = random() * box; pos[i * 3 + 2] = random() * box;
    seed[i] = random();
    c.set(colours ? colours[Math.floor(random() * colours.length)] : '#ffffff');
    tint[i * 3] = c.r; tint[i * 3 + 1] = c.g; tint[i * 3 + 2] = c.b;
  }
  const g = own(new THREE.BufferGeometry());
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  g.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
  const points = new THREE.Points(g, own(new THREE.ShaderMaterial({
    uniforms: { clock, pixelRatio, box: { value: box } }, transparent: true, depthWrite: false, fog: false,
    vertexShader: `uniform float clock, pixelRatio, box; attribute float seed; attribute vec3 tint; varying float vSeed, vFade; varying vec3 vTint;
      void main() {
        vec3 p = position;
        ${vertexMotion}
        vec3 rel = mod(p - cameraPosition + box * .5, box) - box * .5;
        vec4 mv = viewMatrix * vec4(cameraPosition + rel, 1.);
        vSeed = seed; vTint = tint; vFade = 1. - smoothstep(box * .26, box * .5, length(rel));
        float size = mix(${sizes[0].toFixed(2)}, ${sizes[1].toFixed(2)}, seed);
        gl_PointSize = clamp(pixelRatio * size / max(1., -mv.z), 1., 46.);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying float vSeed, vFade; varying vec3 vTint;
      void main() { vec2 q = gl_PointCoord * 2. - 1.; float r = length(q); ${fragment} }`
  })));
  points.frustumCulled = false;
  points.renderOrder = 10;
  scene.add(points);
  return points;
}

/* 伴游／伴飛：跟著每台在異次元裡的車，放在車旁邊（offsets 是 [側邊, 高度, 前後] 公尺） */
export class Escorts {
  constructor(scene, geometry, material, perView, name, maxViews = 3) {
    this.perView = perView;
    this.mesh = new THREE.InstancedMesh(geometry, material, perView.length * maxViews);
    this.mesh.name = name;
    this.mesh.frustumCulled = false;
    this.max = maxViews;
    const c = new THREE.Color();
    for (let v = 0; v < maxViews; v++) perView.forEach((e, k) => this.mesh.setColorAt(v * perView.length + k, c.set(e.colour || '#ffffff')));
    this.hide();
    scene.add(this.mesh);
    this.m = new THREE.Matrix4(); this.a = {}; this.b = {}; this.pos = new THREE.Vector3(); this.dir = new THREE.Vector3(); this.side = new THREE.Vector3(); this.eye = new THREE.Vector3(); this.size = new THREE.Vector3();
  }
  hide() {
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.mesh.count; i++) this.mesh.setMatrixAt(i, zero);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  /* motion(e, seconds) → { side, up, ahead, pitch }：每一隻的擺動 */
  update(seconds, views, motion) {
    const { m, a, b, pos, dir, side, eye, size } = this;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let v = 0; v < this.max; v++) {
      const view = views[v], track = view?.riftTrack;
      this.perView.forEach((e, k) => {
        const i = v * this.perView.length + k;
        if (!track) { this.mesh.setMatrixAt(i, zero); return; }
        const o = motion(e, seconds, v);
        const d = view.motion.distance + o.ahead;
        track.sample(d - 1.5, a); track.sample(d + 1.5, b);
        dir.set(b.x - a.x, b.y - a.y, b.z - a.z).normalize();
        side.set(dir.z, 0, -dir.x).normalize();
        pos.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2).addScaledVector(side, o.side).addScaledVector(UP, o.up);
        dir.y += o.pitch || 0;
        dir.normalize();
        m.identity();
        m.lookAt(eye.copy(pos).add(dir), pos, UP);
        m.scale(size.setScalar(e.scale || 1));
        m.setPosition(pos);
        this.mesh.setMatrixAt(i, m);
      });
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

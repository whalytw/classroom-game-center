/* 開發者檢視工具共用 — 顯示骨骼
   skeletonView(THREE, root)：root 裡有綁骨架的模型就回傳 { count, names, group, show(開關), update() }，沒有骨架回傳 null。
   骨頭（粉紅）從父關節指向子關節，關節是黃色小球，永遠畫在模型前面；打開時模型變半透明。
   用法：把 group 加進場景，每一幀擺好動作後呼叫 update()。THREE 由呼叫的遊戲傳進來，別的遊戲也能直接用。 */
export function skeletonView(THREE, root, colours = { bone: '#ff4fa3', joint: '#ffe14d' }) {
  const bones = [], materials = new Map();
  root.traverse(o => {
    if (!o.isSkinnedMesh) return;
    for (const b of o.skeleton.bones) if (!bones.includes(b)) bones.push(b);
    for (const m of [o.material].flat()) if (!materials.has(m)) materials.set(m, null);
  });
  if (!bones.length) return null;
  const links = bones.filter(b => bones.includes(b.parent));
  const paint = colour => new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: .95, depthTest: false, depthWrite: false, fog: false, toneMapped: false });
  const stick = new THREE.OctahedronGeometry(1, 0); stick.scale(.5, .5, .5).translate(0, .5, 0);   // 兩頭尖、中間寬，長度 1
  const make = (g, colour, n, order) => { const m = new THREE.InstancedMesh(g, paint(colour), Math.max(1, n)); m.count = n; m.frustumCulled = false; m.renderOrder = order; return m; };
  const sticks = make(stick, colours.bone, links.length, 998), joints = make(new THREE.SphereGeometry(1, 12, 8), colours.joint, bones.length, 999);
  const group = new THREE.Group(); group.name = 'SkeletonView'; group.visible = false; group.add(sticks, joints);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), s = new THREE.Vector3(), q = new THREE.Quaternion(), m = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0), box = new THREE.Box3();
  return {
    count: bones.length, names: bones.map(x => x.name), group,
    show(on) {
      if (on === group.visible) return;
      group.visible = on;
      for (const [mat, old] of materials) {
        if (on) { materials.set(mat, [mat.transparent, mat.opacity, mat.depthWrite]); mat.transparent = true; mat.opacity = .38; mat.depthWrite = false; }
        else if (old) [mat.transparent, mat.opacity, mat.depthWrite] = old;
        mat.needsUpdate = true;
      }
    },
    update() {
      if (!group.visible) return;
      root.updateMatrixWorld(true); box.makeEmpty();
      for (const x of bones) box.expandByPoint(a.setFromMatrixPosition(x.matrixWorld));
      const r = Math.max(.01, box.getSize(s).length() * .011);
      bones.forEach((x, i) => joints.setMatrixAt(i, m.compose(a.setFromMatrixPosition(x.matrixWorld), q.identity(), s.setScalar(r))));
      links.forEach((x, i) => {
        a.setFromMatrixPosition(x.parent.matrixWorld); b.setFromMatrixPosition(x.matrixWorld); d.subVectors(b, a); const len = d.length() || 1e-6;
        sticks.setMatrixAt(i, m.compose(a, q.setFromUnitVectors(up, d.divideScalar(len)), s.set(Math.min(len * .22, r * 2.4), len, Math.min(len * .22, r * 2.4))));
      });
      sticks.instanceMatrix.needsUpdate = joints.instanceMatrix.needsUpdate = true;
    }
  };
}

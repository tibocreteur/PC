// Import de vrais modèles 3D (.glb) : un fichier par pièce, gardé dans le navigateur (IndexedDB).
window.Models3D = (() => {
  const open = () => new Promise((ok, ko) => {
    const r = indexedDB.open("setup-3d", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("m");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
  const run = async (mode, fn) => {
    const db = await open();
    return new Promise((ok, ko) => {
      const t = db.transaction("m", mode), req = fn(t.objectStore("m"));
      t.oncomplete = () => ok(req.result);
      t.onerror = () => ko(t.error);
    });
  };
  const get = (k) => run("readonly", (s) => s.get(k));
  const put = (k, v) => run("readwrite", (s) => s.put(v, k));
  const del = (k) => run("readwrite", (s) => s.delete(k));

  // Remplace la pièce schématique par le modèle, à la même place et à la même taille.
  async function apply(THREE, key, group, loader) {
    const rec = await get(key);
    if (!rec) return false;
    const gltf = await loader.parseAsync(rec.buf.slice(0), "");
    const target = new THREE.Box3();
    group.updateMatrixWorld(true);
    target.setFromObject(group);
    target.translate(group.position.clone().negate());
    const tSize = target.getSize(new THREE.Vector3()), tCenter = target.getCenter(new THREE.Vector3());

    const obj = gltf.scene;
    obj.rotation.set((rec.rx || 0) * Math.PI / 2, (rec.ry || 0) * Math.PI / 2, 0);
    const holder = new THREE.Group();
    holder.add(obj);
    let box = new THREE.Box3().setFromObject(holder);
    const size = box.getSize(new THREE.Vector3());
    holder.scale.setScalar(Math.max(tSize.x, tSize.y, tSize.z) / Math.max(size.x, size.y, size.z));
    box = new THREE.Box3().setFromObject(holder);
    holder.position.copy(tCenter).sub(box.getCenter(new THREE.Vector3()));
    group.clear();
    group.add(holder);
    return true;
  }

  return { get, put, del, apply };
})();

// Modèles 3D construits en code, aux proportions réelles approximatives (1 unité = 1 cm).
window.buildPC = function (THREE, which) {
  const isNew = which === "new";
  const M = (color, metal = 0.6, rough = 0.45, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, ...extra });
  const glow = (color, i = 1.6) => M(color, 0, 1, { emissive: color, emissiveIntensity: i });
  const RED = 0xd71921, ACC = isNew ? 0xffffff : RED;

  function box(g, w, h, d, mat, x = 0, y = 0, z = 0, edges = true) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (edges) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo),
      new THREE.LineBasicMaterial({ color: 0x8a8a8a, transparent: true, opacity: 0.35 })));
    g.add(m);
    return m;
  }
  function cyl(g, r, h, mat, x, y, z, axis = "z", seg = 40) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);
    if (axis === "z") m.rotation.x = Math.PI / 2;
    if (axis === "x") m.rotation.z = Math.PI / 2;
    m.position.set(x, y, z);
    g.add(m);
    return m;
  }
  function text(g, str, w, x, y, z, rot = [0, 0, 0], color = "#ffffff") {
    const c = document.createElement("canvas");
    c.width = 1024; c.height = 128;
    const t = c.getContext("2d");
    t.font = "700 72px 'Space Mono', monospace";
    t.fillStyle = color; t.textAlign = "center"; t.textBaseline = "middle";
    t.fillText(str, 512, 64, 1000);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 8),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    m.position.set(x, y, z); m.rotation.set(...rot);
    g.add(m);
    return m;
  }

  const spinners = [];
  // Ventilateur dans le plan XY, axe Z
  function fan(r, ringColor, white = false) {
    const body = white ? 0xeceef1 : 0x151515, blade = white ? 0xdfe3ea : 0x3a3a3c;
    const f = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.22, 10, 56), M(body, 0.3, 0.6));
    const led = new THREE.Mesh(new THREE.TorusGeometry(r * 0.93, 0.08, 8, 56), glow(ringColor, 1.2));
    const rotor = new THREE.Group();
    cyl(rotor, r * 0.3, 0.8, M(white ? 0xf4f5f7 : 0x222222), 0, 0, 0);
    for (let i = 0; i < 9; i++) {
      const s = new THREE.Shape();
      s.moveTo(r * 0.25, 0);
      s.quadraticCurveTo(r * 0.65, r * 0.34, r * 0.87, r * 0.3);
      s.lineTo(r * 0.89, r * 0.02);
      s.quadraticCurveTo(r * 0.6, -r * 0.03, r * 0.25, -r * 0.12);
      const b = new THREE.Mesh(new THREE.ShapeGeometry(s), M(blade, 0.3, 0.45, { side: THREE.DoubleSide, transparent: white, opacity: white ? 0.75 : 1 }));
      const p = new THREE.Group(); p.add(b); b.rotation.x = 0.4; p.rotation.z = (i / 9) * Math.PI * 2;
      rotor.add(p);
    }
    f.add(ring, led, rotor);
    if (white) for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) box(f, r * 0.34, r * 0.34, 1.2, M(0xeceef1, 0.2, 0.5), a * r * 0.86, b * r * 0.86, 0, false);
    spinners.push(rotor);
    return f;
  }

  const root = new THREE.Group();
  const parts = {};
  const part = (id, ex) => {
    const g = new THREE.Group();
    g.userData = { id, explode: new THREE.Vector3(...ex) };
    parts[id] = g; root.add(g);
    return g;
  };

  // ---------- Boîtier ----------
  const cs = part("case", [0, 0, 0]);
  const W = 48, H = 50, D = 23;
  const frame = M(isNew ? 0xe6e7ea : 0x121214, isNew ? 0.3 : 0.8, 0.4);
  for (const y of [-H / 2, H / 2]) for (const z of [-D / 2, D / 2]) box(cs, W, 0.7, 0.7, frame, 0, y, z);
  for (const x of [-W / 2, W / 2]) for (const z of [-D / 2, D / 2]) box(cs, 0.7, H, 0.7, frame, x, 0, z);
  for (const x of [-W / 2, W / 2]) for (const y of [-H / 2, H / 2]) box(cs, 0.7, 0.7, D, frame, x, y, 0);
  box(cs, W, H, 0.3, M(isNew ? 0xbfc1c5 : 0x0c0c0e, 0.4, 0.6), 0, 0, -D / 2);              // plateau arrière
  box(cs, W, 0.4, D, M(isNew ? 0xd9dadd : 0x101012, 0.4, 0.6), 0, -H / 2, 0);              // fond
  for (const x of [-19, 19]) for (const z of [-8, 8]) box(cs, 4, 1.4, 3, frame, x, -H / 2 - 0.9, z);
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xaabbcc, transparent: true, opacity: 0.09, roughness: 0.05, metalness: 0, side: THREE.DoubleSide, depthWrite: false });
  const glass = new THREE.Group(); cs.add(glass);
  box(glass, W - 1, H - 1, 0.2, glassMat, 0, 0, D / 2);
  if (isNew) box(glass, 0.2, H - 1, D - 1, glassMat, W / 2, 0, 0);
  else {
    box(cs, 0.4, H - 1, D - 1, M(0x0e0e10, 0.5, 0.6, { transparent: true, opacity: 0.55 }), W / 2, 0, 0);
    // facade Vampiric 300R : panneau plein et colonne de pastilles RGB en biais
    box(cs, 0.3, H - 1, D - 1, M(0x0b0b0d, 0.5, 0.5), W / 2 + 0.2, 0, 0);
    [0xc8f03c, 0x6be86a, 0x36d9a8, 0x2fc4e0, 0x3a8cff, 0x6a6cff, 0x9b5cff, 0xc04cf0, 0xe0409c].forEach((c, i) => {
      const tile = box(cs, 0.15, 3.4, 4.2, glow(c, 0.9), W / 2 + 0.45, 18 - i * 4.4, -3, false);
      tile.rotation.x = -0.35;
    });
  }
  if (!isNew) { const f = fan(5.6, 0xb070ff); f.rotation.y = Math.PI / 2; f.position.set(-W / 2 + 1.4, 12, 0); cs.add(f); }
  text(cs, isNew ? "TUF GAMING" : "VAMPIRIC 300R", 16, 8, -H / 2 + 2.5, D / 2 + 0.15);

  if (isNew) {
    // double chambre : compartiment arriere, montant avant, grille de separation
    const white = M(0xe6e7ea, 0.3, 0.45);
    for (const y of [-H / 2, H / 2]) box(cs, W, 0.7, 0.7, white, 0, y, -D / 2 - 10);
    for (const x of [-W / 2, W / 2]) { box(cs, 0.7, H, 0.7, white, x, 0, -D / 2 - 10); for (const y of [-H / 2, H / 2]) box(cs, 0.7, 0.7, 10, white, x, y, -D / 2 - 5); }
    box(cs, W, H, 0.2, M(0xd0d2d6, 0.4, 0.6, { transparent: true, opacity: 0.35 }), 0, 0, -D / 2 - 10);
    box(cs, 3.2, H, 1.4, white, W / 2 - 1.6, 0, D / 2);
    for (let i = 0; i < 9; i++) box(cs, 0.5, 34, 0.2, M(0x9a9da3, 0.5, 0.5), 7 + i * 1.3, -3, -D / 2 + 0.3, false);
    for (const x of [-14, 14]) box(cs, 9, 1.4, 2.4, M(0x8e9197, 0.6, 0.5), x, H / 2 + 1, -D / 2 - 3);
  }

  // ---------- Carte mère ----------
  const mb = part("mobo", [0, 0, -1]);
  const BZ = -D / 2 + 1.5;
  box(mb, 24.4, 30.5, 0.4, M(isNew ? 0xc9cbd0 : 0x0d0f10, 0.3, 0.7), -8, 4, BZ);
  const sink = M(isNew ? 0xb8bcc2 : 0x2b2b30, 0.85, 0.32);
  box(mb, 3.6, 12, 3.2, sink, -18, 12, BZ + 1.8);                       // cache I/O
  box(mb, 9, 2.6, 2.2, sink, -11.5, 17.4, BZ + 1.3);                    // radiateur VRM
  for (let i = 0; i < 8; i++) box(mb, 0.25, 2.6, 0.7, frame, -15 + i, 17.4, BZ + 2.6, false);
  box(mb, 6, 6, 1.2, sink, -1.5, -7, BZ + 0.8);                         // chipset
  box(mb, 14, 2.6, 0.7, sink, -11, -8.5, BZ + 0.6);                     // cache M.2
  for (const y of [-1.2, -5.8]) box(mb, 14, 0.7, 1, M(0x55585c), -9.5, y, BZ + 0.7);
  for (let i = 0; i < 4; i++) box(mb, 0.55, 14, 0.8, M(0x1c1c20), -4 + i * 1.05, 9.5, BZ + 0.6);
  box(mb, 1.2, 4.5, 1, M(0x222226), 3.4, 8, BZ + 0.7);                  // 24 broches
  for (let i = 0; i < 46; i++) cyl(mb, 0.28, 0.7, M(0x9a9a9a, 0.9, 0.3), -19 + (i % 12) * 0.9, -2.5 - Math.floor(i / 12) * 1, BZ + 0.55, "z", 12);
  text(mb, isNew ? "MPG B850 EDGE TI WIFI" : "MAG Z590 TORPEDO", 14, -8.5, -10.6, BZ + 0.25);

  // ---------- CPU ----------
  const cpu = part("cpu", [-4, 2, 12]);
  const cx = -11, cy = 11;
  box(cpu, 4.6, 4.6, 0.3, M(0x1d5b3a, 0.3, 0.6), cx, cy, BZ + 0.4);
  box(cpu, 3.6, 3.6, 0.45, M(0xc9ccd1, 0.95, 0.25), cx, cy, BZ + 0.8);
  if (isNew) for (const [dx, dy] of [[-1.9, -1], [-1.9, 1], [1.9, -1], [1.9, 1], [-1, 1.9], [1, 1.9], [-1, -1.9], [1, -1.9]])
    box(cpu, 0.9, 0.9, 0.5, M(0xc9ccd1, 0.95, 0.25), cx + dx, cy + dy, BZ + 0.75, false);
  text(cpu, isNew ? "RYZEN 7 9800X3D" : "CORE i9-11900K", 3.5, cx, cy, BZ + 1.04, [0, 0, 0], "#111111");

  // ---------- Refroidissement ----------
  const co = part("cooler", [0, 9, 9]);
  cyl(co, 3.6, 2.8, M(0x141416, 0.7, 0.35), cx, cy, BZ + 2.6);
  if (isNew) {
    const c = document.createElement("canvas"); c.width = c.height = 256;
    const t = c.getContext("2d");
    t.fillStyle = "#000"; t.fillRect(0, 0, 256, 256);
    t.fillStyle = "#fff";
    for (let a = 0; a < 48; a++) { t.beginPath(); t.arc(128 + Math.cos(a / 48 * 6.283) * 108, 128 + Math.sin(a / 48 * 6.283) * 108, a % 4 ? 2 : 5, 0, 7); t.fill(); }
    t.textAlign = "center"; t.font = "700 52px 'Doto', monospace"; t.fillText("9800", 128, 122); t.fillStyle = "#d71921"; t.fillText("X3D", 128, 180);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    box(co, 7.2, 7.2, 1.1, M(0xeceef1, 0.4, 0.35), cx, cy, BZ + 4.1);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(6.3, 6.3), new THREE.MeshBasicMaterial({ map: tex }));
    s.position.set(cx, cy, BZ + 4.68); co.add(s);
  } else {
    const r = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.28, 8, 48), glow(0x6a3cff)); r.position.set(cx, cy, BZ + 4.05); co.add(r);
    text(co, "NZXT", 6, cx, cy, BZ + 4.05);
  }
  const radY = H / 2 - 2.4;
  box(co, 39.4, 2.7, 12, M(isNew ? 0xe4e5e8 : 0x111113, 0.6, 0.45), -1, radY, 1);
  for (let i = 0; i < 70; i++) box(co, 0.1, 2.2, 0.1, M(0x666666), -19.5 + i * 0.54, radY, 7.05, false);
  for (const x of [-13.5, -1, 11.5]) { const f = fan(5.6, isNew ? ACC : 0x222222, isNew); f.rotation.x = Math.PI / 2; f.position.set(x, radY - 2.6, 1); co.add(f); }
  for (const off of [-0.9, 0.9]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx + 2.6, cy + off, BZ + 3), new THREE.Vector3(2, cy + 4 + off, 1),
      new THREE.Vector3(14, 16 + off, 3 + off), new THREE.Vector3(18.6, radY, 3 + off)]);
    co.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.6, 12), M(isNew ? 0xd8d9dc : 0x0a0a0a, 0.2, 0.7)));
  }

  // ---------- RAM ----------
  const ram = part("ram", [9, 3, 9]);
  const slots = isNew ? [1, 3] : [0, 1, 2, 3];
  for (const i of slots) {
    const x = -4 + i * 1.05;
    box(ram, 0.7, 13.3, 3.4, M(isNew ? 0xe9e9ec : 0x18181b, 0.8, 0.35), x, 9.5, BZ + 2.4);
    box(ram, 0.72, 12.6, 0.6, glow(isNew ? 0xffffff : 0x333333, isNew ? 1.3 : 0.2), x, 9.5, BZ + 4.3, false);
    text(ram, isNew ? "G.SKILL DDR5" : "BALLISTIX DDR4", 9, x + 0.37, 9.5, BZ + 2.4, [Math.PI / 2, Math.PI / 2, 0]);
  }

  // ---------- Carte graphique ----------
  const gpu = part("gpu", [-2, -4, 17]);
  const gl = isNew ? 30.3 : 30.5, gz = BZ + 6.9, gx = -20 + gl / 2, gy = -1.2;
  box(gpu, gl, 3.9, 12, M(isNew ? 0x8f939b : 0x1b1c1f, 0.85, 0.32), gx, gy, gz);
  box(gpu, gl, 0.4, 12, M(isNew ? 0xb9bdc4 : 0x2a2b2e, 0.9, 0.3), gx, gy + 2.2, gz);   // backplate
  for (let i = 0; i < 40; i++) box(gpu, 0.14, 2.6, 0.2, M(0x9aa0a6, 0.9, 0.3), gx - gl / 2 + 2 + i * 0.66, gy, gz + 6.05, false);
  box(gpu, 0.3, 4.6, 12.6, M(0x8d9096, 0.95, 0.3), gx - gl / 2 - 0.3, gy, gz);         // équerre
  box(gpu, 9, 0.3, 1, M(0xc9a227, 0.9, 0.3), gx - 6, gy + 1, BZ + 0.6);                // connecteur PCIe
  for (const i of [-1, 0, 1]) { const f = fan(4.35, isNew ? 0x555555 : 0x333333); f.rotation.x = Math.PI / 2; f.position.set(gx + i * 9.6, gy - 2.1, gz); gpu.add(f); }
  box(gpu, 8, 0.15, 0.3, glow(ACC), gx + 6, gy + 1.2, gz + 6.1, false);
  text(gpu, isNew ? "SUPRIM  RTX 5080" : "RTX 3080 VENTUS", 17, gx - 3, gy - 0.2, gz + 6.2);
  text(gpu, isNew ? "RTX 5080" : "RTX 3080", 18, gx, gy + 2.42, gz, [-Math.PI / 2, 0, 0]);

  // ---------- SSD M.2 ----------
  function m2(id, y, label, ex) {
    const s = part(id, ex);
    box(s, 8, 2.2, 0.25, M(0x0a2a18, 0.3, 0.6), -11, y, BZ + 1.2);
    for (const x of [-13, -10, -8]) box(s, 1.8, 1.8, 0.25, M(0x101010, 0.4, 0.4), x, y, BZ + 1.4);
    box(s, 0.6, 1.8, 0.27, M(0xc9a227, 0.9, 0.3), -15.2, y, BZ + 1.2, false);
    text(s, label, 7.6, -11, y, BZ + 1.56);
  }
  m2("ssd", isNew ? 3.4 : -8.5, isNew ? "990 EVO PLUS 2TB" : "SAMSUNG 980 1TB", [-10, -4, 14]);
  if (isNew) m2("ssd2", -8.5, "990 EVO 1TB", [-12, -10, 12]);

  // ---------- HDD ----------
  if (!isNew) {
    const h = part("hdd", [12, -5, 16]);
    box(h, 14.7, 2.6, 10.2, M(0x84878c, 0.95, 0.35), 13, -20.5, -2);
    cyl(h, 4.4, 0.1, M(0xb5b8bd, 0.95, 0.2), 12, -19.15, -2, "y");
    box(h, 8, 0.05, 4, M(RED, 0.2, 0.6), 14, -19.08, -2, false);
    text(h, "WD RED PLUS 2TB", 9, 13, -20.5, 3.2);
  }

  // ---------- Alimentation ----------
  const psu = part("psu", isNew ? [0, 0, -18] : [-12, -8, 12]);
  const psuGroup = new THREE.Group(); psu.add(psuGroup);
  if (isNew) psuGroup.position.z = -D / 2 - 3;
  box(psuGroup, 16, 8.6, isNew ? 9 : 15, M(0x141416, 0.75, 0.45), -14, -20, -2);
  const pf = fan(3.8, 0x222222); pf.rotation.x = Math.PI / 2; pf.position.set(-14, -15.5, -2); psuGroup.add(pf);
  text(psuGroup, isNew ? "ALIM · À RENSEIGNER" : "850W 80+ GOLD", 13, -14, -20, isNew ? 2.6 : 5.6);

  if (isNew) {
    const fg = part("fans", [9, -3, 15]);
    const add = (x, y, z, rx, ry) => { const f = fan(5.6, 0xbfd8ff, true); f.rotation.set(rx, ry, 0); f.position.set(x, y, z); fg.add(f); };
    add(-W / 2 + 1.4, 11, 0, 0, Math.PI / 2);
    for (const y of [-14.5, -2, 10.5]) { add(W / 2 - 1.4, y, -1, 0, Math.PI / 2); add(13, y, -D / 2 + 1.4, 0, 0); }
    for (const x of [-13.5, -1, 11.5]) add(x, -H / 2 + 1, 1, Math.PI / 2, 0);
  }

  return { root, parts, glass, spinners };
};

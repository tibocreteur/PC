// PC (02) avec les vrais modèles 3D (models/*.js = les .glb en base64, pour marcher aussi en file://).
// Les modèles sont en mètres, vitre côté -X, avant côté +Z. Positions : repères de montage de case.glb.
window.PC3D = (() => {
  const NAMES = ["case", "motherboard", "graphics-card", "memory", "cooler-block", "cooler-radiator", "case-fan"];
  // Volumes repères contenus dans les fichiers (noms tels que GLTFLoader les nettoie)
  const HELPER = /BBOX|BOUNDING_BOX|^CASE_FAN_|^MOTHERBOARD$|^PSU$|^COOLER_MOUNT|^CPU_AM5|^DIMM_|^PCIE_X16|^CPU_BLOCK_(MOUNT|PORT)|^RADIATOR_(PORT|CASE_FAN)/i;
  // PC (01) : mêmes noms de fichiers, dans models/old/
  const OLD = ["case", "motherboard", "graphics-card", "memory", "cooler-block", "cooler-radiator", "cooler-fan", "case-fan"].map((n) => "old/" + n);
  let loader = null;
  const cache = {};

  async function getLoader(renderer) {
    if (loader) return loader;
    const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
    const { KTX2Loader } = await import("three/addons/loaders/KTX2Loader.js");
    const ktx2 = new KTX2Loader()
      .setTranscoderPath("https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/basis/")
      .detectSupport(renderer);
    return (loader = new GLTFLoader().setKTX2Loader(ktx2));
  }

  const script = (name) => new Promise((ok, ko) => {
    if (window.GLB?.[name]) return ok();
    const s = document.createElement("script");
    s.src = `models/${name}.js`;
    s.onload = ok;
    s.onerror = () => ko(new Error("Fichier manquant : " + s.src));
    document.head.appendChild(s);
  });

  async function read(name) {
    await script(name);
    const bin = atob(window.GLB[name]);
    const buf = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    delete window.GLB[name];
    const scene = (await loader.parseAsync(buf.buffer, "")).scene;
    const helpers = [];
    scene.traverse((o) => { if (HELPER.test(o.name)) helpers.push(o); });
    helpers.forEach((o) => o.removeFromParent());
    // gardés en mémoire : app.js ne doit pas les libérer en changeant de PC
    scene.traverse((o) => {
      if (o.geometry) o.geometry.userData.keep = true;
      for (const m of [].concat(o.material || []))
        for (const v of Object.values(m)) if (v?.isTexture) v.userData.keep = true;
    });
    return [name, scene];
  }

  // Vidéo de l'écran du watercooling (models/screen.js, en data: pour marcher aussi en file://), chargée une fois
  let video = null;
  function screenVideo(THREE) {
    return (video ??= new Promise((ok, ko) => {
      const s = document.createElement("script");
      s.src = "models/screen.js";
      s.onload = () => {
        const player = Object.assign(document.createElement("video"), { muted: true, loop: true, playsInline: true, src: window.SCREEN_VIDEO });
        delete window.SCREEN_VIDEO;
        const tex = new THREE.VideoTexture(player);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.userData.keep = true;
        player.addEventListener("loadedmetadata", () => {
          tex.dispose();                                   // nouvelle taille : texture recréée
          const r = player.videoWidth / player.videoHeight; // recadrée au carré, sans déformer
          tex.repeat.set(Math.min(1, 1 / r), Math.min(1, r));
          tex.offset.set((1 - tex.repeat.x) / 2, (1 - tex.repeat.y) / 2);
        });
        ok({ player, tex });
      };
      s.onerror = () => { video = null; ko(new Error("Fichier manquant : models/screen.js")); };
      document.head.appendChild(s);
    }));
  }

  // Étiquette des SSD M.2, dessinée ici (modèle et capacité de chacun)
  function ssdLabel(THREE, model, size) {
    const c = document.createElement("canvas"); c.width = 1024; c.height = 282;
    const x = c.getContext("2d"), fill = (color, ...r) => { x.fillStyle = color; x.fillRect(...r); };
    fill("#0d1512", 0, 0, 1024, 282);                                        // circuit imprimé
    for (let i = 0; i < 22; i++) if (i !== 5) fill("#d6ab52", 0, 16 + i * 11.4, 46, 7);   // contacts dorés, avec l'encoche
    x.strokeStyle = "#d6ab52"; x.lineWidth = 9;
    x.beginPath(); x.arc(1024, 141, 30, 0, Math.PI * 2); x.stroke();         // encoche de la vis
    fill("#17181b", 78, 14, 896, 254);                                       // étiquette
    x.fillStyle = "#fff"; x.textBaseline = "alphabetic";
    x.font = "700 58px Arial, sans-serif"; x.fillText("SAMSUNG", 112, 82);
    x.font = "400 76px Arial, sans-serif"; x.fillText(model, 112, 176);
    x.font = "400 34px Arial, sans-serif"; x.fillStyle = "#b9bdc4"; x.fillText("NVMe M.2 SSD", 112, 236);
    x.textAlign = "right"; x.fillStyle = "#fff"; x.font = "700 92px Arial, sans-serif"; x.fillText(size, 938, 112);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData.keep = true;
    return t;
  }
  // Photo du SSD (models/ssd.js, en data: comme la vidéo) ; sans elle, l'étiquette dessinée
  let photo = null;
  const ssdPhoto = (THREE) => (photo ??= new Promise((ok) => {
    const s = document.createElement("script");
    s.src = "models/ssd.js";
    s.onload = () => new THREE.TextureLoader().load(window.SSD_PHOTO, (t) => {
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData.keep = true; ok(t);
    }, undefined, () => ok(null));
    s.onerror = () => ok(null);
    document.head.appendChild(s);
  }));
  // Carte M.2 : une plaque fine découpée au contour de la vraie (encoche de la vis, détrompeur), la photo dessus
  function labelSSD(THREE, stick, map) {
    const W = 0.08, H = 0.022, T = 0.0009;
    const outline = window.SSD_OUTLINE ?? [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
    const shape = new THREE.Shape(outline.map(([u, v]) => new THREE.Vector2(u * W, v * H)));
    stick.geometry.dispose();
    stick.geometry = new THREE.ExtrudeGeometry(shape, { depth: T, bevelEnabled: false }).translate(0, 0, -T / 2).rotateY(-Math.PI / 2);
    const face = new THREE.ShapeGeometry(shape), p = face.attributes.position, uv = face.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W + 0.5, p.getY(i) / H + 0.5);
    const label = new THREE.Mesh(face, new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false }));
    label.position.x = -T / 2 - 0.00003;
    label.rotation.y = -Math.PI / 2;
    stick.add(label);
  }

  // La texture du processeur dit « 7800X3D » : on recouvre la ligne avec le métal voisin et on réécrit 9800X3D
  const relabelled = new Map();
  function relabelCPU(THREE, renderer, map) {
    if (relabelled.has(map.source)) return relabelled.get(map.source);
    const W = map.image.width, H = map.image.height;
    // texture compressée (KTX2) : on la dessine une fois pour récupérer ses pixels
    const target = new THREE.WebGLRenderTarget(W, H, { colorSpace: THREE.SRGBColorSpace });
    const raw = map.clone(); raw.offset.set(0, 0); raw.repeat.set(1, 1); raw.updateMatrix();
    const scene = new THREE.Scene();
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: raw, toneMapped: false }));
    scene.add(quad);
    renderer.setRenderTarget(target);
    renderer.render(scene, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1));
    const px = new Uint8Array(W * H * 4);
    renderer.readRenderTargetPixels(target, 0, 0, W, H, px);
    renderer.setRenderTarget(null);
    target.dispose(); quad.geometry.dispose(); quad.material.dispose();

    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d");
    x.putImageData(new ImageData(new Uint8ClampedArray(px.buffer), W, H), 0, 0);
    const u = W / 512, v = H / 256;                       // zone repérée sur la texture 512 × 256
    x.drawImage(c, 61 * u, 106 * v, 134 * u, 14 * v, 61 * u, 119.5 * v, 134 * u, 14 * v);
    x.translate(127.5 * u, 126.5 * v); x.scale(u, -v);    // le texte est à l'envers dans la texture
    x.font = "700 12px Arial, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
    x.fillStyle = "#37332a";
    x.fillText("AMD Ryzen 7 9800X3D", 0, 0, 128);

    const tex = new THREE.CanvasTexture(c);
    Object.assign(tex, { flipY: false, colorSpace: map.colorSpace, wrapS: map.wrapS, wrapT: map.wrapT, channel: map.channel, anisotropy: 8 });
    tex.offset.copy(map.offset); tex.repeat.copy(map.repeat);
    tex.userData.keep = true;
    relabelled.set(map.source, tex);
    return tex;
  }

  // Afficheur de la carte mère : température du processeur.
  // Valeur SIMULÉE (autour de 52 °C) : une page web ne peut pas lire les capteurs du PC.
  let display = null;
  function tempDisplay(THREE) {
    if (display) return display;
    const c = document.createElement("canvas"); c.width = 128; c.height = 80;
    const x = c.getContext("2d");
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.userData.keep = true;
    // segments a b c d e f g allumés pour chaque chiffre
    const DIGITS = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abcdfg"];
    const SEG = { a: [6, 0, 26, 7], b: [31, 5, 7, 24], c: [31, 33, 7, 24], d: [6, 55, 26, 7], e: [0, 33, 7, 24], f: [0, 5, 7, 24], g: [6, 27, 26, 7] };
    let temp = 52;
    const draw = () => {
      x.fillStyle = "#07080a"; x.fillRect(0, 0, 128, 80);
      String(temp).padStart(2, "0").split("").forEach((n, i) => {
        for (const [k, [sx, sy, w, h]] of Object.entries(SEG)) {
          x.fillStyle = DIGITS[n].includes(k) ? "#f4f8ff" : "#15181d";
          x.fillRect(18 + i * 52 + sx, 9 + sy, w, h);
        }
      });
      tex.needsUpdate = true;
    };
    draw();
    setInterval(() => {
      // petite dérive réaliste, qui revient vers 52
      temp += Math.round((Math.random() - 0.5) * 2 + (52 - temp) * 0.25);
      temp = Math.min(58, Math.max(46, temp));
      draw();
    }, 1500);
    return (display = tex);
  }

  // Écran du NZXT Kraken X73 : miroir infini (l'anneau se répète en profondeur, décalé selon l'angle de vue) et logo
  function infinityMirror(THREE, radius) {
    const color = new THREE.Color(0xff0018);
    const mirror = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: color } },
      clipping: true,
      vertexShader: `
        varying vec2 vP; varying vec3 vView;
        #include <clipping_planes_pars_vertex>
        void main() {
          vP = position.xy / ${radius.toFixed(5)};
          vView = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz - position;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <clipping_planes_vertex>
        }`,
      fragmentShader: `
        uniform vec3 uColor;
        varying vec2 vP; varying vec3 vView;
        #include <clipping_planes_pars_fragment>
        void main() {
          #include <clipping_planes_fragment>
          vec3 v = normalize(vView);
          vec2 slide = v.xy / max(v.z, 0.35);
          float light = 0.0, fade = 1.0, ring = 0.86;
          for (int i = 0; i < 9; i++) {
            float d = abs(length(vP + slide * float(i) * 0.055) - ring);
            float w = i == 0 ? 0.055 : 0.016;
            light += (smoothstep(w, w * 0.4, d) + 0.22 * exp(-d * 22.0)) * fade;
            fade *= 0.7; ring *= 0.905;
          }
          gl_FragColor = vec4(vec3(0.004) + uColor * light * step(length(vP), 1.0), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    mirror.userData.rgb = 4;

    const c = document.createElement("canvas"); c.width = c.height = 512;
    const x = c.getContext("2d");
    x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle";
    x.font = "italic 900 108px 'Arial Black', Arial, sans-serif";
    x.fillText("NZXT", 250, 262, 250);
    const logo = new THREE.CanvasTexture(c);
    logo.colorSpace = THREE.SRGBColorSpace;

    const group = new THREE.Group();
    group.add(new THREE.Mesh(new THREE.CircleGeometry(radius, 96), mirror));
    const badge = new THREE.Mesh(new THREE.CircleGeometry(radius, 96),
      new THREE.MeshBasicMaterial({ map: logo, transparent: true, depthWrite: false }));
    badge.position.z = 0.0004;
    group.add(badge);
    return group;
  }

  async function build(THREE, renderer, which = "new") {
    await getLoader(renderer);
    let count = 0;
    const names = which === "old" ? OLD : NAMES;
    cache[which] ??= Promise.all(names.map((n) => read(n).then((r) => (window.PC3D.onProgress?.(++count, names.length), r)))).then(Object.fromEntries).catch((e) => { delete cache[which]; throw e; });
    const src = await cache[which];

    const root = new THREE.Group(), parts = {}, holders = {}, spinners = [];
    const part = (id, ex) => {
      const g = new THREE.Group();
      g.userData = { id, explode: new THREE.Vector3(...ex) };
      const h = new THREE.Group();            // repère du boîtier : mètres → cm, vitre face caméra
      h.scale.setScalar(100);
      h.rotation.y = Math.PI / 2;
      g.add(h); parts[id] = g; root.add(g);
      return (holders[id] = h);
    };
    const HALF = Math.PI / 2;
    // RGB : les zones RGB_* des modèles deviennent des LED bleues
    const BLUE = 0x1b00ff;   // le bleu du bas de la vidéo de l'écran
    const led = new THREE.MeshBasicMaterial({ color: BLUE, toneMapped: false });
    led.color.multiplyScalar(8);   // au-dessus de 1 : déclenche le halo en mode Ambiance
    const halo = new THREE.MeshBasicMaterial({ color: BLUE, toneMapped: false, transparent: true, opacity: 0.55, depthWrite: false });
    halo.color.multiplyScalar(5);
    led.userData.rgb = 8;          // facteur de luminosité, relu par le réglage RGB du site
    halo.userData.rgb = 5;
    // Ventilateurs : un cylindre lumineux autour de la base du moyeu
    const hubGeo = new THREE.CylinderGeometry(0.0197, 0.0197, 0.0042, 96, 1, true);
    const hubMat = new THREE.MeshBasicMaterial({ color: BLUE, toneMapped: false, side: THREE.DoubleSide });
    // lueur : vive au pied, qui s'efface vers le haut du moyeu
    const fade = document.createElement("canvas"); fade.width = 4; fade.height = 64;
    const f2 = fade.getContext("2d"), grad = f2.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0, "#000"); grad.addColorStop(0.75, "#fff"); grad.addColorStop(1, "#fff");
    f2.fillStyle = grad; f2.fillRect(0, 0, 4, 64);
    Object.assign(hubMat, { alphaMap: new THREE.CanvasTexture(fade), transparent: true, depthWrite: false });
    hubMat.color.multiplyScalar(9);
    hubMat.userData.rgb = 9;
    const oldRing = new THREE.TorusGeometry(0.054, 0.0018, 8, 72);
    const light = (o) => o.traverse((c) => {
      if (!/^RGB_/.test(c.name)) return;
      const m = /CIRCLE|EMISSIVE_02/.test(c.name) ? halo : led;
      c.traverse((x) => { if (x.isMesh) x.material = m; });
    });
    const put = (holder, name, pos, rot = [0, 0, 0]) => {
      const o = src[name].clone(true);
      o.position.set(...pos);
      o.rotation.set(...rot);
      holder.add(o);
      light(o);
      if (name === "case-fan") {
        o.getObjectByName("RGB_CIRCLE_AREA")?.removeFromParent();
        const ring = new THREE.Mesh(hubGeo, hubMat);
        ring.rotation.x = HALF;
        ring.position.z = 0.001;    // au pied du moyeu (rayon 19,5 mm)
        o.add(ring);
      }
      if (name === "old/case-fan") {          // sa zone RGB est un disque plein : remplacée par un anneau
        const zone = [];
        o.traverse((c) => { if (/^RGB_/.test(c.name)) zone.push(c); });
        zone.forEach((c) => c.removeFromParent());
        const ring = new THREE.Mesh(oldRing, led);
        ring.position.z = 0.012;
        o.add(ring);
      }
      o.traverse((c) => { if (/^SPINNING_FAN/.test(c.name)) spinners.push(c); });
      return o;
    };
    const mat = (color, metalness = 0.6, roughness = 0.45, extra = {}) =>
      new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
    const box = (holder, size, pos, material) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
      m.position.set(...pos);
      holder.add(m);
      return m;
    };

    // lumière du RGB dans le boîtier : [x, y, z, puissance] en cm, repère de la vue
    const lamps = (list) => list.map(([x, y, z, power]) => {
      const l = new THREE.PointLight(BLUE, power, 40, 2);
      l.position.set(x, y, z);
      l.userData.power = power;
      root.add(l);
      return l;
    });
    // Vitres sans aucun reflet des lumières
    const noGlare = (cs) => {
      const clear = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.06, depthWrite: false });
      cs.traverse((o) => {
        const m = o.material;
        if (!o.isMesh || !m.transparent) return;
        if (/WINDOW/.test(m.name)) o.material = clear;
        else { o.material = m.clone(); Object.assign(o.material, { metalness: 0, roughness: 1, metalnessMap: null, roughnessMap: null, envMapIntensity: 0 }); }
      });
      return cs.getObjectByName("SIDE_PANEL_WINDOW") || new THREE.Group();
    };
    if (which === "old") return buildOld();

    // PC (01) : placé avec les repères de son boîtier (MSI Vampiric 300R)
    function buildOld() {
      const cs = put(part("case", [0, 0, 0]), "old/case", [0, 0, 0]);
      const glass = noGlare(cs);
      const MB = [0.0518, 0.0414, -0.104];
      const at = (x, y, z) => [MB[0] + x, MB[1] + y, MB[2] + z];
      put(part("mobo", [0, 0, -1]), "old/motherboard", MB);

      // pas de processeur dans le fichier : une puce simple au centre du socket
      const cpu = part("cpu", [-4, 2, 12]);
      box(cpu, [0.003, 0.0375, 0.0375], at(0.015, 0.06, 0.0056), mat(0xb9bcc2, 0.9, 0.35));

      const ram = part("ram", [9, 3, 9]);                                    // 4 barrettes
      for (const z of [0.0644, 0.0732, 0.082, 0.0908]) put(ram, "old/memory", at(0.0034, 0.0687, z));

      put(part("gpu", [-2, -4, 17]), "old/graphics-card", at(-0.043, -0.0615, 0.0303));

      // NZXT Kraken X73 : bloc, radiateur en haut, 3 ventilateurs, 2 tuyaux noirs
      const co = part("cooler", [0, 9, 9]);
      const BLOCK = at(-0.0117, 0.06, 0.0056);
      put(co, "old/cooler-block", BLOCK).getObjectByName("manhinh")?.removeFromParent();
      const cap = infinityMirror(THREE, 0.0325);
      cap.position.set(BLOCK[0] - 0.0242, BLOCK[1], BLOCK[2]);
      cap.rotation.y = -HALF;
      co.add(cap);
      const RAD = [-0.0089, 0.23, -0.012];
      put(co, "old/cooler-radiator", RAD).setRotationFromMatrix(new THREE.Matrix4().makeBasis(
        new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)));
      for (const k of [-1, 0, 1]) put(co, "old/cooler-fan", [RAD[0], RAD[1] - 0.027, RAD[2] - 0.0061 + k * 0.12], [HALF, 0, 0]);
      const v = (x, y, z) => new THREE.Vector3(x, y, z);
      const tube = mat(0x17181b, 0.2, 0.6);
      for (const side of [-1, 1]) {
        const a = v(BLOCK[0] - 0.0088, BLOCK[1] - 0.0421, BLOCK[2] + side * 0.0085);
        const b = v(RAD[0] + side * 0.028, RAD[1] - 0.031, RAD[2] + 0.187);
        const curve = new THREE.CubicBezierCurve3(a, v(a.x - 0.02, a.y - 0.07, a.z + 0.07), v(b.x - 0.04, b.y - 0.12, b.z), b);
        co.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.0065, 14), tube));
      }

      // Ventilateurs offerts avec le boîtier : 3 devant, 1 derrière
      const front = holders.case;
      for (const k of [-1, 0, 1]) put(front, "old/case-fan", [0, 0.0163 + k * 0.12, 0.216]);
      put(front, "old/case-fan", [-0.0333, 0.124, -0.2253]);

      // SSD, disque dur et alimentation : volumes simples
      labelSSD(THREE, box(part("ssd", [-10, -4, 14]), [0.004, 0.022, 0.08], at(-0.0, -0.004, -0.02), mat(0x1c1d21, 0.5, 0.4)), ssdLabel(THREE, "980", "1 TB"));
      box(part("hdd", [-14, -8, 10]), [0.1, 0.026, 0.147], [0, -0.19, 0.09], mat(0x2a2c31, 0.8, 0.4));
      box(part("psu", [0, 0, -18]), [0.15, 0.086, 0.16], [0.001, -0.1701, -0.145], mat(0x141416, 0.75, 0.45));

      const lights = lamps([[-10, 17, 6, 650], [2, 17, 6, 650], [14, 17, 6, 650], [18, 12, 3, 500], [18, 0, 3, 500], [18, -12, 3, 500], [-18, 12, 4, 650], [-2, 0, 10, 450], [-4, -12, 8, 450]]);
      return { root, parts, glass, spinners, lights };
    }

    // Boîtier
    const cs = put(part("case", [0, 0, 0]), "case", [0, 0, 0]);
    const glass = noGlare(cs);

    // Carte mère, et le processeur qui est un objet du même fichier
    const MB = [0.0333, 0.0054, -0.0995];
    const mobo = put(part("mobo", [0, 0, -1]), "motherboard", MB);
    const chip = mobo.getObjectByName("CPU");
    const temp = new THREE.Mesh(new THREE.PlaneGeometry(0.0156, 0.0099),
      new THREE.MeshBasicMaterial({ map: tempDisplay(THREE), toneMapped: false }));
    temp.position.set(-0.0067, 0.0874, 0.1124);      // posé sur l'afficheur du modèle
    temp.rotation.y = -Math.PI / 2;
    mobo.add(temp);
    const cpu = part("cpu", [-4, 2, 12]);
    if (chip) {
      mobo.updateMatrixWorld(true);
      const wrap = new THREE.Group();
      wrap.position.set(...MB);
      chip.removeFromParent();
      wrap.add(chip);
      cpu.add(wrap);
      chip.traverse((o) => {
        if (!o.isMesh || !o.material.map) return;
        const map = relabelCPU(THREE, renderer, o.material.map);
        o.material = o.material.clone();
        o.material.map = map;
      });
    }

    // Mémoire : slots A2 et B2
    const ram = part("ram", [9, 3, 9]);
    for (const z of [0.0751, 0.0935]) put(ram, "memory", [MB[0] - 0.019, MB[1] + 0.0704, MB[2] + z]);

    // Carte graphique : connecteur dans le premier slot PCIe x16
    put(part("gpu", [-2, -4, 17]), "graphics-card",
      [MB[0] - 0.0072 - 0.0642, MB[1] - 0.0326 - 0.0335, MB[2] - 0.0341 + 0.0866]);

    // Watercooling : bloc, radiateur en haut, 3 ventilateurs dessous, 2 tuyaux
    const co = part("cooler", [0, 9, 9]);
    const BLOCK = [MB[0] - 0.0056 - 0.0321, MB[1] + 0.0626 - 0.006, MB[2] + 0.0083];
    const block = put(co, "cooler-block", BLOCK);
    block.getObjectByName("SCREEN_DISPLAY_01")?.removeFromParent();      // son image violette dépassait
    let white = null;                                                    // le blanc exact du boîtier
    cs.traverse((o) => { if (o.material?.name === "Material.001") white = o.material; });
    white ??= mat(0xffffff, 0, 0.57);
    block.traverse((o) => { if (o.isMesh) o.material = white; });        // bloc et contour de la face avant
    // écran : allumé seulement quand le watercooling est affiché seul
    const lcd = await screenVideo(THREE).catch(() => null);
    if (lcd) {
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.0604, 0.0604), new THREE.MeshBasicMaterial({ map: lcd.tex, toneMapped: false }));
      screen.position.set(BLOCK[0] - 0.0312, BLOCK[1], BLOCK[2]);
      screen.rotation.y = -HALF;
      screen.visible = false;
      co.add(screen);
      parts.cooler.userData.screen = (on) => {
        screen.visible = on;
        if (on) lcd.player.play().catch(() => addEventListener("pointerdown", () => lcd.player.play(), { once: true }));
        else lcd.player.pause();
      };
    }

    const RAD = [-0.0468, 0.217, -0.0037];
    const rad = put(co, "cooler-radiator", RAD);
    // long côté vers l'avant (+Z), face des ventilateurs vers le bas
    rad.setRotationFromMatrix(new THREE.Matrix4().makeBasis(
      new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)));
    for (const k of [-1, 0, 1]) put(co, "case-fan", [RAD[0], RAD[1] - 0.0245, RAD[2] + k * 0.12 - 0.0114], [HALF, 0, 0]);

    const v = (x, y, z) => new THREE.Vector3(x, y, z);
    for (const [port, end] of [[-0.016, [-0.04, 0.186]], [0.016, [-0.012, 0.174]]]) {
      const a = v(BLOCK[0] - 0.0142, BLOCK[1] + 0.052, BLOCK[2] + port);
      const b = v(RAD[0] - end[0], RAD[1] - 0.023, RAD[2] + end[1]);
      const curve = new THREE.CubicBezierCurve3(a, v(a.x - 0.01, a.y + 0.09, a.z + 0.05), v(b.x - 0.02, b.y - 0.11, b.z - 0.01), b);
      co.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.0065, 14), white));
    }

    // Les 10 be quiet! : 3 sur le radiateur (ci-dessus), 1 à l'arrière, 3 sur le côté, 3 en bas
    const fans = part("fans", [9, -3, 15]);
    put(fans, "case-fan", [-0.0743, 0.091, -0.2213]);                                             // arrière
    for (const k of [-1, 0, 1]) {
      put(fans, "case-fan", [0.0734, 0.0025 + k * 0.12, 0.1175], [0, -HALF, 0]);                   // côté
      put(fans, "case-fan", [-0.0518, -0.193, -0.0048 + k * 0.12], [-HALF, 0, 0]);                // bas
    }

    // Pas de modèle pour les SSD et l'alimentation : volumes simples
    const ssd = (id, ex, y) => box(part(id, ex), [0.004, 0.022, 0.08], [MB[0] - 0.026, MB[1] + y, MB[2] - 0.02], mat(0x1c1d21, 0.5, 0.4));
    const stick = await ssdPhoto(THREE);
    labelSSD(THREE, ssd("ssd", [-10, -4, 14], -0.004), stick ?? ssdLabel(THREE, "990 EVO Plus", "2 TB"));
    labelSSD(THREE, ssd("ssd2", [-12, -10, 12], -0.075), stick ?? ssdLabel(THREE, "990 EVO", "1 TB"));
    box(part("psu", [0, 0, -18]), [0.086, 0.15, 0.16], [0.0907, -0.0749, -0.126], mat(0x141416, 0.75, 0.45));

    // lumière du RGB dans le boîtier : [x, y, z, puissance] en cm, repère de la vue
    const lights = lamps([
      [-12, 17, 6, 420], [2, 17, 6, 420], [14, 17, 6, 420],      // ventilos du radiateur
      [-12, -16, 6, 380], [2, -16, 6, 380], [14, -16, 6, 380],   // ventilos du bas
      [-18, 9, 5, 420],                                          // ventilo arrière
      [14, 4, 2, 450],                                           // colonne de droite
      [-2, 3, 10, 200]                                           // remplissage
    ]);

    return { root, parts, glass, spinners, lights };
  }

  return { build, getLoader };
})();

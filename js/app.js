(() => {
  const $ = (s) => document.querySelector(s);
  // Mise en page étroite : téléphone, ou tablette tenue debout (même règle que dans style.css)
  const NARROW = matchMedia("(max-width:860px), (max-width:1100px) and (orientation:portrait)");
  const eur = (n) => n == null ? "—" : Math.round(n).toLocaleString("fr-FR") + " €";
  let pc = "new", selected = null;
  const KIND = { modele: "annonces du modèle", categorie: "moyenne de catégorie", releve: "relevé web", estimation: "estimation" };
  const MARK = { modele: "●", releve: "●", categorie: "◐", estimation: "○" };
  let view = null; // moteur 3D, reste null s'il ne charge pas

  const last = (key) => {
    const h = window.PRICES.items[key]?.history || [];
    const e = h[h.length - 1];
    return e ? { date: e.d, neuf: e.n, occ: e.o, kind: e.k } : null;
  };
  const totals = (which) => {
    let occ = 0, paid = 0, neuf = 0, missing = 0, bought = 0, now = 0;
    for (const p of PCS[which].parts) {
      const l = last(which + "." + p.id);
      if (l?.occ != null) occ += l.occ; else missing++;
      if (l?.neuf != null) neuf += l.neuf;
      paid += p.paid || 0;
      if (p.paid && l?.occ != null) { bought += p.paid; now += l.occ; }
    }
    return { occ, paid, neuf, missing, gap: Math.round(now - bought), bought };
  };
  const signed = (n) => (n > 0 ? "+" : "−") + eur(Math.abs(n));
  const trend = (n) => `<span class="${n > 0 ? "up" : "down"}">${signed(n)}</span>`;
  const links = (p) => {
    const q = encodeURIComponent(p.name);
    return `<span class="links"><a target="_blank" rel="noopener" href="https://www.leboncoin.fr/recherche?text=${q}">leboncoin</a>` +
      `<a target="_blank" rel="noopener" href="https://www.ebay.fr/sch/i.html?_nkw=${q}&LH_Sold=1&LH_Complete=1">ebay vendus</a>` +
      `<a target="_blank" rel="noopener" href="https://ledenicheur.fr/search?search=${q}">neuf</a></span>`;
  };
  function spark(key) {
    const h = (window.PRICES.items[key]?.history || []).filter((r) => r.o != null);
    if (!h.length) return "—";
    if (h.length === 1) return `<span class="eyebrow">1er relevé</span>`;
    const v = h.map((r) => r.o), min = Math.min(...v), span = Math.max(...v) - min || 1;
    const pts = v.map((x, i) => `${(i / (v.length - 1)) * 80},${22 - ((x - min) / span) * 20}`).join(" ");
    const diff = v[v.length - 1] - v[0];
    return `<svg width="82" height="24"><polyline points="${pts}" fill="none" stroke="var(--red)" stroke-width="1.5"/></svg> <span class="eyebrow">${diff > 0 ? "+" : ""}${eur(diff)}</span>`;
  }

  // Revendeurs de la pièce : prix relevés sur les fiches ledenicheur (data/offers.js), du moins cher au plus cher
  const SEARCH = [["Amazon", "https://www.amazon.fr/s?k="], ["LDLC", "https://www.ldlc.com/recherche/"],
    ["Materiel.net", "https://www.materiel.net/recherche/"], ["Cdiscount", "https://www.cdiscount.com/search/10/", ".html"]];
  const SAME = { ram: "Prix d'un kit 64 Go comparable (G.Skill Flare X5)", fans: "Prix pour 1 ventilateur, version noire" };
  // prix conseillé « neuf » : la meilleure offre relevée, sauf quand elle porte sur un autre lot (RAM, ventilateurs)
  const best = (p) => (pc === "new" && SAME[p.id] ? null : window.OFFERS?.items[pc + "." + p.id]?.offers[0]?.price);
  const cents = (n) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
  function shops(p) {
    const el = $("#shops");
    if (!el || !p) return;
    const item = window.OFFERS?.items[pc + "." + p.id];
    const offers = item?.offers || [];
    const q = encodeURIComponent(p.name.replace(/^\d+ × /, ""));
    const when = item && new Date(item.d).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
    const row = (o, i) => `<a class="offer${i ? "" : " best"}" target="_blank" rel="noopener" href="${o.url}"><span>${o.shop}</span><b>${cents(o.price)}</b></a>`;
    const open = el.querySelector("details")?.open;      // reste ouvert quand les prix se rafraîchissent
    el.innerHTML = `<div class="eyebrow">Où l'acheter${offers.length ? ", prix relevés le " + when : ""}</div>` +
      (offers.length
        ? offers.slice(0, 3).map(row).join("") +
          (pc === "new" && SAME[p.id] ? `<p class="small muted">${SAME[p.id]}</p>` : "")
        : `<p class="small muted">Aucun prix relevé pour ce modèle. Cherche-le sur :</p>`) +
      (offers.length > 3 ? `<details${open ? " open" : ""}><summary>${offers.length - 3} autres revendeurs</summary><div>${offers.slice(3).map((o) => row(o, 1)).join("")}</div></details>` : "") +
      `<p class="links">${SEARCH.map(([n, a, b]) => `<a target="_blank" rel="noopener" href="${a}${q}${b || ""}">${n}</a>`).join("")}</p>`;
  }

  function panel(p) {
    const el = $("#panel");
    el.hidden = !p;
    if (!p) return;
    const l = last(pc + "." + p.id);
    const note = window.PRICES.items[pc + "." + p.id]?.note;
    const low = best(p);
    const box = (label, value) => `<div><span>${label}</span><b>${value}</b></div>`;
    el.innerHTML = `<button class="x" data-act="close" aria-label="Fermer">✕</button><div class="eyebrow">${p.cat}</div><h3>${p.name}</h3>${p.note ? `<div class="note">${p.note}</div>` : ""}` +
      (p.unknown ? "" : `<div class="prices">${p.paid ? box("Payé", eur(p.paid)) : ""}${(low ?? l?.neuf) != null || !p.paid ? box(low ? "Neuf dès" : "Neuf", eur(low ?? l?.neuf)) : ""}${box("Revente", eur(l?.occ))}</div><div id="shops"></div>`) +
      `<details><summary>Caractéristiques</summary><dl>${p.specs.map((r) => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join("")}</dl>` +
      (l?.occ != null ? `<p class="small muted">Revente : ${KIND[l.kind] || "estimation"}</p>` : "") + (note ? `<p class="small muted">${note}</p>` : "") + `</details>` +
      `<details><summary>Occasion et modèle 3D</summary>` + (p.unknown ? "" : `<p>${links(p)}</p>`) +
      `<p><button data-act="import">Importer un .glb</button> <button data-act="turn">Pivoter</button> <button data-act="remove">Retirer</button></p></details>`;
    shops(p);
  }

  function select(id) {
    selected = id;
    panel(PCS[pc].parts.find((p) => p.id === id));
    document.querySelectorAll("#list button[data-id]").forEach((b) => b.classList.toggle("on", b.dataset.id === id));
    view?.highlight();
  }

  // Colonne de gauche : total, puis chaque pièce de la plus chère à la moins chère
  // Situe le score face aux médianes publiées par UL (data/bench.js, relu par update.ps1)
  function compare(score) {
    const gpu = window.BENCH?.gpu, avg = gpu?.[score.gpu], top = gpu?.["RTX 5090"];
    if (!avg || !top) return "";
    const gap = Math.round((score.nomad / avg - 1) * 100), day = window.BENCH.d.split("-").reverse().join("/");
    return `<em class="${gap < -5 ? "low" : ""}" title="Ton Steel Nomad : ${score.nomad.toLocaleString("fr-FR")}. Médiane UL relevée le ${day} : ${avg.toLocaleString("fr-FR")}"><i>${gap > 0 ? "+" : ""}${gap} %</i><span>vs ${score.gpu.replace("RTX ", "")} moy.<br>Steel Nomad</span></em>`
      + `<em title="Ton score face à une RTX 5090, la carte la plus puissante. Médiane UL relevée le ${day}"><i>${Math.round((score.nomad / top) * 100)} %</i><span>d'une 5090<br>Steel Nomad</span></em>`;
  }

  function renderList(data, t) {
    const rows = data.parts.map((p) => ({ p, l: last(pc + "." + p.id) })).sort((a, b) => (b.l?.occ ?? -1) - (a.l?.occ ?? -1));
    const sum = t.paid ? `à la revente. Payé ${eur(t.paid)} ${data.bought}` : `à la revente, ${eur(t.neuf)} neuf`;
    const gap = t.bought ? `<p class="gap">${trend(t.gap)} par rapport à l'achat, sur les pièces cotées</p>` : "";
    const score = data.score ? `<p class="score"><b>${data.score.value.toLocaleString("fr-FR")}</b><span class="more"><span>${data.score.label.replace("3DMark ", "")}<br>${data.score.date}</span>${compare(data.score)}</span></p>` : "";
    $("#list").innerHTML = score + `<p class="total">${eur(t.occ)}</p><p class="sum">${sum}</p>${gap}` +
      `<div class="rows"><div class="cols"><span>Pièce</span><span>Revente</span><span>Depuis l'achat</span></div>` + rows.map(({ p, l }) =>
        `<button data-id="${p.id}" class="${p.id === selected ? "on" : ""}" title="${p.name}"><span>${p.cat}</span>` +
        `<b>${l?.occ != null ? eur(l.occ) : "sans cote"}</b><em>${p.paid && l?.occ != null ? trend(Math.round(l.occ - p.paid)) : ""}</em></button>`).join("") +
      `<button class="sumrow" disabled><span>Total</span><b>${eur(t.occ)}</b><em>${t.bought ? trend(t.gap) : ""}</em></button></div>`;
  }

  let wallKey = "";
  function renderPrices() {
    const data = PCS[pc], t = totals(pc);
    renderList(data, t);
    document.dispatchEvent(new Event("liste"));   // recale le score et le prix sur la grille
    // redessiné seulement si les chiffres changent, pour ne pas rejouer les animations à chaque relecture
    const rows = data.parts.map((p) => ({ name: p.cat, paid: p.paid, occ: last(pc + "." + p.id)?.occ ?? null }));
    const key = pc + JSON.stringify(rows) + t.neuf;
    if (key !== wallKey) { wallKey = key; window.StatsWall?.({ rows, t, updated: PRICES.updated, bought: data.bought }); }
    const days = Math.max(0, Math.floor((Date.now() - new Date(PRICES.updated)) / 864e5));
    $("#freshness").textContent = `Dernier relevé : ${new Date(PRICES.updated).toLocaleString("fr-FR")}${days ? " (il y a " + days + " j)" : ""}. ${location.protocol === "file:" ? "Actualisation toutes les 10 minutes quand le T7 est branché." : "Actualisation toutes les heures par GitHub."}`;
    $("#stats").innerHTML = [
      ["Revente estimée (pièces)", eur(t.occ)],
      [`Payé ${data.bought} (pièces)`, eur(t.paid)],
      ["Revente moins achat, pièces cotées", trend(t.gap)]
    ].map(([a, b]) => `<div class="card"><div class="eyebrow">${a}</div><div class="big">${b}</div></div>`).join("");
    $("#prices").innerHTML = `<tr><th>Composant</th>${t.paid ? "<th>Payé</th>" : ""}<th>Neuf</th><th>Revente</th><th>Évolution</th><th>Vérifier</th></tr>` +
      data.parts.map((p) => {
        const l = last(pc + "." + p.id);
        return `<tr><td><div class="eyebrow">${p.cat}</div>${p.name}</td>${t.paid ? `<td class="num">${eur(p.paid)}</td>` : ""}<td class="num">${eur(l?.neuf)}</td>` +
          `<td class="num">${l?.occ != null ? (MARK[l.kind] || "○") + " " + eur(l.occ) : "—"}</td><td>${spark(pc + "." + p.id)}</td><td>${p.unknown ? "—" : links(p)}</td></tr>`;
      }).join("");
    if (selected) panel(data.parts.find((p) => p.id === selected));
  }

  function renderVersus() {
    const rows = [
      ["Processeur", "i9-11900K · 16 Mo L3", "Ryzen 7 9800X3D · 96 Mo L3"], ["Carte graphique", "RTX 3080 · 10 Go", "RTX 5080 · 16 Go"],
      ["Mémoire", "32 Go DDR4-3200", "64 Go DDR5-6000"], ["SSD", "1 To PCIe 3.0", "3 To PCIe 4.0 (2 + 1)"], ["Disque dur", "2 To", "—"],
      ["Refroidissement", "AIO 360 mm NZXT", "AIO 360 mm Lian Li à écran"], ["Cote totale", eur(totals("old").occ), eur(totals("new").occ) + " (hors alim)"]
    ];
    $("#vs").innerHTML = "<tr><th></th><th>(01) Ancien</th><th>(02) Actuel</th></tr>" + rows.map((r) => `<tr><th>${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td></tr>`).join("");
  }

  function render() {
    const d = PCS[pc];
    $("#pcname").textContent = pc === "new" ? "PC actuel" : "Ancien PC";
    $("#tag").textContent = `${d.label} · ${d.tag}`;
    $("#source").textContent = d.source;
    // un chiffre fort par pièce, tiré de sa fiche
    const HERO = { cpu: "Cache L3", gpu: "VRAM", mobo: "Chipset", ram: "Kit", cooler: "Radiateur", ssd: "Lecture", ssd2: "Lecture", hdd: "Cache", fans: "Quantité", psu: "Puissance", case: "Format" };
    const TONES = ["dark", "green", "light", "light", "dark", "light", "green", "light", "dark", "green"];
    $("#cards").innerHTML = d.parts.map((p, i) => {
      const [label, value] = p.specs.find((s) => s[0] === HERO[p.id]) || p.specs[0];
      const hero = value.replace(/\s*\(.*\)| GDDR\w+|^(AMD|Intel) |^jusqu'à |^Moyen tour |^\d+ kits de /g, "");
      const wide = i < 2 || (d.parts.length === 10 && i > 7) ? " w3" : d.parts.length === 9 && i === 8 ? " w6" : "";
      return `<article class="card t-${TONES[i % TONES.length]}${wide}" data-id="${p.id}"><div class="eyebrow">${p.cat}</div><div class="hero">${hero}</div><div class="what">${label}</div><h3>${p.name}</h3>${p.note ? `<div class="note">${p.note}</div>` : ""}<dl>${p.specs.filter((s) => s[0] !== label).map((s) => `<div><dt>${s[0]}</dt><dd>${s[1]}</dd></div>`).join("")}</dl></article>`;
    }).join("");
    $("#extras").innerHTML = `<div class="eyebrow">${pc === "new" ? "Autour du PC" : "Facture"}</div><dl>${d.extras.map((s) => `<div><dt>${s[0]}</dt><dd>${s[1]}</dd></div>`).join("")}</dl>`;
    view?.load();
    select(null);
    renderPrices();
  }

  // « Mes PC » : la liste se déplie, on choisit une machine par son nom
  const openPCs = (open) => { $("#pcs").hidden = !open; $("#mine").setAttribute("aria-expanded", open); };
  $("#switch").onclick = (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.id === "mine") return openPCs($("#pcs").hidden);
    openPCs(false);
    pc = b.dataset.pc;
    document.querySelectorAll("#pcs button").forEach((x) => x.classList.toggle("on", x === b));
    $("#mine b").textContent = b.querySelector("b").textContent;
    render();
  };
  addEventListener("click", (e) => { if (!e.target.closest("#switch")) openPCs(false); });
  addEventListener("keydown", (e) => { if (e.key === "Escape") openPCs(false); });
  // Vrais modèles 3D
  const picker = Object.assign(document.createElement("input"), { type: "file", accept: ".glb" });
  $("#panel").onclick = async (e) => {
    if (e.target.dataset.act === "close") return select(null);
    const act = e.target.dataset.act; if (!act) return;
    const key = pc + "." + selected;
    if (act === "import") {
      picker.value = "";
      picker.onchange = async () => { const f = picker.files[0]; if (!f) return; await Models3D.put(key, { buf: await f.arrayBuffer(), rx: 0, ry: 0 }); await reload(); };
      picker.click();
      return;
    }
    if (act === "remove") await Models3D.del(key);
    if (act === "turn") {
      const r = await Models3D.get(key); if (!r) return;
      r.ry = (r.ry + 1) % 4; if (r.ry === 0) r.rx = (r.rx + 1) % 4;
      await Models3D.put(key, r);
    }
    await reload();
  };
  const reload = async () => { const id = selected; view?.load(false); select(id); };

  $("#list").onclick = (e) => {
    const b = e.target.closest("button"); if (!b) return;
    select(selected === b.dataset.id ? null : b.dataset.id);
  };
  $("#cards").onclick = (e) => { const c = e.target.closest(".card"); if (c) { select(c.dataset.id); $("#stage").scrollIntoView(); } };
  // Relit les prix sans recharger la page
  setInterval(() => {
    const s = document.createElement("script");
    s.src = "data/prices.js?t=" + Date.now();
    s.onload = () => { s.remove(); renderPrices(); renderVersus(); };
    s.onerror = () => s.remove();
    document.head.appendChild(s);
    const o = document.createElement("script");
    o.src = "data/offers.js?t=" + Date.now();
    o.onload = () => { o.remove(); shops(PCS[pc].parts.find((p) => p.id === selected)); };
    o.onerror = () => o.remove();
    document.head.appendChild(o);
  }, 60 * 1000);

  // Grand écran : le prix total fait exactement deux cases de haut, posé sur les lignes de la grille
  let lastGrid = null;
  function layoutTotal() {
    const list = $("#list");
    if (!lastGrid || NARROW.matches) return list.removeAttribute("data-grid");
    const { cell, y0, w, h } = lastGrid;
    const line = (max) => y0 % cell + Math.floor((max - y0 % cell) / cell) * cell;
    const top = parseFloat(list.style.top) || y0 % cell + Math.ceil((110 - y0 % cell) / cell) * cell;
    const base = line(h - 62);                                    // ligne sur laquelle le chiffre repose
    const rows = Math.max(...Object.values(PCS).map((d) => d.parts.length)) + 2;   // en-tête et total compris
    const m = document.createElement("canvas").getContext("2d");
    m.font = '400 100px "Setup Pix"';
    const t = m.measureText(eur(totals(pc).occ));
    const ink = (t.actualBoundingBoxAscent + t.actualBoundingBoxDescent) / 100;
    const score = PCS[pc].score;                                    // score : une case, une case plus haut que le prix
    let extra = score ? 2 : 0;
    const fits = (cells, row) => top + rows * row <= base - (cells + extra) * cell + 0.5;
    if (score && top + rows * cell / 3 + 8 > base - 3 * cell) extra = 1;   // écran bas : score collé au prix
    const n = w >= 1500 && (2 * cell / ink) * t.width / 100 < w * 0.6 && fits(2, cell / 3) ? 2 : 1;   // sur tablette, deux cases mordraient sur la 3D
    const row = fits(n, 44) ? 44 : cell / 3;                        // écran bas : lignes plus serrées
    const size = n * cell / ink;
    const inside = (size * (1 + (t.fontBoundingBoxAscent - t.fontBoundingBoxDescent) / 100)) / 2;   // ligne de base dans sa boîte
    const set = (k, v) => list.style.setProperty(k, v + "px");
    set("--row", row);
    set("--size", size);
    set("--y", base - (t.actualBoundingBoxDescent * size) / 100 - inside - top);
    set("--x", (t.actualBoundingBoxLeft * size) / 100);
    set("--under", base - top);
    if (score) {                                                   // chiffres hauts d'une case exactement
      const s = m.measureText(score.value.toLocaleString("fr-FR"));
      const tight = extra === 1, near = top + rows * row + 12 > base - (n + extra) * cell,   // le total arrive au ras du score : chiffres un peu moins hauts
        fs = (cell * (tight ? 60 : near ? 70 : 100)) / (s.actualBoundingBoxAscent + s.actualBoundingBoxDescent);
      const box = (fs * (1 + (s.fontBoundingBoxAscent - s.fontBoundingBoxDescent) / 100)) / 2;
      set("--s", fs);
      set("--sy", base - (n + extra - 1) * cell - (tight ? cell * 0.2 : 0) - (s.actualBoundingBoxDescent * fs) / 100 - box - top);
      set("--sx", (s.actualBoundingBoxLeft * fs) / 100);
      set("--cell", cell);
      set("--more", (s.actualBoundingBoxDescent * fs) / 100 + box);   // le détail va dans la case libre, sous les chiffres
      list.toggleAttribute("data-tight", extra === 1);
    }
    list.setAttribute("data-grid", "");
  }
  document.fonts.load('100px "Setup Pix"').then(layoutTotal);
  document.addEventListener("liste", layoutTotal);
  // Fond quadrillé : dessine la grille et cale dessus la liste, le prix, la fiche et la croix.
  // En dehors de la 3D : tout est en place dès l'ouverture, seul le PC arrive ensuite.
  function drawGrid() {
    const host = $("#view"), w = host.clientWidth, h = host.clientHeight;
    const c = document.createElement("canvas"), dpr = Math.min(devicePixelRatio, 2);   // traits nets sur écran dense
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    const x = c.getContext("2d");
    x.scale(dpr, dpr);
    x.fillStyle = "#061217"; x.fillRect(0, 0, w, h);            // bleu nuit
    // Plan d'architecte : petites cases fines, et des croix qui découpent des cases quatre fois plus grandes
    const cell = w < 600 ? 56 : 88, big = cell * 3, arm = 13, thin = 1 / dpr;   // thin : un pixel réel
    const line = (px, py, lw, lh, alpha) => { x.fillStyle = `rgba(94,255,136,${alpha})`; x.fillRect(px, py, lw, lh); };
    const x0 = Math.round(w / 2) % big, y0 = Math.round(h / 2) % big;
    for (let px = x0 % cell; px < w; px += cell) line(px, 0, thin, h, 0.24);
    for (let py = y0 % cell; py < h; py += cell) line(0, py, w, thin, 0.24);
    for (let px = x0 - big; px < w + big; px += big) for (let py = y0 - big; py < h + big; py += big) {
      line(px - arm, py, arm * 2 + thin, thin, 1);
      line(px, py - arm, thin, arm * 2 + thin, 1);
    }
    // grand écran : la liste des prix se cale sur les lignes de la grille
    const snap = (first, min) => first % cell + Math.ceil((min - first % cell) / cell) * cell;
    const wide = !NARROW.matches, gx = snap(x0, 20) + (w < 1500 ? 0 : cell), gy = snap(y0, w < 1500 ? 90 : 110);   // colonne de gauche : une case après le bord, collée au bord sur tablette
    $("#list").style.left = wide ? gx + "px" : "";
    $("#list").style.top = wide ? gy + "px" : "";
    const head = $("#source").parentElement;
    head.style.left = wide ? gx + 10 + "px" : "";
    head.style.top = wide ? gy - 28 + "px" : "";
    const bar = document.querySelector("header");             // la barre : sept cases entières, en haut à droite, au bord de la fiche
    bar.style.cssText = wide ? `--c:${cell}px;transform:none;top:${y0 % cell}px;left:${x0 % cell + Math.floor((w - 20 - x0 % cell) / cell) * cell - 7 * cell}px` : "";
    lastGrid = { cell, x0, y0, w, h };
    // la liste a des cases pleines : les croix du fond qui la touchent sont redessinées par-dessus
    document.documentElement.style.setProperty("--hair", thin + "px");
    document.querySelectorAll(".plus").forEach((el) => el.remove());
    if (wide) for (let px = x0 - big; px < gx + 353 + arm; px += big) for (let py = y0 - big; py < h + big; py += big) {
      if (px + arm < gx) continue;
      for (const [l, t, lw, lh] of [[px - arm, py, arm * 2 + thin, thin], [px, py - arm, thin, arm * 2 + thin]]) {
        const el = host.parentElement.appendChild(document.createElement("i"));
        el.className = "plus";
        el.style.cssText = `left:${l}px;top:${t}px;width:${lw}px;height:${lh}px`;
      }
    }
    layoutTotal();
    // la croix remplit une case de la grille, en bas à droite ; la barre ouverte a la même hauteur
    const last = (first, max) => first % cell + Math.floor((max - first % cell) / cell) * cell;
    const tools = $("#fold").parentElement, right = w - last(x0, w - 8), bottom = h - last(y0, h - 8);
    tools.style.setProperty("--cell", cell + "px");
    tools.style.right = right + "px";
    tools.style.bottom = bottom + "px";
    const col = document.querySelector(".rcol");              // la fiche : mêmes cases que la liste, à droite
    col.style.right = wide ? w - last(x0, w - 20) - 1 + "px" : "";
    col.style.top = wide ? gy + "px" : "";
    $("#list").style.bottom = wide ? "" : bottom + cell + 8 + "px";
    document.querySelector(".rcol").style.bottom = wide ? bottom + cell + 8 + "px" : "";
    if (NARROW.matches) for (const [from, to] of [[0, 90], [h, h - 90]]) {   // écran étroit : la grille s'efface au lieu de s'arrêter net
      const fade = x.createLinearGradient(0, from, 0, to);
      fade.addColorStop(0, "#061217"); fade.addColorStop(1, "rgba(6,18,23,0)");
      x.fillStyle = fade; x.fillRect(0, Math.min(from, to), w, 90);
    }
    return c;
  }
  const paintGrid = () => ($("#view").style.background = `url(${drawGrid().toDataURL()}) 0 0 / 100% 100%`);

  render();
  paintGrid();
  addEventListener("resize", paintGrid);
  renderVersus();

  async function init3D() {
    const THREE = await import("three");
    const { OrbitControls } = await import("three/addons/controls/OrbitControls.js");
    const { RoomEnvironment } = await import("three/addons/environments/RoomEnvironment.js");
    await document.fonts.ready;
    const host = $("#view");
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(2);   // toujours en double résolution : les traits du rayon X paraissent deux fois plus fins
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    host.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.55;
    const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(30, 40, 50); scene.add(sun);
    const camera = new THREE.PerspectiveCamera(35, 1, 1, 1000);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableZoom = false;   // la molette fait défiler la page, pas zoomer la 3D
    controls.enablePan = false;    // déplacer ne change pas le pivot : voir pan ci-dessous
    controls.enableDamping = true; controls.autoRotate = true; controls.autoRotateSpeed = 0.7;
    controls.minDistance = 20; controls.maxDistance = 260;
    controls.addEventListener("start", () => { controls.autoRotate = false; $("#rotate").classList.remove("on"); });

    let model = null, spin = true, xray = true, glassOn = true, explode = 0, shown = 0;
    const home = () => {
      const k = Math.max(1, 1.25 / camera.aspect);
      camera.position.set(52 * k, 24 * k, 88 * k); controls.target.set(0, 0, 0);
      pan.x = pan.y = 0;
    };
    const resize = () => {
      renderer.setSize(host.clientWidth, host.clientHeight);
      camera.aspect = host.clientWidth / host.clientHeight;
      place();
    };
    function place() {
      const w = host.clientWidth, h = host.clientHeight;
      // grand écran et tablette : le PC se centre dans la place laissée par la liste, et rétrécit s'il n'y tient pas
      const wide = !NARROW.matches, edge = wide ? (parseFloat($("#list").style.left) || 0) + 353 : 0;
      offset = wide ? -Math.round(Math.max(w * 0.62, (edge + w) / 2) - w / 2) : 0;
      camera.zoom = wide ? Math.min(1, (w - edge) / (0.85 * h)) : 1;
      shift();
    }
    // Déplacement (clic droit, Maj + glisser, ou deux doigts) : c'est l'image qui glisse, la caméra tourne
    // toujours autour du centre du PC
    var pan = { x: 0, y: 0 }, offset = 0, savedPan = null;
    function shift() {
      const w = host.clientWidth, h = host.clientHeight;
      camera.setViewOffset(w, h, offset - pan.x, -pan.y, w, h);
    }
    const fingers = new Map();
    let dragging = null;
    const middle = () => [...fingers.values()].reduce((m, p) => [m[0] + p[0] / fingers.size, m[1] + p[1] / fingers.size], [0, 0]);
    renderer.domElement.addEventListener("pointerdown", (e) => {
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (fingers.size === 2 || e.button === 2 || e.button === 1 || e.shiftKey || e.ctrlKey || e.metaKey) dragging = middle();
    });
    addEventListener("pointermove", (e) => {
      if (!fingers.has(e.pointerId)) return;
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (!dragging) return;
      const m = middle(), w = host.clientWidth, h = host.clientHeight;
      pan.x = Math.max(-w / 2, Math.min(w / 2, pan.x + m[0] - dragging[0]));   // le PC ne peut pas sortir de l'écran
      pan.y = Math.max(-h / 2, Math.min(h / 2, pan.y + m[1] - dragging[1]));
      dragging = m;
      shift();
    });
    for (const type of ["pointerup", "pointercancel"]) addEventListener(type, (e) => { fingers.delete(e.pointerId); dragging = null; });
    addEventListener("resize", resize); resize(); home();

    // Ambiance : fond noir, pièce éteinte, seul le PC est éclairé par son RGB, avec un halo autour des LED
    const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }] = await Promise.all(
      ["postprocessing/EffectComposer", "postprocessing/RenderPass", "postprocessing/UnrealBloomPass", "postprocessing/OutputPass"]
        .map((m) => import(`three/addons/${m}.js`)));
    const room = scene.environment;
    let ambiance = true;
    const composer = new EffectComposer(renderer,
      new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.34, 0.4, 1.0);   // force, rayon, seuil
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    const fit = () => { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(host.clientWidth, host.clientHeight); };
    addEventListener("resize", fit); fit();
    // HDRI de studio pour la pièce isolée : des boîtes à lumière blanches (valeurs > 1) dans une pièce sombre.
    // Fabriqué ici, sans fichier à télécharger. Il tourne avec la caméra : le produit reste mis en valeur.
    const studioHDRI = (() => {
      const set = new THREE.Scene();
      set.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(0.12, 0.12, 0.125), side: THREE.BackSide })));
      // [intensité, largeur, hauteur, position]
      for (const [power, w, h, x, y, z] of [
        [4.5, 9, 6, 0, 9, 3],        // grande boîte à lumière au-dessus
        [3.2, 8, 8, -8, 3, 7],       // principale, devant à gauche
        [1.8, 8, 7, 8, 1, 7],        // débouchage doux à droite
        [7.0, 1.2, 10, -8, 2, -6],   // liserés arrière
        [7.0, 1.2, 10, 8, 2, -6],
        [0.5, 12, 6, 0, -9, 2],      // rebond du sol
      ]) {
        const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power), side: THREE.DoubleSide }));
        panel.position.set(x, y, z);
        panel.lookAt(0, 0, 0);
        set.add(panel);
      }
      return new THREE.PMREMGenerator(renderer).fromScene(set, 0.02).texture;
    })();
    const key = new THREE.DirectionalLight(0xffffff, 1.1);
    key.visible = false;
    scene.add(key, key.target);

    // Fond graphite dessiné DANS la scène, derrière le PC (qui reste donc opaque).
    // compensate : en mode Lumière le fond passe aussi par le tone mapping, on corrige pour garder les mêmes teintes.
    const backdrops = {};
    function backdrop(compensate) {
      const w = host.clientWidth, h = host.clientHeight, key = compensate ? "lit" : "flat";
      const old = backdrops[key];
      if (old && old.userData.w === w && old.userData.h === h) return old;
      old?.dispose();
      const c = drawGrid(), x = c.getContext("2d");
      if (compensate) {
        const lin = (v) => (v <= 10 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4);
        const srgb = (v) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
        const img = x.getImageData(0, 0, c.width, c.height), d = img.data;
        for (let i = 0; i < d.length; i += 4) {
          const c3 = [lin(d[i]), lin(d[i + 1]), lin(d[i + 2])], min = Math.min(...c3);
          const lift = Math.sqrt(min / 6.25) - min;                 // inverse du « toe » de NeutralToneMapping
          for (let k = 0; k < 3; k++) d[i + k] = srgb((c3[k] + lift) / 0.75);   // 0.75 = exposition
        }
        x.putImageData(img, 0, 0);
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
      t.userData = { w, h };
      return (backdrops[key] = t);
    }

    const spot = new THREE.Vector3();
    let tags = [];
    function buildTags(parts) {
      const rows = PCS[pc].parts.map((p) => ({ p, l: last(pc + "." + p.id) }))
        .filter(({ p, l }) => p.paid && l?.occ != null && parts[p.id] && !["case", "fans"].includes(p.id))
        .map((r) => ({ ...r, gap: Math.round(r.l.occ - r.p.paid) }))
        .sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap)).slice(0, 4);
      $("#tags").innerHTML = rows.map(({ p, gap }) => `<button class="tag${gap > 0 ? " gain" : ""}" data-id="${p.id}" hidden>${p.cat} ${signed(gap)}</button>`).join("");
      tags = rows.map(({ p }, i) => ({ g: parts[p.id], el: $("#tags").children[i], center: null }));
    }
    $("#tags").onclick = (e) => { const b = e.target.closest(".tag"); if (b) select(b.dataset.id); };
    function placeTags() {
      const show = model && !focused && !zoom;
      const w = host.clientWidth, h = host.clientHeight, placed = [];
      for (const t of tags) {
        t.el.hidden = !show;
        if (!show) continue;
        if (!t.center) {                                        // centre de la pièce, calculé une fois le PC à sa taille
          t.g.updateMatrixWorld(true);
          t.center = t.g.worldToLocal(new THREE.Box3().setFromObject(t.g).getCenter(new THREE.Vector3()));   // repère de la pièce
        }
        t.g.localToWorld(spot.copy(t.center)).project(camera);
        const x = ((spot.x + 1) / 2) * w;
        const y = ((1 - spot.y) / 2) * h;
        let drop = 0;                                           // le point reste sur la pièce, seule l'étiquette descend
        while (placed.some((q) => Math.abs(q.x - x) < 190 && Math.abs(q.y - y - drop) < 30)) drop += 30;
        placed.push({ x, y: y + drop });
        t.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
        t.el.style.setProperty("--drop", drop + "px");
      }
    }

    // Changement de PC : en rétrécissant, les lumières et les traits se concentrent sur quelques pixels.
    // On les éteint avec la taille, sinon le PC finit en boule éblouissante.
    let faded = 1;
    function fadeWithSize() {
      const size = Math.min(1, model.root.scale.x);
      if (size !== faded) model.root.traverse((o) => {
        if (o.isLineSegments) o.material.opacity = (o.material.userData.full ??= o.material.opacity) * size;
      });
      faded = size;
      bloom.strength = 0.34 * size;
      return size;
    }
    function draw() {
      const size = fadeWithSize();
      const on = ambiance && !focused;
      const lit = on && !!model.lights;      // le schéma n'a pas de RGB bleu : il garde son éclairage
      const halo = on && !xray;   // en rayons X, rendu direct : les traits gardent exactement le vert du site
      scene.background = backdrop(halo);
      renderer.toneMapping = THREE.NeutralToneMapping;   // ACES vire le bleu au violet
      const shot = !!focused;
      scene.environment = shot ? studioHDRI : room;
      scene.environmentIntensity = lit ? (xray ? (pc === "old" ? 0.85 : 0.22) : 0.14) : shot ? 1.35 : 0.55;   // en rayons X, les pièces pleines restent lisibles
      scene.environmentRotation.y = shot ? controls.getAzimuthalAngle() : 0;
      sun.intensity = lit ? (xray ? (pc === "old" ? 0.9 : 0.22) : 0.18) : shot ? 0 : 1.4;
      $("#stage").classList.toggle("studio", shot);
      key.visible = shot;
      if (shot) {
        key.position.set(-50, 80, 90).applyQuaternion(camera.quaternion).add(controls.target);
        key.target.position.copy(controls.target);
      }
      renderer.toneMappingExposure = !shot && model.lights ? 0.75 : 1;
      model.lights?.forEach((l) => (l.intensity = l.userData.power * (on ? (xray ? 0.15 : 0.4) : focused ? 0 : 0.15) * rgb.power / 100 * size * size));
      if (halo) composer.render(); else renderer.render(scene, camera);
    }

    // Pièce cliquée : montrée seule, sans ambiance, cadrée selon la taille de l'écran
    let focused = null, saved = null, tween = null;
    function fly(position, target) {
      tween = { t: 0, p0: camera.position.clone(), t0: controls.target.clone(), p1: position, t1: target };
    }
    function frame(id) {
      const was = focused;
      focused = id;
      if (!id) {
        if (savedPan) { pan.x = savedPan.x; pan.y = savedPan.y; savedPan = null; }
        place();
        controls.minDistance = 20;
        if (was && saved) fly(saved.position, saved.target);
        saved = null;
        return;
      }
      if (!was) { saved = { position: camera.position.clone(), target: controls.target.clone() }; savedPan = { ...pan }; }
      pan.x = pan.y = 0;                                        // la pièce isolée arrive au centre
      const g = model.parts[id];
      g.updateMatrixWorld(true);
      const sphere = new THREE.Box3().setFromObject(id === "fans" ? g.children[0].children[1] : g).translate(g.position.clone().negate()).getBoundingSphere(new THREE.Sphere());
      // place libre entre le panneau des prix (à gauche) et la fiche (à droite)
      const w = host.clientWidth, h = host.clientHeight, wide = !NARROW.matches;
      const left = wide ? Math.round(innerWidth * 0.4) : 0, right = wide ? 390 : 0;
      const room = Math.max(200, Math.min(w - left - right, h - 120));
      // diamètre visé à l'écran : grand écran, on profite de tout l'espace entre la liste (465 px) et la fiche
      const size = wide ? Math.max(0.68 * room, 0.8 * Math.min(w - 842, h - 120)) : 0.68 * room;
      const dist = (sphere.radius * h) / (Math.tan((camera.fov * Math.PI) / 360) * size);
      controls.minDistance = 3;
      camera.zoom = 1;
      offset = wide ? (right - left) / 2 : 0;
      shift();
      fly(new THREE.Vector3(0.3, 0.2, 1).normalize().multiplyScalar(Math.max(8, dist)).add(sphere.center), sphere.center.clone());
    }
    // Rayons X : tout en arêtes (vert vif du site) sauf carte graphique, carte mère, processeur et mémoire
    const ghost = new THREE.MeshBasicMaterial({ visible: false });
    const edge = (opacity) => new THREE.LineBasicMaterial({ color: "#5eff88", opacity, transparent: true, depthWrite: false, toneMapped: false });
    const edgeIn = edge(0.62), edgeCase = edge(0.6), edgeSolid = edge(0.3);
    const SOLID = new Set(["gpu", "mobo", "cpu", "ram"]);
    // Pièce trop fine pour ses arêtes (ailettes du radiateur) : son contour et quelques ailettes régulières
    function slats(geometry, count = 36) {
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox, size = max.clone().sub(min);
      const [long, mid, thin] = ["x", "y", "z"].sort((i, j) => size[j] - size[i]);
      const points = [];
      const seg = (a, b) => [a, b].forEach((p) => points.push(new THREE.Vector3(...["x", "y", "z"].map((k) => p[k]))));
      const at = (u, v, t) => ({ [long]: u, [mid]: v, [thin]: t });
      for (const t of [min[thin], max[thin]]) {
        for (const v of [min[mid], max[mid]]) seg(at(min[long], v, t), at(max[long], v, t));
        for (let i = 0; i <= count; i++) seg(at(min[long] + (size[long] * i) / count, min[mid], t), at(min[long] + (size[long] * i) / count, max[mid], t));
      }
      for (const u of [min[long], max[long]]) for (const v of [min[mid], max[mid]]) seg(at(u, v, min[thin]), at(u, v, max[thin]));
      return new THREE.BufferGeometry().setFromPoints(points);
    }
    // Longueur d'arêtes rapportée à la surface de la pièce, à l'échelle de la scène
    function density(mesh, edges) {
      const p = edges.attributes.position, a = new THREE.Vector3(), b = new THREE.Vector3();
      let length = 0;
      for (let i = 0; i < p.count; i += 2) length += a.fromBufferAttribute(p, i).distanceTo(b.fromBufferAttribute(p, i + 1));
      mesh.updateWorldMatrix(true, false);
      mesh.geometry.computeBoundingBox();
      const s = a.setFromMatrixScale(mesh.matrixWorld).x, d = mesh.geometry.boundingBox.getSize(b);
      return length / (2 * (d.x * d.y + d.y * d.z + d.z * d.x) * s);
    }
    function outline(mesh, material) {
      if (!mesh.userData.edges) {                               // calculées une seule fois par pièce
        let geometry = new THREE.EdgesGeometry(mesh.geometry, 32);
        const dense = density(mesh, geometry);
        if (dense > 30) { geometry.dispose(); geometry = slats(mesh.geometry); }
        else if (dense > 3) { material = material.clone(); material.opacity *= Math.max(0.2, 3 / dense); }   // pièces chargées allégées
        const lines = new THREE.LineSegments(geometry, material);
        lines.raycast = () => {};                               // le clic vise la pièce, pas ses traits
        mesh.add((mesh.userData.edges = lines));
      }
      return mesh.userData.edges;
    }
    function highlight() {
      if (!model) return;
      const only = selected && model.parts[selected] ? selected : null;
      for (const [id, g] of Object.entries(model.parts)) {
        g.visible = !only || id === only;
        g.userData.screen?.(only === id);                            // vidéo du watercooling
        if (id === "fans") g.children[0].children.forEach((c, i) => (c.visible = only !== "fans" || i === 1));   // seuls : un ventilateur suffit, vu de face
        g.traverse((o) => {
          if (!o.material || o.isLine || Array.isArray(o.material)) return;
          if (!o.userData.own) {
            const m = o.material;
            m.userData.base ??= { t: m.transparent, o: m.opacity, w: m.depthWrite };
            o.userData.own = m.clone();
            o.userData.base = m.userData.base;
          }
          const mm = o.userData.own, b = o.userData.base;
          const see = xray && !SOLID.has(id) && id !== selected;   // toujours la pièce entière
          o.material = see ? ghost : mm;
          const lined = xray && id !== selected;                // les pièces pleines gardent aussi un contour
          if (lined) outline(o, !see ? edgeSolid : id === "case" ? edgeCase : edgeIn);
          if (o.userData.edges) o.userData.edges.visible = lined;
          if (see) return;
          const faded = xray && id === "case" && selected !== "case";   // boîtier choisi : en plein
          mm.transparent = faded || b.t;
          mm.opacity = faded ? Math.min(b.o, 0.12) : b.o;
          mm.depthWrite = faded ? false : b.w;
          if (id === "case" && selected === "case" && b.o > 0.1) { mm.transparent = false; mm.opacity = 1; mm.depthWrite = true; }   // vitre exceptée
          mm.needsUpdate = true;
        });
      }
      model.glass.visible = glassOn && !xray;
      if (only !== focused) frame(only);
    }
    // Réglage RGB : appliqué en direct, gardé dans le navigateur quand on enregistre
    const RGB_DEFAULT = { color: "#5eff88", power: 100 };
    // un réglage par PC, vert du site au départ
    const rgbKey = (which) => (which === "old" ? "setup-rgb2-old" : "setup-rgb2");
    const rgbDefault = () => ({ ...RGB_DEFAULT });
    const rgbEdits = {};          // réglages en cours, pas encore enregistrés
    function loadRGB(which) {
      const v = rgbDefault();
      try { Object.assign(v, JSON.parse(localStorage.getItem(rgbKey(which)))); } catch {}
      return rgbEdits[which] || v;
    }
    let rgb = loadRGB(pc);
    const SWATCHES = [["Vert du site", "#5eff88"], ["Bleu", "#1b00ff"], ["Cyan", "#00c8ff"], ["Violet", "#8a00ff"], ["Rose", "#ff007a"], ["Rouge", "#ff0018"], ["Orange", "#ff6a00"], ["Blanc", "#ffffff"]];
    $("#swatches").innerHTML = SWATCHES.map(([n, c]) => `<button data-c="${c}" style="background:${c}" title="${n}" aria-label="${n}"></button>`).join("");
    const hueOf = (hex) => Math.round(new THREE.Color(hex).getHSL({}, THREE.SRGBColorSpace).h * 360) % 360;
    function applyRGB() {
      $("#rgbhue").value = hueOf(rgb.color); $("#rgbpower").value = rgb.power;
      $("#rgbhex").value = rgb.color.toUpperCase(); $("#rgbpct").value = rgb.power + " %";
      document.querySelectorAll("#swatches button").forEach((x) => x.classList.toggle("on", x.dataset.c === rgb.color));
      $("#rgbopen").style.setProperty("--led", rgb.color);
      if (!model) return;
      model.root.traverse((o) => { const m = o.userData.own ?? o.material; if (m?.userData.rgb) (m.uniforms?.uColor.value ?? m.color).set(rgb.color).multiplyScalar(m.userData.rgb * 0.6 * rgb.power / 100); });
      model.lights?.forEach((l) => l.color.set(rgb.color));
      $("#rgbopen").hidden = !model.lights;
      if (!model.lights) openRGB(false);
    }
    const openRGB = (open) => { $("#rgbbar").hidden = !open; $("#rgbopen").classList.toggle("on", open); };
    const change = (next) => { rgb = rgbEdits[pc] = { ...rgb, ...next }; $("#rgbsave").textContent = "Enregistrer"; applyRGB(); };
    $("#rgbopen").onclick = () => openRGB($("#rgbbar").hidden);
    $("#rgbclose").onclick = () => openRGB(false);
    $("#swatches").onclick = (e) => { const c = e.target.dataset.c; if (c) change({ color: c }); };
    $("#rgbhue").oninput = (e) => change({ color: "#" + new THREE.Color().setHSL(e.target.value / 360, 1, 0.5, THREE.SRGBColorSpace).getHexString(THREE.SRGBColorSpace) });
    $("#rgbpower").oninput = (e) => change({ power: +e.target.value });
    $("#rgbsave").onclick = () => { localStorage.setItem(rgbKey(pc), JSON.stringify(rgb)); $("#rgbsave").textContent = "Enregistré ✓"; };
    $("#rgbreset").onclick = () => change(rgbDefault());

    // Vidéo de l'écran du watercooling : choisie sur le site, gardée dans le navigateur (IndexedDB)
    function show(next) {
      if (model) {
        scene.remove(model.root);
        model.root.traverse((o) => { if (!o.geometry?.userData.keep) o.geometry?.dispose(); for (const m of [].concat(o.material || [])) { if (!m.map?.userData.keep) m.map?.dispose(); m.dispose(); } });
      }
      model = next;
      rgb = loadRGB(pc);
      focused = null; saved = null; if (savedPan) { pan.x = savedPan.x; pan.y = savedPan.y; savedPan = null; } place(); controls.minDistance = 20;
      renderer.toneMappingExposure = next.lights ? 0.75 : 1;
      scene.add(model.root);
      highlight();
      applyRGB();
      const which = pc;
      for (const [id, g] of Object.entries(next.parts)) {
        g.position.set(0, 0, 0);
        // Seulement si un modèle a été importé sur cet appareil ; un navigateur sans stockage n'est pas une erreur
        Models3D.get(which + "." + id).catch(() => null)
          .then((rec) => rec && window.PC3D.getLoader(renderer).then((l) => Models3D.apply(THREE, which + "." + id, g, l))
            .then((done) => { if (done && model === next) highlight(); })
            .catch((err) => { console.error(err); alert("Le modèle importé pour « " + id + " » ne s'ouvre pas sur cet appareil."); }));
      }
    }
    // Changement de PC : l'actuel rétrécit jusqu'à disparaître, puis le suivant grandit de 0 à 100 %
    let turn = 0, zoom = null, shownPC = null;   // shownPC : PC dont les vrais modèles sont affichés
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const loader = (on, text) => { $("#loader").hidden = !on; if (text) $("#loadtext").textContent = text; };
    function scaleTo(to, seconds) {
      return new Promise((done) => {
        if (calm.matches) { model.root.scale.setScalar(to); return done(); }
        zoom = { root: model.root, from: model.root.scale.x, to, seconds, t: 0, done };
      });
    }
    function clear() {
      zoom = null;
      if (model) scene.remove(model.root);
      model = null;
      tags = []; $("#tags").innerHTML = "";
    }
    function reveal(next, animate) {
      zoom = null;
      loader(false);
      show(next);
      buildTags(next.parts);
      next.root.scale.setScalar(animate ? 0 : 1);      // le modèle est mis en cache : on remet toujours son échelle
      if (animate) scaleTo(1, 0.55);
    }
    function load(animate = true) {
      const mine = ++turn;
      const which = pc;
      const swap = animate || shownPC !== which;
      let ready = false, gone = Promise.resolve();
      if (swap) {
        shownPC = null;
        const leave = () => { if (mine !== turn) return; clear(); if (!ready) loader(true, "Chargement du PC…"); };
        if (model) gone = scaleTo(0, 0.35).then(leave); else leave();
      }
      window.PC3D.onProgress = (n, total) => {
        $("#loadbar").style.width = (n / total) * 100 + "%";
        $("#loadtext").textContent = `Chargement du PC… ${Math.round((n / total) * 100)} %`;
      };
      const built = window.PC3D.build(THREE, renderer, which)
        .then((next) => ({ next, real: true }))
        .catch((err) => { console.error(err); return { next: window.buildPC(THREE, which), real: false }; })
        .then((r) => { ready = true; return r; });
      Promise.all([built, gone]).then(([{ next, real }]) => {
        if (mine !== turn) return;
        if (real) shownPC = which;
        reveal(next, swap);
      });
    }

    const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
    let down = null;
    renderer.domElement.addEventListener("pointerdown", (e) => (down = [e.clientX, e.clientY]));
    renderer.domElement.addEventListener("pointerup", (e) => {
      if (!down || e.button !== 0 || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
      const r = renderer.domElement.getBoundingClientRect();
      ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ptr, camera);
      let found = null;
      if (!model) return;
      // pièce isolée : un clic à côté d'elle revient au PC complet
      if (focused) { if (!ray.intersectObject(model.parts[focused], true).length) select(null); return; }
      for (const hit of ray.intersectObjects(model.root.children, true)) {
        let o = hit.object;
        while (o && !o.userData.id) o = o.parent;
        if (o && o.userData.id !== "case" && o.visible) { found = o.userData.id; break; }
      }
      select(found);
    });

    const toggle = (id, fn) => ($(id).onclick = () => fn($(id).classList.toggle("on")));
    toggle("#rotate", (v) => (controls.autoRotate = v));
    toggle("#glass", (v) => { glassOn = v; highlight(); });
    toggle("#fans", (v) => (spin = v));
    $("#more").onclick = () => {
      const open = $("#extra").hidden;
      $("#extra").hidden = !open;
      $("#more").setAttribute("aria-expanded", open);
      $("#more").classList.toggle("on", open);
    };
    toggle("#ambiance", (v) => (ambiance = v));
    toggle("#xray", (v) => { xray = v; highlight(); });
    $("#fold").onclick = () => {
      const closed = $("#fold").parentElement.classList.toggle("closed");
      $("#fold").setAttribute("aria-expanded", !closed);
      $("#fold").setAttribute("aria-label", closed ? "Ouvrir les réglages" : "Fermer les réglages");
    };
    $("#explode").oninput = (e) => (explode = e.target.value / 100);
    $("#reset").onclick = () => { select(null); tween = null; home(); explode = 0; $("#explode").value = 0; };

    view = { load, highlight };
    load();

    const clock = new THREE.Clock();
    renderer.setAnimationLoop(() => {
      const raw = clock.getDelta(), dt = Math.min(raw, 0.05);
      shown += (explode - shown) * Math.min(1, dt * 8);
      if (!model) return;
      if (zoom) {
        zoom.t = Math.min(1, zoom.t + Math.min(raw, 0.1) / zoom.seconds);
        const k = zoom.to ? 1 - (1 - zoom.t) ** 3 : zoom.t ** 3;      // grandit en freinant, rétrécit en accélérant
        zoom.root.scale.setScalar(zoom.from + (zoom.to - zoom.from) * k);
        if (zoom.t === 1) { const { done } = zoom; zoom = null; done(); }
      }
      if (!model) return;
      for (const g of Object.values(model.parts)) g.position.copy(g.userData.explode).multiplyScalar(focused ? 0 : shown);
      if (spin) model.spinners.forEach((s) => (s.rotation.z -= dt * 7));
      if (tween) {
        tween.t = Math.min(1, tween.t + Math.min(raw, 0.25) / 0.7);
        const k = tween.t * tween.t * (3 - 2 * tween.t);
        camera.position.lerpVectors(tween.p0, tween.p1, k);
        controls.target.lerpVectors(tween.t0, tween.t1, k);
        if (tween.t === 1) tween = null;
      }
      controls.update();
      draw();
      placeTags();
    });
  }

  init3D().catch((e) => {
    $("#loader").hidden = true;
    console.error(e);
    $("#view").innerHTML = '<p class="muted" style="text-align:center;padding-top:40vh">La 3D n\'a pas pu charger (connexion internet nécessaire).</p>';
  });
})();

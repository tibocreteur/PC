// Bilan animé : mur de cases + quatre cartes de chiffres. Tout est dessiné ici (CSS), avec les prix relevés.
(() => {
  const $ = (s) => document.querySelector(s);
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const eur = (n) => Math.round(n).toLocaleString("fr-FR") + " €";
  const signed = (n) => (n > 0 ? "+" : "−") + eur(Math.abs(n));

  // mur de cases : des lettres posées dans une grille de 8 × 4
  function wall(updated) {
    const cells = [];
    const put = (word, row, col) => [...word].forEach((c, i) => cells.push(`<b style="grid-area:${row}/${col + i};--i:${cells.length}">${c}</b>`));
    put("BILAN", 1, 1); put("DU", 3, 5); put("PC", 4, 7);
    return Array.from({ length: 32 }, (_, i) => `<i style="grid-area:${Math.floor(i / 8) + 1}/${(i % 8) + 1}"></i>`).join("") + cells.join("") +
      `<p>Ce que tu as payé, ce que coûte le neuf et ce que tu peux en tirer aujourd'hui.</p><span>RELEVÉ DU ${new Date(updated).toLocaleDateString("fr-FR")}</span>`;
  }

  // chiffres : montent de zéro quand la carte entre à l'écran
  function count(el) {
    const to = +el.dataset.to, digits = +(el.dataset.digits || 0);
    const text = (v) => (el.dataset.pre || "") + v.toLocaleString("fr-FR", { minimumFractionDigits: digits, maximumFractionDigits: digits }) + (el.dataset.post || "");
    if (calm.matches) return void (el.textContent = text(to));
    const start = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - start) / 1400);
      el.textContent = text(to * (1 - (1 - k) ** 3));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting && !e.target.classList.contains("in")) {
      e.target.classList.add("in");
      e.target.querySelectorAll("[data-to]").forEach(count);
    }
  }, { threshold: 0.25 });

  // rows : [{ name, paid, occ }] ; t : totaux calculés par le site
  window.StatsWall = ({ rows, t, updated, bought }) => {
    const known = rows.filter((r) => r.paid && r.occ != null);
    if (!known.length || !t.bought) return;
    const now = t.bought + t.gap;
    const kept = Math.round((now / t.bought) * 100);
    const best = known.reduce((a, b) => (b.occ / b.paid > a.occ / a.paid ? b : a));
    const worst = known.reduce((a, b) => (b.occ - b.paid < a.occ - a.paid ? b : a));
    const up = best.occ > best.paid;
    const hero = up ? { to: best.occ / best.paid, digits: 1, pre: "×", title: `${best.name} : sa valeur par rapport à l'achat` }
                    : { to: Math.round((1 - worst.occ / worst.paid) * 100), digits: 0, pre: "−", post: "%", title: `${worst.name} : la plus grosse perte` };
    const num = (o, cls = "") => `<strong class="${cls}" data-to="${o.to}" data-digits="${o.digits || 0}" data-pre="${o.pre || ""}" data-post="${o.post || ""}">0</strong>`;
    const stack = (value, max, label) => {
      const n = Math.max(3, Math.round((value / max) * 22));
      return `<div class="stack"><div>${Array.from({ length: n }, (_, i) => `<i style="--i:${i};--x:${((i * 37) % 11) - 5}px"></i>`).join("")}</div><small>${label}<br>${eur(value)}</small></div>`;
    };
    const max = Math.max(t.bought, now);
    const dots = 100, full = Math.min(dots, Math.round((t.occ / t.neuf) * 100));

    $("#wall").innerHTML = wall(updated);
    $("#tiles").innerHTML =
      `<article class="tile sun" style="--h:${Math.min(1, kept / 120)}"><h3>Valeur gardée depuis l'achat ${bought}</h3>` +
        `<div class="sky"><div class="rise"><i></i></div>${[[430, 90], [330, 55], [420, 140], [290, 80], [340, 160]].map(([w, a], n) => `<b style="--n:${n};--w:${w}px;--a:${a}px"></b>`).join("")}</div>${num({ to: kept, post: "%" })}</article>` +
      `<article class="tile dark"><h3>${hero.title}</h3><div class="ruler"></div>${num(hero, "giant")}</article>` +
      `<article class="tile coins"><h3>Revente moins achat, pièces cotées</h3><div class="stacks">${stack(t.bought, max, "Payé")}${stack(now, max, "Revente")}</div>` +
        `${num({ to: Math.abs(t.gap), pre: t.gap > 0 ? "+" : "−", post: " €" })}</article>` +
      `<article class="tile dots"><h3>Ta revente face au prix du neuf</h3>${num({ to: full, post: "%" })}` +
        `<div class="matrix">${Array.from({ length: dots }, (_, i) => `<i class="${i < full ? "on" : ""}" style="--i:${i}"></i>`).join("")}</div></article>`;

    for (const el of [$("#wall"), ...document.querySelectorAll(".tile")]) {
      el.classList.remove("in");
      seen.observe(el);
    }
  };
})();

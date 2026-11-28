/* ============================================================
   神 → kami (página del proyecto)
   El kanji, dibujado como trazos, se descompone: cada trazo se
   suelta de su lugar en el signo y gira hasta quedar como un brazo
   alrededor de un núcleo, con su ritmo (continuo, cortado o un solo
   toque) Solo la silueta, en tinta: muestra de dónde sale la forma,
   no un kami de la visualización. Va y vuelve, sin parar.
   ============================================================ */
(() => {
  const svg = document.getElementById("kanji-kami");
  if (!svg) return;
  const nota = document.getElementById("kanji-nota");
  const NS = "http://www.w3.org/2000/svg";
  const sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)");

  // 神 en trazos (caja de 0 a 100): 礻 a la izquierda, 申 a la derecha
  const TRAZOS = [
    [[18, 9], [25, 18]],     // punto
    [[7, 31], [33, 31]],     // horizontal
    [[33, 31], [8, 60]],     // diagonal
    [[21, 46], [21, 97]],    // vertical
    [[25, 53], [33, 63]],    // punto
    [[46, 30], [46, 73]],    // 申 · lado izquierdo
    [[46, 30], [90, 30]],    // arriba
    [[90, 30], [90, 73]],    // lado derecho
    [[46, 51], [90, 51]],    // medio
    [[46, 73], [90, 73]],    // abajo
    [[68, 6], [68, 99]],     // eje que lo atraviesa
  ];
  // cada trazo como brazo: su ritmo
  const RITMO = ["p", "c", "i", "c", "p", "i", "c", "i", "p", "c", "c"];   // continuo · intermitente · puntual
  const C = { x: 50, y: 52 };
  const n = TRAZOS.length;
  // ángulos y largos irregulares, como un kami real (no una estrella pareja)
  const ANG = [-96, -62, -28, 4, 31, 58, 97, 131, 162, 201, 236];
  const LARGO = [34, 22, 40, 27, 18, 36, 25, 39, 21, 30, 26];
  const BRAZOS = TRAZOS.map((_, i) => ({ a: (ANG[i] * Math.PI) / 180, largo: LARGO[i] }));

  const el = (tag, at) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); return e; };
  const defs = el("defs", {});
  const grad = el("radialGradient", { id: "kanji-halo" });
  grad.append(el("stop", { offset: "0", "stop-color": "currentColor", "stop-opacity": ".13" }));
  grad.append(el("stop", { offset: ".55", "stop-color": "currentColor", "stop-opacity": ".05" }));
  grad.append(el("stop", { offset: "1", "stop-color": "currentColor", "stop-opacity": "0" }));
  defs.append(grad); svg.append(defs);
  const halo = el("circle", { cx: C.x, cy: C.y, r: 0, fill: "url(#kanji-halo)", opacity: 0 });
  svg.append(halo);
  const lineas = TRAZOS.map(() => { const l = el("line", { stroke: "currentColor", "stroke-linecap": "round" }); svg.append(l); return l; });
  const anillo = el("circle", { cx: C.x, cy: C.y, r: 0, fill: "none", stroke: "currentColor", "stroke-width": 0.5, opacity: 0 });
  const nucleo = el("circle", { cx: C.x, cy: C.y, r: 0, fill: "currentColor" });
  svg.append(anillo, nucleo);

  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const lim = (v) => Math.max(0, Math.min(1, v));

  let ahoraT = 0;
  function pintar(m) {     // m: 0 = kanji · 1 = kami
    TRAZOS.forEach(([p0, p1], i) => {
      const mi = ease(lim(m * 1.5 - (i / n) * 0.5));        // cada trazo se suelta a su turno
      const { a, largo } = BRAZOS[i];
      const q0 = { x: C.x + Math.cos(a) * 4.5, y: C.y + Math.sin(a) * 4.5 };
      const q1 = { x: C.x + Math.cos(a) * largo, y: C.y + Math.sin(a) * largo };
      // el trazo gira por fuera mientras viaja (no se cruza en línea recta)
      const giro = Math.sin(Math.PI * mi) * 6;
      const resp = 1 + 0.025 * Math.sin(ahoraT * 1.3 + i) * mi;     // respira apenas al llegar
      const x1 = lerp(p0[0], q0.x, mi) + giro * Math.cos(a + 1.2), y1 = lerp(p0[1], q0.y, mi) + giro * Math.sin(a + 1.2);
      const x2 = lerp(p1[0], C.x + (q1.x - C.x) * resp, mi), y2 = lerp(p1[1], C.y + (q1.y - C.y) * resp, mi);
      const l = lineas[i];
      l.setAttribute("x1", x1); l.setAttribute("y1", y1); l.setAttribute("x2", x2); l.setAttribute("y2", y2);
      l.setAttribute("stroke-width", lerp(4.6, 0.9, mi));
      l.setAttribute("opacity", lerp(1, 0.85, mi));
      const r = RITMO[i];
      l.setAttribute("stroke-dasharray", mi < 0.65 ? "none" : r === "i" ? "3.2 2.2" : r === "p" ? "0.01 2.4" : "none");
    });
    const k = ease(lim((m - 0.55) / 0.45));
    nucleo.setAttribute("r", 2.6 * k);
    anillo.setAttribute("r", 5 * k); anillo.setAttribute("opacity", 0.6 * k);
    halo.setAttribute("r", 50 * k); halo.setAttribute("opacity", k);
    if (nota) nota.textContent = m < 0.5 ? "神 · el kanji, trazo a trazo" : "cada trazo, un brazo alrededor de un núcleo";
  }

  const RETENER = 2600, VIAJE = 2400, CICLO = 2 * (RETENER + VIAJE);
  let t0 = performance.now(), visible = false, pedido = null;
  function cuadro(ahora) {
    pedido = null;
    ahoraT = ahora / 1000;
    const t = (ahora - t0) % CICLO;
    let m;
    if (t < RETENER) m = 0;
    else if (t < RETENER + VIAJE) m = (t - RETENER) / VIAJE;
    else if (t < 2 * RETENER + VIAJE) m = 1;
    else m = 1 - (t - 2 * RETENER - VIAJE) / VIAJE;
    pintar(m);
    if (visible && !document.hidden) pedido = requestAnimationFrame(cuadro);
  }
  pintar(0);
  if (sinMovimiento.matches) return;
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && pedido == null) { t0 = performance.now(); pedido = requestAnimationFrame(cuadro); }
  }).observe(svg);
  document.addEventListener("visibilitychange", () => { if (visible && pedido == null) pedido = requestAnimationFrame(cuadro); });
})();

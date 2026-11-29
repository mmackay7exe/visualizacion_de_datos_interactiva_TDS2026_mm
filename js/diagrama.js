/* ============================================================
   Diagrama de ejemplo (paso 01 · Los lugares)
   Dos vistas de un momento inventado, dibujado con las mismas
   reglas que los registrados:
     1 · La figura   — sus partes, con flechas y rótulos
     2 · En su lugar — el mismo kami viaja a una lámina de ejemplo:
                       curvas de nivel, reloj de horas y más kamis
   Cambia solo cada ~8 s hasta que se toca un botón. Respira como
   los demás (KAMI.vida); se pausa fuera de pantalla.
   ============================================================ */
(() => {
  const cv = document.getElementById("diagrama-kami");
  if (!cv) return;
  const fig = cv.closest("figure");
  const ctx = cv.getContext("2d");
  const sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)");
  let W = 0, H = 0, dpr = 1, kami = null, otros = [], visible = false, pedido = null, reloj0 = performance.now();
  let TINTA = "#1E1C1A", TINTA2 = "#6b655c";
  let A = 1;                                   // opacidad de la capa que se está dibujando
  let vista = 0, v = 0, tCambio = 0, manual = false;
  const CICLO_VISTA = 8, VIAJE = 1.3;

  // ---------- momentos de ejemplo (inventados) ----------
  const s = (categoria, tipo, intensidad, patron, fuente) => ({
    categoria, tipo_ficha: tipo, intensidad, intensidad_texto: String(intensidad), patron,
    patron_texto: { C: "continuo", I: "intermitente", P: "puntual" }[patron],
    dura_todo_el_registro: patron === "C", eventos: patron === "C" ? "10 min" : "4", fuente, familia_sonido: null,
  });
  const base = (id, hora, db, sonidos, extra = {}) => ({
    id, lugar: "Ejemplo", ciudad: "Valparaíso", hora_inicio: hora, hora_fin: hora, duracion_min: 10,
    db_min: db - 10, db_prom: db, db_max: db + 10, agrado: 3, peatones_10min: 40, vehiculos_10min: 12, sonidos, ...extra,
  });
  const FICHA = base("EJ-00", "12:00", 68, [
    s("Personas", "H", 5, "I", "conversaciones"),
    s("Personas", "H", 2, "P", "un llamado"),
    s("Tránsito", "V", 4, "I", "buses"),
    s("Máquinas", "M", 3, "C", "grúas"),
    s("Naturaleza", "N", 2, "I", "gaviotas"),
  ]);
  const OTRAS = [
    base("EJ-01", "09:50", 61, [s("Naturaleza", "N", 3, "C", "olas"), s("Personas", "H", 2, "I", "voces")]),
    base("EJ-02", "10:40", 74, [s("Tránsito", "V", 5, "C", "autos"), s("Tránsito", "V", 3, "I", "bocinas"), s("Personas", "H", 3, "I", "voces")]),
    base("EJ-03", "14:10", 57, [s("Naturaleza", "N", 2, "I", "palomas"), s("Personas", "H", 1, "P", "pasos")]),
    base("EJ-04", "15:30", 71, [s("Máquinas", "M", 4, "C", "grúas"), s("Tránsito", "V", 3, "I", "camiones")]),
    base("EJ-05", "17:20", 65, [s("Personas", "H", 4, "I", "música"), s("Tránsito", "V", 2, "I", "micros"), s("Naturaleza", "N", 1, "P", "viento")]),
    base("EJ-06", "18:40", 69, [s("Tránsito", "V", 4, "I", "motos"), s("Personas", "H", 3, "C", "venta")]),
  ];
  const FORMA = { "Personas": "racimo", "Tránsito": "masa", "Máquinas": "láminas", "Naturaleza": "partículas" };

  function medir() {
    const r = cv.getBoundingClientRect();
    W = r.width; H = r.height; dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const css = getComputedStyle(document.documentElement);
    TINTA = css.getPropertyValue("--tinta").trim() || TINTA;
    TINTA2 = css.getPropertyValue("--tinta-2").trim() || TINTA2;
  }

  // ---------- dibujo de apoyo ----------
  const lim = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const mono = (px, peso = 400) => `${peso} ${px}px "IBM Plex Sans", system-ui, sans-serif`;
  function flecha(x0, y0, x1, y1, { punta = true, doble = false, alfa = 0.75 } = {}) {
    ctx.save();
    ctx.strokeStyle = TINTA; ctx.fillStyle = TINTA; ctx.lineWidth = 0.9; ctx.globalAlpha = alfa * A;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    const cabeza = (ax, ay, bx, by) => {
      const a = Math.atan2(by - ay, bx - ax), l = 6;
      ctx.beginPath(); ctx.moveTo(bx, by);
      ctx.lineTo(bx - l * Math.cos(a - 0.4), by - l * Math.sin(a - 0.4));
      ctx.lineTo(bx - l * Math.cos(a + 0.4), by - l * Math.sin(a + 0.4)); ctx.closePath(); ctx.fill();
    };
    if (punta) cabeza(x0, y0, x1, y1);
    if (doble) cabeza(x1, y1, x0, y0);
    ctx.restore();
  }
  function rotulo(x, y, titulo, detalle, alin = "left", color = TINTA) {
    ctx.save();
    ctx.globalAlpha = A; ctx.textAlign = alin; ctx.textBaseline = "alphabetic";
    ctx.fillStyle = color; ctx.font = mono(11, 700);
    ctx.fillText(titulo.toUpperCase(), x, y);
    if (detalle) { ctx.fillStyle = TINTA2; ctx.font = mono(10.5); ctx.fillText(detalle, x, y + 14); }
    ctx.restore();
  }
  const anchoRotulo = (titulo, detalle) => {
    ctx.font = mono(11, 700); let w = ctx.measureText(titulo.toUpperCase()).width;
    if (detalle) { ctx.font = mono(10.5); w = Math.max(w, ctx.measureText(detalle).width); }
    return w;
  };
  // codo: del punto al rótulo con un tramo horizontal (como los rótulos de la ficha)
  function guia(px, py, lx, ly) {
    ctx.save(); ctx.strokeStyle = TINTA; ctx.globalAlpha = 0.35 * A; ctx.lineWidth = 0.8; ctx.setLineDash([2, 3]);
    const mx = lx + (lx > px ? -14 : 14);
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(mx, ly); ctx.lineTo(lx, ly); ctx.stroke();
    ctx.setLineDash([]); ctx.globalAlpha = 0.8 * A; ctx.fillStyle = TINTA;
    ctx.beginPath(); ctx.arc(px, py, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // ---------- lámina de ejemplo ----------
  const HMIN = 9.5, HMAX = 19.25;
  function lamina() {
    const angosto = W < 420;
    const R = Math.min(W * (angosto ? 0.4 : 0.3), H * 0.36);
    return { cx: W * (angosto ? 0.5 : 0.6), cy: H * 0.5, R, curvas: 6 };
  }
  function enLamina(k, L) {
    const a = -Math.PI / 2 + ((k.hora - HMIN) / (HMAX - HMIN)) * 0.92 * Math.PI * 2;
    const r = L.R * (0.16 + 0.72 * (1 - lim((k.f.db_prom - 50) / 30)));
    return { x: L.cx + Math.cos(a) * r, y: L.cy + Math.sin(a) * r, a, r };
  }
  function dibujarLamina(L, t, alfa) {
    if (alfa <= 0.01) return;
    ctx.save();
    // bruma
    const g = ctx.createRadialGradient(L.cx, L.cy, 0, L.cx, L.cy, L.R);
    g.addColorStop(0, `rgba(30,28,26,${0.1 * alfa})`); g.addColorStop(1, "rgba(30,28,26,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(L.cx, L.cy, L.R, 0, Math.PI * 2); ctx.fill();
    // curvas de nivel (como en las láminas del paso)
    ctx.strokeStyle = TINTA; ctx.lineWidth = 0.8;
    const sep = L.R / L.curvas;
    for (let k = 1; k <= L.curvas; k++) {
      ctx.globalAlpha = alfa * (0.42 - 0.22 * (k / L.curvas));
      ctx.beginPath();
      for (let q = 0; q <= 96; q++) {
        const th = -Math.PI / 2 + (q / 96) * Math.PI * 2;
        const rr = sep * k * (1 + 0.07 * Math.sin(3 * th + 1.3 + k * 0.45) + 0.04 * Math.sin(5 * th - 0.9 + k * 0.3));
        const x = L.cx + Math.cos(th) * rr, y = L.cy + Math.sin(th) * rr;
        q ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
    // horas
    ctx.globalAlpha = alfa; ctx.fillStyle = TINTA2; ctx.font = mono(10); ctx.textAlign = "center"; ctx.textBaseline = "middle";
    [[10, "10:00"], [13, "13:00"], [16, "16:00"], [19, "19:00"]].forEach(([h, txt]) => {
      const a = -Math.PI / 2 + ((h - HMIN) / (HMAX - HMIN)) * 0.92 * Math.PI * 2;
      ctx.fillText(txt, L.cx + Math.cos(a) * (L.R + 16), L.cy + Math.sin(a) * (L.R + 16));
    });
    ctx.restore();
  }
  // rótulos de la lámina: reloj, centro = fuerte, curvas, y "este momento"
  function rotulosLamina(L, p) {
    const angosto = W < 420, col = angosto ? 8 : W * 0.03;
    // reloj: arco con flecha por fuera, desde arriba en sentido horario
    const rA = L.R + 30, a0 = -Math.PI / 2 + 0.08, a1 = -Math.PI / 2 + 1.25;
    ctx.save(); ctx.strokeStyle = TINTA; ctx.globalAlpha = 0.6 * A; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.arc(L.cx, L.cy, rA, a0, a1); ctx.stroke();
    const hx = L.cx + Math.cos(a1) * rA, hy = L.cy + Math.sin(a1) * rA, ta = a1 + Math.PI / 2;
    ctx.fillStyle = TINTA; ctx.beginPath(); ctx.moveTo(hx + Math.cos(ta) * 6, hy + Math.sin(ta) * 6);
    ctx.lineTo(hx + Math.cos(ta + 2.5) * 6, hy + Math.sin(ta + 2.5) * 6); ctx.lineTo(hx + Math.cos(ta - 2.5) * 6, hy + Math.sin(ta - 2.5) * 6); ctx.fill();
    ctx.restore();
    if (angosto) {
      rotulo(col, H - 22, "la hora gira como reloj", "más al centro, más fuerte · más curvas, más fuerte el lugar", "left");
      return;
    }
    const ax = L.cx + Math.cos(-Math.PI / 2 + 0.6) * rA, ay = L.cy + Math.sin(-Math.PI / 2 + 0.6) * rA;
    const t1 = "hora del registro", d1 = "gira como un reloj · 09:30 arriba";
    guia(ax, ay, col + anchoRotulo(t1, d1) + 8, H * 0.12 - 6);
    rotulo(col, H * 0.12 - 3, t1, d1);
    // centro = más fuerte: flecha radial hacia el centro, por la izquierda
    const aR = Math.PI * 0.93, x0 = L.cx + Math.cos(aR) * L.R * 0.98, y0 = L.cy + Math.sin(aR) * L.R * 0.98;
    const x1 = L.cx + Math.cos(aR) * L.R * 0.2, y1 = L.cy + Math.sin(aR) * L.R * 0.2;
    flecha(x0, y0, x1, y1, { alfa: 0.6 });
    const t2 = "más al centro", d2 = "más fuerte sonaba (dB)";
    guia(x0, y0, col + anchoRotulo(t2, d2) + 8, H * 0.45 - 6);
    rotulo(col, H * 0.45 - 3, t2, d2);
    // curvas
    const aC = Math.PI * 0.72, cxp = L.cx + Math.cos(aC) * L.R * 0.83, cyp = L.cy + Math.sin(aC) * L.R * 0.83;
    const t3 = "curvas de nivel", d3 = "más curvas, más fuerte el lugar";
    guia(cxp, cyp, col + anchoRotulo(t3, d3) + 8, H * 0.74 - 6);
    rotulo(col, H * 0.74 - 3, t3, d3);
    // este momento: un círculo punteado lo marca
    ctx.save(); ctx.strokeStyle = TINTA; ctx.globalAlpha = 0.55 * A; ctx.setLineDash([2, 3]);
    ctx.beginPath(); ctx.arc(p.x, p.y, 16, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    const t4 = "el kami de ejemplo", d4 = "12:00 · 68 dB";
    const lx = W * 0.97;
    guia(p.x + 12, p.y + 10, lx - anchoRotulo(t4, d4) - 8, H * 0.9 - 6);
    rotulo(lx, H * 0.9 - 3, t4, d4, "right");
  }

  // ---------- la figura: rótulos de sus partes ----------
  function rotulosFigura(cx, cy, sc, puntas, t) {
    const angosto = W < 420;
    const colIzq = angosto ? 6 : W * 0.03, colDer = angosto ? W - 6 : W * 0.97;
    const izq = [], der = [];
    kami.brazos.forEach((b, i) => { const p = puntas[i]; if (p) (p.x < cx ? izq : der).push({ b, p }); });
    const ubicar = (lista, lado) => {
      lista.sort((a, b) => a.p.y - b.p.y);
      let ultimo = -Infinity;
      lista.forEach(({ b, p }) => {
        const y = Math.max(p.y, ultimo + 34); ultimo = y;
        const lx = lado < 0 ? colIzq : colDer;
        const tit = `${b.s.categoria} · ${FORMA[b.s.categoria]}`, det = `int. ${b.s.intensidad} · ${b.s.patron_texto}`;
        const w = anchoRotulo(tit, det);
        guia(p.x, p.y, lado < 0 ? lx + w + 8 : lx - w - 8, y - 6);
        rotulo(lx, y - 3, tit, det, lado < 0 ? "left" : "right", ESPECIES[b.s.categoria].color);
      });
    };
    if (!angosto) { ubicar(izq, -1); ubicar(der, 1); }
    else kami.brazos.forEach((b, i) => {
      const p = puntas[i]; if (!p) return;
      const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy) || 1;
      ctx.save(); ctx.globalAlpha = A; ctx.font = mono(10, 700); ctx.fillStyle = ESPECIES[b.s.categoria].color;
      ctx.textAlign = dx < -4 ? "right" : dx > 4 ? "left" : "center"; ctx.textBaseline = "middle";
      ctx.fillText(b.s.categoria.toUpperCase(), p.x + (dx / d) * 16, p.y + (dy / d) * 16);
      ctx.restore();
    });
    // núcleo
    const vida = KAMI.vida ? KAMI.vida(kami)(t) : { dx: 0, dy: 0 };
    const nx = cx + (vida.dx || 0) * sc, ny = cy + (vida.dy || 0) * sc;
    const lxN = angosto ? 8 : W * 0.03, lyN = H * (angosto ? 0.76 : 0.8);
    flecha(lxN + 118, lyN - 10, nx - 6, ny + 6, { alfa: 0.55 });
    rotulo(lxN, lyN, "núcleo", "el momento · 10 minutos", "left");
    // largo = intensidad
    const iMax = kami.brazos.reduce((m, b, i, a) => (b.s.intensidad > a[m].s.intensidad ? i : m), 0);
    const pm = puntas[iMax];
    if (pm) {
      const dx = pm.x - nx, dy = pm.y - ny, d = Math.hypot(dx, dy) || 1, ox = (-dy / d) * 18, oy = (dx / d) * 18;
      flecha(nx + ox + dx * 0.12, ny + oy + dy * 0.12, pm.x + ox, pm.y + oy, { doble: true, alfa: 0.55 });
      ctx.save(); ctx.globalAlpha = A; ctx.translate((nx + pm.x) / 2 + ox * 1.75, (ny + pm.y) / 2 + oy * 1.75);
      let a = Math.atan2(dy, dx); if (a > Math.PI / 2 || a < -Math.PI / 2) a += Math.PI;
      ctx.rotate(a); ctx.textAlign = "center"; ctx.fillStyle = TINTA2; ctx.font = mono(10);
      ctx.fillText("más largo = más intenso", 0, 0); ctx.restore();
    }
    // halo
    const rh = sc * 30, ah = -2.35, hx = cx + Math.cos(ah) * rh * 0.95, hy = cy + Math.sin(ah) * rh * 0.95;
    if (!angosto) {
      const d = "crece con los dB máx. · se tiñe con lo que sonó";
      guia(hx, hy, colIzq + anchoRotulo("halo · el velo", d) + 8, H * 0.12 - 6);
      rotulo(colIzq, H * 0.12 - 3, "halo · el velo", d, "left");
    }
    // trazo y núcleo hueco
    const py = H - 10, x0 = angosto ? 8 : W * 0.03;
    ctx.save(); ctx.globalAlpha = A; ctx.strokeStyle = TINTA; ctx.lineWidth = 1.2;
    const muestra = (x, dash, txt) => {
      ctx.setLineDash(dash); ctx.beginPath(); ctx.moveTo(x, py - 4); ctx.lineTo(x + 22, py - 4); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = TINTA2; ctx.font = mono(10); ctx.textAlign = "left"; ctx.fillText(txt, x + 28, py); return x + 28 + ctx.measureText(txt).width + 16;
    };
    ctx.fillStyle = TINTA; ctx.font = mono(10, 700); ctx.fillText("TRAZO", x0, py - 16);
    let x = muestra(x0, [], "continuo");
    x = muestra(x, [4, 3], "intermitente");
    x = muestra(x, [1, 4], "puntual");
    if (x + 190 < W) {
      ctx.beginPath(); ctx.arc(x + 6, py - 4, 4, 0, Math.PI * 2); ctx.stroke();
      ctx.fillText("núcleo hueco: reconstruido", x + 16, py);
    }
    ctx.restore();
  }

  function dibujar(ahora) {
    if (!kami || !W) return;
    const t = (ahora - reloj0) / 1000;
    // cambio automático de vista, hasta que alguien toque un botón
    if (!manual && !sinMovimiento.matches && t - tCambio > CICLO_VISTA) ponerVista(1 - vista, false, t);
    const objetivo = vista;
    v = sinMovimiento.matches ? objetivo : lim(v + (objetivo ? 1 : -1) * (1 / 60) / VIAJE);
    const e = ease(v);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const angosto = W < 420;
    const tc = sinMovimiento.matches ? null : t % (window.CAMPO?.CICLO || 60);
    const L = lamina();

    // posición y tamaño del kami de ejemplo: centro (figura) → su lugar en la lámina
    const cxF = W * 0.5, cyF = H * (angosto ? 0.47 : 0.49);
    const scF = Math.min(W, H * 1.25) / (angosto ? 120 : 128), scL = Math.max(0.8, L.R / 125);
    const pL = enLamina(kami, L);
    // viaja en un arco suave
    const arco = Math.sin(Math.PI * e) * 30;
    const cx = lerp(cxF, pL.x, e) + arco * 0.4, cy = lerp(cyF, pL.y, e) - arco;
    const sc = lerp(scF, scL, e);

    dibujarLamina(L, t, e);
    // los otros momentos aparecen en su lugar al final del viaje
    const eo = lim((e - 0.45) / 0.55);
    if (eo > 0.01) otros.forEach((k, i) => {
      const p = enLamina(k, L), a = lim(eo * 1.3 - i * 0.05);
      KAMI.dibujar(ctx, { ...k, x: p.x, y: p.y }, scL * (0.7 + 0.3 * a), a, tc, {});
    });
    // el kami de ejemplo, con su halo (el halo se va al entrar a la lámina)
    const rh = sc * 30;
    if (1 - e > 0.02) {
      ctx.save(); ctx.globalAlpha = 1 - e;
      KAMI.halo(ctx, { ...kami, x: cx, y: cy }, cx, cy, rh, rh, 0.9, dpr, { tinte: 0.75 });
      ctx.restore(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    const puntas = KAMI.dibujar(ctx, { ...kami, x: cx, y: cy }, sc, 1, tc, {}) || [];
    // rótulos: los de la figura se van al empezar a viajar; los de la lámina llegan al final
    A = lim(1 - e * 2.2); if (A > 0.01) rotulosFigura(cx, cy, sc, puntas, t);
    A = lim((e - 0.6) / 0.4); if (A > 0.01) rotulosLamina(L, { x: cx, y: cy });
    A = 1;
  }

  // ---------- botones de vista ----------
  const botones = fig ? [...fig.querySelectorAll("[data-vista]")] : [];
  function ponerVista(n, porMano, t = (performance.now() - reloj0) / 1000) {
    vista = n; tCambio = t;
    if (porMano) manual = true;
    botones.forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.vista === n)));
    arrancar();
  }
  botones.forEach((b) => b.addEventListener("click", () => ponerVista(+b.dataset.vista, true)));

  function cuadro(ahora) {
    pedido = null;
    dibujar(ahora);
    if (visible && !document.hidden && !sinMovimiento.matches) pedido = requestAnimationFrame(cuadro);
  }
  function arrancar() { if (pedido == null && (visible || sinMovimiento.matches)) pedido = requestAnimationFrame(cuadro); }

  function iniciar() {
    kami = CAMPO.prepararKami(FICHA);
    otros = OTRAS.map((f) => CAMPO.prepararKami(f));
    medir();
    new ResizeObserver(() => { medir(); dibujar(performance.now()); }).observe(cv);
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !manual) tCambio = (performance.now() - reloj0) / 1000;   // al llegar, se ve la figura un rato
      arrancar();
    }).observe(cv);
    document.addEventListener("visibilitychange", arrancar);
    dibujar(performance.now());
  }
  const esperar = () => (window.CAMPO?.prepararKami && window.KAMI ? document.fonts.ready.then(iniciar) : setTimeout(esperar, 50));
  esperar();
  window.DIAGRAMA = { vista: (n) => ponerVista(n, true) };
})();

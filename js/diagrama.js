/* ============================================================
   Anatomía de un kami (paso 02)
   Un momento inventado, dibujado con las mismas reglas que los
   registrados, con flechas y rótulos que nombran sus partes.
   Respira como los demás (KAMI.vida); se pausa fuera de pantalla.
   ============================================================ */
(() => {
  const cv = document.getElementById("diagrama-kami");
  if (!cv) return;
  const ctx = cv.getContext("2d");
  const sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)");
  let W = 0, H = 0, dpr = 1, kami = null, visible = false, pedido = null, reloj0 = performance.now();
  let TINTA = "#1E1C1A", TINTA2 = "#6b655c", PAPEL = "#ECE8DF";

  // ---------- el momento de ejemplo (inventado) ----------
  const s = (categoria, tipo, intensidad, patron, fuente) => ({
    categoria, tipo_ficha: tipo, intensidad, intensidad_texto: String(intensidad), patron,
    patron_texto: { C: "continuo", I: "intermitente", P: "puntual" }[patron],
    dura_todo_el_registro: patron === "C", eventos: patron === "C" ? "10 min" : "4", fuente, familia_sonido: null,
  });
  const FICHA = {
    id: "EJ-00", lugar: "Ejemplo", ciudad: "Valparaíso", hora_inicio: "12:00", hora_fin: "12:10", duracion_min: 10,
    db_min: 58, db_prom: 68, db_max: 78, agrado: 3, peatones_10min: 40, vehiculos_10min: 12,
    sonidos: [
      s("Personas", "H", 5, "I", "conversaciones"),
      s("Personas", "H", 2, "P", "un llamado"),
      s("Tránsito", "V", 4, "I", "buses"),
      s("Máquinas", "M", 3, "C", "grúas"),
      s("Naturaleza", "N", 2, "I", "gaviotas"),
    ],
  };
  const FORMA = { "Personas": "racimo", "Tránsito": "masa", "Máquinas": "láminas", "Naturaleza": "partículas" };

  function medir() {
    const r = cv.getBoundingClientRect();
    W = r.width; H = r.height; dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const css = getComputedStyle(document.documentElement);
    TINTA = css.getPropertyValue("--tinta").trim() || TINTA;
    TINTA2 = css.getPropertyValue("--tinta-2").trim() || TINTA2;
    PAPEL = css.getPropertyValue("--papel").trim() || PAPEL;
  }

  // ---------- dibujo de apoyo ----------
  const mono = (px, peso = 400) => `${peso} ${px}px "IBM Plex Mono", monospace`;
  function flecha(x0, y0, x1, y1, { punta = true, doble = false, guion = null, alfa = 0.75 } = {}) {
    ctx.save();
    ctx.strokeStyle = TINTA; ctx.fillStyle = TINTA; ctx.lineWidth = 0.9; ctx.globalAlpha = alfa;
    if (guion) ctx.setLineDash(guion);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.setLineDash([]);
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
    ctx.textAlign = alin; ctx.textBaseline = "alphabetic";
    ctx.fillStyle = color; ctx.font = mono(11, 700);
    ctx.fillText(titulo.toUpperCase(), x, y);
    if (detalle) { ctx.fillStyle = TINTA2; ctx.font = mono(10.5); ctx.fillText(detalle, x, y + 14); }
    ctx.restore();
  }
  // codo: del punto al rótulo con un tramo horizontal (como los rótulos de la ficha)
  function guia(px, py, lx, ly) {
    ctx.save(); ctx.strokeStyle = TINTA; ctx.globalAlpha = 0.35; ctx.lineWidth = 0.8; ctx.setLineDash([2, 3]);
    const mx = lx + (lx > px ? -14 : 14);
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(mx, ly); ctx.lineTo(lx, ly); ctx.stroke();
    ctx.setLineDash([]); ctx.globalAlpha = 0.8; ctx.fillStyle = TINTA;
    ctx.beginPath(); ctx.arc(px, py, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function dibujar(ahora) {
    if (!kami || !W) return;
    const t = (ahora - reloj0) / 1000;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const angosto = W < 420;
    const cx = W * 0.5, cy = H * (angosto ? 0.47 : 0.49);
    const sc = Math.min(W, H * 1.25) / (angosto ? 120 : 128);

    // halo (el velo)
    const rh = sc * 30;
    KAMI.halo(ctx, { ...kami, x: cx, y: cy }, cx, cy, rh, rh, 0.9, dpr, { tinte: 0.75 });
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // el kami
    const tc = sinMovimiento.matches ? null : t % (window.CAMPO?.CICLO || 60);
    const puntas = KAMI.dibujar(ctx, { ...kami, x: cx, y: cy }, sc, 1, tc, {}) || [];

    // rótulos de cada brazo: a la derecha o a la izquierda según hacia dónde apunta
    const colIzq = angosto ? 6 : W * 0.03, colDer = angosto ? W - 6 : W * 0.97;
    const izq = [], der = [];
    kami.brazos.forEach((b, i) => {
      const p = puntas[i]; if (!p) return;
      (p.x < cx ? izq : der).push({ b, p });
    });
    const ubicar = (lista, lado) => {
      lista.sort((a, b) => a.p.y - b.p.y);
      let ultimo = -Infinity;
      lista.forEach(({ b, p }) => {
        const y = Math.max(p.y, ultimo + 34);
        ultimo = y;
        const lx = lado < 0 ? colIzq : colDer;
        const tit = `${b.s.categoria} · ${FORMA[b.s.categoria]}`, det = `int. ${b.s.intensidad} · ${b.s.patron_texto}`;
        ctx.font = mono(11, 700); let w = ctx.measureText(tit.toUpperCase()).width;
        ctx.font = mono(10.5); w = Math.max(w, ctx.measureText(det).width);
        guia(p.x, p.y, lado < 0 ? lx + w + 8 : lx - w - 8, y - 6);
        rotulo(lx, y - 3, tit, det, lado < 0 ? "left" : "right", ESPECIES[b.s.categoria].color);
      });
    };
    if (!angosto) { ubicar(izq, -1); ubicar(der, 1); }
    else {   // celular: el nombre del tipo junto a cada punta, hacia afuera
      kami.brazos.forEach((b, i) => {
        const p = puntas[i]; if (!p) return;
        const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy) || 1;
        ctx.save(); ctx.font = mono(10, 700); ctx.fillStyle = ESPECIES[b.s.categoria].color;
        ctx.textAlign = dx < -4 ? "right" : dx > 4 ? "left" : "center"; ctx.textBaseline = "middle";
        ctx.fillText(b.s.categoria.toUpperCase(), p.x + (dx / d) * 16, p.y + (dy / d) * 16);
        ctx.restore();
      });
    }

    // núcleo
    const vida = KAMI.vida ? KAMI.vida(kami)(t) : { dx: 0, dy: 0 };
    const nx = cx + (vida.dx || 0) * sc, ny = cy + (vida.dy || 0) * sc;
    // núcleo: rótulo abajo a la izquierda, con flecha al centro
    const lxN = angosto ? 8 : W * 0.03, lyN = H * (angosto ? 0.76 : 0.8);
    flecha(lxN + 118, lyN - 10, nx - 6, ny + 6, { alfa: 0.55 });
    rotulo(lxN, lyN, "núcleo", "el momento · 10 minutos", "left");

    // largo = intensidad: flecha doble paralela al brazo más intenso
    const iMax = kami.brazos.reduce((m, b, i, a) => (b.s.intensidad > a[m].s.intensidad ? i : m), 0);
    const pm = puntas[iMax];
    if (pm) {
      const dx = pm.x - nx, dy = pm.y - ny, d = Math.hypot(dx, dy) || 1, ox = (-dy / d) * 18, oy = (dx / d) * 18;
      flecha(nx + ox + dx * 0.12, ny + oy + dy * 0.12, pm.x + ox, pm.y + oy, { doble: true, alfa: 0.55 });
      ctx.save(); ctx.translate((nx + pm.x) / 2 + ox * 1.75, (ny + pm.y) / 2 + oy * 1.75);
      let a = Math.atan2(dy, dx); if (a > Math.PI / 2 || a < -Math.PI / 2) a += Math.PI;
      ctx.rotate(a); ctx.textAlign = "center"; ctx.fillStyle = TINTA2; ctx.font = mono(10);
      ctx.fillText("más largo = más intenso", 0, 0); ctx.restore();
    }

    // halo: rótulo en su borde
    const ah = -2.35, hx = cx + Math.cos(ah) * rh * 0.95, hy = cy + Math.sin(ah) * rh * 0.95;
    if (!angosto) {
      ctx.font = mono(10.5); const wh = ctx.measureText("crece con los dB máx. · se tiñe con lo que sonó").width;
      guia(hx, hy, colIzq + wh + 8, H * 0.12 - 6);
      rotulo(colIzq, H * 0.12 - 3, "halo · el velo", "crece con los dB máx. · se tiñe con lo que sonó", "left");
    }

    // pie: ritmo del trazo y núcleo hueco
    const py = H - 10, x0 = angosto ? 8 : W * 0.03;
    ctx.save(); ctx.strokeStyle = TINTA; ctx.lineWidth = 1.2; ctx.globalAlpha = 0.8;
    const muestra = (x, dash, txt) => {
      ctx.setLineDash(dash); ctx.beginPath(); ctx.moveTo(x, py - 4); ctx.lineTo(x + 22, py - 4); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = TINTA2; ctx.font = mono(10); ctx.textAlign = "left"; ctx.fillText(txt, x + 28, py); return x + 28 + ctx.measureText(txt).width + 16;
    };
    {
      ctx.fillStyle = TINTA; ctx.font = mono(10, 700); ctx.fillText("TRAZO", x0, py - 16);
      let x = muestra(x0, [], "continuo");
      x = muestra(x, [4, 3], "intermitente");
      x = muestra(x, [1, 4], "puntual");
      if (x + 190 < W) {
        ctx.beginPath(); ctx.arc(x + 6, py - 4, 4, 0, Math.PI * 2); ctx.setLineDash([]); ctx.stroke();
        ctx.fillText("núcleo hueco: reconstruido", x + 16, py);
      }
    }
    ctx.restore();
  }

  function cuadro(ahora) {
    pedido = null;
    dibujar(ahora);
    if (visible && !document.hidden && !sinMovimiento.matches) pedido = requestAnimationFrame(cuadro);
  }
  const arrancar = () => { if (pedido == null && visible) pedido = requestAnimationFrame(cuadro); };

  function iniciar() {
    kami = CAMPO.prepararKami(FICHA);
    medir();
    new ResizeObserver(() => { medir(); dibujar(performance.now()); }).observe(cv);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; arrancar(); }).observe(cv);
    document.addEventListener("visibilitychange", arrancar);
    dibujar(performance.now());
  }
  const esperar = () => (window.CAMPO?.prepararKami && window.KAMI ? document.fonts.ready.then(iniciar) : setTimeout(esperar, 50));
  esperar();
})();

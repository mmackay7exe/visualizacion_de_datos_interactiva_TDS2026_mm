/* ============================================================
   Portada · adorno vivo
   Los 46 momentos reales (kamis) rotan entre tres formas de verse,
   siempre en movimiento suave:
     0 · Constelación  — hora (→) × dB promedio (↑)
     1 · Curvas        — cada ciudad como campo de curvas de nivel;
                         los momentos orbitan como un reloj
     2 · El puerto     — el agua, los cerros, y los momentos sobre la
                         costa (más alto = más fuerte)
   Entre una forma y otra, cada kami viaja en un arco a su turno
   (por hora) y los fondos se funden. Es un adorno: tinta tenue,
   el color solo en los sonidos. Con "reducir movimiento" queda
   quieto en la constelación.
   ============================================================ */
(() => {
  const cv = document.getElementById("portada-lienzo");
  const sec = document.getElementById("portada");
  if (!cv || !sec) return;
  const ctx = cv.getContext("2d");
  const sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)");
  const MAR = [74, 104, 128];
  const RETENER = 7.5, VIAJE = 2.8;              // segundos en cada forma · duración del cambio
  const NOMBRES = ["constelación", "curvas", "puerto"];
  let TINTA = "#1E1C1A", PAPEL = "#ECE8DF";
  let W = 0, H = 0, dpr = 1, region = null, ks = [], visible = true, pedido = null;
  let forma = 0, desde = 0, tCambio = 0, reloj0 = performance.now();

  const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const lerp = (a, b, t) => a + (b - a) * t;
  const azar = (i, j) => { const x = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return x - Math.floor(x); };
  const nivel = (k) => lim((k.f.db_prom - 50) / 30);
  const enHora = (k) => lim((k.hora - 9.5) / 10, -0.03, 1.03);

  function medir() {
    const r = sec.getBoundingClientRect();
    W = r.width; H = r.height; dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + "px"; cv.style.height = H + "px";
    const css = getComputedStyle(document.documentElement);
    TINTA = css.getPropertyValue("--tinta").trim() || TINTA;
    PAPEL = css.getPropertyValue("--papel").trim() || PAPEL;
    // zona del adorno: la mitad derecha en pantalla ancha; abajo en celular
    region = W >= 760
      ? { x: W * 0.575, y: H * 0.1, w: W * 0.415, h: H * 0.8, sc: Math.min(0.66, W / 2200) }
      : (() => { const alto = window.innerHeight * 0.34;   // celular: franja propia bajo los pasos
          return { x: W * 0.05, y: H - alto - 16, w: W * 0.9, h: alto, sc: 0.42 }; })();
  }

  // ---------- posiciones de cada forma (con movimiento propio) ----------
  function pos(k, f, t, i) {
    const { x: rx, y: ry, w: rw, h: rh } = region;
    const s = (k.semilla % 997) / 97;
    if (f === 0) {                       // constelación: flota apenas
      return {
        x: rx + rw * (0.05 + 0.9 * enHora(k)) + Math.sin(t * 0.23 + s) * 6,
        y: ry + rh * (0.12 + 0.72 * (1 - nivel(k))) + Math.cos(t * 0.19 + s * 1.3) * 7,
      };
    }
    if (f === 1) {                       // curvas: orbitan despacio
      const c = campos()[k.f.ciudad === "Buenos Aires" ? 1 : 0];
      const a = -Math.PI / 2 + enHora(k) * Math.PI * 2 + t * 0.035 * (c.giro);
      const rr = c.R * (0.2 + 0.72 * (1 - nivel(k)));
      return { x: c.x + Math.cos(a) * rr, y: c.y + Math.sin(a) * rr * 0.92 };
    }
    // puerto: se mecen sobre el agua
    const agua = aguaY();
    const x = rx + rw * (0.04 + 0.92 * enHora(k));
    return { x, y: agua - rh * (0.05 + 0.5 * nivel(k)) + Math.sin(t * 0.6 + x * 0.02) * 3 };
  }
  const aguaY = () => region.y + region.h * 0.83;
  function campos() {
    const { x: rx, y: ry, w: rw, h: rh } = region, m = Math.min(rw, rh);
    return [
      { x: rx + rw * 0.42, y: ry + rh * 0.45, R: m * 0.46, n: 8, fase: 1.3, giro: 1, nombre: "VALPARAÍSO" },
      { x: rx + rw * 0.9, y: ry + rh * 0.88, R: m * 0.16, n: 5, fase: 4.1, giro: -1.4, nombre: "BUENOS AIRES" },
    ];
  }

  // ---------- fondos ----------
  function fondoConstelacion(a, t) {
    if (a <= 0.01) return;
    const { x: rx, y: ry, w: rw, h: rh } = region;
    ctx.save(); ctx.strokeStyle = TINTA; ctx.fillStyle = TINTA; ctx.lineWidth = 1;
    ctx.font = `${10}px "IBM Plex Sans", system-ui, sans-serif`; ctx.textAlign = "center";
    for (let h = 10; h <= 18; h += 2) {
      const x = rx + rw * (0.05 + 0.9 * ((h - 9.5) / 10));
      ctx.globalAlpha = a * 0.13; ctx.setLineDash([2, 6]);
      ctx.beginPath(); ctx.moveTo(x, ry + rh * 0.06); ctx.lineTo(x, ry + rh * 0.9); ctx.stroke();
      ctx.setLineDash([]); ctx.globalAlpha = a * 0.45; ctx.fillText(`${h}:00`, x, ry + rh * 0.9 + 16);
    }
    ctx.textAlign = "left"; ctx.globalAlpha = a * 0.45;
    ctx.fillText("↑ más fuerte", rx + rw * 0.05 - 4, ry + rh * 0.06 - 8);
    ctx.restore();
  }
  function curva(cx, cy, R, fase, t) {
    ctx.beginPath();
    for (let i = 0; i <= 90; i++) {
      const a = (i / 90) * Math.PI * 2;
      const rr = R * (1 + 0.05 * Math.sin(3 * a + fase + t * 0.15) + 0.035 * Math.sin(5 * a + fase * 1.7 - t * 0.1));
      const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * 0.92;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath();
  }
  function fondoCurvas(a, t) {
    if (a <= 0.01) return;
    ctx.save(); ctx.strokeStyle = TINTA; ctx.lineWidth = 1;
    campos().forEach((c) => {
      for (let i = c.n; i >= 1; i--) {
        ctx.globalAlpha = a * (0.06 + 0.1 * (1 - i / c.n));
        curva(c.x, c.y, c.R * (0.12 + 0.88 * (i / c.n)) * 1.08, c.fase + i * 0.6, t);
        ctx.stroke();
      }
      ctx.globalAlpha = a * 0.5; ctx.fillStyle = TINTA; ctx.font = `10px "IBM Plex Sans", system-ui, sans-serif`; ctx.textAlign = "center";
      const n = ks.filter((k) => (k.f.ciudad === "Buenos Aires") === (c.nombre === "BUENOS AIRES")).length;
      ctx.fillText(`${c.nombre} · ${n}`, c.x, c.y - c.R * 1.08 - 10);
    });
    ctx.restore();
  }
  function pico(bx, by, bw, alto, q, alfa) {
    const A = { x: bx - bw / 2, y: by }, B = { x: bx + bw / 2, y: by };
    const P = { x: bx + (q - 0.5) * bw * 0.3, y: by - alto }, F = { x: bx + bw * 0.12, y: by + bw * 0.1 };
    ctx.save();
    ctx.fillStyle = PAPEL; ctx.globalAlpha = Math.min(1, alfa * 3) * 0.85;
    ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(P.x, P.y); ctx.lineTo(B.x, B.y); ctx.lineTo(F.x, F.y); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = TINTA; ctx.lineWidth = 0.9; ctx.globalAlpha = alfa * 0.24;
    ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(P.x, P.y); ctx.lineTo(B.x, B.y); ctx.moveTo(P.x, P.y); ctx.lineTo(F.x, F.y); ctx.stroke();
    ctx.globalAlpha = alfa * 0.09; ctx.lineWidth = 0.6;
    for (let i = 1; i < 5; i++) { const s = i / 5; ctx.beginPath(); ctx.moveTo(lerp(P.x, B.x, s), lerp(P.y, B.y, s)); ctx.lineTo(lerp(P.x, F.x, s * 0.9), lerp(P.y, F.y, s)); ctx.stroke(); }
    ctx.restore();
  }
  function fondoPuerto(a, t) {
    if (a <= 0.01) return;
    const { x: rx, w: rw, h: rh } = region, agua = aguaY();
    // cerros al fondo (suben al aparecer)
    const sube = (1 - a) * rh * 0.08;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 9; i++) {
      const bx = rx + rw * (0.02 + i / 8.4) + (j % 2) * rw * 0.05 + (azar(i, j) - 0.5) * rw * 0.04;
      const bw = rw * (0.1 + azar(i, j + 7) * 0.08), alto = rh * (0.07 + azar(i, j + 3) * 0.11) * (1 - j * 0.15);
      pico(bx, agua - rh * 0.005 - j * rh * 0.035 + sube, bw, alto, azar(i, j + 5), a * (0.32 + 0.1 * j));
    }
    // costa y agua
    ctx.save();
    ctx.strokeStyle = TINTA; ctx.globalAlpha = a * 0.3; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(rx - 30, agua); ctx.lineTo(W, agua); ctx.stroke();
    ctx.fillStyle = `rgb(${MAR})`;
    const fin = H;
    for (let y = agua + 9, f = 0; y < fin; y += 11, f++) {
      for (let x = rx - 40 + (f % 2) * 7; x < W; x += 14) {
        const borde = lim((x - rx + 40) / 160);
        const cresta = 0.5 + 0.5 * Math.sin(x * 0.03 - t * 1.1 + f * 0.7);
        ctx.globalAlpha = a * borde * (0.12 + 0.38 * cresta) * (0.55 + 0.45 * lim((y - agua) / 120));
        ctx.beginPath(); ctx.arc(x, y + Math.sin(x * 0.045 + t * 0.9 + f) * 2.2, 1.25, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }
  // en el puerto, cada momento cuelga de una línea punteada hasta el agua
  function hilos(a, puntos) {
    if (a <= 0.01) return;
    const agua = aguaY();
    ctx.save(); ctx.strokeStyle = TINTA; ctx.lineWidth = 1; ctx.setLineDash([1, 4]); ctx.globalAlpha = a * 0.2;
    puntos.forEach((p) => { ctx.beginPath(); ctx.moveTo(p.x, p.y + 6); ctx.lineTo(p.x, agua); ctx.stroke(); });
    ctx.restore();
  }

  // ---------- cuadro ----------
  function dibujar(ahora) {
    const t = (ahora - reloj0) / 1000;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (!ks.length || !region) return;
    const quieto = sinMovimiento.matches;
    // en qué parte del ciclo estamos
    let m = 1;                                       // avance del cambio 0..1
    if (!quieto) {
      const pasado = t - tCambio;
      if (pasado > RETENER + VIAJE) { desde = forma; forma = (forma + 1) % 3; tCambio = t; }
      m = lim((t - tCambio) / VIAJE);
      if (t - tCambio < 0.01 && desde === forma) m = 1;
    }
    const pesos = [0, 0, 0];
    const mf = ease(lim(m * 1.25 - 0.1));
    pesos[forma] += mf; pesos[desde] += 1 - mf;
    if (desde === forma) { pesos.fill(0); pesos[forma] = 1; }

    fondoConstelacion(pesos[0], t);
    fondoCurvas(pesos[1], t);
    fondoPuerto(pesos[2], t);

    const orden = ks;
    const puntos = orden.map((k, i) => {
      const d = i / Math.max(1, orden.length - 1);
      const p = ease(lim((m - d * 0.45) / 0.55));     // cada uno sale a su turno (por hora)
      const a = pos(k, desde, t, i), b = pos(k, forma, t, i);
      const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy) || 1;
      const arco = Math.sin(Math.PI * p) * Math.min(90, 0.22 * dist) * ((k.semilla & 1) ? 1 : -1);
      return { k, x: lerp(a.x, b.x, p) - (dy / dist) * arco, y: lerp(a.y, b.y, p) + (dx / dist) * arco, p };
    });
    hilos(pesos[2], puntos);
    const tc = quieto ? null : t % (window.CAMPO?.CICLO || 60);
    puntos.forEach(({ k, x, y, p }) => {
      // mientras viajan se achican un poco: se lee como un vuelo, no como un salto
      const sc = region.sc * (1 - 0.18 * Math.sin(Math.PI * p));
      KAMI.dibujar(ctx, { ...k, x, y }, sc, 0.92, tc, {});
    });
  }

  function cuadro(ahora) {
    pedido = null;
    dibujar(ahora);
    if (visible && !document.hidden && !sinMovimiento.matches) pedido = requestAnimationFrame(cuadro);
  }
  const arrancar = () => { if (pedido == null && visible) pedido = requestAnimationFrame(cuadro); };

  function iniciar() {
    ks = [...CAMPO.todos()].sort((a, b) => a.hora - b.hora);
    medir();
    new ResizeObserver(() => { medir(); dibujar(performance.now()); }).observe(sec);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; arrancar(); }).observe(sec);
    document.addEventListener("visibilitychange", arrancar);
    sinMovimiento.addEventListener?.("change", () => { arrancar(); dibujar(performance.now()); });
    tCambio = (performance.now() - reloj0) / 1000;
    dibujar(performance.now());
    arrancar();
  }
  const esperar = () => (window.CAMPO?.todos().length && window.KAMI ? iniciar() : setTimeout(esperar, 50));
  if (window.CAMPO?.todos().length) iniciar();
  else document.addEventListener("datos-listos", esperar, { once: true });
  window.PORTADA = { ir: (f) => { desde = forma; forma = f; tCambio = (performance.now() - reloj0) / 1000; }, nombres: NOMBRES };
})();

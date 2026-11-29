/* =========================================================
   Forma de un kami (plana, como la primera versión, pulida)
   Reglas de datos (reglas_especies.md §1–§3), sin cambios:
     · un brazo por sonido · largo = intensidad (8 + i × 7)
     · trazo del tallo = patrón · color = especie
     · movimiento propio de cada especie · textura según agrado
   Lo que cambia respecto de la primera versión (solo forma):
     · los brazos se agrupan por especie y entre grupos queda un
       hueco: los sonidos tienen más aire entre sí;
     · cada cabeza se limita a su "cuña" (el espacio angular de su
       brazo), así se tocan apenas, sin taparse;
     · bordes limpios: cada punto lleva un filo de papel que lo
       separa del de al lado cuando se montan.
   API: window.KAMI.dibujar(ctx, kami, escala, alfa, tc, opciones) → puntas[]
        KAMI.angulos(kami) · KAMI.muestra(canvas, especie) · KAMI.halo(...)
   ========================================================= */

(() => {
  const TINTA = "#1E1C1A", PAPEL = "#ECE8DF";
  const ORDEN = ["Personas", "Tránsito", "Máquinas", "Naturaleza"];
  const TRAZO = { C: [], I: [5, 3], P: [2, 2] };
  const OPACIDAD = { C: 1, I: 0.82, P: 0.65 };

  function azar(semilla) {
    let a = semilla >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let x = Math.imul(a ^ (a >>> 15), 1 | a);
      x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const rgb = (c, al = 1) => `rgba(${c[0]},${c[1]},${c[2]},${al})`;
  const colorDe = (e) => (typeof ESPECIES !== "undefined" ? ESPECIES[e]?.color : null) || "#999999";

  // Ángulos: brazos agrupados por especie (orden fijo), con un hueco entre grupos.
  // Empieza arriba y gira en sentido horario. Devuelve también la cuña de cada brazo.
  function angulos(k) {
    const n = k.brazos.length;
    if (!n) return { ang: [], cuna: [] };
    const grupos = ORDEN.map((e) => k.brazos.map((b, i) => (b.s.categoria === e ? i : -1)).filter((i) => i >= 0)).filter((g) => g.length);
    const HUECO = grupos.length > 1 ? 0.7 : 0;                  // hueco entre especies, en "brazos"
    const total = n + HUECO * grupos.length;
    const paso = (Math.PI * 2) / total;
    const ang = [], cuna = [];
    let x = -Math.PI / 2 + paso / 2;
    grupos.forEach((g) => {
      g.forEach((i) => { ang[i] = x; cuna[i] = Math.min(Math.PI / 2.6, paso / 2); x += paso; });
      x += HUECO * paso;
    });
    if (n === 1) cuna[0] = Math.PI / 3;
    return { ang, cuna };
  }

  // Estallido del tránsito: sube a 125 % en 0,15 s y vuelve en 0,9 s
  function estallido(plan, tc) {
    const CICLO = window.CAMPO?.CICLO ?? 20;
    let dt = Infinity;
    for (const a of plan.inicios) { const d = (((tc - a) % CICLO) + CICLO) % CICLO; if (d < dt) dt = d; }
    if (dt < 0.15) return 1 + 0.25 * (dt / 0.15);
    if (dt < 1.05) return 1.25 - 0.25 * ((dt - 0.15) / 0.9);
    return 1;
  }

  // ---------- Vida: el cuerpo entero se mueve como uno solo ----------
  // · respiración  ← nivel promedio (dB): más fuerte, pulso más rápido y amplio
  //                  (50 dB ≈ una cada 6 s · 80 dB ≈ una cada 2 s)
  // · regularidad  ← rango dB máx − mín: estable = parejo; inestable = se acelera y se corta
  // · deriva       ← peatones + vehículos en 10 min: más flujo, más se desplaza en su sitio
  // Los brazos siguen al núcleo con retraso (más largos, más retraso), como tentáculos.
  const lim01 = (v) => Math.min(1, Math.max(0, v));
  function vida(k) {
    const f = k.f || {};
    const nv = lim01(((f.db_prom ?? 65) - 50) / 30);
    const P = 6 - 4 * nv, A = 0.025 + 0.045 * nv;
    const rango = f.db_max != null && f.db_min != null ? f.db_max - f.db_min : 15;
    const irr = lim01((rango - 10) / 25);
    const flujo = (f.peatones_10min ?? 0) + (f.vehiculos_10min ?? 0);
    const der = lim01(Math.log10(1 + flujo) / Math.log10(600));
    const s = (k.semilla % 1000) / 159;
    const m = 0.5 + 4 * der;
    return (tt) => {
      const fase = (2 * Math.PI * tt) / P + irr * (1.3 * Math.sin(tt * 1.7 + s) + 0.8 * Math.sin(tt * 0.63 + 2 * s));
      const amp = A * (1 + irr * 0.6 * Math.sin(tt * 0.9 + s));
      return {
        esc: 1 + amp * Math.sin(fase),
        dx: (m * (Math.sin(tt * 0.31 + s) + 0.5 * Math.sin(tt * 0.73 + 2 * s))) / 1.5,
        dy: (m * (Math.cos(tt * 0.27 + 2 * s) + 0.5 * Math.sin(tt * 0.59 + s))) / 1.5,
      };
    };
  }

  const punto = (c, x, y, r, filo) => {
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    if (filo) c.stroke();
  };

  // opts: angulos[] (opcional), apagadas Set, marcado, sinFilo
  function dibujar(c, k, sc, a, tc, opts = {}) {
    const { ang, cuna } = opts.angulos ? { ang: opts.angulos, cuna: opts.angulos.map(() => Math.PI / 6) } : angulos(k);
    const anim = tc != null;
    const tiembla = k.textura === "aspero" ? 1.3 * sc : 0;
    const filo = !opts.sinFilo && sc >= 0.55;
    const puntas = [];
    // vida: solo cuando hay animación (tc) y no se pide quietud
    const V = anim && !opts.quieto ? vida(k) : null;
    const ahora = performance.now() / 1000;
    const nucleo = V ? V(ahora) : { esc: 1, dx: 0, dy: 0 };
    const x0 = k.x + nucleo.dx * sc, y0 = k.y + nucleo.dy * sc;
    const R0 = 3.4 * sc + 1.5;                // los tallos nacen fuera del núcleo

    c.save();
    c.lineCap = k.textura === "fluido" ? "round" : "butt";
    c.lineJoin = "round";
    c.strokeStyle = TINTA;

    // 1) tallos (debajo de todo)
    const geo = k.brazos.map((b, idx) => {
      const { s } = b;
      const i = s.intensidad ?? 1;
      const L0 = (8 + (s.intensidad == null ? 1 : i) * 7) * sc;
      const th = ang[idx] ?? b.angulo;
      let ux = Math.cos(th), uy = Math.sin(th);
      let L = L0;
      if (V) {   // la punta sigue al núcleo con retraso
        const st = V(ahora - (0.12 + 0.5 * (L0 / (43 * sc))));
        const tx = k.x + st.dx * sc + ux * L0 * st.esc - x0, ty = k.y + st.dy * sc + uy * L0 * st.esc - y0;
        L = Math.hypot(tx, ty) || L0; ux = tx / L; uy = ty / L;
      }
      const rnd = azar(k.semilla + idx * 7919);
      const j = () => (tiembla ? (rnd() - 0.5) * 2 * tiembla * (anim ? Math.cos(tc * 18 + idx) : 1) : 0);
      const x1 = x0 + ux * L + j(), y1 = y0 + uy * L + j();
      puntas[idx] = { x: x1, y: y1 };
      const apagada = opts.apagadas?.has(s.categoria);
      const lv = !anim || apagada ? 1 : CAMPO.nivel(b.plan, tc, k.textura);
      c.globalAlpha = a * (apagada ? 0.18 : 0.5 * (0.45 + 0.55 * lv));
      c.lineWidth = Math.max(0.6, 0.7 * sc);
      c.setLineDash(apagada ? [2, 3] : s.intensidad == null ? [2, 2] : TRAZO[s.patron] || []);
      // tránsito: el tallo termina donde empiezan las líneas de velocidad
      const corte = s.categoria === "Tránsito" && !apagada ? Math.min(L * 0.55, (3.4 + i * 1.5) * sc * 1.62 + 1.3 * sc) : 0;
      c.beginPath(); c.moveTo(x0 + ux * R0 * 0.6, y0 + uy * R0 * 0.6); c.lineTo(x1 - ux * corte, y1 - uy * corte); c.stroke();
      c.setLineDash([]);
      return { b, s, i, L, ux, uy, x1, y1, rnd, j, apagada, lv, cuna: cuna[idx] ?? Math.PI / 6 };
    });

    // 2) cabezas, en el orden de los brazos (las de una misma especie se tocan apenas)
    c.strokeStyle = PAPEL;
    geo.forEach(({ b, s, i, L, ux, uy, x1, y1, rnd, j, apagada, lv, cuna: w }) => {
      const color = colorDe(s.categoria);
      const px = -uy, py = ux;
      const ancho = (d) => d * Math.sin(w) * 0.85;   // medio ancho disponible a distancia d
      if (apagada) {
        c.globalAlpha = a * 0.35; c.strokeStyle = color; c.lineWidth = 0.8;
        c.beginPath(); c.arc(x1, y1, 2.2 * sc, 0, Math.PI * 2); c.stroke();
        c.strokeStyle = PAPEL;
        return;
      }
      const al = a * lv * (OPACIDAD[s.patron] ?? 0.8);
      c.fillStyle = color;
      c.globalAlpha = al;
      c.lineWidth = Math.max(0.5, 0.55 * sc);

      if (s.categoria === "Personas") {
        const br = anim ? 1 + 0.08 * Math.sin((2 * Math.PI * tc) / 4 + b.fase) : 1;
        for (let n = 0; n < 3; n++) {
          const d = L * (0.5 + 0.25 * n) * br;
          const cx = x0 + ux * d, cy = y0 + uy * d;
          const rMax = Math.min(4.4 * sc, ancho(d)) * br;
          for (let q = 0; q < Math.floor(2 + i * 1.6); q++) {
            const r = Math.sqrt(rnd()) * rMax, u = rnd() * Math.PI * 2, rr = (0.95 + rnd() * 0.8) * sc;
            punto(c, cx + Math.cos(u) * r + j(), cy + Math.sin(u) * r + j(), rr, filo);
          }
        }
      } else if (s.categoria === "Tránsito") {
        // un bloque (el vehículo) en la punta, con líneas de velocidad detrás
        const e = anim ? estallido(b.plan, tc) : 1;
        const bl = (3.4 + i * 1.5) * sc * e;                                   // largo del bloque
        const bw = Math.min(bl * 0.36, ancho(L) * 1.1 + 1.2 * sc);               // medio alto (bloque más ancho que alto)
        const fx = x1 + j(), fy = y1 + j();                                     // frente del bloque
        const bx = fx - ux * bl, by = fy - uy * bl;                             // parte trasera
        c.globalAlpha = al * 0.95;
        c.beginPath();
        c.moveTo(bx + px * bw, by + py * bw); c.lineTo(fx + px * bw, fy + py * bw);
        c.lineTo(fx - px * bw, fy - py * bw); c.lineTo(bx - px * bw, by - py * bw);
        c.closePath(); c.fill();
        if (filo) c.stroke();
        // líneas de velocidad: tres trazos cortos, se estiran y encogen con el paso
        c.strokeStyle = color; c.lineCap = "butt"; c.lineWidth = Math.max(0.6, bw * 0.28);
        const gap = 0.9 * sc;
        [-0.68, 0, 0.68].forEach((o, q) => {
          const largo = bl * 0.62 * (anim ? 0.75 + 0.25 * Math.sin(tc * 3.1 + b.fase + q * 1.7) : 1);
          const ox = px * bw * o, oy = py * bw * o;
          c.globalAlpha = al * 0.85;
          c.beginPath();
          c.moveTo(bx - ux * gap + ox, by - uy * gap + oy);
          c.lineTo(bx - ux * (gap + largo) + ox, by - uy * (gap + largo) + oy);
          c.stroke();
        });
        c.strokeStyle = PAPEL; c.lineWidth = Math.max(0.6, 0.7 * sc);
      } else if (s.categoria === "Máquinas") {
        const v = anim ? 1.4 * sc * Math.sin(2 * Math.PI * 12 * tc + b.fase) * lv : 0;
        const n = Math.floor(1 + i * 1.2);
        const sep = Math.min(2.4 * sc, (ancho(L) * 1.8) / Math.max(1, n - 1));
        c.strokeStyle = color; c.lineWidth = Math.max(1, 1.1 * sc); c.lineCap = "butt";
        for (let q = 0; q < n; q++) {
          const off = (q - (n - 1) / 2) * sep + v;
          c.beginPath();
          c.moveTo(x0 + px * off + ux * L * 0.32, y0 + py * off + uy * L * 0.32);
          c.lineTo(x1 + px * off, y1 + py * off);
          c.stroke();
        }
        c.strokeStyle = PAPEL;
      } else {
        for (let q = 0; q < Math.floor(6 + i * 5); q++) {
          const t = 0.35 + rnd() * 0.8, d = L * t;
          const abre = Math.min((2.5 + t * 8) * sc, ancho(d));
          let cx = x0 + ux * d + px * (rnd() - 0.5) * abre * 2;
          let cy = y0 + uy * d + py * (rnd() - 0.5) * abre * 2;
          const f1 = rnd() * 6.28, f2 = rnd() * 6.28;
          if (anim) {
            const amp = 2.2 * sc;
            cx += Math.sin(tc * 0.55 + f1) * amp + Math.sin(tc * 0.23 + f2) * amp * 0.6;
            cy += Math.cos(tc * 0.41 + f2) * amp * 0.7;
          }
          c.beginPath(); c.arc(cx, cy, 0.7 * sc, 0, Math.PI * 2); c.fill();
        }
      }
    });

    // 3) núcleo: tinta con filo de papel
    c.globalAlpha = a;
    c.fillStyle = TINTA; c.strokeStyle = PAPEL; c.lineWidth = Math.min(2, Math.max(1, 1.2 * sc));
    const rn = 3.2 * sc * (1 + (nucleo.esc - 1) * 0.6);
    c.beginPath(); c.arc(x0, y0, rn, 0, Math.PI * 2); c.fill(); c.stroke();
    // Registro simulado o reconstruido (no medido en terreno): núcleo hueco
    if (k.f?.origen === "simulado" || k.f?.origen === "reconstruido") {
      c.fillStyle = PAPEL;
      c.beginPath(); c.arc(x0, y0, rn * 0.55, 0, Math.PI * 2); c.fill();
    }
    if (opts.marcado) {
      c.strokeStyle = TINTA; c.lineWidth = 1;
      c.beginPath(); c.arc(x0, y0, 3.2 * sc + 4, 0, Math.PI * 2); c.stroke();
    }
    c.restore();
    return puntas;
  }

  // Muestra de una especie para la leyenda (un brazo, intensidad 3)
  function muestra(cv, especie) {
    const dpr = window.devicePixelRatio || 1;
    const w = cv.clientWidth || 56, h = cv.clientHeight || 40;
    cv.width = w * dpr; cv.height = h * dpr;
    const c = cv.getContext("2d");
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    const k = {
      x: w * 0.14, y: h * 0.5, semilla: 7, textura: "neutro",
      brazos: [{ s: { categoria: especie, intensidad: 3, patron: "C" }, plan: { continuo: true, tramos: [[0, 20]], inicios: [0] }, fase: 0 }],
    };
    dibujar(c, k, Math.min(w / 40, h / 16), 1, null, { angulos: [0] });
  }

  // Halo (velo): gris del ruido + un leve tinte de lo que sonó (pesado por intensidad).
  // tinte = 0 → solo gris. Se dibuja borroso con sombra desplazada (funciona en Safari).
  function halo(c, k, cx, cy, rx, ry, densidad, dpr, opts = {}) {
    const tinte = opts.tinte ?? 1;
    const pesos = {};
    k.brazos.forEach(({ s }) => {
      if (opts.apagadas?.has(s.categoria)) return;
      pesos[s.categoria] = (pesos[s.categoria] || 0) + (s.intensidad ?? 1);
    });
    const total = Object.values(pesos).reduce((x, y) => x + y, 0);
    const fuera = 10000, m = Math.min(rx, ry);
    c.save();
    c.globalCompositeOperation = "multiply";
    c.shadowColor = `rgba(30,28,26,${0.12 * densidad})`;
    c.shadowBlur = m * 0.8 * dpr;
    c.shadowOffsetX = fuera * dpr;
    c.beginPath(); c.ellipse(cx - fuera, cy, rx * 0.8, ry * 0.8, 0, 0, Math.PI * 2); c.fill();
    if (tinte > 0 && total) {
      ORDEN.forEach((e, n) => {
        if (!pesos[e]) return;
        const w = pesos[e] / total;
        const angulo = (n / 4) * Math.PI * 2 + (k.semilla % 628) / 100;
        c.shadowColor = rgb(hex(colorDe(e)), (0.06 + 0.22 * w) * densidad * tinte);
        c.shadowBlur = m * 0.6 * dpr;
        c.beginPath();
        c.ellipse(cx + Math.cos(angulo) * rx * 0.3 - fuera, cy + Math.sin(angulo) * Math.min(ry, rx) * 0.3,
          rx * (0.4 + 0.4 * w), ry * (0.5 + 0.4 * w), 0, 0, Math.PI * 2);
        c.fill();
      });
    }
    c.restore();
  }

  window.KAMI = { dibujar, angulos, muestra, halo, vida };
})();

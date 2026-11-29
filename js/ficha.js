/* =========================================================
   Ficha de un kami (nivel 2) — reglas_especies.md §4
   - El kami se agranda; sus brazos se separan en cuatro
     cuadrantes por especie y siguen moviéndose según su patrón.
   - Cada brazo lleva una etiqueta: fuente · tipo · int. · patrón.
   - Barra de dB (mín / prom / máx), conteos, lista de sonidos
     y la voz de quien observó (serif).
   Usa la API de campo.js (window.CAMPO) para dibujar el kami
   con exactamente las mismas reglas que en el campo.
   ========================================================= */

(() => {
  const dialogo = document.getElementById("ficha");
  if (!dialogo) return;
  const $ = (id) => document.getElementById(id);
  const canvas = $("ficha-canvas");
  const ctx = canvas.getContext("2d");
  const lienzo = $("ficha-lienzo");
  const rotulos = $("ficha-rotulos");

  const ORDEN = ["Personas", "Tránsito", "Máquinas", "Naturaleza"];
  const TEXTOS = [
    ["situacion_destacada", "Situación destacada"],
    ["hechos", "Hechos"],
    ["interpretacion", "Interpretación"],
    ["bitacora", "Bitácora"],
  ];

  let kami = null;        // kami abierto (objeto preparado por campo.js)
  let recorrido = [];     // ids para anterior / siguiente
  let geo = null;         // geometría actual del dibujo
  let pedido = null, ultimo = null;
  const apagadas = new Set(); // especies silenciadas en el mezclador

  // Proporción del velo: suma de intensidades activas / suma total (reglas §5).
  function proporcionVelo() {
    if (!kami) return 1;
    const int = (s) => s.intensidad ?? 1;
    const total = kami.brazos.reduce((a, { s }) => a + int(s), 0);
    const activa = kami.brazos.filter(({ s }) => !apagadas.has(s.categoria)).reduce((a, { s }) => a + int(s), 0);
    return total ? activa / total : 1;
  }

  // API para mezclador.js
  window.FICHA = {
    kami: () => kami,
    apagadas,
    proporcionVelo,
    // al levantar/bajar el velo cambia el alto de los rótulos: se vuelven a ubicar
    remedir: () => { medir(); FICHA.redibujar(); },
    redibujar: () => {
      rotulos.querySelectorAll("[data-especie]").forEach((el) =>
        el.classList.toggle("ficha__rotulo--apagado", apagadas.has(el.dataset.especie)));
      dibujar();
      arrancar();
    },
  };

  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmt = (n) => n.toLocaleString("es-CL", { maximumFractionDigits: 1 });
  const fecha = (iso) => iso ? iso.split("-").reverse().join("-") : "s/f";
  const n2 = (n) => String(n).padStart(2, "0");

  // ---------- Abrir / cerrar ----------
  function abrir(id) {
    const k = window.CAMPO?.obtener(id);
    if (!k) return;
    kami = k;
    apagadas.clear();
    recorrido = CAMPO.recorrido();
    // abierto desde otro lugar (p. ej. desde la comparación): recorre los de su mismo lugar
    if (!recorrido.includes(id)) recorrido = CAMPO.todos().filter((x) => x.f.lugar === k.f.lugar)
      .sort((a, b) => a.hora - b.hora).map((x) => x.f.id);
    llenar(k.f);
    const recien = !dialogo.open;
    const origen = window.FICHA_ORIGEN && performance.now() - window.FICHA_ORIGEN.t < 1500 ? window.FICHA_ORIGEN : null;
    window.FICHA_ORIGEN = null;
    dialogo.classList.toggle("ficha--vuelo", recien && !!origen && !sinMovimiento());
    if (!dialogo.open) {
      dialogo.showModal();
      document.documentElement.classList.add("ficha-abierta");
      CAMPO.tapar(true);
    }
    dialogo.scrollTop = 0;
    history.replaceState(null, "", "#" + id);
    medir();
    dibujar();
    arrancar();
    if (recien) { vuelta = origen ? { ...origen, id } : null; animarEntrada(origen); }
    document.dispatchEvent(new CustomEvent("ficha-abierta", { detail: id }));
  }

  // ---------- Entrada: el kami viaja desde donde se tocó y los textos llegan desde la derecha ----------
  function sinMovimiento() { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; }
  function animarEntrada(origen) {
    if (sinMovimiento() || !lienzo.animate) return;
    const curva = "cubic-bezier(.2,.75,.2,1)";
    if (origen && geo) {
      const r = lienzo.getBoundingClientRect();
      const cx = r.left + geo.cx, cy = r.top + geo.cy;
      const s0 = Math.min(0.7, Math.max(0.08, (origen.r * 1.6) / Math.max(1, geo.R)));
      lienzo.style.transformOrigin = `${geo.cx}px ${geo.cy}px`;
      lienzo.animate([
        { transform: `translate(${origen.x - cx}px, ${origen.y - cy}px) scale(${s0})` },
        { transform: "none" },
      ], { duration: 750, easing: curva });
      const rot = $("ficha-rotulos");
      rot?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.55 }, { opacity: 1 }], { duration: 1000, easing: "ease-out" });
      dialogo.animate([{ backgroundColor: "rgba(236,232,223,0)" }, { backgroundColor: "rgba(236,232,223,1)" }], { duration: 380, easing: "ease-out" });
    }
    const textos = [dialogo.querySelector(".ficha__titulo"), dialogo.querySelector(".ficha__nav"), $("ficha-reloj"),
      ...dialogo.querySelectorAll(".ficha__columna > *")].filter(Boolean);
    textos.forEach((el, i) => el.animate([
      { transform: "translateX(3.5rem)", opacity: 0 },
      { transform: "none", opacity: 1 },
    ], { duration: 600, delay: 220 + Math.min(i, 6) * 70, easing: curva, fill: "backwards" }));
  }

  dialogo.addEventListener("close", () => {
    document.dispatchEvent(new CustomEvent("ficha-cerrada"));
    document.documentElement.classList.remove("ficha-abierta");
    CAMPO.tapar(false);
    detener();
    history.replaceState(null, "", location.pathname + location.search);
    kami = null;
  });
  // ---------- Salida: lo mismo, en reversa (los textos se van a la derecha y el kami vuelve a su punto) ----------
  let vuelta = null, cerrando = false;
  function cerrar() {
    if (!dialogo.open || cerrando) return;
    if (sinMovimiento() || !lienzo.animate) { dialogo.close(); return; }
    cerrando = true;
    const curva = "cubic-bezier(.55,0,.75,.25)";
    const textos = [dialogo.querySelector(".ficha__titulo"), dialogo.querySelector(".ficha__nav"), $("ficha-reloj"),
      ...dialogo.querySelectorAll(".ficha__columna > *")].filter(Boolean);
    textos.forEach((el, i) => el.animate([{ transform: "none", opacity: 1 }, { transform: "translateX(3.5rem)", opacity: 0 }],
      { duration: 320, delay: Math.min(i, 6) * 35, easing: curva, fill: "forwards" }));
    let dur = 420;
    if (vuelta && kami && vuelta.id === kami.f.id && geo) {
      const r = lienzo.getBoundingClientRect();
      const cx = r.left + geo.cx, cy = r.top + geo.cy;
      const s0 = Math.min(0.7, Math.max(0.08, (vuelta.r * 1.6) / Math.max(1, geo.R)));
      lienzo.style.transformOrigin = `${geo.cx}px ${geo.cy}px`;
      lienzo.animate([{ transform: "none" }, { transform: `translate(${vuelta.x - cx}px, ${vuelta.y - cy}px) scale(${s0})` }],
        { duration: 650, delay: 120, easing: "cubic-bezier(.6,0,.4,1)", fill: "forwards" });
      $("ficha-rotulos")?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: "forwards" });
      dur = 780;
    } else {
      lienzo.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.85)" }], { duration: 400, easing: curva, fill: "forwards" });
    }
    dialogo.animate([{ backgroundColor: "rgba(236,232,223,1)" }, { backgroundColor: "rgba(236,232,223,0)" }],
      { duration: 360, delay: dur - 360, easing: "ease-in", fill: "forwards" });
    setTimeout(() => {
      dialogo.close();
      dialogo.getAnimations({ subtree: true }).forEach((a) => a.cancel());
      cerrando = false;
    }, dur);
  }
  $("ficha-cerrar").addEventListener("click", cerrar);
  dialogo.addEventListener("cancel", (ev) => { ev.preventDefault(); cerrar(); });   // Esc también anima

  function mover(paso) {
    if (!kami) return;
    const i = recorrido.indexOf(kami.f.id);
    abrir(recorrido[(i + paso + recorrido.length) % recorrido.length]);
  }
  $("ficha-ant").addEventListener("click", () => mover(-1));
  $("ficha-sig").addEventListener("click", () => mover(1));
  dialogo.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") { e.preventDefault(); mover(-1); }
    if (e.key === "ArrowRight") { e.preventDefault(); mover(1); }
  });

  document.addEventListener("abrir-ficha", (e) => abrir(e.detail));

  // ---------- Contenido ----------
  function llenar(f) {
    $("ficha-n").textContent = numeroLugar(f.lugar);
    $("ficha-lugar").textContent = f.lugar;
    $("ficha-meta").textContent =
      `${f.ciudad ? f.ciudad + " | " : ""}${fechaCorta(f.fecha)} | ${f.hora_inicio}–${f.hora_fin || "?"} · ${f.observador || "s/n"}` +
      (f.origen === "reconstruido" ? " · reconstruido (no medido en terreno)" : "");
    const i = recorrido.indexOf(f.id);
    $("ficha-pos").textContent = recorrido.length > 1 ? `${n2(i + 1)} / ${n2(recorrido.length)}` : "";

    barraDb(f);

    const conteos = [
      `${f.peatones_10min ?? "—"} peatones y ${f.vehiculos_10min ?? "—"} vehículos en 10 min`,
      `flujo de personas ${(f.flujo_personas || "s/d").toLowerCase()}, vehicular ${(f.flujo_vehicular || "s/d").toLowerCase()}`,
      `agrado ${f.agrado ?? "s/d"}/5`,
    ];
    if (f.duracion_min && f.duracion_min !== 10)
      conteos.push(`registro de ${f.duracion_min} min, mostrado en el mismo ciclo que los de 10`);
    $("ficha-conteos").textContent = conteos.join(" · ");

    // Lista de sonidos, numerada igual que los rótulos del kami
    $("ficha-sonidos").innerHTML = kami.brazos.map(({ s }, n) => `
      <li>
        <span class="n">${n2(n + 1)}</span>
        <i style="background:${ESPECIES[s.categoria]?.color ?? "var(--linea)"}"></i>
        <span>${esc(s.fuente)}
          <small>int. ${esc(s.intensidad_texto || "s/d")} · ${esc(s.patron_texto || "patrón sin dato")} · ${esc(s.eventos || "s/d")}${s.tipo_ficha ? ` · tipo ${esc(s.tipo_ficha)}` : ""}</small>
        </span>
      </li>`).join("");

    // ---- Con el velo: lo percibido (palabras, no cifras) ----
    $("ficha-predominante").innerHTML = f.sonido_predominante?.trim()
      ? `<span class="mono">Predominaba</span> ${esc(f.sonido_predominante)}` : "";
    const escala = {
      agrado: ["muy desagradable", "desagradable", "ni agradable ni desagradable", "agradable", "muy agradable"],
      intensidad_general: ["muy suave", "suave", "moderado", "intenso", "ensordecedor"],
      diversidad: ["casi un solo sonido", "pocos sonidos", "algo variado", "variado", "muy variado"],
      facilidad_distinguir: ["imposible separar los sonidos", "difícil separar los sonidos", "se separaban con esfuerzo", "se separaban bien", "cada sonido se distinguía claro"],
    };
    const palabra = (campo) => (f[campo] >= 1 && f[campo] <= 5 ? escala[campo][Math.round(f[campo]) - 1] : null);
    const flujo = (v) => (v ? v.toLowerCase() : null);
    const sentir = [
      ["Se sentía", [palabra("intensidad_general"), palabra("agrado")].filter(Boolean).join(" y ")],
      ["El sonido era", [palabra("diversidad"), palabra("facilidad_distinguir")].filter(Boolean).join("; ")],
      ["Pasaba", [
        { alto: "mucha gente", medio: "algo de gente", bajo: "poca gente" }[flujo(f.flujo_personas)],
        { alto: "muchos autos", medio: "algunos autos", bajo: "pocos autos" }[flujo(f.flujo_vehicular)],
      ].filter(Boolean).join(" y ")],
      ["Dónde", [f.referencia, f.franja && f.franja.toLowerCase()].filter(Boolean).join(" · ")],
    ].filter(([, t]) => t);
    $("ficha-sentir").innerHTML = sentir.map(([k, t]) => `<li><span class="mono">${k}</span> ${esc(t)}</li>`).join("");
    // fuentes en palabras, agrupadas por tipo (el detalle numérico queda detrás del velo)
    const grupos = {};
    kami.brazos.forEach(({ s }) => { (grupos[s.categoria] ||= []).push(s.fuente); });
    $("ficha-fuentes").innerHTML = Object.entries(grupos).map(([cat, fuentes]) => `
      <li><i style="background:${ESPECIES[cat]?.color ?? "var(--linea)"}"></i><span class="mono">${esc(cat)}</span> ${esc([...new Set(fuentes)].join(", "))}</li>`).join("");

    // La voz de quien observó
    // los textos van en pestañas: se lee uno a la vez (la ficha cabe en una pantalla)
    const disponibles = TEXTOS.filter(([campo]) => f[campo]?.trim());
    $("ficha-textos").innerHTML = disponibles.length
      ? `<div class="ficha__pestanas" role="tablist">${disponibles.map(([campo, titulo], i) =>
          `<button class="boton boton--chico" type="button" role="tab" data-texto="${campo}" aria-selected="${i === 0}">${titulo}</button>`).join("")}</div>
         ${disponibles.map(([campo], i) => `<p class="ficha__texto" data-texto="${campo}"${i ? " hidden" : ""}>${esc(f[campo])}</p>`).join("")}
         <p class="ficha__firma">— ${esc(f.observador || "sin nombre")}</p>`
      : `<p class="mono">Esta ficha no tiene textos anotados.</p>`;

    const rev = $("ficha-revision");
    rev.hidden = !f.notas_revision;
    rev.textContent = f.notas_revision ? `Nota de revisión de los datos: ${f.notas_revision}` : "";
  }

  $("ficha-textos").addEventListener("click", (ev) => {
    const b = ev.target.closest("[role=tab]");
    if (!b) return;
    $("ficha-textos").querySelectorAll("[role=tab]").forEach((x) => x.setAttribute("aria-selected", String(x === b)));
    $("ficha-textos").querySelectorAll(".ficha__texto").forEach((p) => { p.hidden = p.dataset.texto !== b.dataset.texto; });
  });

  // Barra de dB: escala propia de la ficha (cubre también valores fuera de 50–80).
  function barraDb(f) {
    const caja = $("ficha-db");
    const valores = [f.db_min, f.db_prom, f.db_max].filter((v) => v != null);
    const lo = Math.min(40, Math.floor(Math.min(...valores) / 10) * 10);
    const hi = Math.max(90, Math.ceil(Math.max(...valores) / 10) * 10);
    const pos = (v) => ((v - lo) / (hi - lo)) * 100;

    let html = `<div class="db-barra__eje"></div>`;
    for (let v = lo; v <= hi; v += 10) html += `<span class="db-barra__tick" style="left:${pos(v)}%">${v}</span>`;
    if (f.db_min != null && f.db_max != null) {
      html += `<div class="db-barra__rango" style="left:${pos(f.db_min)}%;width:${pos(f.db_max) - pos(f.db_min)}%"></div>`;
      html += `<span class="db-barra__marca" style="left:${pos(f.db_min)}%">mín. ${fmt(f.db_min)}</span>`;
      html += `<span class="db-barra__marca" style="left:${pos(f.db_max)}%">máx. ${fmt(f.db_max)}</span>`;
    } else {
      html += `<span class="db-barra__aviso">mín. y máx.: dato incompleto</span>`;
    }
    html += `<span class="db-barra__marca db-barra__marca--prom" style="left:${pos(f.db_prom)}%">${fmt(f.db_prom)} dB</span>`;
    caja.innerHTML = html;
    caja.setAttribute("aria-label", f.db_min != null && f.db_max != null
      ? `Promedio ${fmt(f.db_prom)} dB, mínimo ${fmt(f.db_min)}, máximo ${fmt(f.db_max)}`
      : `Promedio ${fmt(f.db_prom)} dB; mínimo y máximo: dato incompleto`);
  }

  // ---------- Geometría del kami abierto ----------
  function medir() {
    if (!kami) return;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const W = lienzo.clientWidth;
    const conRotulos = W >= 34 * rem;               // en pantallas angostas: solo números
    const H = Math.round(Math.min(Math.max(W * 0.78, 20 * rem), window.innerHeight * 0.68, Math.max(18 * rem, window.innerHeight - 14 * rem)));   // la ficha cabe en la pantalla
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.height = H + "px";

    const cx = W / 2, cy = H / 2;
    const espacioRotulo = conRotulos ? 12.5 * rem : 1.5 * rem;
    const R = Math.max(4 * rem, Math.min(H / 2 - 1.5 * rem, W / 2 - espacioRotulo - 1 * rem));
    const sc = R / 56; // el brazo más largo (43) + su cabeza caben en R

    // Ángulos: los mismos que en el campo (agrupados por especie, con aire entre grupos)
    const angulos = KAMI.angulos(kami).ang;

    // Puntas de los brazos (posición sin animar) para los rótulos
    const puntas = kami.brazos.map(({ s }, i) => {
      const L = (8 + (s.intensidad ?? 1) * 7) * sc;
      return { i, x: cx + Math.cos(angulos[i]) * L, y: cy + Math.sin(angulos[i]) * L, a: angulos[i], L };
    });

    geo = { W, H, dpr, rem, cx, cy, R, sc, angulos, puntas, conRotulos };
    ubicarRotulos();
  }

  // Rótulos: a cada lado, apilados para que no se monten.
  function ubicarRotulos() {
    const { puntas, cx, R, rem, H, conRotulos } = geo;
    rotulos.innerHTML = "";
    geo.guias = [];

    if (!conRotulos) {
      // solo el número, un poco más allá de la punta
      puntas.forEach((p) => {
        const d = 0.9 * rem;
        const el = document.createElement("span");
        el.className = "ficha__rotulo";
        el.dataset.especie = kami.brazos[p.i].s.categoria;
        el.style.left = p.x + Math.cos(p.a) * d + "px";
        el.style.top = p.y + Math.sin(p.a) * d + "px";
        el.style.transform = "translate(-50%, -50%)";
        el.textContent = n2(p.i + 1);
        rotulos.append(el);
      });
      return;
    }

    const aire = 0.5 * rem;
    for (const lado of ["der", "izq"]) {
      const grupo = puntas.filter((p) => (Math.cos(p.a) >= 0) === (lado === "der")).sort((a, b) => a.y - b.y);
      if (!grupo.length) continue;

      // 1) crear los rótulos para conocer su alto real
      const xRotulo = lado === "der" ? cx + R + 1.25 * rem : cx - R - 1.25 * rem;
      const els = grupo.map((p) => {
        const { s } = kami.brazos[p.i];
        const el = document.createElement("span");
        el.className = `ficha__rotulo ficha__rotulo--${lado}`;
        el.dataset.especie = s.categoria;
        if (lado === "der") el.style.left = xRotulo + "px";
        else el.style.right = geo.W - xRotulo + "px";
        el.innerHTML = `<b><i>${n2(p.i + 1)}</i>${esc(s.fuente)}</b><br>
          <span>${esc(s.tipo_ficha || "s/d")} · int. ${esc(s.intensidad_texto || "s/d")} · ${esc(s.patron_texto || "sin patrón")}</span>`;
        rotulos.append(el);
        return el;
      });
      const h = els.map((el) => el.offsetHeight);

      // 2) apilar cerca de la punta de su brazo, sin montarse
      const ys = grupo.map((p) => p.y);
      const sep = (k) => (h[k - 1] + h[k]) / 2 + aire;
      for (let k = 1; k < ys.length; k++) ys[k] = Math.max(ys[k], ys[k - 1] + sep(k));
      const exceso = ys.at(-1) + h.at(-1) / 2 - H;
      if (exceso > 0) for (let k = 0; k < ys.length; k++) ys[k] -= exceso;
      for (let k = ys.length - 2; k >= 0; k--) ys[k] = Math.min(ys[k], ys[k + 1] - sep(k + 1));
      if (ys[0] - h[0] / 2 < 0) {                    // no caben: se reparten desde arriba
        ys[0] = h[0] / 2;
        for (let k = 1; k < ys.length; k++) ys[k] = ys[k - 1] + sep(k);
      }

      grupo.forEach((p, k) => {
        els[k].style.top = ys[k] + "px";
        geo.guias.push({ i: p.i, x0: p.x, y0: p.y, x1: xRotulo + (lado === "der" ? -0.4 : 0.4) * rem, y1: ys[k] });
      });
    }
  }

  // ---------- Dibujo ----------
  function dibujar() {
    if (!kami || !geo) return;
    const { W, H, dpr, cx, cy, R, sc, angulos } = geo;
    const f = kami.f;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // Velo: halo de los colores de lo que suena (tamaño según dB máx.).
    // Al apagar láminas en el mezclador, el halo pierde ese color y se aclara.
    const dbMax = f.db_max ?? f.db_prom;
    const rh = R * (0.55 + 0.45 * limitar((dbMax - 60) / 30, 0, 1));
    const p = proporcionVelo();
    KAMI.halo(ctx, kami, cx, cy, rh * 0.75, rh * 0.75, 0.25 + 0.75 * p, dpr, { apagadas, tinte: 0.7 });

    const quieto = CAMPO.sinMovimiento();
    const tc = quieto ? null : CAMPO.tiempo() % CAMPO.CICLO;
    const puntas = CAMPO.dibujarKami(ctx, { ...kami, x: cx, y: cy }, sc, 1, tc, {
      apagadas, marcado: false,
    }) || [];

    // Líneas guía: de la punta (que se mueve al girar) a su rótulo
    ctx.save();
    ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue("--tinta-2");
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 0.75;
    ctx.setLineDash([2, 3]);
    (geo.guias || []).forEach((g) => {
      const pt = puntas[g.i] || { x: g.x0, y: g.y0 };
      const codo = pt.x + (g.x1 - pt.x) * 0.55;
      ctx.beginPath(); ctx.moveTo(pt.x, pt.y); ctx.lineTo(codo, g.y1); ctx.lineTo(g.x1, g.y1); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(pt.x, pt.y, 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.setLineDash([2, 3]);
    });
    ctx.restore();

    const reloj = $("ficha-reloj");
    if (quieto) reloj.textContent = "";
    else {
      const seg = Math.floor((tc / CAMPO.CICLO) * 600);
      reloj.textContent = `minuto ${n2(Math.floor(seg / 60))}:${n2(seg % 60)} de 10:00 · cada brazo se enciende cuando ese sonido se oyó`;
    }
  }

  // ---------- Animación ----------
  function cuadro(ahora) {
    pedido = null;
    if (!dialogo.open) return;
    const sonando = window.MEZCLADOR?.sonando();
    if (ultimo != null && !CAMPO.enPausa()) CAMPO.avanzar(Math.min(0.1, (ahora - ultimo) / 1000));
    ultimo = ahora;
    dibujar();
    if (!CAMPO.sinMovimiento() && (!CAMPO.enPausa() || sonando)) pedido = requestAnimationFrame(cuadro);
    else ultimo = null;
  }
  function arrancar() { if (pedido == null) pedido = requestAnimationFrame(cuadro); }
  function detener() { if (pedido != null) cancelAnimationFrame(pedido); pedido = null; ultimo = null; }

  new ResizeObserver(() => { if (dialogo.open) { medir(); dibujar(); } }).observe(lienzo);

  // ---------- Enlace directo: index.html#BP-21 abre esa ficha ----------
  document.addEventListener("datos-listos", async () => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (!/^BP-\d+$/.test(id)) return;
    await document.fonts.ready;
    requestAnimationFrame(() => abrir(id));
  });
})();

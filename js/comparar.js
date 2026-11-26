/* =========================================================
   Paso 04 · Dos puertos: Valparaíso y Buenos Aires
   Las mismas fichas, en dos ciudades. Todo sale de los datos.
   · Cuánto se registró (y cómo: terreno / reconstruido)
   · Qué tan fuerte: cada momento es un punto en la escala de dB;
     la raya alta es la mediana. Referencias publicadas al costado.
   · Qué se oyó: de cada 10 sonidos anotados, cuántos de cada tipo
   · Cómo se sintió: promedio de las evaluaciones 1–5 de la ficha
   Los puntos se pueden tocar: abren la ficha del momento.
   ========================================================= */

(() => {
  const caja = document.getElementById("comparar");
  if (!caja) return;
  const fmt = (n, d = 0) => n.toLocaleString("es-CL", { maximumFractionDigits: d, minimumFractionDigits: d });
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const ORDEN = Object.keys(ESPECIES);
  const mediana = (xs) => { const s = [...xs].sort((a, b) => a - b), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
  const media = (xs) => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;

  // Referencias publicadas (01_Datos/fichas_buenos_aires/referencias_externas.csv).
  // Son promedios de mapas o límites, no momentos de 10 min: se dibujan aparte, en gris.
  const REFERENCIAS = [
    { db: 65, texto: "OMS · 65 dB de día", ambas: true },
    { db: 70, texto: "Ley 1.540 · límite zona comercial", ciudad: "Buenos Aires" },
    { db: 80, texto: "Mapa de ruido 2006 · bordes de Pto. Madero y Plaza de Mayo: más de 80", ciudad: "Buenos Aires" },
  ];

  function datos(fichas) {
    return CIUDADES.map((c) => {
      const fs = fichas.filter((f) => f.ciudad === c.ciudad);
      const ss = fs.flatMap((f) => f.sonidos);
      const fechas = [...new Set(fs.map((f) => f.fecha))].sort();
      const porEspecie = ORDEN.map((e) => [e, ss.filter((s) => s.categoria === e).length]);
      const ev = (campo) => media(fs.map((f) => f[campo]).filter((v) => v != null));
      return {
        ...c, fs, ss, fechas,
        rec: fs.filter((f) => f.origen === "reconstruido").length,
        noche: fs.filter(esNoche).length,
        med: mediana(fs.map((f) => f.db_prom).filter((v) => v != null)),
        porEspecie,
        ev: { intensidad_general: ev("intensidad_general"), agrado: ev("agrado"), diversidad: ev("diversidad"), facilidad_distinguir: ev("facilidad_distinguir") },
        personas10: media(fs.map((f) => f.peatones_10min).filter((v) => v != null)),
        vehiculos10: media(fs.map((f) => f.vehiculos_10min).filter((v) => v != null)),
      };
    }).filter((c) => c.fs.length);
  }

  // ---------- A · Cuánto se registró ----------
  function cifras(C) {
    const textoFechas = (fs) => (fs.length === 1 ? fs[0] : `${fs[0]} a ${fs.at(-1)}`).replace(/(\d{4})-(\d{2})-(\d{2})/g, "$3/$2");
    return `<div class="dos__cifras">${C.map((c) => `
      <article class="dos__ciudad panel">
        <span class="panel__rotulo etiqueta">${c.ciudad}</span>
        <p class="dos__grande"><b class="display">${c.fs.length}</b> momentos</p>
        <p class="mono">${c.zona} · ${c.lugares.length} lugares · ${c.ss.length} sonidos anotados</p>
        <p class="mono">${c.fechas.length} ${c.fechas.length === 1 ? "día" : "días"} (${textoFechas(c.fechas)}) ·
          en promedio ${fmt(c.personas10)} peatones y ${fmt(c.vehiculos10)} vehículos cada 10 min</p>
        ${c.rec ? `<p class="mono dos__aviso">${c.rec} de ${c.fs.length} reconstruidos después (no medidos en terreno)</p>` : `<p class="mono dos__aviso">todos medidos en terreno</p>`}
        ${c.noche ? `<p class="mono dos__aviso">${c.noche} de madrugada (fuera del horario de Valparaíso)</p>` : ""}
      </article>`).join("")}</div>`;
  }

  // ---------- B · Qué tan fuerte ----------
  function fuerza(C) {
    const W = 1000, izq = 140, der = 40, arr = 34, PASO = 11;
    const LO = 50, HI = 90;
    // alto de cada fila según la pila más alta de puntos (1 dB por columna)
    const pilaMax = (c) => Math.max(1, ...Object.values(c.fs.reduce((m, f) => (f.db_prom != null && (m[Math.round(f.db_prom)] = (m[Math.round(f.db_prom)] || 0) + 1), m), {})));
    const altos = C.map((c) => Math.max(120, pilaMax(c) * PASO + 70));
    const tops = altos.map((_, i) => arr + altos.slice(0, i).reduce((a, b) => a + b, 0));
    const H = arr + altos.reduce((a, b) => a + b, 0) + 40;
    const x = (db) => izq + ((Math.min(HI, Math.max(LO, db)) - LO) / (HI - LO)) * (W - izq - der);
    let svg = "";
    // eje
    for (let db = LO; db <= HI; db += 5) {
      svg += `<line x1="${x(db)}" y1="${arr - 6}" x2="${x(db)}" y2="${H - 34}" class="dos__grilla"/>
              <text x="${x(db)}" y="${H - 14}" class="dos__eje" text-anchor="middle">${db} dB</text>`;
    }
    C.forEach((c, i) => {
      const filaH = altos[i], y0 = tops[i], yc = y0 + filaH / 2 + 6;
      svg += `<text x="0" y="${yc - 6}" class="dos__fila">${c.ciudad}</text>
              <text x="0" y="${yc + 14}" class="dos__eje">${c.fs.length} momentos</text>
              <line x1="${izq}" y1="${y0 + filaH}" x2="${W - der}" y2="${y0 + filaH}" class="dos__corte"/>`;
      // referencias publicadas de esta fila
      REFERENCIAS.filter((r) => r.ambas || r.ciudad === c.ciudad).forEach((r, k) => {
        svg += `<line x1="${x(r.db)}" y1="${y0 + 8}" x2="${x(r.db)}" y2="${y0 + filaH - 8}" class="dos__ref"/>`;
        if (!r.ambas) svg += `<text x="${x(r.db) - 5}" y="${y0 + filaH - 26 + (k - 1) * 13}" class="dos__ref-texto" text-anchor="end">${esc(r.texto)} →</text>`;
      });
      // puntos apilados por dB (1 dB por columna), sin solaparse
      const pilas = {};
      [...c.fs].sort((a, b) => a.db_prom - b.db_prom).forEach((f) => {
        if (f.db_prom == null) return;
        const b = Math.round(f.db_prom);
        const n = (pilas[b] = (pilas[b] ?? -1) + 1);
        const cy = yc + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * PASO;
        const hueco = f.origen === "reconstruido";
        svg += `<circle cx="${x(f.db_prom)}" cy="${cy}" r="4.6" class="dos__punto${hueco ? " dos__punto--hueco" : ""}" data-abrir="${f.id}" tabindex="0" role="button"
                  aria-label="${esc(f.id)}, ${esc(f.lugar)}, ${f.hora_inicio}, ${fmt(f.db_prom)} dB"
                  data-info="${esc(f.lugar)} · ${f.hora_inicio} · ${fmt(f.db_prom)} dB${hueco ? " · reconstruido" : ""}"></circle>`;
      });
      // mediana
      if (c.med != null) svg += `<line x1="${x(c.med)}" y1="${y0 + 22}" x2="${x(c.med)}" y2="${y0 + filaH - 26}" class="dos__mediana"/>
              <text x="${x(c.med)}" y="${y0 + 14}" class="dos__eje dos__eje--fuerte" text-anchor="middle">mediana ${fmt(c.med, c.med % 1 ? 1 : 0)} dB</text>`;
    });
    // referencia común (OMS) rotulada abajo
    const oms = REFERENCIAS.find((r) => r.ambas);
    svg += `<text x="${x(oms.db)}" y="${arr - 12}" class="dos__ref-texto" text-anchor="middle">${esc(oms.texto)}</text>`;
    const dif = C.length === 2 && C[0].med != null && C[1].med != null ? C[1].med - C[0].med : null;
    return `
      <div class="dos__bloque">
        <header><p class="etiqueta">Qué tan fuerte</p>
          <h3 class="dos__titulo">${dif == null ? "" : Math.abs(dif) < 1.5 ? "Suenan parecido" :
            `${dif > 0 ? C[1].ciudad : C[0].ciudad} suena más fuerte: su momento típico (la mediana) está en ${fmt(Math.max(C[0].med, C[1].med), 1)} dB, ${fmt(Math.abs(dif), 1)} dB sobre ${dif > 0 ? C[0].ciudad : C[1].ciudad} (${fmt(Math.min(C[0].med, C[1].med), 1)} dB)`}</h3>
          <p class="mono nota">Cada punto es un momento (dB promedio de sus 10 minutos); tócalo para abrirlo. Punto hueco: reconstruido. Líneas grises: referencias publicadas, que son promedios de mapas o límites, no momentos.</p>
        </header>
        <div class="dos__desliza"><svg class="dos__fuerza" viewBox="0 0 ${W} ${H}" role="img" aria-label="Nivel promedio de cada momento, por ciudad">${svg}</svg></div>
      </div>`;
  }

  // ---------- C · Qué se oyó ----------
  function composicion(C) {
    const filas = C.map((c) => {
      const total = c.ss.length || 1;
      // de cada 10 sonidos (con un decimal): se lee mejor que un porcentaje con n chico
      const segs = c.porEspecie.filter(([, n]) => n).map(([e, n]) =>
        `<span class="dos__seg" style="--c:${ESPECIES[e].color};flex:${n}" title="${e}: ${n} de ${c.ss.length}">
           <b>${fmt((n / total) * 10, 1)}</b><small>${e.toLowerCase()}</small></span>`).join("");
      return `<div class="dos__barra-fila"><span class="dos__fila-nombre display">${c.ciudad}</span>
        <div class="dos__barra">${segs}</div><span class="mono dos__n">${c.ss.length} sonidos</span></div>`;
    }).join("");
    // la diferencia más grande, dicha en una línea
    let frase = "";
    if (C.length === 2) {
      const prop = (c, e) => (c.porEspecie.find(([x]) => x === e)[1] / (c.ss.length || 1)) * 10;
      const [e, d] = ORDEN.map((e) => [e, prop(C[1], e) - prop(C[0], e)]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
      frase = `La mayor diferencia está en ${e.toLowerCase()}: ${fmt(prop(C[0], e), 1)} de cada 10 sonidos en ${C[0].ciudad} y ${fmt(prop(C[1], e), 1)} en ${C[1].ciudad}.`;
    }
    return `
      <div class="dos__bloque">
        <header><p class="etiqueta">Qué se oyó</p><h3 class="dos__titulo">${frase}</h3>
          <p class="mono nota">De cada 10 sonidos anotados en las fichas, cuántos fueron de cada tipo.</p></header>
        ${filas}
      </div>`;
  }

  // ---------- D · Cómo se sintió ----------
  function sentir(C) {
    const items = [
      ["intensidad_general", "Intensidad", "1 suave · 5 ensordecedor"],
      ["agrado", "Agrado", "1 desagradable · 5 agradable"],
      ["diversidad", "Diversidad", "1 monótono · 5 variado"],
      ["facilidad_distinguir", "Facilidad para distinguir", "1 difícil · 5 fácil"],
    ];
    const W = 1000, filaH = 56, izq = 260, der = 40, H = items.length * filaH + 30;
    const x = (v) => izq + ((v - 1) / 4) * (W - izq - der);
    let svg = "";
    for (let v = 1; v <= 5; v++) svg += `<line x1="${x(v)}" y1="6" x2="${x(v)}" y2="${H - 24}" class="dos__grilla"/><text x="${x(v)}" y="${H - 6}" class="dos__eje" text-anchor="middle">${v}</text>`;
    items.forEach(([campo, nombre, escala], i) => {
      const y = 12 + i * filaH + filaH / 2;
      svg += `<text x="0" y="${y - 3}" class="dos__fila dos__fila--chica">${nombre}</text><text x="0" y="${y + 14}" class="dos__eje">${escala}</text>
              <line x1="${x(1)}" y1="${y}" x2="${x(5)}" y2="${y}" class="dos__corte"/>`;
      const vs = C.map((c) => c.ev[campo]);
      if (vs.every((v) => v != null) && C.length === 2)
        svg += `<line x1="${x(vs[0])}" y1="${y}" x2="${x(vs[1])}" y2="${y}" class="dos__union"/>`;
      C.forEach((c, k) => {
        const v = c.ev[campo];
        if (v == null) return;
        svg += `<circle cx="${x(v)}" cy="${y}" r="7" class="${k ? "dos__ev dos__ev--b" : "dos__ev"}"><title>${c.ciudad}: ${fmt(v, 1)}</title></circle>
                <text x="${x(v)}" y="${y + (k ? 24 : -13)}" class="dos__eje" text-anchor="middle">${fmt(v, 1)}</text>`;
      });
    });
    return `
      <div class="dos__bloque">
        <header><p class="etiqueta">Cómo se sintió</p>
          <h3 class="dos__titulo">Lo que anotó quien estuvo ahí (promedio de la ficha, de 1 a 5)</h3>
          <p class="mono nota dos__leyenda">${C.map((c, k) => `<span><i class="${k ? "dos__ev-ley dos__ev-ley--b" : "dos__ev-ley"}"></i>${c.ciudad}</span>`).join("")}</p></header>
        <div class="dos__desliza"><svg class="dos__sentir" viewBox="0 0 ${W} ${H}" role="img" aria-label="Evaluaciones promedio por ciudad">${svg}</svg></div>
      </div>`;
  }

  function armar(fichas) {
    const C = datos(fichas);
    const poco = C.find((c) => c.fs.length < 15);
    caja.innerHTML = `
      ${cifras(C)}
      ${poco ? `<p class="aviso mono">${poco.ciudad} tiene ${poco.fs.length} momentos en ${poco.lugares.length} lugares: las comparaciones muestran tendencias, no diferencias firmes entre las dos ciudades.</p>` : ""}
      ${fuerza(C)}
      ${composicion(C)}
      ${sentir(C)}`;
    caja.addEventListener("click", (e) => {
      const p = e.target.closest("[data-abrir]");
      if (!p) return;
      ocultar();
      const r = p.getBoundingClientRect();   // el kami sale desde el punto tocado
      window.FICHA_ORIGEN = { x: r.left + r.width / 2, y: r.top + r.height / 2, r: 8, t: performance.now() };
      document.dispatchEvent(new CustomEvent("abrir-ficha", { detail: p.dataset.abrir }));
    });
    // Al dejar el puntero 0,6 s sobre un punto, aparece un cuadro con el nombre de su ficha
    const globo = document.createElement("div");
    globo.className = "dos__globo mono"; globo.hidden = true; globo.setAttribute("role", "tooltip");
    document.body.appendChild(globo);
    let espera = null, actual = null;
    function ocultar() { clearTimeout(espera); espera = null; actual = null; globo.hidden = true; globo.classList.remove("es-visible"); }
    function mostrar(p) {
      globo.innerHTML = `<b>Ficha ${esc(p.dataset.abrir)}</b><span>${esc(p.dataset.info || "")}</span><i>toca para abrir</i>`;
      globo.hidden = false;
      const r = p.getBoundingClientRect(), g = globo.getBoundingClientRect();
      const x = Math.min(window.innerWidth - g.width - 8, Math.max(8, r.left + r.width / 2 - g.width / 2));
      const y = r.top - g.height - 10 < 8 ? r.bottom + 10 : r.top - g.height - 10;
      globo.style.left = `${x}px`; globo.style.top = `${y}px`;
      requestAnimationFrame(() => globo.classList.add("es-visible"));
    }
    const entrar = (p) => {
      if (p === actual) return;
      ocultar(); actual = p;
      espera = setTimeout(() => mostrar(p), 600);
    };
    caja.addEventListener("pointerover", (e) => { const p = e.target.closest("[data-abrir]"); if (p) entrar(p); });
    caja.addEventListener("pointerout", (e) => { const p = e.target.closest("[data-abrir]"); if (p && !p.contains(e.relatedTarget)) ocultar(); });
    caja.addEventListener("focusin", (e) => { const p = e.target.closest("[data-abrir]"); if (p) entrar(p); });
    caja.addEventListener("focusout", ocultar);
    window.addEventListener("scroll", ocultar, { passive: true });
    caja.addEventListener("keydown", (e) => {
      const p = e.target.closest("[data-abrir]");
      if (p && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); p.dispatchEvent(new MouseEvent("click", { bubbles: true })); }
    });
  }

  if (window.FICHAS) armar(window.FICHAS);
  else document.addEventListener("datos-listos", (e) => armar(e.detail), { once: true });
})();

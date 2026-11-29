/* =========================================================
   Paso 02 · Dos puertos: Valparaíso y Buenos Aires
   Las mismas fichas, en dos ciudades. Todo sale de los datos.
   · Qué tan fuerte: cada momento es un punto en la escala de dB;
     la raya alta es la mediana. Debajo, cuánto se registró.
   · Se siente / suena: la intensidad anotada (1–5) frente a los dB
     medidos — Buenos Aires suena más fuerte, pero no se sintió así.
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
    { db: 65, texto: "OMS · 65 dB de día", corto: "OMS", ambas: true },
    { db: 70, texto: "Ley 1.540 · límite zona comercial", corto: "Ley 1.540", ciudad: "Buenos Aires" },
    { db: 80, texto: "Mapa de ruido 2006 · bordes de Pto. Madero y Plaza de Mayo: más de 80", corto: "Mapa 2006", ciudad: "Buenos Aires" },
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

  // ---------- A · Cuánto se registró (una línea, bajo el gráfico) ----------
  function cifras(C) {
    const textoFechas = (fs) => (fs.length === 1 ? fs[0] : `${fs[0]} a ${fs.at(-1)}`).replace(/(\d{4})-(\d{2})-(\d{2})/g, "$3/$2");
    return `<ul class="dos__cifras-linea mono">${C.map((c) => `
      <li><b>${c.ciudad}</b> · ${c.fs.length} momentos en ${c.lugares.length} lugares · ${c.fechas.length} ${c.fechas.length === 1 ? "día" : "días"} (${textoFechas(c.fechas)})
        ${c.rec ? ` · ${c.rec} reconstruidos` : " · todos medidos en terreno"}${c.noche ? ` · ${c.noche} de madrugada` : ""}${c.fs.length < 15 ? " · pocos datos: muestran tendencias, no diferencias firmes" : ""}</li>`).join("")}</ul>`;
  }

  // ---------- B · Qué tan fuerte ----------
  function fuerza(C) {
    const W = 1000, izq = 140, der = 40, arr = 34, PASO = 11;
    const LO = 50, HI = 90;
    // alto de cada fila según la pila más alta de puntos (1 dB por columna)
    const pilaMax = (c) => Math.max(1, ...Object.values(c.fs.reduce((m, f) => (f.db_prom != null && (m[Math.round(f.db_prom)] = (m[Math.round(f.db_prom)] || 0) + 1), m), {})));
    const altos = C.map((c) => Math.max(120, pilaMax(c) * PASO + 70));
    const tops = altos.map((_, i) => arr + altos.slice(0, i).reduce((a, b) => a + b, 0));
    const H = arr + altos.reduce((a, b) => a + b, 0) + 40 + 34;   // + franja de referencias, bajo el eje
    const pie = H - 34;
    const x = (db) => izq + ((Math.min(HI, Math.max(LO, db)) - LO) / (HI - LO)) * (W - izq - der);
    let svg = "";
    // eje
    for (let db = LO; db <= HI; db += 5) {
      svg += `<line x1="${x(db)}" y1="${arr - 6}" x2="${x(db)}" y2="${pie - 34}" class="dos__grilla"/>
              <text x="${x(db)}" y="${pie - 14}" class="dos__eje" text-anchor="middle">${db} dB</text>`;
    }
    C.forEach((c, i) => {
      const filaH = altos[i], y0 = tops[i], yc = y0 + filaH / 2 + 6;
      svg += `<text x="0" y="${yc - 6}" class="dos__fila">${c.ciudad}</text>
              <text x="0" y="${yc + 14}" class="dos__eje">${c.fs.length} momentos</text>
              <line x1="${izq}" y1="${y0 + filaH}" x2="${W - der}" y2="${y0 + filaH}" class="dos__corte"/>`;
      // referencias publicadas de esta fila
      REFERENCIAS.filter((r) => r.ambas || r.ciudad === c.ciudad).forEach((r, k) => {
        svg += `<line x1="${x(r.db)}" y1="${y0 + 8}" x2="${x(r.db)}" y2="${y0 + filaH - 8}" class="dos__ref"/>`;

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
                  aria-label="${esc(nombreMomento(f, ", "))}, ${fmt(f.db_prom)} dB"
                  data-lugar="${esc(f.lugar)}" data-info="${fechaCorta(f.fecha)} | ${f.hora_inicio} · ${fmt(f.db_prom)} dB${hueco ? " · reconstruido" : ""}"></circle>`;
      });
      // mediana
      if (c.med != null) svg += `<line x1="${x(c.med)}" y1="${y0 + 22}" x2="${x(c.med)}" y2="${y0 + filaH - 26}" class="dos__mediana"/>
              <text x="${x(c.med)}" y="${y0 + 14}" class="dos__eje dos__eje--fuerte" text-anchor="middle">mediana ${fmt(c.med, c.med % 1 ? 1 : 0)} dB</text>`;
    });
    // referencias: rótulo corto bajo el eje, en la misma línea (se prolonga hasta él); llevan a su explicación
    REFERENCIAS.forEach((r) => {
      svg += `<line x1="${x(r.db)}" y1="${pie - 30}" x2="${x(r.db)}" y2="${pie + 6}" class="dos__ref"/>
              <a href="proyecto.html#referencias" class="dos__ref-link"><title>${esc(r.texto)} · ver en el proyecto</title>
                <text x="${x(r.db)}" y="${pie + 22}" class="dos__ref-texto dos__ref-texto--pie" text-anchor="middle">${esc(r.corto)} · ${r.db} dB ↗</text></a>`;
    });
    const dif = C.length === 2 && C[0].med != null && C[1].med != null ? C[1].med - C[0].med : null;
    return `
      <div class="dos__bloque">
        <header><p class="etiqueta">Qué tan fuerte</p>
          <h3 class="dos__titulo">${dif == null ? "" : Math.abs(dif) < 1.5 ? "Suenan parecido" :
            `${dif > 0 ? C[1].ciudad : C[0].ciudad} suena más fuerte: su momento típico (la mediana) está en ${fmt(Math.max(C[0].med, C[1].med), 1)} dB, ${fmt(Math.abs(dif), 1)} dB sobre ${dif > 0 ? C[0].ciudad : C[1].ciudad} (${fmt(Math.min(C[0].med, C[1].med), 1)} dB)`}</h3>
          <p class="mono nota">Cada punto es un momento: tócalo para abrirlo. Hueco: reconstruido · líneas punteadas: referencias publicadas (abajo).</p>
        </header>
        <div class="dos__vistas" role="group" aria-label="Cómo ordenar los momentos">
          <button class="boton boton--chico" type="button" data-vista-de="fuerza" data-vista="nivel" aria-pressed="true">Por nivel (dB)</button>
          <button class="boton boton--chico" type="button" data-vista-de="fuerza" data-vista="hora" aria-pressed="false">Por hora del registro</button>
        </div>
        <div class="dos__desliza" data-panel-de="fuerza" data-panel="nivel"><svg class="dos__fuerza" viewBox="0 0 ${W} ${H}" role="img" aria-label="Nivel promedio de cada momento, por ciudad">${svg}</svg></div>
        <div class="dos__desliza" data-panel-de="fuerza" data-panel="hora" hidden>${fuerzaHora(C)}</div>
        ${cifras(C)}
      </div>`;
  }

  // Misma información, ordenada por hora: cada fila es una ciudad; → la hora, ↑ los dB
  function fuerzaHora(C) {
    const W = 1000, izq = 140, der = 230, filaH = 190, arr = 20;
    const H0 = 9, H1 = 25, LO = 50, HI = 90;
    const H = arr + filaH * C.length + 40;
    const x = (h) => izq + ((Math.min(H1, Math.max(H0, h)) - H0) / (H1 - H0)) * (W - izq - der);
    let svg = "";
    for (let h = 10; h <= 24; h += 2) {
      svg += `<line x1="${x(h)}" y1="${arr}" x2="${x(h)}" y2="${H - 34}" class="dos__grilla"/>
              <text x="${x(h)}" y="${H - 14}" class="dos__eje" text-anchor="middle">${String(h % 24).padStart(2, "0")}:00</text>`;
    }
    C.forEach((c, i) => {
      const y0 = arr + i * filaH, yb = y0 + filaH - 22, yt = y0 + 18;
      const y = (db) => yb - ((Math.min(HI, Math.max(LO, db)) - LO) / (HI - LO)) * (yb - yt);
      svg += `<text x="0" y="${y0 + filaH / 2 - 6}" class="dos__fila">${c.ciudad}</text>
              <text x="0" y="${y0 + filaH / 2 + 14}" class="dos__eje">${c.fs.length} momentos</text>
              <line x1="${izq}" y1="${y0 + filaH}" x2="${W - der}" y2="${y0 + filaH}" class="dos__corte"/>`;
      [60, 70, 80].forEach((db) => { svg += `<text x="${izq - 8}" y="${y(db) + 3}" class="dos__eje" text-anchor="end">${db}</text>`; });
      // referencias como líneas horizontales; su rótulo, a la derecha, fuera del gráfico
      REFERENCIAS.filter((r) => r.ambas || r.ciudad === c.ciudad).forEach((r) => {
        svg += `<line x1="${izq}" y1="${y(r.db)}" x2="${W - der + 6}" y2="${y(r.db)}" class="dos__ref"/>
                <a href="proyecto.html#referencias" class="dos__ref-link"><title>${esc(r.texto)} · ver en el proyecto</title><text x="${W - der + 12}" y="${y(r.db) + 3}" class="dos__ref-texto">${esc(r.corto)} · ${r.db} dB ↗</text></a>`;
      });
      if (c.med != null) svg += `<line x1="${izq}" y1="${y(c.med)}" x2="${W - der}" y2="${y(c.med)}" class="dos__mediana dos__mediana--h"/>`;
      c.fs.forEach((f) => {
        if (f.db_prom == null) return;
        const hueco = f.origen === "reconstruido";
        svg += `<circle cx="${x(horaDelDia(f.hora_inicio))}" cy="${y(f.db_prom)}" r="4.6" class="dos__punto${hueco ? " dos__punto--hueco" : ""}" data-abrir="${f.id}" tabindex="0" role="button"
                  aria-label="${esc(nombreMomento(f, ", "))}, ${fmt(f.db_prom)} dB"
                  data-lugar="${esc(f.lugar)}" data-info="${fechaCorta(f.fecha)} | ${f.hora_inicio} · ${fmt(f.db_prom)} dB${hueco ? " · reconstruido" : ""}"></circle>`;
      });
    });
    return `<svg class="dos__fuerza" viewBox="0 0 ${W} ${H}" role="img" aria-label="Cada momento por hora del registro y nivel, por ciudad">${svg}</svg>`;
  }

  // ---------- C · Se siente / suena ----------
  // Dos escalas, una sobre otra: lo medido (dB, mediana) y lo anotado por quien estuvo
  // ahí (intensidad 1–5, promedio). Si las dos ciudades se separan en una y no en la otra,
  // lo que se oye y lo que se siente no van juntos.
  function contraste(C) {
    if (C.length !== 2) return "";
    const W = 1000, izq = 260, der = 60, filaH = 92, H = filaH * 2 + 20;
    const filas = [
      { nombre: "Suena", sub: "dB medidos · mediana", v: (c) => c.med, lo: 60, hi: 76, f: (v) => `${fmt(v, v % 1 ? 1 : 0)} dB` },
      { nombre: "Se siente", sub: "intensidad anotada · 1 a 5", v: (c) => c.ev.intensidad_general, lo: 1, hi: 5, f: (v) => fmt(v, 1) },
    ];
    let svg = "";
    filas.forEach((fi, i) => {
      const y = 14 + i * filaH + filaH / 2;
      const x = (v) => izq + ((v - fi.lo) / (fi.hi - fi.lo)) * (W - izq - der);
      svg += `<text x="0" y="${y - 3}" class="dos__fila">${fi.nombre}</text><text x="0" y="${y + 16}" class="dos__eje">${fi.sub}</text>
              <line x1="${x(fi.lo)}" y1="${y}" x2="${x(fi.hi)}" y2="${y}" class="dos__corte"/>
              <text x="${x(fi.lo)}" y="${y + 30}" class="dos__eje" text-anchor="middle">${fi.f(fi.lo)}</text>
              <text x="${x(fi.hi)}" y="${y + 30}" class="dos__eje" text-anchor="middle">${fi.f(fi.hi)}</text>`;
      const vs = C.map(fi.v);
      if (vs.some((v) => v == null)) return;
      svg += `<line x1="${x(vs[0])}" y1="${y}" x2="${x(vs[1])}" y2="${y}" class="dos__union"/>`;
      C.forEach((c, k) => {
        const v = vs[k];
        svg += `<circle cx="${x(v)}" cy="${y}" r="8" class="${k ? "dos__ev dos__ev--b" : "dos__ev"}"><title>${c.ciudad}: ${fi.f(v)}</title></circle>
                <text x="${x(v)}" y="${y - 16}" class="dos__eje dos__eje--fuerte" text-anchor="middle">${fi.f(v)}</text>`;
      });
    });
    const [a, b] = C;
    const dDb = b.med - a.med, dSi = b.ev.intensidad_general - a.ev.intensidad_general;
    const fuerte = dDb > 0 ? b : a, otra = dDb > 0 ? a : b;
    const titulo = Math.abs(dDb) >= 2 && Math.abs(dSi) < 0.5
      ? `${fuerte.ciudad} suena ${fmt(Math.abs(dDb), 1)} dB más fuerte, pero quien estuvo ahí lo sintió casi igual de intenso que ${otra.ciudad}`
      : `Lo medido y lo sentido: ${fmt(Math.abs(dDb), 1)} dB de diferencia, ${fmt(Math.abs(dSi), 1)} puntos en la intensidad anotada`;
    return `
      <div class="dos__bloque">
        <header><p class="etiqueta">Se siente / suena</p>
          <h3 class="dos__titulo">${titulo}.</h3>
          <p class="mono nota dos__leyenda">${C.map((c, k) => `<span><i class="${k ? "dos__ev-ley dos__ev-ley--b" : "dos__ev-ley"}"></i>${c.ciudad}</span>`).join("")}</p></header>
        <div class="dos__desliza"><svg class="dos__sentir" viewBox="0 0 ${W} ${H}" role="img" aria-label="dB medidos frente a intensidad anotada, por ciudad">${svg}</svg></div>
        <blockquote class="dos__cita">
          <p>«En terreno, Buenos Aires se sentía más tranquilo, más callado. Los datos dicen lo contrario: todo sonaba más fuerte.»</p>
          <footer class="mono">— reflexión por parte del grupo</footer>
        </blockquote>
      </div>`;
  }

  // ---------- D · Cómo se sintió ----------
  function sentir(C) {
    const items = [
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
    // detalle: cada ficha es un punto en su valor; se apilan en columnas sobre la línea
    // (Valparaíso hacia arriba, Buenos Aires hacia abajo), en el mismo formato que el promedio
    let det = "";
    for (let v = 1; v <= 5; v++) det += `<line x1="${x(v)}" y1="6" x2="${x(v)}" y2="${H - 24}" class="dos__grilla"/><text x="${x(v)}" y="${H - 6}" class="dos__eje" text-anchor="middle">${v}</text>`;
    items.forEach(([campo, nombre, escala], i) => {
      const y = 12 + i * filaH + filaH / 2;
      det += `<text x="0" y="${y - 3}" class="dos__fila dos__fila--chica">${nombre}</text><text x="0" y="${y + 14}" class="dos__eje">${escala}</text>
              <line x1="${x(1)}" y1="${y}" x2="${x(5)}" y2="${y}" class="dos__corte"/>`;
      C.forEach((c, k) => {
        const pilas = {}, total = {};
        c.fs.forEach((f) => { if (f[campo] != null) total[f[campo]] = (total[f[campo]] || 0) + 1; });
        const COL = 7, P = 6.2;
        c.fs.forEach((f) => {
          const v = f[campo];
          if (v == null) return;
          const n = (pilas[v] = (pilas[v] ?? -1) + 1);
          const cols = Math.min(COL, total[v]);
          const cx = x(v) + ((n % COL) - (cols - 1) / 2) * P;
          const cy = y + (k ? 1 : -1) * (5 + Math.floor(n / COL) * P);
          const hueco = f.origen === "reconstruido";
          det += `<circle cx="${cx}" cy="${cy}" r="2.6" class="dos__punto dos__punto--chico${k ? " dos__punto--b" : ""}${hueco ? " dos__punto--hueco" : ""}" data-abrir="${f.id}" tabindex="0" role="button"
                    aria-label="${esc(nombreMomento(f, ", "))}, ${nombre}: ${v}" data-lugar="${esc(f.lugar)}" data-info="${fechaCorta(f.fecha)} | ${f.hora_inicio} · ${nombre.toLowerCase()} ${v}"></circle>`;
        });
      });
    });
    return `
      <div class="dos__bloque">
        <header><p class="etiqueta">Cómo se sintió</p>
          <h3 class="dos__titulo">Lo demás que anotó quien estuvo ahí (de 1 a 5)</h3>
          <p class="mono nota dos__leyenda">${C.map((c, k) => `<span><i class="${k ? "dos__ev-ley dos__ev-ley--b" : "dos__ev-ley"}"></i>${c.ciudad}</span>`).join("")}</p></header>
        <div class="dos__vistas" role="group" aria-label="Qué mostrar">
          <button class="boton boton--chico" type="button" data-vista-de="sentir" data-vista="prom" aria-pressed="true">Promedio por ciudad</button>
          <button class="boton boton--chico" type="button" data-vista-de="sentir" data-vista="fichas" aria-pressed="false">Cada ficha</button>
        </div>
        <div class="dos__desliza" data-panel-de="sentir" data-panel="prom"><svg class="dos__sentir" viewBox="0 0 ${W} ${H}" role="img" aria-label="Evaluaciones promedio por ciudad">${svg}</svg></div>
        <div class="dos__desliza" data-panel-de="sentir" data-panel="fichas" hidden><svg class="dos__sentir" viewBox="0 0 ${W} ${H}" role="img" aria-label="Evaluación de cada ficha, por ciudad">${det}</svg></div>
      </div>`;
  }

  function armar(fichas) {
    const C = datos(fichas);
    const poco = C.find((c) => c.fs.length < 15);
    caja.innerHTML = `
      ${fuerza(C)}
      ${contraste(C)}
      ${sentir(C)}`;
    caja.addEventListener("click", (e) => {
      const t = e.target.closest("[data-vista-de]");
      if (t) {
        const de = t.dataset.vistaDe;
        caja.querySelectorAll(`[data-vista-de="${de}"]`).forEach((b) => b.setAttribute("aria-pressed", String(b === t)));
        caja.querySelectorAll(`[data-panel-de="${de}"]`).forEach((p) => { p.hidden = p.dataset.panel !== t.dataset.vista; });
        return;
      }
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
      globo.innerHTML = `<b>${esc(p.dataset.lugar || "")}</b><span>${esc(p.dataset.info || "")}</span><i>toca para abrir</i>`;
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

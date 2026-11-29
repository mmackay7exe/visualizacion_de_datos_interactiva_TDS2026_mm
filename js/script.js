/* =========================================================
   Kamis Sonoros de las Ciudades Puerto — script compartido
   Carga la base de fichas y escribe los números en la página.
   Ningún número se escribe a mano: todo sale de los datos.
   ========================================================= */

// Dos puertos. Cada base tiene el mismo formato (ver 01_Datos/…/LEEME.md).
const CIUDADES = [
  { ciudad: "Valparaíso",   zona: "Barrio Puerto",              ruta: "assets/data/base_barrio_puerto.json",
    lugares: ["Muelle Prat", "Plaza Sotomayor", "Calle Serrano", "Plaza Echaurren"] },
  { ciudad: "Buenos Aires", zona: "Puerto Madero y Plaza de Mayo", ruta: "assets/data/base_buenos_aires.json",
    lugares: ["Puente de la Mujer", "Plaza de Mayo"] },
];
// Lugares numerados 01–06: en cada ciudad, del agua hacia el interior.
const LUGARES = CIUDADES.flatMap((c) => c.lugares);
const ciudadDe = (lugar) => CIUDADES.find((c) => c.lugares.includes(lugar))?.ciudad ?? "";

// Especies: el único color de la pieza (mismos valores que en style.css).
const ESPECIES = {
  "Personas":   { color: "#D6246E", clase: "c-personas" },
  "Tránsito":   { color: "#E4572E", clase: "c-transito" },
  "Máquinas":   { color: "#4B2E6B", clase: "c-maquinas" },
  "Naturaleza": { color: "#5E9FD6", clase: "c-naturaleza" },
};

const numeroLugar = (lugar) => String(LUGARES.indexOf(lugar) + 1).padStart(2, "0");

// Escalas del campo (reglas_especies.md §1). Se comparten con el anticipo de la portada.
// Cómo se nombra un momento hacia afuera: lugar | fecha | hora (el id de ficha, p. ej. BP-04,
// es una etiqueta interna del grupo y no se muestra)
const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
function fechaCorta(iso) {
  if (!iso) return "s/f";
  const [, m, d] = iso.split("-").map(Number);
  return `${d} ${MESES_CORTOS[m - 1]}`;
}
function nombreMomento(f, sep = " | ") {
  return [f.lugar, fechaCorta(f.fecha), f.hora_inicio].filter(Boolean).join(sep);
}

const HORA_MIN = 9.5, HORA_MAX = 19.25;   // 09:30 – 19:15
const DB_MIN = 50, DB_MAX = 80;
const horaDecimal = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h + m / 60; };
// Registros de madrugada (antes de las 06:00) se cuentan después de medianoche: 00:20 → 24,33.
// Quedan fuera del eje 09:30–19:15 y se muestran aparte como "noche".
const horaDelDia = (hhmm) => { const h = horaDecimal(hhmm); return h < 6 ? h + 24 : h; };
const esNoche = (f) => horaDelDia(f.hora_inicio) > 22;
const limitar = (v, a, b) => Math.min(b, Math.max(a, v));
// Registro que no es medición de terreno (la app lo marca "simulado"; antes "reconstruido"): núcleo hueco
const esSimulado = (f) => !!f && (f.origen === "simulado" || f.origen === "reconstruido");

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
  "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

// La página ya tiene JS: activa los estilos que dependen de él (revelado).
document.documentElement.classList.add("js");

// Fichas que están en la base pero no se muestran (errores de ingreso por confirmar; ver 01_Datos/fichas_buenos_aires/LEEME.md):
// BA-S-01 (fecha 14/11, antes del viaje; marcada "no se midió" pero trae dB) · BA-S-02 (situaciones después
// de la hora de término) · BA-S-03 (fecha 29/11, después del viaje)
const FUERA_DE_LA_VISUALIZACION = ["BA-S-01", "BA-S-02", "BA-S-03"];

async function cargarDatos() {
  const partes = await Promise.all(CIUDADES.map(async (c) => {
    const resp = await fetch(c.ruta);
    if (!resp.ok) throw new Error(`No se encontró ${c.ruta} (${resp.status})`);
    // Cada registro sabe de qué ciudad es y si se midió en terreno o se reconstruyó después.
    return (await resp.json()).filter((f) => !FUERA_DE_LA_VISUALIZACION.includes(f.id))
      .map((f) => ({ ...f, ciudad: c.ciudad, origen: f.origen || "terreno" }));
  }));
  return partes.flat();
}

// Escribe en cada [data-dato="…"] el valor calculado.
function escribirConteos(fichas) {
  const de = (ciudad) => fichas.filter((f) => f.ciudad === ciudad);
  const vp = de("Valparaíso"), ba = de("Buenos Aires");
  const conteos = {
    fichas: fichas.length,
    sonidos: fichas.reduce((suma, f) => suma + f.sonidos.length, 0),
    lugares: new Set(fichas.map((f) => f.lugar)).size,
    "fichas-vp": vp.length,
    "fichas-ba": ba.length,
    "lugares-ba": new Set(ba.map((f) => f.lugar)).size,
    "simulados-ba": ba.filter(esSimulado).length,
  };
  document.querySelectorAll("[data-dato]").forEach((el) => {
    const valor = conteos[el.dataset.dato];
    if (valor !== undefined) el.textContent = valor;
  });
}

// Paso 03: pestañas 01–04 (un lugar a la vez) y un resumen en una línea.
// Hasta que la persona elija un lugar, el gráfico sigue al lugar de su momento más parecido.
function crearFiltroLugares(fichas) {
  const caja = document.getElementById("filtro-lugares");
  if (!caja) return;
  const presentes = LUGARES.filter((l) => fichas.some((f) => f.lugar === l));
  caja.innerHTML = CIUDADES.map((c) => {
    const ls = c.lugares.filter((l) => presentes.includes(l));
    if (!ls.length) return "";
    return `<div class="pestanas__grupo"><span class="pestanas__ciudad etiqueta">${c.ciudad}</span>${ls.map((l) =>
      `<button class="pestana" type="button" role="tab" aria-selected="false" data-lugar="${l}">
         <b class="display">${numeroLugar(l)}</b><span>${l}</span></button>`).join("")}</div>`;
  }).join("");

  let elegidoAMano = false;
  const resumen = document.getElementById("lugar-resumen");
  const orden = Object.keys(ESPECIES);
  const fmt = (n) => n.toLocaleString("es-CL", { maximumFractionDigits: 0 });
  const lista = (xs) => xs.length > 1 ? xs.slice(0, -1).join(", ") + " y " + xs.at(-1) : xs.join("");

  function marcar(lugar) {
    caja.querySelectorAll(".pestana").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.lugar === lugar)));
    if (!resumen) return;
    const fs = fichas.filter((f) => f.lugar === lugar);
    const horas = fs.map((f) => f.hora_inicio).sort((a, b) => horaDelDia(a) - horaDelDia(b));
    const simulados = fs.filter(esSimulado).length;
    const proms = fs.map((f) => f.db_prom);
    const ss = fs.flatMap((f) => f.sonidos);
    const por = orden.map((e) => [e, ss.filter((s) => s.categoria === e).length]).filter(([, n]) => n).sort((a, b) => b[1] - a[1]);
    resumen.innerHTML = `<b>${fs.length} ${fs.length === 1 ? "momento" : "momentos"}</b> entre las ${horas[0]} y las ${horas.at(-1)} ·
      promedios de ${fmt(Math.min(...proms))} a ${fmt(Math.max(...proms))} dB ·
      se oyeron ${lista(por.map(([e, n]) => `<span class="resumen__e" style="--c:${ESPECIES[e].color}">${n} de ${e.toLowerCase()}</span>`))}.
      ${fs.length <= 3 ? "<em>Pocos registros: no alcanza para hablar del lugar en general.</em>" : ""}
      ${simulados ? `<em>${simulados} de ${fs.length} ${simulados === 1 ? "es simulado" : "son simulados"} para el prototipo (figura con núcleo hueco): no son medición de terreno.</em>` : ""}`;
  }

  document.addEventListener("lugar-elegido", (e) => marcar(e.detail));
  caja.addEventListener("click", (e) => {
    const btn = e.target.closest(".pestana");
    if (!btn) return;
    elegidoAMano = true;
    document.dispatchEvent(new CustomEvent("lugar-elegido", { detail: btn.dataset.lugar }));
  });
  // flechas del teclado entre pestañas
  caja.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const bs = [...caja.querySelectorAll(".pestana")];
    const i = bs.findIndex((b) => b.getAttribute("aria-selected") === "true");
    const sig = bs[(i + (e.key === "ArrowRight" ? 1 : -1) + bs.length) % bs.length];
    sig.focus(); sig.click();
  });
  // las láminas del paso 02 también eligen lugar
  document.addEventListener("click", (e) => { if (e.target.closest(".lugar-lamina")) elegidoAMano = true; }, true);
  // seguir el lugar del momento más parecido mientras no se haya elegido otro
  document.addEventListener("mezcla-cambio", (e) => {
    if (elegidoAMano || !e.detail?.id) return;
    const f = fichas.find((x) => x.id === e.detail.id);
    if (f) document.dispatchEvent(new CustomEvent("lugar-elegido", { detail: f.lugar }));
  });
  document.dispatchEvent(new CustomEvent("lugar-elegido", { detail: presentes[0] }));
}

// Paso actual en la barra (01 · 02 · 03) según la sección en pantalla.
function seguirPasos() {
  const enlaces = document.querySelectorAll(".barra__pasos a[data-paso]");
  if (!enlaces.length || !("IntersectionObserver" in window)) return;
  const obs = new IntersectionObserver((entradas) => {
    entradas.forEach((e) => {
      if (!e.isIntersecting) return;
      enlaces.forEach((a) => a.toggleAttribute("aria-current", a.dataset.paso === e.target.id));
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  enlaces.forEach((a) => { const s = document.getElementById(a.dataset.paso); if (s) obs.observe(s); });
  const portada = document.getElementById("portada");
  if (portada) new IntersectionObserver(([e]) => {
    if (e.isIntersecting) enlaces.forEach((a) => a.removeAttribute("aria-current"));
  }, { threshold: 0.5 }).observe(portada);
}
seguirPasos();

// "Entre el 13 y el 29 de octubre de 2026" (o con dos meses si cruza de mes).
function textoPeriodo(fichas) {
  const fechas = fichas.map((f) => f.fecha).filter(Boolean).sort();
  const [a1, m1, d1] = fechas[0].split("-").map(Number);
  const [a2, m2, d2] = fechas.at(-1).split("-").map(Number);
  if (fechas[0] === fechas.at(-1)) return `El ${d1} de ${MESES[m1 - 1]} de ${a1}`;
  if (a1 === a2 && m1 === m2) return `Entre el ${d1} y el ${d2} de ${MESES[m1 - 1]} de ${a1}`;
  if (a1 === a2) return `Entre el ${d1} de ${MESES[m1 - 1]} y el ${d2} de ${MESES[m2 - 1]} de ${a1}`;
  return `Entre el ${d1} de ${MESES[m1 - 1]} de ${a1} y el ${d2} de ${MESES[m2 - 1]} de ${a2}`;
}

// Fondo de la portada: sobrio, en tinta. Cada momento real es un punto en su
// lugar del campo (X = hora, Y = dB promedio) con una línea fina de dB mín a máx.
function dibujarAnticipo(fichas) {
  const svg = document.getElementById("anticipo-svg");
  if (!svg) return;
  const dibujar = () => {
    const w = svg.clientWidth, h = svg.clientHeight;
    if (!w || !h) return;
    const mx = w * 0.04, my = h * 0.12;
    const x = (f) => mx + ((horaDecimal(f.hora_inicio) - HORA_MIN) / (HORA_MAX - HORA_MIN)) * (w - 2 * mx);
    const y = (db) => h - my - ((limitar(db, DB_MIN, DB_MAX) - DB_MIN) / (DB_MAX - DB_MIN)) * (h - 2 * my);
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    fichas = fichas.filter((f) => !esNoche(f));
    const rangos = fichas.filter((f) => f.db_min != null && f.db_max != null)
      .map((f) => `<line x1="${x(f)}" y1="${y(f.db_min)}" x2="${x(f)}" y2="${y(f.db_max)}"/>`).join("");
    const nucleos = fichas.filter((f) => f.ciudad !== "Buenos Aires").map((f) => `<circle cx="${x(f)}" cy="${y(f.db_prom)}" r="2.6"/>`).join("");
    const anillos = fichas.filter((f) => f.ciudad === "Buenos Aires").map((f) => `<circle cx="${x(f)}" cy="${y(f.db_prom)}" r="3"/>`).join("");
    let grilla = "";
    for (let hh = Math.ceil(HORA_MIN); hh <= HORA_MAX; hh++) {
      const gx = mx + ((hh - HORA_MIN) / (HORA_MAX - HORA_MIN)) * (w - 2 * mx);
      grilla += `<line x1="${gx}" y1="0" x2="${gx}" y2="${h}"/>`;
    }
    svg.innerHTML = `
      <g stroke="var(--linea)" stroke-width="1" stroke-dasharray="1 5">${grilla}</g>
      <g stroke="var(--tinta)" stroke-width="1" opacity=".22">${rangos}</g>
      <g fill="var(--tinta)" opacity=".5">${nucleos}</g>
      <g fill="none" stroke="var(--tinta)" stroke-width="1.2" opacity=".6">${anillos}</g>`;
  };
  dibujar();
  new ResizeObserver(dibujar).observe(svg);
}

// Franja de lugares (01–04): número, nombre, cifras y un punto por sonido.
function crearFranjaLugares(fichas) {
  const lista = document.getElementById("lugares-franja");
  if (!lista) return;
  const orden = Object.keys(ESPECIES);
  lista.innerHTML = LUGARES.filter((l) => fichas.some((f) => f.lugar === l)).map((l) => {
    const delLugar = fichas.filter((f) => f.lugar === l);
    const sonidos = delLugar.flatMap((f) => f.sonidos)
      .sort((a, b) => orden.indexOf(a.categoria) - orden.indexOf(b.categoria));
    const resumen = orden
      .map((e) => [e, sonidos.filter((s) => s.categoria === e).length])
      .filter(([, n]) => n > 0)
      .map(([e, n]) => `${e} ${n}`).join(", ");
    const puntos = sonidos
      .map((s) => `<i style="background:${ESPECIES[s.categoria]?.color ?? "var(--linea)"}" title="${s.fuente} · ${s.categoria}"></i>`)
      .join("");
    return `<li class="lugar-ficha">
        <div class="lugar-ficha__n">${numeroLugar(l)}</div>
        <div class="lugar-ficha__nombre">${l}</div>
        <div class="lugar-ficha__cifras mono">${delLugar.length} ${delLugar.length === 1 ? "momento" : "momentos"} · ${sonidos.length} sonidos</div>
        <div class="puntos" role="img" aria-label="${resumen}">${puntos}</div>
      </li>`;
  }).join("");
}

// Revelado al bajar: los bloques salen del velo cuando entran en pantalla.
function activarRevelado() {
  const elementos = document.querySelectorAll(".revelar");
  if (!("IntersectionObserver" in window)) {
    elementos.forEach((el) => el.classList.add("visible"));
    return;
  }
  const obs = new IntersectionObserver((entradas) => {
    entradas.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("visible"); obs.unobserve(e.target); }
    });
  }, { threshold: 0.15 });
  elementos.forEach((el) => obs.observe(el));
}
activarRevelado();

// Créditos de los audios (assets/audio/creditos.json, generado al descargarlos).
async function escribirCreditosAudio() {
  const lista = document.getElementById("creditos-audio");
  if (!lista) return;
  try {
    const creditos = await (await fetch("assets/audio/creditos.json")).json();
    const lic = (l) => (l === "Creative Commons 0" ? "CC0" : l === "Attribution" ? "CC BY" : l);
    const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    lista.innerHTML = creditos.map((c) =>
      `<li><span>${esc(c.familia)}</span> «${esc(c.titulo)}» — ${esc(c.autor)} · ${esc(lic(c.licencia))} · ` +
      `<a href="https://freesound.org/s/${encodeURIComponent(c.id)}/" target="_blank" rel="noopener">freesound #${esc(c.id)}</a></li>`
    ).join("");
  } catch {
    lista.innerHTML = "<li>Créditos de audio pendientes.</li>";
  }
}
escribirCreditosAudio();

// ---------- proyecto.html: cifras calculadas desde los datos ----------
function llenarProyecto(fichas) {
  const $ = (id) => document.getElementById(id);
  if (!$("tabla-lugares") && !$("tabla-especies")) return;
  const fmt = (n) => n.toLocaleString("es-CL", { maximumFractionDigits: 1 });
  const orden = Object.keys(ESPECIES);
  const sonidos = fichas.flatMap((f) => f.sonidos);
  const lista = (xs) => xs.length > 1 ? xs.slice(0, -1).join(", ") + " y " + xs.at(-1) : xs.join("");
  const contar = (xs) => xs.reduce((m, x) => (m.set(x, (m.get(x) || 0) + 1), m), new Map());

  // Observadores (con cuántos registros) y equipos de medición
  const nombre = (n) => (n === "Mateo" ? "Mateo Mackay" : n);
  const obs = [...contar(fichas.map((f) => nombre(f.observador)).filter(Boolean))].sort((a, b) => b[1] - a[1]);
  const textoObs = lista(obs.map(([n, c]) => `${n} (${c})`));
  if ($("lista-observadores")) $("lista-observadores").textContent = `${textoObs}. Entre paréntesis, cuántos registros hizo cada una y cada uno.`;
  if ($("creditos-observadores")) $("creditos-observadores").textContent = lista(obs.map(([n]) => n));
  const equipo = (e) => (/niosh/i.test(e) ? "NIOSH Sound Level Meter" : e);
  const equipos = [...contar(fichas.map((f) => f.equipo && equipo(f.equipo)).filter(Boolean))].map(([e]) => e);
  if ($("lista-equipos")) $("lista-equipos").textContent = lista(equipos);

  // Tabla de lugares: registros, horario, sonidos y un punto por sonido
  if ($("tabla-lugares")) {
    $("tabla-lugares").innerHTML = LUGARES.filter((l) => fichas.some((f) => f.lugar === l)).map((l) => {
      const fs = fichas.filter((f) => f.lugar === l);
      const horas = fs.map((f) => f.hora_inicio).sort((a, b) => horaDelDia(a) - horaDelDia(b));
      const ss = fs.flatMap((f) => f.sonidos).sort((a, b) => orden.indexOf(a.categoria) - orden.indexOf(b.categoria));
      const puntos = ss.map((s) => `<i style="background:${ESPECIES[s.categoria]?.color ?? "var(--linea)"}"></i>`).join("");
      return `<li>
          <span class="tabla-lugares__n display">${numeroLugar(l)}</span>
          <div>
            <b class="display">${l}</b>
            <span class="mono">${fs.length} registros · ${horas[0]}–${horas.at(-1)} · ${ss.length} sonidos</span>
            <span class="puntos">${puntos}</span>
          </div>
        </li>`;
    }).join("");
  }

  // Primera lectura por especie (sin porcentajes)
  if ($("tabla-especies")) {
    const filas = orden.map((e) => {
      const ss = sonidos.filter((s) => s.categoria === e);
      const conInt = ss.filter((s) => s.intensidad != null);
      const media = conInt.reduce((a, s) => a + s.intensidad, 0) / (conInt.length || 1);
      const continuos = ss.filter((s) => s.patron === "C").length;
      return `<tr><td><i class="${ESPECIES[e].clase}"></i>${e}</td><td>${ss.length}</td><td>${fmt(media)}</td><td>${continuos} de ${ss.length}</td></tr>`;
    }).join("");
    $("tabla-especies").innerHTML = `<thead><tr><th>Especie</th><th>Sonidos</th><th>Intensidad media</th><th>Continuos</th></tr></thead><tbody>${filas}</tbody>`;
  }
  if ($("dato-conviven")) {
    const todas = LUGARES.filter((l) => new Set(fichas.filter((f) => f.lugar === l).flatMap((f) => f.sonidos.map((s) => s.categoria))).size === orden.length);
    $("dato-conviven").textContent = todas.length
      ? `Las cuatro especies conviven en: ${lista(todas)}.`
      : "Ningún lugar reúne las cuatro especies.";
  }
  if ($("n-echaurren")) $("n-echaurren").textContent = fichas.filter((f) => f.lugar === "Plaza Echaurren").length;
  document.querySelectorAll('[data-dato="revision"]').forEach((el) => (el.textContent = fichas.filter((f) => f.notas_revision).length));
}

function avisarError(err) {
  console.error(err);
  document.querySelectorAll("[data-dato]").forEach((el) => (el.textContent = "?"));
  const aviso = document.createElement("p");
  aviso.className = "mono";
  aviso.style.cssText = "position:fixed;bottom:12px;left:12px;right:12px;padding:10px 14px;background:var(--tinta);color:var(--papel);z-index:60";
  aviso.textContent = "No se pudieron cargar los datos. Abre la página con Live Server (no con doble clic).";
  document.body.append(aviso);
}

cargarDatos()
  .then((fichas) => {
    window.FICHAS = fichas; // a mano para revisar en la consola
    escribirConteos(fichas);
    document.querySelectorAll('[data-dato="periodo"]').forEach((el) => (el.textContent = textoPeriodo(fichas)));
    crearFiltroLugares(fichas);
    dibujarAnticipo(fichas);
    crearFranjaLugares(fichas);
    llenarProyecto(fichas); // las dos ciudades
    document.dispatchEvent(new CustomEvent("datos-listos", { detail: fichas })); // lo escucha campo.js
  })
  .catch(avisarError);

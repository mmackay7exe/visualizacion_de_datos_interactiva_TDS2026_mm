/* =========================================================
   Paso 02 · Los lugares — una sola vista por capas
   A · Dos puertos   las dos ciudades lado a lado; cada lugar es un
                     campo de curvas de nivel con sus momentos (reloj)
   B · Una ciudad    zoom a esa ciudad: sus lugares llenan la pantalla
   C · Un lugar      zoom al lugar y sus momentos se reacomodan en el
                     gráfico hora × dB (los ejes aparecen, las curvas se van)
   D · Un momento    la ficha (ficha.js)
   Reglas del campo de curvas (reglas_especies.md §6):
     n.º de curvas = redondeo((dB prom − 50) / 3) · más apretadas si el
     rango medio dB máx − mín es grande · reloj: 09:30 arriba, sentido
     horario; el hueco antes de volver a 09:30 es la noche · más cerca
     del centro = más fuerte.
   Todas las ciudades usan la misma escala: un lugar mide lo mismo en
   Valparaíso y en Buenos Aires, así se pueden comparar a simple vista.
   ========================================================= */

(() => {
  const raiz = document.getElementById("explorador");
  if (!raiz) return;
  const canvas = raiz.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const ruta = document.getElementById("explorador-ruta");
  const pista = document.getElementById("explorador-pista");
  const resumen = document.getElementById("explorador-resumen");
  const etiqueta = document.getElementById("explorador-etiqueta");
  const botonVolver = document.getElementById("explorador-volver");
  const botonPausa = document.getElementById("explorador-pausa");
  const botonTabla = document.getElementById("explorador-tabla");
  const sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)");

  const ORDEN = ["Personas", "Tránsito", "Máquinas", "Naturaleza"];
  const fmt = (n, d = 0) => n.toLocaleString("es-CL", { maximumFractionDigits: d });
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  const lerp = (a, b, p) => a + (b - a) * p;
  const lim = (v) => Math.min(1, Math.max(0, v));
  const suave = (a, b, v) => { const x = lim((v - a) / (b - a)); return x * x * (3 - 2 * x); };

  // ---------- Mundo: celdas de lugar (misma medida en ambas ciudades) ----------
  const S = 1000, GAP = 60, GAP_CIUDAD = 760, TITULO = 220;
  const BAJA = 45, RADIO = S / 2 - 105;   // el reloj baja un poco: arriba va el rótulo del lugar
  let ciudades = [];   // { ciudad, zona, rect, lugares: [celda] }
  let celdas = [];     // { lugar, ciudad, rect, kamis, L }

  // ---------- Estado ----------
  let W = 0, H = 0, dpr = 1, rem = 16;
  let nivel = "A", ciudadSel = null, lugarSel = null, lugarAnterior = null;
  // lugar que se está dibujando como gráfico (también mientras se vuelve al reloj)
  const lugarActivo = () => lugarSel || (mezcla > 0.001 ? lugarAnterior : null);
  let cam = { cx: 0, cy: 0, z: 1 };
  let anim = null;                 // { de, a, t0, dur }
  let mezcla = 0, mezclaObj = 0;   // 0 = figura (reloj) · 1 = tabla (gráfico), capa C
  let tabla = false;               // en la capa C: ¿se pidió la tabla?
  let morph = null;                // { de, a, t0, dur }
  const DUR_MORPH = 1150;
  function fijarMezcla(obj) {
    if (obj === mezclaObj && (morph || mezcla === obj)) return;
    mezclaObj = obj;
    morph = sinMovimiento.matches ? null : { de: mezcla, a: obj, t0: null, dur: DUR_MORPH };
    if (!morph) mezcla = obj;
  }
  let capaGrafico = null;          // ejes + velos del lugar elegido (se cachea)
  let t = 0, ultimo = null, pedido = null, visible = false, enPausa = false, tapado = false;
  let posiciones = [];             // [{k, x, y, r}] en pantalla, para tocar
  let sobre = null;                // kami bajo el puntero
  let celdaSobre = null, ciudadSobre = null;
  let marcaDb = null, resaltado = null;
  const foco = {};                 // visibilidad suavizada de cada ciudad (0–1)
  const focoCel = {};              // id. de cada lugar dentro de la capa C
  // Al elegir, solo hay zoom: nada se desplaza hacia el costado.
  function despCiudad() { return { x: 0, y: 0 }; }
  function rectDe(cel) { return cel.rect; }
  const focoObj = (ciudad) => (nivel === "A" || ciudad === ciudadSel ? 1 : 0);

  // Pantalla horizontal: ciudades lado a lado. Vertical (celular): una sobre la otra.
  let vertical = false;
  function construir() {
    const todos = CAMPO.todos();
    let x = 0, y = 0;
    ciudades = []; celdas = [];
    CIUDADES.forEach((c) => {
      const ls = c.lugares.filter((l) => todos.some((k) => k.f.lugar === l));
      if (!ls.length) return;
      const cols = vertical ? Math.min(2, ls.length) : ls.length > 2 ? 2 : 1, filas = Math.ceil(ls.length / cols);
      const cel = ls.map((lugar, i) => {
        const kamis = todos.filter((k) => k.f.lugar === lugar);
        const col = i % cols, fila = Math.floor(i / cols);
        const rect = { x: x + col * (S + GAP), y: y + TITULO + fila * (S + GAP), w: S, h: S };
        const celda = { lugar, ciudad: c.ciudad, rect, kamis, L: datosLugar(kamis) };
        celdas.push(celda);
        return celda;
      });
      const w = cols * S + (cols - 1) * GAP, h = TITULO + filas * S + (filas - 1) * GAP;
      ciudades.push({ ...c, rect: { x, y, w, h }, celdas: cel, n: cel.reduce((a, k) => a + k.kamis.length, 0) });
      if (vertical) y += h + GAP_CIUDAD * 0.6; else x += w + GAP_CIUDAD;
    });
  }

  function datosLugar(kamis) {
    const fs = kamis.map((k) => k.f);
    const prom = fs.reduce((a, f) => a + f.db_prom, 0) / fs.length;
    const conRango = fs.filter((f) => f.db_min != null && f.db_max != null);
    const rango = conRango.length ? conRango.reduce((a, f) => a + (f.db_max - f.db_min), 0) / conRango.length : null;
    return { n: fs.length, prom, rango, curvas: Math.max(1, Math.round((prom - 50) / 3)), sonidos: fs.flatMap((f) => f.sonidos) };
  }

  const mundo = () => {
    const xs = ciudades.map((c) => c.rect);
    const x0 = Math.min(...xs.map((r) => r.x)), x1 = Math.max(...xs.map((r) => r.x + r.w));
    const y0 = Math.min(...xs.map((r) => r.y)), y1 = Math.max(...xs.map((r) => r.y + r.h));
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  };

  // ---------- Cámara ----------
  const aPantalla = (x, y) => ({ x: (x - cam.cx) * cam.z + W / 2, y: (y - cam.cy) * cam.z + H / 2 });
  const aMundo = (x, y) => ({ x: (x - W / 2) / cam.z + cam.cx, y: (y - H / 2) / cam.z + cam.cy });
  let bajoPie = 0;  // 1 si el lienzo pasa por debajo de la fila de botones (pantalla ancha)
  // en la tabla las migas se ocultan: solo se reserva abajo el alto de los dos botones
  const altoPie = () => bajoPie ? 2 * 2.6 * rem + 0.75 * rem : 0;
  let orilla = 0;   // margen lateral de la página (px): el lienzo llega al borde de la pantalla
  function encuadre(rect, margen = 1.5 * rem) {
    const z = Math.min((W - 2 * (margen + orilla)) / rect.w, (H - 2 * margen) / rect.h);
    return { cx: rect.x + rect.w / 2, cy: rect.y + rect.h / 2, z };
  }
  function objetivo() {
    if (nivel === "A") {
      // la vista general toma más aire (el mar a los costados): así, al entrar a una
      // ciudad, la cámara de verdad se acerca en vez de solo correrse
      const m = mundo(), hx = vertical ? 160 : 240, hy = vertical ? 300 : 10;
      return encuadre({ x: m.x - hx, y: m.y - hy, w: m.w + 2 * hx, h: m.h + 2 * hy }, 0.5 * rem);
    }
    if (nivel === "B") {
      const r = ciudades.find((c) => c.ciudad === ciudadSel).rect;
      // en pantalla ancha el título pasa al costado: se encuadran solo las láminas
      return vertical ? encuadre(r) : encuadre({ x: r.x, y: r.y + TITULO, w: r.w, h: r.h - TITULO }, 1 * rem);
    }
    const cel = celdas.find((c) => c.lugar === lugarSel);
    return encuadre(cel.rect, 0.5 * rem);
  }
  function irA(instantaneo = false) {
    const a = objetivo();
    if (instantaneo || sinMovimiento.matches || !visible) { cam = a; anim = null; mezcla = mezclaObj; return; }
    anim = { de: { ...cam }, a, t0: performance.now(), dur: 850 };
  }
  function pasoCamara(ahora) {
    if (anim) {
      const p = Math.min(1, (ahora - anim.t0) / anim.dur), e = ease(p);
      // zoom geométrico (se siente parejo) con un leve alejarse-y-acercarse a mitad de
      // camino cuando además hay que trasladarse, como al volar sobre un mapa
      const viaje = Math.hypot(anim.a.cx - anim.de.cx, anim.a.cy - anim.de.cy) * Math.min(anim.a.z, anim.de.z) / Math.max(1, W);
      const respiro = 1 - Math.min(0.22, viaje * 0.35) * Math.sin(Math.PI * e);
      cam = {
        cx: lerp(anim.de.cx, anim.a.cx, e),
        cy: lerp(anim.de.cy, anim.a.cy, e),
        z: anim.de.z * Math.pow(anim.a.z / anim.de.z, e) * respiro,
      };
      if (p >= 1) anim = null;
    }
    // figura ⇄ tabla: lineal en el tiempo (la suavidad la ponen las curvas de cada parte).
    // Hacia la tabla espera a que termine el zoom; de vuelta, ocurre junto con él.
    if (morph && (!anim || morph.a === 0)) {
      if (morph.t0 == null) morph.t0 = ahora;
      const p = Math.min(1, (ahora - morph.t0) / (morph.a === 0 && anim ? 650 : morph.dur));
      mezcla = lerp(morph.de, morph.a, p);
      if (p >= 1) { mezcla = morph.a; morph = null; }
    }
  }

  // ---------- Posiciones de un momento ----------
  // Reloj (dentro de su celda, en el mundo)
  function enReloj(k, cel) {
    const R = RADIO;
    const noche = k.hora > HORA_MAX + 2;
    const a = -Math.PI / 2 + (noche ? 0.96 : ((k.hora - HORA_MIN) / (HORA_MAX - HORA_MIN)) * 0.92) * Math.PI * 2;
    const r = R * (0.16 + 0.72 * (1 - limitar((k.f.db_prom - DB_MIN) / (DB_MAX - DB_MIN), 0, 1)));
    const rc = rectDe(cel);
    return { x: rc.x + S / 2 + Math.cos(a) * r, y: rc.y + S / 2 + BAJA + Math.sin(a) * r };
  }
  // Gráfico (en pantalla, capa C)
  function margenes() {
    const la = lugarActivo();
    const noche = la && celdas.find((c) => c.lugar === la)?.kamis.some((k) => k.hora > HORA_MAX + 2);
    const colNoche = noche ? 7 * rem : 1.5 * rem;
    // la columna de migas y botones queda a la derecha: la tabla le deja ese ancho libre
    return { izq: orilla + 3.75 * rem, der: orilla + colNoche, colNoche, arr: 2.75 * rem, aba: 2.75 * rem + altoPie(), noche };
  }
  function enGrafico(k) {
    const m = margenes(), pw = W - m.izq - m.der, ph = H - m.arr - m.aba;
    const x = k.hora > HORA_MAX + 2 ? m.izq + pw + m.colNoche * 0.58 : m.izq + ((k.hora - HORA_MIN) / (HORA_MAX - HORA_MIN)) * pw;
    const y = m.arr + ph - ((limitar(k.f.db_prom, DB_MIN, DB_MAX) - DB_MIN) / (DB_MAX - DB_MIN)) * ph;
    return { x, y };
  }
  const escalaReloj = () => limitar(3.4 * cam.z, 0.6, 1.9);
  const escalaGrafico = () => limitar(W / 1150, 0.7, 1.2);

  // ---------- Dibujo: campo de curvas de un lugar ----------
  // m: 0 = figura · 1 = tabla. Solo la celda del lugar elegido se transforma: sus curvas de
  // nivel se desenrollan hasta quedar como líneas horizontales (de 80 dB, la del centro,
  // a 50 dB, la de afuera) y luego ceden su lugar a la grilla de la tabla.
  function dibujarCelda(c, cel, alfa, m = 0) {
    if (alfa <= 0.01) return;
    const { L } = cel;
    const rc = rectDe(cel);
    const p = aPantalla(rc.x + S / 2, rc.y + S / 2 + BAJA);
    const R = RADIO * cam.z;
    if (m === 0 && (p.x + R * 1.4 < 0 || p.x - R * 1.4 > W || p.y + R * 1.4 < 0 || p.y - R * 1.4 > H)) return;
    const resto = 1 - suave(0, 0.45, m);     // lámina, bruma y rótulos se van primero
    const lineas = 1 - suave(0.8, 1, m);     // las curvas/líneas se van al final
    const mg = margenes(), pw = W - mg.izq - mg.der, ph = H - mg.arr - mg.aba;
    const fase = LUGARES.indexOf(cel.lugar) * 1.7;
    const inest = L.rango == null ? 0.5 : limitar((L.rango - 15) / 20, 0, 1);
    const sep = (R / L.curvas) * (1 - 0.45 * inest);
    c.save();
    const alfaCurvas = alfa * lineas;
    alfa *= resto;
    c.globalAlpha = alfa;
    // lámina: borde con esquinas (como los paneles de la página)
    const r0 = aPantalla(rc.x, rc.y), lado = S * cam.z;
    const resaltar = celdaSobre === cel && nivel === "B";
    // sin fondo propio: la lámina es solo sus esquinas (al pasar el puntero se aclara apenas)
    if (resaltar) { c.fillStyle = "rgba(255,252,245,.35)"; c.fillRect(r0.x, r0.y, lado, lado); }
    c.strokeStyle = TINTA; c.lineWidth = 1; c.globalAlpha = alfa * (resaltar ? 1 : 0.85);
    const e = Math.min(14, lado * 0.04);
    [[0, 0, 1, 1], [1, 0, -1, 1], [0, 1, 1, -1], [1, 1, -1, -1]].forEach(([u, v, su, sv]) => {
      const x = r0.x + u * lado, y = r0.y + v * lado;
      c.beginPath(); c.moveTo(x + su * e, y); c.lineTo(x, y); c.lineTo(x, y + sv * e); c.stroke();
    });
    c.globalAlpha = alfa;
    // bruma
    const dens = limitar((L.prom - 50) / 30, 0, 1);
    const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, R);
    g.addColorStop(0, `rgba(30,28,26,${0.04 + 0.1 * dens})`);
    g.addColorStop(1, "rgba(30,28,26,0)");
    c.fillStyle = g;
    c.beginPath(); c.arc(p.x, p.y, R, 0, Math.PI * 2); c.fill();
    // curvas (o líneas, durante la transformación)
    c.strokeStyle = TINTA; c.lineWidth = 0.8;
    for (let k = 1; k <= L.curvas; k++) {
      const r = sep * k;
      c.globalAlpha = alfaCurvas * (0.42 - 0.22 * (k / L.curvas)) * (m > 0 ? 1 + 0.6 * suave(0.2, 0.7, m) : 1);
      // cada curva parte un poco después que la anterior: de adentro hacia afuera
      const mk = suave(0, 1, m * 1.35 - 0.35 * (k - 1) / Math.max(1, L.curvas));
      const yLinea = mg.arr + ph * ((k - 1) / Math.max(1, L.curvas - 1));
      c.beginPath();
      for (let q = 0; q <= 96; q++) {
        // se abre por arriba (09:30): el inicio va a la izquierda y el final a la derecha
        const th = -Math.PI / 2 + (q / 96) * Math.PI * 2;
        const rr = r * (1 + 0.07 * Math.sin(3 * th + fase + k * 0.45) + 0.04 * Math.sin(5 * th - fase * 0.7 + k * 0.3));
        let x = p.x + Math.cos(th) * rr, y = p.y + Math.sin(th) * rr;
        if (mk > 0) {
          const ondula = Math.sin((q / 96) * Math.PI * 3 + k) * 10 * Math.sin(mk * Math.PI);
          x = lerp(x, mg.izq + (q / 96) * pw, mk);
          y = lerp(y, yLinea + ondula, mk);
        }
        q ? c.lineTo(x, y) : c.moveTo(x, y);
      }
      c.stroke();
    }
    // horas de referencia (solo si hay espacio)
    c.globalAlpha = alfa;
    c.fillStyle = css("--tinta-2");
    if (R > 70) {
      c.font = `${0.625 * rem}px "IBM Plex Sans", system-ui, sans-serif`;
      c.textAlign = "center"; c.textBaseline = "middle";
      const marcas = [[10, "10:00"], [13, "13:00"], [16, "16:00"], [19, "19:00"]];
      if (cel.kamis.some((k) => k.hora > HORA_MAX + 2)) marcas.push([99, "noche"]);
      marcas.forEach(([h, txt]) => {
        const a = -Math.PI / 2 + (h === 99 ? 0.96 : ((h - HORA_MIN) / (HORA_MAX - HORA_MIN)) * 0.92) * Math.PI * 2;
        c.fillText(txt, p.x + Math.cos(a) * (R + 0.9 * rem), p.y + Math.sin(a) * (R + 0.9 * rem));
      });
    }
    // rótulo del lugar
    const fs = limitar(78 * cam.z, 14, 46);
    c.fillStyle = TINTA; c.textAlign = "left"; c.textBaseline = "top";
    c.font = `${fs}px Anton, sans-serif`;
    const pad = Math.max(8, 24 * cam.z);
    c.fillText(numeroLugar(cel.lugar), r0.x + pad, r0.y + pad);
    const anchoN = c.measureText(numeroLugar(cel.lugar)).width;
    c.font = `${fs * 0.42}px Anton, sans-serif`;
    c.fillText(cel.lugar.toUpperCase(), r0.x + pad + anchoN + fs * 0.25, r0.y + pad + fs * 0.12);
    if (fs > 18) {
      c.font = `${Math.min(12, fs * 0.26)}px "IBM Plex Sans", system-ui, sans-serif`;
      c.fillStyle = css("--tinta-2");
      c.fillText(`${L.n} ${L.n === 1 ? "momento" : "momentos"} · prom. ${fmt(L.prom)} dB`, r0.x + pad + anchoN + fs * 0.25, r0.y + pad + fs * 0.6);
    }
    c.restore();
  }

  function dibujarTituloCiudad(c, ciu, alfa) {
    if (alfa <= 0.01) return;
    const dc = despCiudad(ciu);
    const arriba = aPantalla(ciu.rect.x + dc.x, ciu.rect.y + dc.y + TITULO * 0.02);
    let fs = limitar(115 * cam.z, 20, 56);
    const rec = 0;   // los reconstruidos se ven solo en el dibujo (núcleo hueco); se explican antes
    // dentro de la ciudad (pantalla ancha) el título se corre al costado izquierdo de las láminas
    const t = vertical ? 0 : ladoTitulo;
    const lin1 = `${ciu.zona} · ${ciu.n} momentos`, lin2 = `${rec} reconstruidos (núcleo hueco)`;
    const medidas = () => {
      c.font = `${fs}px Anton, sans-serif`;
      const w = c.measureText(ciu.ciudad).width;
      c.font = `${Math.min(13, fs * 0.3)}px "IBM Plex Sans", system-ui, sans-serif`;
      return Math.max(w, c.measureText(lin1).width, rec ? c.measureText(lin2).width : 0);
    };
    let p = arriba;
    if (t > 0.001) {
      const g = aPantalla(ciu.rect.x + dc.x, ciu.rect.y + dc.y + TITULO);
      const hueco = g.x - orilla - 2.5 * rem;
      let ancho = medidas();
      if (ancho > hueco) { fs *= Math.max(0.45, hueco / ancho); ancho = medidas(); }
      const lado = { x: g.x - 1.2 * rem - ancho, y: g.y };
      p = { x: arriba.x + (lado.x - arriba.x) * t, y: arriba.y + (lado.y - arriba.y) * t };
    }
    const fsc = Math.min(13, fs * 0.3);
    c.save();
    c.textAlign = "left"; c.textBaseline = "top";
    if (t > 0.001) {   // se limpia el fondo (mar/cerros) bajo el título, con el mismo papel de la página
      const w = medidas();
      c.fillStyle = css("--papel") || "#ECE8DF";
      c.globalAlpha = alfa * t;
      c.fillRect(p.x - 10, p.y - 8, w + 22, fs * 1.12 + fsc * (rec ? 2.7 : 1.4) + 16);
    }
    c.globalAlpha = alfa;
    c.fillStyle = TINTA;
    c.font = `${fs}px Anton, sans-serif`;
    c.fillText(ciu.ciudad, p.x, p.y);
    c.font = `${fsc}px "IBM Plex Sans", system-ui, sans-serif`;
    c.fillStyle = css("--tinta-2");
    c.fillText(lin1, p.x + 2, p.y + fs * 1.12);
    if (rec) c.fillText(lin2, p.x + 2, p.y + fs * 1.12 + fsc * 1.35);
    if (ciudadSobre === ciu && nivel === "A") {
      const r0 = aPantalla(ciu.rect.x, ciu.rect.y), r1 = aPantalla(ciu.rect.x + ciu.rect.w, ciu.rect.y + ciu.rect.h);
      c.strokeStyle = TINTA; c.setLineDash([3, 4]); c.globalAlpha = alfa * 0.7;
      c.strokeRect(r0.x - 10, r0.y - 6, r1.x - r0.x + 20, r1.y - r0.y + 16);
    }
    c.restore();
  }

  // ---------- Paisaje (solo forma, muy leve) ----------
  // Mar a los costados: el Pacífico al oeste de Valparaíso y el Río de la Plata al este de
  // Buenos Aires, como puntos que se mecen en oleaje. Entre ambas ciudades, la cordillera,
  // dibujada con curvas de nivel punteadas (el mismo lenguaje de los lugares).
  let paisaje = 1;
  const costa = { izq: 1, der: 1 };   // visibilidad suavizada de cada mar
  let ladoTitulo = 0;                  // 0 = título arriba · 1 = al costado (más lento que la cámara)
  let enLugar = 0;                     // 1 en la capa C: el título de la ciudad se retira
  let borde = 0;                       // 0 = cordillera en su lugar · 1 = pegada al borde (capa B)
  // Gris azulado, lejos del azul saturado de "Naturaleza": el mar no es un dato.
  const MAR = [74, 104, 128];
  function dibujarMar(c, alfa, t) {
    if (alfa <= 0.01) return;
    const m = mundo(), PASO = 46;
    const a0 = aMundo(0, 0), a1 = aMundo(W, H);
    // [desde, hasta, costa, lado]: la costa es el borde que mira hacia las ciudades
    // la costa se aleja de las figuras ~30 % del ancho que el mar tenía hasta el borde
    const cI = m.x - 130, cD = m.x + m.w + 130;
    const costaI = cI - Math.max(0, cI - a0.x) * 0.3, costaD = cD + Math.max(0, a1.x - cD) * 0.3;
    const tramos = [[a0.x, costaI, costaI, -1, costa.izq], [costaD, a1.x, costaD, 1, costa.der]];
    c.save();
    c.fillStyle = `rgb(${MAR.join(",")})`;
    for (const [desde, hasta, orillaMar, lado, ver] of tramos) {
      if (hasta - desde < PASO || ver <= 0.01) continue;
      for (let wx = Math.floor(desde / PASO) * PASO; wx <= hasta; wx += PASO) {
        const dist = Math.abs(wx - orillaMar);
        // fuerte junto a la costa (lado hacia el centro) y más leve mar adentro,
        // pero llega hasta el borde de la pantalla
        const tramo = Math.max(600, lado < 0 ? orillaMar - a0.x : a1.x - orillaMar);
        const cerca = 0.28 + 0.72 * Math.pow(Math.max(0, 1 - dist / tramo), 1.6);
        for (let wy = Math.floor(a0.y / PASO) * PASO; wy <= a1.y; wy += PASO) {
          const fase = dist * 0.007 + t * 0.9 + wy * 0.0012 * lado;
          const ox = Math.sin(fase) * 16 * -lado, oy = Math.cos(fase * 0.8 + wy * 0.002) * 10;
          const cresta = 0.5 + 0.5 * Math.sin(fase);
          const p = aPantalla(wx + ox, wy + oy);
          const r = 0.8 + 0.8 * cresta;
          c.globalAlpha = alfa * ver * cerca * (0.25 + 0.4 * cresta);
          c.fillRect(p.x - r, p.y - r, r * 2, r * 2);
        }
      }
    }
    c.restore();
  }

  // Cordillera en vista isométrica: un cordón continuo de cumbres que se solapan y se
  // alejan hacia arriba (las de atrás más chicas y más tenues). Laderas quebradas, cara
  // en sombra con un achurado mínimo. Es el elemento más leve de la vista: solo trazo fino.
  const CUMBRES = Array.from({ length: 11 }, (_, i) => {
    const r = (n) => { const x = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); };
    return { f: 0.06 + i * 0.088 + (r(1) - 0.5) * 0.03, w: 0.55 + r(2) * 0.45, h: 0.6 + r(3) * 0.55, d: (r(4) - 0.5) * 0.5, q: r(5) };
  });
  // Una cumbre isométrica, en coordenadas del mundo: base (bx, by), medio ancho bw, alto.
  function pico(c, bx, by, bw, alto, q, alfa) {
    const P = (x, y) => aPantalla(x, y);
    const L = P(bx - bw, by), R = P(bx + bw, by), F = P(bx, by + bw * 0.45);
    const A = P(bx + bw * (q - 0.5) * 0.3, by - alto);
    const qL = P(bx - bw * 0.45, by - alto * (0.5 + 0.12 * q)), qR = P(bx + bw * 0.5, by - alto * (0.42 + 0.1 * (1 - q)));
    c.globalAlpha = Math.min(1, alfa * 3) * 0.85; c.fillStyle = "#ECE8DF";      // tapa lo de atrás
    c.beginPath(); c.moveTo(L.x, L.y); c.lineTo(qL.x, qL.y); c.lineTo(A.x, A.y); c.lineTo(qR.x, qR.y); c.lineTo(R.x, R.y); c.lineTo(F.x, F.y); c.closePath(); c.fill();
    c.strokeStyle = TINTA; c.lineWidth = 0.9; c.globalAlpha = alfa * 0.25;
    c.beginPath(); c.moveTo(L.x, L.y); c.lineTo(qL.x, qL.y); c.lineTo(A.x, A.y); c.lineTo(qR.x, qR.y); c.lineTo(R.x, R.y); c.stroke();
    c.globalAlpha = alfa * 0.15;
    c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(F.x, F.y); c.stroke();
    c.globalAlpha = alfa * 0.1; c.lineWidth = 0.6;
    for (let k = 1; k < 4; k++) {
      const t2 = k / 4, x0 = lerp(F.x, R.x, t2), y0 = lerp(F.y, R.y, t2);
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(lerp(x0, A.x, 0.7), lerp(y0, A.y, 0.7)); c.stroke();
    }
  }
  const azarPico = (i, j, n) => { const x = Math.sin(i * 127.1 + j * 311.7 + n * 74.7) * 43758.5453; return x - Math.floor(x); };

  // Vista general: el cordón entre las dos ciudades.
  // Vista de los dos puertos: la cordillera es un campo de cumbres entre ambas ciudades,
  // con la misma trama (y las mismas cumbres) que al acercarse a Valparaíso;
  // más grandes al medio, más bajas y tenues junto a las ciudades.
  function dibujarCordillera(c, alfa) {
    if (alfa <= 0.01 || ciudades.length < 2) return;
    const [a, b] = ciudades.map((x) => x.rect);
    let x0, x1, y0, y1, hacia;
    if (vertical) {
      const aire = (b.y - (a.y + a.h)) * 0.2;
      y0 = a.y + a.h + aire; y1 = b.y - aire;
      x0 = Math.min(a.x, b.x) - 200; x1 = Math.max(a.x + a.w, b.x + b.w) + 200;
      hacia = (x, y) => 1 - Math.abs((y - (y0 + y1) / 2) / Math.max(1, (y1 - y0) / 2));
    } else {
      const aire = (b.x - (a.x + a.w)) * 0.2;
      x0 = a.x + a.w + aire; x1 = b.x - aire;
      y0 = Math.min(a.y, b.y) + TITULO * 0.4; y1 = Math.max(a.y + a.h, b.y + b.h);
      hacia = (x) => 1 - Math.abs((x - (x0 + x1) / 2) / Math.max(1, (x1 - x0) / 2));
    }
    campoCumbres(c, x0, x1, y0, y1, hacia, alfa, true, 0.5);   // trama más fina: a esta distancia se ven tantas cumbres como de cerca
  }
  const COL_C = 300, FILA_C = 210;
  function campoCumbres(c, x0, x1, y0, y1, hacia, alfa, recortarY, k = 1) {
    if (x1 - x0 < 60 || y1 - y0 < 60) return;
    const COL = COL_C * k, FILA = FILA_C * k;
    c.save();
    c.lineJoin = "round"; c.lineCap = "round";
    const j0 = Math.floor((y0 - 200) / FILA), j1 = Math.ceil((y1 + 400) / FILA);
    for (let j = j0; j <= j1; j++) {                 // de atrás (arriba) hacia adelante
      const desfase = (j & 1) * COL * 0.5;
      const i0 = Math.floor((x0 - desfase) / COL) - 1, i1 = Math.ceil((x1 - desfase) / COL) + 1;
      for (let i = i0; i <= i1; i++) {
        const bx = i * COL + desfase + (azarPico(i, j, 1) - 0.5) * COL * 0.5;
        const by = j * FILA + (azarPico(i, j, 2) - 0.5) * FILA * 0.4;
        if (bx < x0 - 40 * k || bx > x1 + 40 * k) continue;
        if (recortarY ? (by < y0 + 200 * k || by > y1 + 120 * k) : false) continue;
        const h = lim(hacia(bx, by));
        const bw = (110 + azarPico(i, j, 3) * 110) * (0.7 + 0.5 * h) * k;
        const alto = bw * (0.8 + azarPico(i, j, 4) * 0.7) * (0.75 + 0.5 * h);
        pico(c, bx, by, bw, alto, azarPico(i, j, 5), alfa * (0.55 + 0.45 * h));
      }
    }
    c.restore();
  }
  function dibujarCordilleraCerca(c, alfa) {
    if (alfa <= 0.01 || !ciudadSel) return;
    const ciu = ciudades.find((x) => x.ciudad === ciudadSel);
    if (!ciu) return;
    const primera = ciudades[0].ciudad === ciudadSel;
    if (!primera) return;   // desde Buenos Aires la cordillera queda demasiado lejos: no se dibuja
    const r = ciu.rect, a0 = aMundo(0, 0), a1 = aMundo(W, H);
    const SEP = 140;
    // zona: del borde de la ciudad (+ aire) al borde de la pantalla
    let x0 = a0.x, x1 = a1.x, y0 = a0.y, y1 = a1.y;
    if (vertical) { if (primera) y0 = r.y + r.h + SEP; else y1 = r.y - SEP; }
    else { if (primera) x0 = r.x + r.w + SEP; else x1 = r.x - SEP; }
    // aire respecto de las figuras: ~30 % de lo que ocupaba hasta el borde
    if (vertical) { if (primera) y0 += Math.max(0, y1 - y0) * 0.3; else y1 -= Math.max(0, y1 - y0) * 0.3; }
    else { if (primera) x0 += Math.max(0, x1 - x0) * 0.3; else x1 -= Math.max(0, x1 - x0) * 0.3; }
    if (x1 - x0 < 60 || y1 - y0 < 60) return;
    const hacia = (x, y) => {   // 0 junto a la ciudad · 1 en el borde de la pantalla
      if (vertical) return lim(primera ? (y - y0) / Math.max(1, y1 - y0) : (y1 - y) / Math.max(1, y1 - y0));
      return lim(primera ? (x - x0) / Math.max(1, x1 - x0) : (x1 - x) / Math.max(1, x1 - x0));
    };
    campoCumbres(c, x0, x1, y0, y1, hacia, alfa, vertical);
  }


  // ---------- Dibujo: gráfico del lugar (capa C) ----------
  function construirCapaGrafico() {
    if (!lugarSel || !W) return;
    const cel = celdas.find((c) => c.lugar === lugarSel);
    const cv = document.createElement("canvas");
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const c = cv.getContext("2d");
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const m = margenes(), pw = W - m.izq - m.der, ph = H - m.arr - m.aba;
    const tinta2 = css("--tinta-2"), linea = css("--linea");
    const Y = (db) => m.arr + ph - ((limitar(db, DB_MIN, DB_MAX) - DB_MIN) / (DB_MAX - DB_MIN)) * ph;
    c.font = `${0.6875 * rem}px "IBM Plex Sans", system-ui, sans-serif`;
    c.fillStyle = tinta2; c.lineWidth = 1;
    c.textAlign = "right"; c.textBaseline = "middle";
    for (let db = DB_MIN; db <= DB_MAX; db += 5) {
      const y = Math.round(Y(db)) + 0.5;
      c.strokeStyle = linea; c.globalAlpha = db === DB_MIN ? 1 : 0.45;
      c.beginPath(); c.moveTo(m.izq, y); c.lineTo(m.izq + pw, y); c.stroke();
      c.globalAlpha = 1; c.fillText(`${db} dB`, m.izq - 0.5 * rem, y);
    }
    c.textAlign = "center"; c.textBaseline = "top"; c.setLineDash([1, 5]);
    const salto = pw < 600 ? 2 : 1;   // en pantallas angostas, una hora sí y otra no
    for (let h = Math.ceil(HORA_MIN); h <= Math.floor(HORA_MAX); h += salto) {
      const x = Math.round(m.izq + ((h - HORA_MIN) / (HORA_MAX - HORA_MIN)) * pw) + 0.5;
      c.strokeStyle = linea;
      c.beginPath(); c.moveTo(x, m.arr); c.lineTo(x, m.arr + ph); c.stroke();
      c.fillText(`${String(h).padStart(2, "0")}:00`, x, m.arr + ph + 0.75 * rem);
    }
    c.setLineDash([]);
    if (m.noche) {
      const x0 = m.izq + pw + 1.2 * rem, x1 = m.izq + pw + m.colNoche - 0.2 * rem;
      c.fillStyle = linea; c.globalAlpha = 0.35; c.fillRect(x0, m.arr, x1 - x0, ph);
      c.globalAlpha = 1; c.fillStyle = tinta2;
      c.fillText("NOCHE", (x0 + x1) / 2, m.arr + ph + 0.75 * rem);
    }
    c.textAlign = "left"; c.textBaseline = "alphabetic"; c.fillStyle = tinta2;
    c.fillText("↑ MÁS FUERTE · dB PROMEDIO", m.izq, m.arr - 1 * rem);
    c.textAlign = "right";
    c.fillText("HORA DEL REGISTRO →", m.izq + pw, m.arr - 1 * rem);
    // velos (dB mín–máx) y marcas de hora
    const sv = limitar(pw / 1100, 0.6, 1.1);
    cel.kamis.forEach((k) => {
      const { x } = enGrafico(k), f = k.f, rx = 13 * sv;
      let cy = Y(f.db_prom), ry = rx * 0.9;
      if (f.db_min != null && f.db_max != null) { const y1 = Y(f.db_max), y2 = Y(f.db_min); cy = (y1 + y2) / 2; ry = Math.max(rx, (y2 - y1) / 2); }
      KAMI.halo(c, k, x, cy, rx, ry, 0.9, dpr, { tinte: 0.8 });
      c.strokeStyle = TINTA; c.globalAlpha = 0.7;
      c.beginPath(); c.moveTo(Math.round(x) + 0.5, m.arr + ph - 0.35 * rem); c.lineTo(Math.round(x) + 0.5, m.arr + ph + 0.2 * rem); c.stroke();
      c.globalAlpha = 1;
    });
    capaGrafico = cv;
  }

  function dibujarMezclaGrafico(c, alfa) {
    if (marcaDb == null || alfa <= 0.01) return;
    const m = margenes(), pw = W - m.izq - m.der, ph = H - m.arr - m.aba;
    const y = Math.round(m.arr + ph - ((limitar(marcaDb, DB_MIN, DB_MAX) - DB_MIN) / (DB_MAX - DB_MIN)) * ph) + 0.5;
    c.save();
    c.globalAlpha = alfa * 0.75; c.strokeStyle = TINTA; c.setLineDash([6, 4]);
    c.beginPath(); c.moveTo(m.izq, y); c.lineTo(m.izq + pw, y); c.stroke(); c.setLineDash([]);
    const txt = `TU MEZCLA · ${fmt(marcaDb)} dB`;
    c.font = `500 ${0.6875 * rem}px "IBM Plex Sans", system-ui, sans-serif`;
    const w = c.measureText(txt).width + 0.9 * rem;
    c.globalAlpha = alfa; c.fillStyle = TINTA;
    c.beginPath(); c.roundRect(m.izq + pw - w, y - 0.7 * rem, w, 1.4 * rem, 0.7 * rem); c.fill();
    c.fillStyle = css("--papel"); c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(txt, m.izq + pw - w / 2, y + 1);
    c.restore();
  }

  // ---------- Cuadro ----------
  let TINTA = "#1E1C1A";
  function dibujar(ahora) {
    if (!W) return;
    pasoCamara(ahora);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const tc = sinMovimiento.matches ? null : t % CAMPO.CICLO;
    const e = ease(mezcla);
    // fuera de pantalla (o al cargar) todo se ubica de inmediato en su lugar: así, al llegar
    // al paso 02, nada aparece "acomodándose"
    const salto = sinMovimiento.matches || !visible;
    celdas.forEach((cel) => {
      const obj = nivel === "C" && cel.lugar !== lugarSel ? 0 : 1;
      const v = focoCel[cel.lugar];
      focoCel[cel.lugar] = v == null || salto ? obj : Math.abs(v + (obj - v) * 0.12 - obj) < 0.01 ? obj : v + (obj - v) * 0.12;
    });
    ciudades.forEach((ciu) => {
      const obj = focoObj(ciu.ciudad);
      foco[ciu.ciudad] = foco[ciu.ciudad] == null || salto ? obj : foco[ciu.ciudad] + (obj - foco[ciu.ciudad]) * 0.12;
      if (Math.abs(foco[ciu.ciudad] - obj) < 0.01) foco[ciu.ciudad] = obj;
    });

    // paisaje: en A y B se ve entero (el mar a su lado, la cordillera al otro);
    // dentro de un lugar queda apenas, y en la tabla desaparece
    const pObj = nivel === "C" ? 0.45 : 1;
    paisaje = salto ? pObj : paisaje + (pObj - paisaje) * 0.12;
    if (Math.abs(paisaje - pObj) < 0.01) paisaje = pObj;
    const primeraSel = ciudadSel && ciudades[0]?.ciudad === ciudadSel;
    const suav = (v, obj, k = 0.12) => (salto || Math.abs(v - obj) < 0.01 ? obj : v + (obj - v) * k);
    costa.izq = suav(costa.izq, nivel === "A" || primeraSel ? 1 : 0);
    costa.der = suav(costa.der, nivel === "A" || (ciudadSel && !primeraSel) ? 1 : 0);
    borde = suav(borde, nivel === "A" ? 0 : 1);
    enLugar = suav(enLugar, nivel === "C" ? 1 : 0, 0.06);
    ladoTitulo = suav(ladoTitulo, nivel === "A" ? 0 : 1, 0.045);   // el título de la ciudad se corre despacio
    dibujarMar(ctx, paisaje * (1 - e), sinMovimiento.matches ? 0 : t);
    dibujarCordillera(ctx, paisaje * (1 - e) * (1 - borde));
    dibujarCordilleraCerca(ctx, paisaje * (1 - e) * borde);

    // títulos de ciudad: se ven en A y se apagan al entrar
    ciudades.forEach((ciu) => dibujarTituloCiudad(ctx, ciu, (1 - e) * (1 - enLugar) * foco[ciu.ciudad]));
    // celdas: la elegida se desvanece al pasar al gráfico; las demás también
    celdas.forEach((cel) => cel.lugar === lugarActivo()
      ? dibujarCelda(ctx, cel, foco[cel.ciudad], mezcla)
      : dibujarCelda(ctx, cel, focoCel[cel.lugar] * foco[cel.ciudad]));
    // tabla (grilla, ejes y sombras de dB): aparece en la segunda mitad
    const eTabla = suave(0.55, 1, mezcla);
    if (eTabla > 0.01 && capaGrafico) {
      ctx.save(); ctx.globalAlpha = eTabla;
      ctx.drawImage(capaGrafico, 0, 0, W, H);
      ctx.restore();
    }

    // momentos
    posiciones = [];
    const scR = escalaReloj(), scG = escalaGrafico();
    celdas.forEach((cel) => {
      const activa = cel.lugar === lugarActivo();
      const a = activa ? 1 : focoCel[cel.lugar] * foco[cel.ciudad];
      if (a <= 0.01) return;
      const orden = activa ? [...cel.kamis].sort((p, q) => p.hora - q.hora) : null;
      cel.kamis.forEach((k) => {
        const w = enReloj(k, cel), p = aPantalla(w.x, w.y);
        let x = p.x, y = p.y, sc = scR;
        if (activa && mezcla > 0) {
          // cada momento sale a su turno (por hora) y viaja en un arco suave hasta su lugar
          const i = orden.indexOf(k) / Math.max(1, orden.length - 1);
          const pk = ease(lim(mezcla * 1.5 - 0.5 * i));
          const g = enGrafico(k);
          const dx = g.x - p.x, dy = g.y - p.y, d = Math.hypot(dx, dy) || 1;
          const arco = Math.sin(Math.PI * pk) * 0.14 * d;
          x = lerp(p.x, g.x, pk) - (dy / d) * arco;
          y = lerp(p.y, g.y, pk) + (dx / d) * arco;
          sc = lerp(scR, scG, pk);
        }
        if (x < -80 || x > W + 80 || y < -80 || y > H + 80) return;
        CAMPO.dibujarKami(ctx, { ...k, x, y }, sc, a, tc, { marcado: sobre?.k === k });
        posiciones.push({ k, x, y, r: Math.max(14, 30 * sc), cel });
        if (k.f.id === resaltado) {
          ctx.save(); ctx.strokeStyle = TINTA; ctx.setLineDash([2, 3]); ctx.globalAlpha = a * 0.9;
          ctx.beginPath(); ctx.arc(x, y, 26 * sc + 8, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]); ctx.fillStyle = TINTA; ctx.font = `${0.625 * rem}px "IBM Plex Sans", system-ui, sans-serif`;
          ctx.textBaseline = "bottom";
          const txt = "↘ EL MÁS PARECIDO A TU MEZCLA", ancho = ctx.measureText(txt).width;
          if (x - 10 + ancho > W - 6) { ctx.textAlign = "right"; ctx.fillText("EL MÁS PARECIDO A TU MEZCLA ↙", x + 10, y - 26 * sc - 12); }
          else { ctx.textAlign = "left"; ctx.fillText(txt, x - 10, y - 26 * sc - 12); }
          ctx.restore();
        }
      });
    });
    if (nivel === "C") dibujarMezclaGrafico(ctx, eTabla);
  }

  function cuadro(ahora) {
    pedido = null;
    if (ultimo != null && !enPausa && !tapado) t += Math.min(0.1, (ahora - ultimo) / 1000);
    ultimo = ahora;
    dibujar(ahora);
    const quieto = sinMovimiento.matches || enPausa || tapado;
    const focoQuieto = ciudades.every((c) => foco[c.ciudad] === focoObj(c.ciudad))
      && celdas.every((c) => focoCel[c.lugar] === (nivel === "C" && c.lugar !== lugarSel ? 0 : 1))
      && enLugar === (nivel === "C" ? 1 : 0) && borde === (nivel === "A" ? 0 : 1) && ladoTitulo === (nivel === "A" ? 0 : 1);
    if (visible && !document.hidden && (!quieto || anim || morph || !focoQuieto)) pedido = requestAnimationFrame(cuadro);
    else ultimo = null;
  }
  const arrancar = () => { if (pedido == null && visible) pedido = requestAnimationFrame(cuadro); };

  // ---------- Navegación ----------
  function entrar(nuevoNivel, ciudad = ciudadSel, lugar = lugarSel) {
    if (lugarSel) lugarAnterior = lugarSel;
    nivel = nuevoNivel; ciudadSel = ciudad; lugarSel = nivel === "C" ? lugar : null;
    tabla = false;
    fijarMezcla(0);
    if (nivel === "C") construirCapaGrafico();
    document.dispatchEvent(new CustomEvent("lugar-elegido", { detail: nivel === "C" ? lugarSel : null }));
    sobre = null; etiqueta.hidden = true;
    actualizarTextos();
    irA();
    arrancar();
  }
  function verTabla(si) {
    if (nivel !== "C") return;
    tabla = si;
    if (si) construirCapaGrafico();
    fijarMezcla(si ? 1 : 0);
    actualizarTextos();
    arrancar();
  }
  function subir() {
    if (nivel === "C" && tabla) verTabla(false);
    else if (nivel === "C") entrar("B");
    else if (nivel === "B") entrar("A", null);
  }

  function actualizarTextos() {
    // migas: una por cada paso dado, apiladas en vertical sobre los botones
    const pasos = [["A", "Dos puertos"]];
    if (ciudadSel && nivel !== "A") pasos.push(["B", ciudadSel]);
    if (lugarSel && nivel === "C") pasos.push(["C", `${numeroLugar(lugarSel)} ${lugarSel}`]);
    if (nivel === "C" && tabla) pasos.push(["T", "Como tabla"]);
    const antes = new Set([...ruta.querySelectorAll("[data-ir]")].map((b) => b.dataset.ir + "|" + b.textContent));
    ruta.innerHTML = pasos.map(([ir, txt], i) => {
      const actual = i === pasos.length - 1;
      const nueva = !antes.has(ir + "|" + txt) && ruta.childElementCount > 0;
      return `<li class="miga${nueva ? " miga--nueva" : ""}" style="--i:${i}"><button type="button" data-ir="${ir}"${actual ? ' aria-current="step"' : ""}>${txt}</button></li>`;
    }).join("");
    ruta.parentElement.hidden = nivel === "C" && tabla;   // en la tabla, sin migas: ocupan mucho
    botonVolver.hidden = nivel === "A";
    botonTabla.hidden = nivel !== "C";
    botonTabla.textContent = tabla ? "◎ Volver a la figura" : "☰ Ordenar como tabla";
    botonTabla.setAttribute("aria-pressed", String(tabla));
    // una sola acción por capa, en negrita: qué tocar ahora
    pista.innerHTML = {
      A: "<b>Toca una ciudad</b> para entrar. Después, un lugar y un momento.",
      B: "<b>Toca un lugar</b> para ver todos sus momentos. Los lugares están a la misma escala, también entre ciudades.",
      C: "<b>Toca una figura</b> para abrirla y escucharla, u ordénalas como tabla.",
      T: "<b>Como tabla:</b> más a la derecha, más tarde; más arriba, más fuerte. La sombra de cada figura va de su dB mínimo al máximo.",
    }[nivel === "C" && tabla ? "T" : nivel];
    resumen.innerHTML = nivel === "C" ? textoResumen(lugarSel) : "";
    resumen.hidden = nivel !== "C";
  }

  function textoResumen(lugar) {
    const fs = FICHAS.filter((f) => f.lugar === lugar);
    const horas = fs.map((f) => f.hora_inicio).sort((a, b) => horaDelDia(a) - horaDelDia(b));
    const proms = fs.map((f) => f.db_prom);
    const ss = fs.flatMap((f) => f.sonidos);
    const por = ORDEN.map((e) => [e, ss.filter((s) => s.categoria === e).length]).filter(([, n]) => n).sort((a, b) => b[1] - a[1]);
    const lista = (xs) => (xs.length > 1 ? xs.slice(0, -1).join(", ") + " y " + xs.at(-1) : xs.join(""));
    return `<b>${fs.length} ${fs.length === 1 ? "momento" : "momentos"}</b> entre las ${horas[0]} y las ${horas.at(-1)} ·
      promedios de ${fmt(Math.min(...proms))} a ${fmt(Math.max(...proms))} dB · se oyeron
      ${lista(por.map(([e, n]) => `<span class="resumen__e" style="--c:${ESPECIES[e].color}">${n} de ${e.toLowerCase()}</span>`))}.
      ${fs.length <= 3 ? " <em>Pocos registros: no alcanza para hablar del lugar en general.</em>" : ""}
      `;
  }

  // ---------- Puntero ----------
  function buscar(ev) {
    const r = canvas.getBoundingClientRect();
    const x = ev.clientX - r.left, y = ev.clientY - r.top;
    let mejor = null, dm = Infinity;
    for (const p of posiciones) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < p.r && d < dm) { mejor = p; dm = d; }
    }
    const w = aMundo(x, y);
    const cel = celdas.find((c) => { const r = rectDe(c); return w.x >= r.x && w.x <= r.x + S && w.y >= r.y && w.y <= r.y + S; }) || null;
    const ciu = ciudades.find((c) => w.x >= c.rect.x - 40 && w.x <= c.rect.x + c.rect.w + 40 && w.y >= c.rect.y - 40 && w.y <= c.rect.y + c.rect.h + 40) || null;
    return { kami: mejor, cel, ciu, x, y };
  }

  // ¿el toque cayó fuera de lo que se está mirando? (B: fuera de los lugares de la ciudad;
  // C: fuera de la lámina, solo en la figura; en la tabla no, para no salir sin querer)
  function fueraDeFoco(b) {
    if (nivel === "B") return !(b.cel && b.cel.ciudad === ciudadSel);
    if (nivel === "C" && !tabla) return !b.kami && !(b.cel && b.cel.lugar === lugarSel);
    return false;
  }

  canvas.addEventListener("pointermove", (ev) => {
    const b = buscar(ev);
    const antes = [sobre, celdaSobre, ciudadSobre];
    sobre = b.kami; celdaSobre = b.cel; ciudadSobre = b.ciu;
    if (sobre) {
      const { linea1, linea2 } = CAMPO.textoKami(sobre.k.f);
      etiqueta.innerHTML = `<b>${linea1}</b><br><span>${linea2}</span>`;
      etiqueta.hidden = false;
      const izq = Math.min(b.x + 14, W - etiqueta.offsetWidth - 8);
      etiqueta.style.left = `${izq}px`;
      etiqueta.style.top = `${Math.max(8, b.y - etiqueta.offsetHeight - 12)}px`;
    } else etiqueta.hidden = true;
    canvas.style.cursor = (nivel === "C" && sobre) || (nivel === "B" && celdaSobre && celdaSobre.ciudad === ciudadSel) || (nivel === "A" && ciudadSobre) ? "pointer"
      : fueraDeFoco(b) ? "zoom-out" : "default";
    if (antes[0] !== sobre || antes[1] !== celdaSobre || antes[2] !== ciudadSobre) { if (!pedido) dibujar(performance.now()); }
  });
  canvas.addEventListener("pointerleave", () => { sobre = celdaSobre = ciudadSobre = null; etiqueta.hidden = true; if (!pedido) dibujar(performance.now()); });
  canvas.addEventListener("click", (ev) => {
    const b = buscar(ev);
    if (nivel === "A" && b.ciu) entrar("B", b.ciu.ciudad);
    else if (nivel === "B" && b.cel && b.cel.ciudad === ciudadSel) entrar("C", ciudadSel, b.cel.lugar);
    else if (fueraDeFoco(b)) subir();            // tocar a un costado, fuera de lo que se mira, retrocede
    else if (nivel === "C" && b.kami) {
      const r = canvas.getBoundingClientRect();   // de aquí parte el kami al abrir su ficha
      window.FICHA_ORIGEN = { x: r.left + b.kami.x, y: r.top + b.kami.y, r: b.kami.r, t: performance.now() };
      document.dispatchEvent(new CustomEvent("abrir-ficha", { detail: b.kami.k.f.id }));
    }
  });
  ruta.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-ir]");
    if (!b) return;
    if (b.getAttribute("aria-current")) return;
    if (b.dataset.ir === "A") entrar("A", null);
    else if (b.dataset.ir === "B") entrar("B");
    else if (b.dataset.ir === "C") verTabla(false);
  });
  botonVolver.addEventListener("click", subir);
  botonTabla.addEventListener("click", () => verTabla(!tabla));
  raiz.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" || ev.key === "Backspace") { if (nivel !== "A") { ev.preventDefault(); subir(); } }
  });
  botonPausa?.addEventListener("click", () => {
    enPausa = !enPausa;
    botonPausa.setAttribute("aria-pressed", String(enPausa));
    botonPausa.textContent = enPausa ? "Seguir" : "Pausa";
    document.getElementById("explorador-reloj")?.classList.toggle("reloj--quieto", enPausa);
    arrancar();
  });

  // Teclado: acceso sin puntero (lista de botones fuera de pantalla)
  function crearAccesos() {
    const caja = document.getElementById("explorador-accesos");
    if (!caja) return;
    caja.innerHTML = ciudades.map((c) => `<li><button type="button" data-ciudad="${c.ciudad}">Entrar a ${c.ciudad}</button><ul>${c.celdas.map((cel) =>
      `<li><button type="button" data-ciudad="${c.ciudad}" data-lugar="${cel.lugar}">Ver gráfico de ${cel.lugar} (${cel.kamis.length} momentos)</button></li>`).join("")}</ul></li>`).join("");
    caja.addEventListener("click", (ev) => {
      const b = ev.target.closest("button");
      if (!b) return;
      if (b.dataset.lugar) entrar("C", b.dataset.ciudad, b.dataset.lugar);
      else entrar("B", b.dataset.ciudad);
    });
  }

  // ---------- Mezcla del paso 01 ----------
  document.addEventListener("mezcla-cambio", (e) => {
    marcaDb = e.detail?.db ?? null;
    resaltado = e.detail?.id ?? null;
    if (!pedido) dibujar(performance.now());
  });
  // La ficha tapa la página: se detiene la animación de fondo
  document.addEventListener("ficha-abierta", () => { tapado = true; });
  document.addEventListener("ficha-cerrada", () => { tapado = false; arrancar(); });

  // ---------- Medidas ----------
  function medir() {
    rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    dpr = window.devicePixelRatio || 1;
    W = canvas.clientWidth; H = canvas.clientHeight;
    orilla = parseFloat(getComputedStyle(botonVolver.closest(".explorador__pie")).paddingLeft) || 0;
    const pie = botonVolver.closest(".explorador__pie");
    bajoPie = pie && getComputedStyle(pie).position === "relative" ? 1 : 0;
    const v = W / H < 0.9;
    if (v !== vertical || !celdas.length) { vertical = v; construir(); }
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    TINTA = css("--tinta") || TINTA;
    // si hay un zoom en curso, solo se corrige su destino (no se corta la animación)
    if (anim) anim.a = objetivo(); else irA(true);
    if (nivel === "C") construirCapaGrafico();
    dibujar(performance.now());
  }

  async function iniciar() {
    vertical = canvas.clientWidth / Math.max(1, canvas.clientHeight) < 0.9;
    construir();
    await document.fonts.ready;
    crearAccesos();
    actualizarTextos();
    medir();
    new ResizeObserver(medir).observe(canvas);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; arrancar(); }, { threshold: 0.05 }).observe(raiz);
    document.addEventListener("visibilitychange", arrancar);
    sinMovimiento.addEventListener?.("change", () => { arrancar(); dibujar(performance.now()); });
  }

  const esperar = () => (window.CAMPO?.todos().length ? iniciar() : setTimeout(esperar, 50));
  if (window.FICHAS) esperar();
  else document.addEventListener("datos-listos", esperar, { once: true });

  window.EXPLORADOR = { entrar, nivel: () => nivel };
})();

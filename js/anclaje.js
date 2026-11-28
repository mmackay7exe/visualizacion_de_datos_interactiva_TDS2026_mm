/* ============================================================
   Anclaje de bloques (solo computador)
   Al llegar con la rueda a un bloque de trabajo, la página se
   acomoda para que el bloque completo quede en pantalla, y se queda
   ahí: para seguir hay que insistir con la rueda. Una línea al pie
   del bloque muestra cuánto falta para soltarse.
     · Paso 01 · Los lugares (explorador): anclaje firme
     · Paso 03 · Arma un momento (mesa):   anclaje muy leve
   En celular y tablet no se hace nada (scroll normal).
   ============================================================ */
(() => {
  const escritorio = window.matchMedia("(min-width: 64rem) and (hover: hover) and (pointer: fine)");
  const sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)");
  const ZONA = 0.45;           // a qué distancia (fracción de pantalla) se engancha
  const barraSup = document.querySelector("header.barra");
  const altoBarra = () => (barraSup ? barraSup.getBoundingClientRect().height : 0);
  const ir = (dy) => window.scrollTo({ top: window.scrollY + dy, behavior: sinMovimiento.matches ? "auto" : "smooth" });

  const BLOQUES = [
    { el: document.getElementById("explorador"), umbral: 550 },
    { el: document.querySelector("#mezcla .mesa"), umbral: 160 },
  ].filter((b) => b.el);

  BLOQUES.forEach((b) => {
    b.anclado = false; b.suelto = false; b.acum = 0; b.sordoHasta = 0; b.apagar = null;
    const salida = document.createElement("div");
    salida.className = "explorador__salida";
    salida.setAttribute("aria-hidden", "true");
    salida.innerHTML = '<span class="explorador__salida-barra"></span><span class="explorador__salida-texto mono"></span>';
    if (getComputedStyle(b.el).position === "static") b.el.style.position = "relative";
    b.el.appendChild(salida);
    b.salida = salida; b.texto = salida.lastElementChild;
  });

  // 0 = el bloque quedó encuadrado (bajo la barra; centrado si es más bajo que la pantalla)
  function desfase(b) {
    const r = b.el.getBoundingClientRect(), libre = window.innerHeight - altoBarra();
    return r.top - altoBarra() - Math.max(0, (libre - r.height) / 2);
  }
  function mostrar(b, p, dir) {
    b.salida.style.setProperty("--p", p.toFixed(3));
    b.salida.classList.toggle("es-visible", p > 0.02);
    b.salida.classList.toggle("hacia-arriba", dir < 0);
    b.texto.textContent = dir < 0 ? "Sigue subiendo para salir" : "Sigue bajando para seguir";
    clearTimeout(b.apagar);
    b.apagar = setTimeout(() => { b.acum = 0; mostrar(b, 0, dir); }, 900);   // si uno se detiene, la resistencia vuelve
  }
  function anclar(b) {
    BLOQUES.forEach((o) => { o.anclado = false; });
    b.anclado = true; b.acum = 0;
    b.sordoHasta = performance.now() + 750;   // la inercia del trackpad no cuenta para salir
    ir(desfase(b));
  }
  function soltar(b, dir) {
    b.anclado = false; b.suelto = true; b.acum = 0; mostrar(b, 0, dir);
    ir(dir * window.innerHeight * 0.55);
  }

  window.addEventListener("wheel", (ev) => {
    if (!escritorio.matches || ev.ctrlKey || document.documentElement.classList.contains("ficha-abierta")) return;
    const vh = window.innerHeight, dir = Math.sign(ev.deltaY);
    if (!dir) return;
    for (const b of BLOQUES) {
      const d = desfase(b);
      if (b.suelto && Math.abs(d) > vh * 0.6) b.suelto = false;   // ya salió del todo: se puede volver a enganchar
      if (b.anclado && Math.abs(d) > vh * 0.25) b.anclado = false; // se movió por otro medio (teclado, barra)
      if (b.anclado) {
        ev.preventDefault();
        const ahora = performance.now();
        if (Math.abs(d) > 2 && ahora > b.sordoHasta) ir(d);           // se reacomoda si quedó corrido
        if (ahora < b.sordoHasta) return;
        if (Math.sign(b.acum) !== dir) b.acum = 0;
        b.acum += Math.min(Math.abs(ev.deltaY), 120) * dir;
        const p = Math.min(1, Math.abs(b.acum) / b.umbral);
        mostrar(b, p, dir);
        if (p >= 1) soltar(b, dir);
        return;
      }
    }
    for (const b of BLOQUES) {
      if (b.suelto) continue;
      const d = desfase(b);
      // llegando: bajando con el bloque más abajo, o subiendo con el bloque más arriba
      if ((dir > 0 && d > 0 && d < vh * ZONA) || (dir < 0 && d < 0 && d > -vh * ZONA)) {
        ev.preventDefault();
        anclar(b);
        return;
      }
    }
  }, { passive: false });

  // si se llega con el teclado o la barra de desplazamiento y queda casi encuadrado, se acomoda
  let t = null;
  window.addEventListener("scroll", () => {
    clearTimeout(t);
    t = setTimeout(() => {
      if (!escritorio.matches) return;
      BLOQUES.forEach((b) => {
        const d = desfase(b);
        if (Math.abs(d) > window.innerHeight * 0.6) b.suelto = false;
        if (!b.anclado && !b.suelto && Math.abs(d) > 2 && Math.abs(d) < window.innerHeight * 0.12) anclar(b);
      });
    }, 160);
  }, { passive: true });
})();

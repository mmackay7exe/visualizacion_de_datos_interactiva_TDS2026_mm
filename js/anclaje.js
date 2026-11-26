/* ============================================================
   Anclaje del paso 02 (solo computador)
   Al llegar al explorador con la rueda, la página se acomoda para
   que el bloque completo quede en pantalla, y se queda ahí: para
   seguir hay que insistir un buen rato con la rueda. Una línea al
   pie del bloque muestra cuánto falta para soltarse.
   En celular y tablet no se hace nada (scroll normal).
   ============================================================ */
(() => {
  const bloque = document.getElementById("explorador");
  if (!bloque) return;
  const escritorio = window.matchMedia("(min-width: 64rem) and (hover: hover) and (pointer: fine)");
  const sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)");
  const UMBRAL = 550;          // cuánta rueda hay que acumular para salir
  const ZONA = 0.45;           // a qué distancia (fracción de pantalla) se engancha

  const barraSup = document.querySelector("header.barra");
  const salida = document.createElement("div");
  salida.className = "explorador__salida";
  salida.setAttribute("aria-hidden", "true");
  salida.innerHTML = '<span class="explorador__salida-barra"></span><span class="explorador__salida-texto mono"></span>';
  bloque.appendChild(salida);
  const barraSalida = salida.firstElementChild, textoSalida = salida.lastElementChild;

  let anclado = false, suelto = false, acum = 0, sordoHasta = 0, apagar = null;

  const altoBarra = () => barraSup ? barraSup.getBoundingClientRect().height : 0;
  const desfase = () => bloque.getBoundingClientRect().top - altoBarra();   // 0 = bloque justo bajo la barra
  const ir = (dy) => window.scrollTo({ top: window.scrollY + dy, behavior: sinMovimiento.matches ? "auto" : "smooth" });

  function mostrar(p, dir) {
    salida.style.setProperty("--p", p.toFixed(3));
    salida.classList.toggle("es-visible", p > 0.02);
    salida.classList.toggle("hacia-arriba", dir < 0);
    textoSalida.textContent = dir < 0 ? "Sigue subiendo para salir" : "Sigue bajando para seguir";
    clearTimeout(apagar);
    apagar = setTimeout(() => { acum = 0; mostrar(0, dir); }, 900);   // si uno se detiene, la resistencia vuelve
  }

  function anclar() {
    anclado = true; acum = 0;
    sordoHasta = performance.now() + 750;   // la inercia del trackpad no cuenta para salir
    ir(desfase());
  }
  function soltar(dir) {
    anclado = false; suelto = true; acum = 0; mostrar(0, dir);
    ir(dir * window.innerHeight * 0.55);
  }

  window.addEventListener("wheel", (ev) => {
    if (!escritorio.matches || ev.ctrlKey || document.documentElement.classList.contains("ficha-abierta")) return;
    const d = desfase(), vh = window.innerHeight, dir = Math.sign(ev.deltaY);
    if (!dir) return;
    if (suelto && Math.abs(d) > vh * 0.6) suelto = false;     // ya salió del todo: se puede volver a enganchar
    if (anclado && Math.abs(d) > vh * 0.25) anclado = false;   // se movió por otro medio (teclado, barra)

    if (anclado) {
      ev.preventDefault();
      if (Math.abs(d) > 2 && performance.now() > sordoHasta) ir(d);   // se reacomoda si quedó corrido
      if (performance.now() < sordoHasta) return;
      if (Math.sign(acum) !== dir) acum = 0;
      acum += Math.min(Math.abs(ev.deltaY), 120) * dir;
      const p = Math.min(1, Math.abs(acum) / UMBRAL);
      mostrar(p, dir);
      if (p >= 1) soltar(dir);
      return;
    }
    if (suelto) return;
    // llegando: bajando con el bloque más abajo, o subiendo con el bloque más arriba
    if ((dir > 0 && d > 0 && d < vh * ZONA) || (dir < 0 && d < 0 && d > -vh * ZONA)) {
      ev.preventDefault();
      anclar();
    }
  }, { passive: false });

  // si se llega con el teclado o la barra de desplazamiento y queda casi encuadrado, se acomoda
  let t = null;
  window.addEventListener("scroll", () => {
    clearTimeout(t);
    t = setTimeout(() => {
      if (!escritorio.matches || anclado || suelto) return;
      const d = desfase();
      if (Math.abs(d) > 2 && Math.abs(d) < window.innerHeight * 0.12) anclar();
      if (Math.abs(desfase()) > window.innerHeight * 0.6) suelto = false;
    }, 160);
  }, { passive: true });
})();

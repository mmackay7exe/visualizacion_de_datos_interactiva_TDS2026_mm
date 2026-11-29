/* ============================================================
   Mesa (paso 03) a tamaño fijo, solo computador
   La mesa se arma siempre con la misma diagramación (ancho fijo en
   rem y tipografía base fija de 16 px dentro del bloque) y luego se
   escala entera para caber en la pantalla. Así se ve igual en
   cualquier monitor: solo cambia el tamaño, no la disposición.
   ============================================================ */
(() => {
  const esc = document.getElementById("mesa-escenario");
  const mesa = esc?.querySelector(".mesa");
  if (!mesa) return;
  const escritorio = window.matchMedia("(min-width: 64rem) and (hover: hover) and (pointer: fine)");
  const barra = () => document.querySelector("header.barra")?.getBoundingClientRect().height || 44;

  function ajustar() {
    if (!escritorio.matches) {
      esc.classList.remove("mesa-escenario--fijo");
      esc.style.height = ""; mesa.style.transform = "";
      return;
    }
    esc.classList.add("mesa-escenario--fijo");
    mesa.style.transform = "none";
    const w = mesa.offsetWidth, h = Math.max(mesa.offsetHeight, mesa.scrollHeight);   // tamaño de diseño (sin escalar)
    const libreW = esc.clientWidth;
    const libreH = window.innerHeight - barra() - 24;
    const s = Math.min(libreW / w, libreH / h, 1.25);
    mesa.style.transform = `scale(${s})`;
    mesa.style.marginLeft = `${Math.max(0, (libreW - w * s) / 2)}px`;
    esc.style.height = `${h * s}px`;
  }
  let pendiente = false;
  const pedir = () => { if (!pendiente) { pendiente = true; requestAnimationFrame(() => { pendiente = false; ajustar(); }); } };
  const ro = new ResizeObserver(pedir);
  ro.observe(esc); ro.observe(mesa);
  mesa.querySelectorAll(".mesa__kami, .mesa__controles").forEach((e) => ro.observe(e));
  window.addEventListener("resize", pedir);
  document.fonts?.ready.then(ajustar);
  escritorio.addEventListener?.("change", ajustar);
  ajustar();
})();

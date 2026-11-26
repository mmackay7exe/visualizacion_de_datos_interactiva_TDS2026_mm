
## v14 · láminas más grandes (+20 %)
- Lienzo del explorador pasa bajo la fila de botones (pantalla ancha); la tabla reserva ese alto abajo.
- S=1000, GAP 60, TITULO 220; aire de la vista A reducido (hx 240, hy 10).
- Capa B: se encuadran solo las láminas; el título de la ciudad se corre al costado izquierdo (con fondo de papel) y se retira en la capa C.
- Montañas un poco más marcadas (contorno 0.25, arista 0.15, achurado 0.1); kamis escalaReloj 3.4·z (0.6–1.9).

## v15 · migas, ficha y "Dónde suena así"
- La ruta del explorador pasó a migas verticales (ol#explorador-ruta dentro de .explorador__pie), sobre los botones; cada paso aparece con animación (.miga--nueva). Paso "Como tabla" incluido. La tabla deja libre a la derecha el ancho de esa columna (anchoPie 14.5rem).
- Explorador: Buenos Aires muestra solo "8 momentos"; los reconstruidos se ven solo por el núcleo hueco (ya se explica antes).
- Ficha: botones "← Anterior", "Siguiente →" y "← Volver" (lleno) en tamaño normal.
- Mesa: "Dónde suena así" destaca el número de ficha (display grande); el lugar queda chico en negrita.

## v16 · cordillera
- Vista de los dos puertos: la cordillera pasó a ser un campo de cumbres entre ambas ciudades (campoCumbres, trama 0.5×), con densidad parecida a la vista cercana; más grandes al centro.
- Vista de Buenos Aires: sin cordillera (queda muy lejos); solo el mar a la derecha.

## v17 · tabla sin migas, entrada animada de la ficha
- En modo tabla se ocultan las migas; la tabla reserva abajo solo el alto de los dos botones.
- Ficha: al abrirla desde un kami (explorador o "Dónde suena así"), el kami viaja desde donde se tocó hasta su lugar (window.FICHA_ORIGEN + animarEntrada en ficha.js) y los textos entran desde la derecha, escalonados. Sin animación con prefers-reduced-motion.

## v18 · anclaje del paso 02 (solo computador)
- js/anclaje.js: con la rueda, al acercarse al explorador la página se acomoda para que el bloque quede justo bajo la barra y se queda ahí; para salir hay que acumular ~900 px de rueda (línea + "Sigue bajando/subiendo" muestran el avance; si uno se detiene, se reinicia). Solo con (min-width: 64rem) y puntero fino; celular sin cambios.
- El texto explicativo de cada capa pasó dentro del bloque (barra superior, junto a Pausa). En computador el bloque mide 100vh − barra.
- Celular: el lienzo mide 62svh y el bloque crece en alto (texto arriba, botones abajo).

## v19
- El texto explicativo de cada capa volvió arriba, fuera del bloque; el bloque anclado muestra solo lo gráfico (100vh − barra).
- Anclaje más suave: UMBRAL 550.

## v20 · portada viva
- js/portada.js reemplaza el fondo SVG (anticipo): canvas #portada-lienzo con los 46 kamis reales rotando entre tres formas — constelación (hora × dB), curvas de nivel (Valparaíso grande, Buenos Aires chico, orbitando) y puerto (agua en puntos con oleaje, cerros tenues, momentos sobre la costa). 7.5 s en cada forma, 2.8 s de viaje en arco escalonado por hora; fondos se funden. Respiración propia de cada kami (KAMI.vida).
- Celular: el adorno ocupa una franja propia (34svh) bajo los pasos. Con reducir movimiento queda quieto en la constelación.
- window.PORTADA.ir(n) fuerza una forma (para pruebas).

## v21 · nuevo nombre: Kamis Sonoros de las Ciudades Puerto
- Portada: "Kamis Sonoros" (una línea) + "de las Ciudades Puerto" debajo. Barra: "Kamis Sonoros · Ciudades Puerto". Títulos de pestaña y meta descripción actualizados (index y proyecto).

## v22 · firma
- Kanji 鎮守の神 más grande (2.125rem) con aura radial de papel (sólida al centro, degradada hacia afuera) que vela el adorno animado bajo ella.

## v23 · botones unificados
- Todos los botones de contorno, la barra superior (Visualización/Proyecto) y los pasos (01 Arma…) usan el estilo de las migas: píldora con fondo de papel, borde tenue (--borde-boton), mayúsculas mono; activo en negrita con borde de tinta. Los llenos, como "Volver". Mismos tamaños y espacios.

## v24
- Portada: nueva frase ("…hecho de los distintos componentes que suenan en él. Registramos 38 momentos. Esto es lo que habita detrás de aquel velo.").
- Paso 03: tras 1 s sobre un punto aparece un cuadro (.dos__globo) con "Ficha XX-00", lugar · hora · dB; al tocar, la ficha se abre con el kami saliendo desde el punto.

## v25
- Paso 03: el cuadro de la ficha aparece a los 0,6 s.
- Mesa: la etiqueta de cada tipo de sonido tiene marco de su color (fondo tintado, sin parche claro); punteado si no hay sonidos.
- Audio: +30 % (entrada.gain 1.3). Al abrir una ficha el sonido parte solo, aparece en ~3,5 s y se oye tras el velo (pasa-bajos ~700 Hz, más sala); al "Descorrer el velo" se abre sin filtro (transición ~1,5 s). "Volver a la ficha" lo vuelve a velar; cerrar la ficha lo detiene.

## v26
- Audio −15 % (entrada.gain 1.1).
- Portada: sin "Empezar" ni la línea de Buenos Aires.
- Explorador: el título de la ciudad se corre más lento (ladoTitulo, 0.045 por cuadro); fuera de pantalla todo se ubica al instante (salto), así al llegar al paso 02 nada aparece acomodándose; el zoom también es instantáneo si no se ve.
- Paso 02: anatomía de un kami a la derecha del texto (js/diagrama.js): momento inventado EJ-00 dibujado con KAMI, rótulos por brazo (tipo · forma · intensidad · ritmo), núcleo, "más largo = más intenso", halo/velo, leyenda de trazo y núcleo hueco. En celular va debajo y con rótulos cortos.

## v27
- Paso 02: el texto de cada capa (pista/resumen) no pasa de 44rem, igual que la bajada. Nota "Kami de ejemplo" arriba a la izquierda del diagrama.

## v28
- Sin "Paso 0X de 03" en los tres pasos.
- Paso 02: el texto de la capa (.explorador__texto) va dentro de la columna de texto de la cabecera, bajo la bajada; diagrama centrado en alto con el texto (cy 0.49); margen antes del bloque 3rem.

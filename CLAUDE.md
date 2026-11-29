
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

## v29 · corrección (26/11): orden, simplificación, comparación
- Nuevo orden: 01 Lugares → 02 Comparar → 03 Arma (nav, recorrido de portada y números actualizados; ids sin cambio: #lugares, #dos-puertos, #mezcla).
- Textos más cortos: cada capa del explorador dice una sola acción en negrita ("Toca una ciudad…"); la explicación del movimiento pasó a una nota mono bajo la bajada.
- Diagrama de ejemplo con dos vistas (botones "La figura" / "En su lugar"; cambia solo cada 8 s hasta que se toca): el kami de ejemplo viaja a una lámina de ejemplo con curvas, horas y 6 kamis más; rótulos de hora/reloj, centro = más fuerte, curvas, y el kami marcado.
- Comparar: sin las dos tarjetas de cifras (quedan en una línea bajo el gráfico de dB, que pasa arriba). "Qué se oyó" reemplazado por "Se siente / suena": mediana de dB vs intensidad anotada (1–5) + cita de quien registró. "Cómo se sintió" sin la fila de intensidad (ya está arriba).
- Arma: en computador todo el bloque cabe en una pantalla (Mezcla al azar junto a Escuchar); anclaje muy leve (umbral 160). anclaje.js ahora maneja varios bloques (explorador 550, mesa 160) y centra el bloque si es más bajo que la pantalla.
- La marca "el más parecido a tu mezcla" en los lugares solo aparece después de tocar la mesa.

## v30 · ficha en dos capas
- Con el velo (al entrar): lo percibido, en palabras — Lo que se oía (fuentes por tipo), Cómo se sintió (escalas 1–5 en palabras, flujos, dónde), botón "Levantar el velo →", y Lo que vio quien estuvo ahí (predominante + textos). Los rótulos del kami muestran solo el nombre del sonido.
- Detrás del velo (mezclador): Nivel del momento (barra dB + conteos), láminas, velo, escuchar, Cada sonido anotado (detalle), nota de revisión, aviso. Rótulos con tipo · int. · patrón (.ficha--develada).
- "Descorrer" reemplazado: "Levantar el velo" / "Detrás del velo" / láminas "apagada" / "← Bajar el velo" (también en proyecto.html).

## v31 · ficha sin scroll
- Un solo botón del velo (#ficha-mezclar) arriba de la columna derecha: "Levantar el velo →" / "← Bajar el velo"; en celular queda pegado abajo.
- Con el velo: textos de quien observó en pestañas (uno a la vez). Detrás del velo: capas 2×2 con Escuchar en su encabezado, sonidos en dos columnas, aviso de audio corto. En computador la columna cabe en 100vh−11rem (a 768 px de alto, detrás del velo queda un scroll mínimo).
- FICHA.remedir() reubica los rótulos al cambiar de capa.

## v32 · sin id de ficha hacia afuera
- Los momentos se nombran "Lugar | 13 oct | 15:17" (nombreMomento/fechaCorta en script.js). El id (BP-04, BA-M-12) queda solo interno (data-abrir, semillas).
- Mesa: título = lugar, debajo fecha | hora; botones alternativos con el mismo formato. Ficha: meta "Ciudad | fecha | hora–hora · observador". Paso 02: cuadro del punto con lugar + fecha | hora · dB. Etiquetas del explorador y "el más parecido" sin id.

## v33 · menos texto
- Quitada la franja "Antes de empezar · cómo se lee una figura" (el diagrama del paso 01 ya lo explica); su frase pasó a la bajada de Los lugares.
- Comparar: nota del gráfico en una línea; el aviso de pocos datos va en la línea de cifras de Buenos Aires.
- Arma: nota corta (el aviso de audio ya está en la ficha y los créditos).

## v34 · página del proyecto reescrita
- proyecto.html: 01 La idea · 02 La narrativa (velo, recorrido 01–03, ficha en dos capas) · 03 Dos ciudades puerto (Valparaíso + Buenos Aires, qué anota la ficha, tabla de los 6 lugares, notas de terreno de BA + la observación propia se siente/suena) · 04 De las fichas a los kamis · 05 Decisiones de diseño (actualizadas) · 06 El proceso (6 hitos) · 07 Créditos. Referencias quitadas de la página (irán a la wiki).
- llenarProyecto usa ambas ciudades; "Mateo" → "Mateo Mackay"; equipos NIOSH unificados; horarios ordenados por hora del día.

## v35 · proyecto.html en grilla de afiche
- Referencia: afiche suizo (fila de metadatos «nº/ · / fecha · / diseño», título partido a los extremos, cuadros negros pequeños, bloques a todo el ancho). Clases .pr-*.
- Gráficos: ecuación genius loci + 鎮守の神 = kami (SVG de kami); recorrido 01–03; diagrama del velo (con velo → levantado); tabla comparativa Valparaíso | Buenos Aires; 4 celdas de la ficha; 6 lugares en 3 columnas; flujo fichas → base → especies → familias → kami; leyenda del kami; línea de tiempo del proceso.
- Tono de los textos más llano.

## v36 · proyecto: equilibrio
- Vuelve la estructura de láminas anterior (rótulo en una línea con trazo punteado, título de lámina en una línea, separadores tenues) con los gráficos de v35. Sin cuadros negros ni títulos partidos a los extremos.

## v37 · proyecto
- Sin la fila de metadatos en la portada. Vuelven los textos completos de genius loci / chinju no kami y de la pregunta (narrativa). Panel con el kami y la cita junto a la idea.
- Fichas del velo como paneles con esquinas (mini ficha real: fuentes, sentir, voz, botón; y detrás: barra dB, conteos, capas 2×2).
- Terreno con menos líneas. Decisiones: texto "De dónde sale la forma" (kami como signo, a la manera del kanji 神; trazo caligráfico; halo = santuario y su bosque) con el kanji grande.
- Títulos y bajadas con la misma escala que la visualización.

## v38 · proyecto
- Sin "Datos dudosos". Rótulos de sección solo con número y nombre.
- js/kanji.js: el kanji 神 (11 trazos en SVG) se descompone en brazos alrededor de un núcleo, con ritmo (continuo/intermitente/puntual) y remates mínimos, en tinta; va y vuelve (2,6 s quieto, 2,4 s de viaje).
- Textos en primera persona y tono más cercano (portada, idea, narrativa, datos, forma, decisiones, proceso).

- v39: kanji → kami solo como silueta (sin remates).

- v40: kami del kanji más fino (trazos 0,9, ángulos y largos irregulares, núcleo con anillo, halo degradado, respiración leve); figura centrada en alto con el texto.

## v42 · ajustes pequeños
- Explorador: tocar fuera de lo que se mira (B: fuera de los lugares; C figura: fuera de la lámina) retrocede un nivel (cursor zoom-out). "Ordenar como tabla" junto a Pausa, lleno y con un pulso al aparecer; reloj animado a la derecha de Pausa (se detiene y se agrisa en pausa).
- Comparar: rótulos de referencias arriba del gráfico, unidos por trazo punteado; botones "Por nivel (dB) / Por hora del registro" (fuerzaHora); "Cómo se sintió" con "Promedio por ciudad / Cada ficha". Cita: "— reflexión por parte del grupo".
- Ficha: cierre animado en reversa (textos a la derecha, kami vuelve a su punto; Esc también).
- Escritorio: body min-width 64rem (no se reacomoda al achicar); la mesa ya no se limita a 100vh (Dónde suena así no se monta en el footer).
- Letra chica: IBM Plex Sans en vez de Plex Mono (variable --mono y canvas).

## v43
- Comparar: referencias como rótulo corto bajo el eje ("OMS · 65 dB ↗"), en la prolongación de su línea, enlazadas a proyecto.html#referencias (nueva sección breve 04b). "Cada ficha" en Cómo se sintió con el mismo alto que el promedio: puntos chicos apilados en columnas (Valparaíso arriba de la línea, Buenos Aires abajo).

## v44 · mesa fija
- #mesa-escenario envuelve la mesa; js/escala-mesa.js (solo computador) la arma siempre con la misma diagramación (105,625rem de ancho, columna del kami 49,7rem, lienzo 44rem, todo en rem) y la escala entera con transform para caber en la pantalla. Mismo aspecto en cualquier monitor; solo cambia el tamaño.

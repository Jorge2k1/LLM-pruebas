# Frito: notas para seguir desarrollándolo

Juego de navegador en **un solo archivo** (`frito.html`: HTML + CSS + JS, sin librerías ni compilación). Se abre directamente en el navegador. Está pensado sobre todo para **móvil**.

## Qué es
Un descapotable blanco con 5 colegas (Adriana, Berta, Amalia, Borja, Jorge) esquiva tráfico en una carretera de 6 carriles ("Avda. Santiago Atascal"). Estética cartoon y humor de "estar frito / tieso / sin dinero".

## Estructura del código (todo dentro de `<script>`)
- **Constantes de carretera**: `NL` (6 carriles), `W = 700` (ancho lógico del lienzo), `LANE`, `ROAD_L/ROAD_R`, `PPM` (px por metro). El alto `H` se adapta a la pantalla (`fit()`), y el coche va en `PY = H - 160`.
- **Carril cremallera** (`planZip`): un carril exterior se cierra 110–260 m (objeto `kind: 'closure'`, parado, con cebreado). Se planea ~3 s por delante del tramo que se genera; los coches de ese carril se apartan con `yieldTo`.

**Incorporación** (`planRamp`, `spawnRamp`, `drawRamps`): ramal en el carril −1 o NL (fuera de `blk`, no es tuyo). Sus coches (`c.ramp`) entran por una curva y se incorporan al carril exterior antes del final; en ese carril, el 65 % de los coches se apartan hacia dentro.

**Velocidad**: `V0` (inicial) y `accel(v)`. Acelera fuerte al principio, luego más suave, sin tope.
- **Personajes**: array `CHARS` (nombre, pelo, piel, descripción y `ability` opcional con `kind`, `dur`, `cd`, `shout`). Botón `#abBtn` o tecla ESPACIO. Funciones `useAbility()`, `endAbility()` y `abUI()`.
  - Adriana `vapor`: cámara lenta (el mundo × `SLOW`).
  - Berta `carril` (va en moto): durante 5 s `spl` pasa a 1, los carriles exteriores se apartan `SPL` px hacia fuera y aparecen los carriles moto 0.5 y 4.5 (`MOTO_LANES`, `laneX` admite carriles fraccionarios). Dentro de ellos no choca. Al cerrarse, `endAbility` la mete en el carril vecino con salida (`laneAlive`, misma búsqueda `backward` del validador); si no hay ninguno, el carril aguanta 0,3 s más (hasta 10 veces). `adoptLane` añade ese carril a `prevReach` para que los tramos nuevos le dejen salida.
  - Amalia `escudo`: aguanta 3 golpes en 4 s.
  - Borja `puente`: `startBridge()` pone un puente levadizo (`bridge`, hojas de `BR_L` m) justo encima de la pantalla. Los coches visibles se apartan a los lados y frenan antes del puente (`c.pk`, que cambia `pos` y `carX`); los de más allá se borran. El generador se reinicia como al empezar la partida, y la dificultad usa `DM(m)`: metros desde el salto × `DM_RATE` (1,5). `overBridge` impide que salgan coches nuevos encima del puente o de la ría. Dibujo: `drawBridge` (ría, bateas, percebeiro) y salto con `jumpH()`.
  - Jorge: sin habilidad.
- **Ranking sin conexión**: cada partida se guarda en `loc.pending` (localStorage) y solo se borra cuando el servidor confirma (`flushPending`). Se reintenta en cada lectura del ranking, al volver la red (`online`) y cada 20 s (`reconnect`). Si el juego pasó a modo local por falta de red, `loc.link` recuerda el id compartido del jugador para subir sus partidas después.
- **Jugadores y ranking**: perfiles con récord. Usa la base de datos de la página de Claude (`window.claude.use('db')`) si está disponible y, si no, `localStorage`. La constante `FIREBASE_URL` permite usar una Realtime Database de Firebase por REST; vacía = desactivado. Funciones: `savePlayer`, `addPlayer`, `removePlayer`, `connectShared`, `renderPlayers`.
- **Pantallas**: `state` = `menu | players | select | play | pause | crash | over`.

## Generador de tráfico (la parte delicada)
Inspirado en Crossy Road: el tráfico está vivo y hay que calcular el momento, no solo encontrar el hueco.

**Todo es determinista.** Tu velocidad solo depende del tiempo de partida (`gt`), así que `Pat(T)` y `Vat(T)` dan tu posición y velocidad en cualquier instante (tabla precalculada `kinV/kinP`). Cada coche tiene una trayectoria fija `pos(c, T) = y0 + s·(T − tm)`, donde `tm` es el instante en que te lo cruzas. En pantalla: `y = PY − (pos − dist)·PPM`.

**Qué hay en la carretera** (`spawnChunk`):
- Cada carril tiene su propia velocidad (`lanesSt[l].s`, fracción de tu velocidad) y la cambia cada pocos segundos. Los huecos de carriles vecinos se acercan y se alejan.
- Coches normales con huecos aleatorios (a veces casi pegados, "convoyes").
- `to/tc/cd`: **volantazos**, con intermitente desde 0,95 s antes.
- `kind: 'kami'`: **kamikazes** en dirección contraria (velocidad negativa). Avisan con un triángulo "¡CONTRAMANO!" arriba del carril antes de entrar.
- `kind: 'broken'`: coche **averiado** parado, con warnings y humo.
- `kind: 'works'`: **obras** que cierran un tramo de carril.
- `clash()` impide que dos coches se pisen mientras están en pantalla.

**Peligros por etapas** (`UNL`, `ramp`, `NEWS`): primero solo coches; luego intermitentes (300 m), averiados (800 m), obras (1200 m), kamikazes (1700 m), carril cremallera (2200 m), ambulancias (2700 m) e incorporaciones (3200 m). Cada uno sube de frecuencia durante 500 m y se queda. Sin cartel: aparecen por sorpresa (el cartel «NUEVO PELIGRO» está programado en `NEWS`/`drawNews` pero desactivado).

**Ambulancia** (`planAmbulance`, `yieldTo`): se planea 5,5 s antes, viene por detrás más rápida que tú (aviso 🚑 abajo en su carril). Los coches de su carril se apartan con intermitente y los de alrededor frenan (×0,7); después hay unos segundos con menos tráfico. Se elimina al salir por arriba (si no, la volverías a alcanzar).

**Carril cremallera** (`planZip`): un carril exterior se cierra 110–260 m (objeto `kind: 'closure'`, parado, con cebreado). Se planea ~3 s por delante del tramo que se genera; los coches de ese carril se apartan con `yieldTo`.

**Incorporación** (`planRamp`, `spawnRamp`, `drawRamps`): ramal en el carril −1 o NL (fuera de `blk`, no es tuyo). Sus coches (`c.ramp`) entran por una curva y se incorporan al carril exterior antes del final; en ese carril, el 65 % de los coches se apartan hacia dentro.

**Velocidad**: `accel = 0,27 + 1,65·e^(−(v−V0)/26)` (antes 0,32 + 1,9·e^(−(v−V0)/28)).

**Zonas** (`ZONES`, `planZones`), como los biomas de Crossy Road, cada 420–680 m y con cartel al entrar: Tráfico fluido, Hora punta, Domingueros, ¡Kamikazes!, Obras y Pique de tuneados. Se desbloquean por distancia (`ZONE_UNLOCK`). A partir de 2,2 km se mezclan dos zonas.

**Salida garantizada** (`genChunk`): se genera por tramos de 1 s de "tu" tiempo, con 13 s de antelación (`LEAD`). `blk[carril][paso]` marca cuándo cada carril está ocupado a tu altura (pasos de `DT = 0,02 s`). La búsqueda carril × tiempo (`forward` / `backward`) permite quedarse o cambiar a un carril vecino. Cambiar exige los dos carriles libres durante `c` pasos (0,24 s → 0,16 s según la dificultad). Regla: toda posición alcanzable al principio del tramo que tenía futuro debe seguir teniéndolo con los coches nuevos. Si no, se quitan coches nuevos cerca de donde se corta el camino. Así los callejones sin salida son cortos y se ven en pantalla.

**Dónde ajustar la dificultad** (en `spawnChunk`): `tight` (probabilidad de coches pegados), la fórmula de `gap`, `pLC` (volantazos), `pK` (kamikazes), `pB` (averiados), `pW` (obras), `intro` (suavidad de los primeros 450 m), las `slow` de cada zona (rango de velocidades) y el margen `c` de `genChunk`.

**Pruebas hechas**: un bot que lo sabe todo sobrevivió 8 de 8 partidas hasta 7 km (la salida existe siempre). Un bot "humano" que solo ve la pantalla y reacciona en 0,2 s llega a una mediana de ~1,9 km (con la versión anterior, ~4,6 km). Con 0,3 s de reacción, ~1,1 km (antes, ~1,5 km).

## Cosas pendientes que pidió el usuario
- Habilidad para Jorge.
- (Hecho) Dificultad tipo Crossy Road. Se puede seguir afinando con los parámetros de arriba.
- Revisar en pantalla real los tamaños tras pasar a 6 carriles (coches y carteles de KM).

## Ojo
- Si se publica como página de Claude, la base de datos solo deja escribir a editores invitados. Con enlace público, el ranking es por dispositivo.
- Las páginas de Claude no permiten `fetch` a otros dominios. Firebase solo funciona si el juego se aloja fuera (Netlify, GitHub Pages…).

# Frito: notas para seguir desarrollándolo

Juego de navegador en **un solo archivo** (`frito.html`: HTML + CSS + JS, sin librerías ni compilación). Se abre directamente en el navegador. Está pensado sobre todo para **móvil**.

## Qué es
Un descapotable blanco con 5 colegas (Adriana, Berta, Amalia, Borja, Jorge) esquiva tráfico en una carretera de 6 carriles ("Avda. Santiago Atascal"). Estética cartoon y humor de "estar frito / tieso / sin dinero".

## Estructura del código (todo dentro de `<script>`)
- **Constantes de carretera**: `NL` (6 carriles), `W = 700` (ancho lógico del lienzo), `LANE`, `ROAD_L/ROAD_R`, `PPM` (px por metro). El alto `H` se adapta a la pantalla (`fit()`), y el coche va en `PY = H - 160`.
- **Velocidad**: `V0` (inicial) y `accel(v)`. Acelera fuerte al principio, luego más suave, sin tope.
- **Personajes**: array `CHARS` (nombre, pelo, piel, descripción y `ability` opcional). Solo Amalia tiene habilidad: "Bizum blindado", 5 s de inmunidad con 25 s de recarga, botón `#abBtn` o tecla ESPACIO. Funciones `useAbility()` y `abUI()`.
- **Jugadores y ranking**: perfiles con récord. Usa la base de datos de la página de Claude (`window.claude.use('db')`) si está disponible y, si no, `localStorage`. La constante `FIREBASE_URL` permite usar una Realtime Database de Firebase por REST; vacía = desactivado. Funciones: `savePlayer`, `addPlayer`, `removePlayer`, `connectShared`, `renderPlayers`.
- **Pantallas**: `state` = `menu | players | select | play | pause | crash | over`.

## Generador de tráfico (la parte delicada)
Todo el tráfico va a la misma velocidad (`TRAFFIC_SPEED`), así que se genera en un "marco del tráfico": coordenada `u` en px, donde `relU` es lo que has avanzado tú y un coche se ve en `y = PY - (u - relU)`.

`genSegment()` crea la carretera por tramos de `SEG = 640` px, por delante de la pantalla:
1. **Caminos** (`heads`): una cabeza principal, el camino que siempre existe, y a veces una rama falsa. Las bifurcaciones ocurren al azar y la rama buena también se elige al azar. El camino gira en "frases" de 1 a 4 giros con pausas variables. Restricciones:
   - `refill`: no se vuelve a un carril recién dejado hasta que quepa un coche entre medias, para que no se formen pasillos dobles.
   - Dos caminos no van en carriles contiguos, salvo justo al separarse (`grace`).
   - `LcP` es el espacio para cambiar de carril. Se calcula con la velocidad prevista al llegar a ese punto.
   - Los intervalos libres se guardan en `corridor`.
2. **Relleno**: en cada carril se ponen coches casi pegados en todo lo que no sea camino.
3. **Comprobación** (`pathCheck`): búsqueda por carriles que garantiza que existe un camino recorrible a tu velocidad. Se solapa con el tramo anterior mediante una franja (`BAND`), para no perder a quien está a mitad de un cambio de carril. Si falla, quita coches al azar; en las pruebas no ha fallado nunca.

Parámetros para ajustar la dificultad: `Lc` (tiempo de reacción: 0,22 s → 0,14 s), las pausas entre frases, `pFork` (frecuencia de bifurcaciones), la longitud de las ramas falsas, la probabilidad de callejones cortos y `difficulty()`.

## Cosas pendientes que pidió el usuario
- Habilidades para el resto de personajes (solo Amalia tiene).
- Seguir subiendo la dificultad y la imprevisibilidad de los caminos sin que deje de existir siempre una salida.
- Revisar en pantalla real los tamaños tras pasar a 6 carriles (coches y carteles de KM).

## Ojo
- Si se publica como página de Claude, la base de datos solo deja escribir a editores invitados. Con enlace público, el ranking es por dispositivo.
- Las páginas de Claude no permiten `fetch` a otros dominios. Firebase solo funciona si el juego se aloja fuera (Netlify, GitHub Pages…).

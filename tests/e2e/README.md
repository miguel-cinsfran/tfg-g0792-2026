# Recorrido de punta a punta

Este recorrido abre la aplicación en un navegador real y la usa como lo
haría una persona. Hace el registro inicial, tres sesiones de
entrenamiento, Perfil, Configuración y Ayuda.

## Qué recorre

- El registro inicial: aviso médico, datos, objetivo, disponibilidad,
  dolor previo, equipamiento y evaluación de los movimientos.
- La primera sesión, que no lleva chequeo, y la segunda, en la misma
  semana.
- La recarga a mitad de una sesión. Inicio ofrece reanudarla y el botón abre directo el ejercicio en curso.
- La tercera sesión, con el reloj ocho días adelantado. Tiene que volver
  el chequeo de la semana.
- Las pantallas de Perfil, Configuración y Ayuda, con su navegación.

Cada paso imprime una línea «OK» o «FALLO». Si un paso falla, el recorrido
sale con un código distinto de 0.

## Qué instalar una vez

Desde la carpeta de la aplicación:

```bash
npm install
npx playwright-core install chromium
```

La segunda orden baja el navegador que usa Playwright. Hace falta
conexión la primera vez.

Nota para Linux sin audio: el navegador necesita la biblioteca `libasound`
aunque no se use sonido. Si falta, se instala con el gestor de paquetes del
sistema. En Debian o Ubuntu, el paquete es `libasound2t64`.

## Comandos

Desde la carpeta de la aplicación:

```bash
npm run e2e
```

Construye la app, levanta su vista previa en el puerto 4173, corre el
recorrido y apaga el servidor, aunque el recorrido falle. Si el puerto
4173 ya está ocupado, la orden falla antes de empezar.

```bash
npm run qa
```

Corre en orden `npm run check`, `npm run lint`, las pruebas con
`vitest run` y `npm run e2e`. Se detiene en el primer paso que falla.

## Contra un teléfono

El mismo recorrido puede correr dentro de la WebView de un teléfono
Android, sin servidor local. Se usan las variables `SMOKE_CDP` (una
dirección de depuración) o `SMOKE_ANDROID` (el nombre del paquete). El
archivo `flujo-completo.mjs` explica cada una.

El recorrido borra los datos de la app en ese teléfono. Conviene respaldarlos antes.

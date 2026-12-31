# Kinalan

Aplicación móvil de entrenamiento con peso corporal pensada para personas con discapacidad visual. Se usa con el lector de pantalla del teléfono encendido, como TalkBack, que lee los textos y los avisos, y también sirve a personas con baja visión que no lo usan. Evalúa la condición física de quien la usa, prepara un plan a medida y guía cada sesión con descripciones que se pueden seguir sin mirar una imagen.

## Qué hace

La evaluación inicial mide cuatro grupos de ejercicios: empujar, tirar, piernas y abdomen. Con esos resultados, el objetivo, los días disponibles y la duración elegida, el motor prepara el plan de sesiones. Cada ejercicio se describe con la posición inicial, la ejecución, las referencias para sentir el movimiento y los errores frecuentes. Durante la sesión también se puede abrir el motivo por el que se eligió ese ejercicio.

La sesión avanza en dos modos. En el manual, la persona marca el final de cada serie e inicia los ejercicios por tiempo. En el automático, la aplicación da tiempo para prepararse, cuenta las repeticiones al ritmo elegido y pasa sola a lo que sigue. En los dos se puede cambiar u omitir un ejercicio solo por ese día. Desde Ejercicios se elige otra variante para el plan o se deja fuera un movimiento.

Si se marcó dolor en una zona, los ejercicios que la involucran no se incluyen y se ofrece otro del mismo grupo. La progresión sugiere variantes más difíciles cuando la revisión semanal muestra que el ejercicio resulta fácil. Después de dos semanas o más sin entrenar, la cantidad baja a la mitad la primera semana y al 70 % la segunda. El historial conserva las sesiones terminadas y la racha señala las semanas completadas. Los recordatorios avisan los días y a la hora que la persona elige.

Kin, el personaje de la aplicación, acompaña en las pestañas y muestra cada movimiento. Usa bastón y lee en braille. Se puede quitar desde Configuración. La aplicación lleva música de fondo y efectos de sonido, y ofrece los aspectos claro, oscuro, el del teléfono y uno de alto contraste para baja visión.

## Instalación en Android

Se necesita un teléfono con Android 7.0 o superior.

1. Se descarga el APK desde https://miguel-cinsfran.github.io/tfg-g0792-2026/.
2. Se abre el archivo descargado y se acepta la instalación.

La primera vez, Android puede pedir permiso para instalar aplicaciones desde el navegador.

Para actualizar, se abre Configuración y se elige "Buscar actualizaciones". La versión nueva se instala encima y los datos se conservan. Al desinstalar la aplicación, los datos se borran.

## Aviso médico

Esta aplicación es una guía de entrenamiento con peso corporal y no sustituye la consulta médica. Si hay una condición de salud o dudas sobre la conveniencia de entrenar, conviene consultar a un profesional antes de empezar. La aplicación no usa la cámara ni sensores de movimiento, así que la técnica y el cambio de variante dependen de la persona que entrena.

La aplicación no debe usarse con dolor intenso de causa desconocida, con una lesión sin autorización médica, con una afección cardíaca sin control ni con mareos o desmayos frecuentes. Durante la sesión hay que detener el ejercicio si aparece dolor en el pecho, dificultad para respirar, mareo intenso o dolor agudo en una articulación. Si el síntoma continúa, hay que buscar atención médica.

## Privacidad

Los datos quedan en el teléfono. No se pide una cuenta y no hay servidor al que enviarlos. El paquete instalable no pide permiso de internet, así que la aplicación no puede conectarse a la red. Funciona sin conexión porque todo lo que necesita está en el teléfono. Los datos salen del teléfono solo si se comparte la copia de seguridad o un reporte de problema.

## Cómo correrla

Se necesita Node 22 o superior. Los comandos se ejecutan desde la carpeta de la aplicación.

- `npm install` instala las dependencias.
- `npm run dev` levanta el servidor de desarrollo.
- `npm run check` comprueba los tipos de Svelte y TypeScript.
- `npm run lint` revisa el código con ESLint.
- `npx vitest run` corre las pruebas en una sola pasada. Con `npm test`, las pruebas vuelven a correr cuando cambian los archivos.
- `npm run e2e` compila el sitio y recorre la aplicación en navegador.
- `npm run qa` corre los tipos, el linter, las pruebas y el recorrido, en ese orden.

El recorrido usa Chromium. Se instala con `npx playwright-core install chromium`.

## Cómo generar el instalable

La carpeta `android/` no está en el repositorio. Se necesita el SDK de Android y un JDK 21.

1. Se compila el sitio con `npm run build`.
2. Se genera el proyecto nativo con `npx cap add android`.
3. Se copia el sitio al proyecto con `npx cap sync android`.
4. Se ajusta el manifiesto con `node scripts/ajustar-manifiesto.mjs android/app/src/main/AndroidManifest.xml`, se coloca la actividad con `node scripts/poner-actividad.mjs android/` y se copian los sonidos y el ícono de los recordatorios con `node scripts/poner-avisos.mjs android/`.
5. Se compila el APK con `./gradlew assembleDebug`, dentro de la carpeta `android/`.

El APK de prueba queda en `android/app/build/outputs/apk/debug/app-debug.apk`. La versión para distribuir se firma con una clave propia, que no está en el repositorio.

El guion `scripts/ajustar-manifiesto.mjs` quita el permiso de internet y el de alarmas exactas, y desactiva la copia automática de Android. Los recordatorios los programa el propio teléfono, sin conexión. El guion `scripts/poner-actividad.mjs` pone en la actividad el aviso de fin de exploración, para que el doble toque hecho enseguida active el control que estaba bajo el dedo.

## Estructura

- `src/`: pantallas, componentes, motor de reglas, base de datos local y accesibilidad.
- `motor/schema.ts`: el modelo de datos del dominio.
- `static/`: catálogo de ejercicios, reglas, música y sonidos.
- `assets/`: el dibujo original del ícono, el logotipo y los sonidos de los recordatorios.
- `tests/`: recorridos en navegador y datos compartidos por las pruebas.
- `scripts/ajustar-manifiesto.mjs`: ajuste del manifiesto de Android.
- `scripts/poner-actividad.mjs`: actividad con el aviso de fin de exploración.
- `scripts/poner-avisos.mjs`: sonidos e ícono de los recordatorios.
- `docs/`: la página que abre "Buscar actualizaciones".

## Condiciones de uso

Trabajo final de grado de Miguel Insfrán Caballero, Análisis de Sistemas Informáticos, Universidad Católica "Nuestra Señora de la Asunción", 2026-2027. Todos los derechos reservados. El código se publica para su lectura y evaluación. La música y los efectos tienen sus condiciones en `static/musica/LEEME.txt` y `static/sonidos/LEEME.txt`.

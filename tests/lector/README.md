# Carril de TalkBack en el emulador

Este carril maneja TalkBack en un emulador de Android. Las teclas se
escriben en el teclado de hardware del emulador, así que pasan por el
lector como si fueran de una persona. Lo que el lector dice se anota en
el registro con una voz muda: cada frase queda escrita y no suena nada.
Sirve para revisar el recorrido de la app con un lector de pantalla sin
usar un teléfono.

## Contenido

- `lector-emulador.py`: arranca el emulador, instala la app y manda las
  órdenes de navegación.
- `recorrido-hablado.py`: corre el recorrido completo de la app
  (`tests/e2e/flujo-completo.mjs`) y reparte lo que se dijo entre
  los pasos.
- `recorrido-aprobado.txt`: las frases que ya se oyeron enteras y se
  dieron por buenas. El recorrido avisa de las que no están en la lista.
- `voz-anotada/`: el motor de voz muda, con su manifiesto, sus recursos y
  su fuente en Java.

## Qué necesita

- Un SDK de Android con `platform-tools` y `emulator`. Si el emulador
  corre en Windows, el SDK es el de Windows y su `adb` es `adb.exe`.
- Una imagen de Android sin Play Store que permita root. Con root, las
  teclas llegan al teclado de hardware del emulador.
- Python 3.
- Para el recorrido hablado, un APK de depuración de la app, que deja
  inspeccionar la WebView, y un node que corra el recorrido.
- Si el carril se corre desde WSL contra un emulador de Windows, hacen
  falta `wslpath` y `powershell.exe` en el PATH.

## Variables

- `LECTOR_SDK`: la carpeta del SDK de Android. Es obligatoria. Si falta,
  cada orden termina con un mensaje que la nombra.
- `LECTOR_NODE`: el node con el que corre el recorrido hablado. Por
  omisión, `node`. Si el recorrido corre desde WSL, el node suele ser el
  de Windows: se pone aquí su ruta de Windows.
- `LECTOR_EMULADOR`: el lector que se usa, `talkback` (por omisión) o
  `sandfly`.

Las rutas de la app y de la carpeta temporal de Windows no hace falta
pasarlas: se calculan desde la ubicación de los scripts y desde lo que
informa Windows.

## Comandos

Desde la carpeta de la aplicación, con las variables ya puestas:

    python3 tests/lector/lector-emulador.py arrancar [APK]
    python3 tests/lector/lector-emulador.py siguiente [N]
    python3 tests/lector/lector-emulador.py anterior [N]
    python3 tests/lector/lector-emulador.py activar
    python3 tests/lector/lector-emulador.py atras
    python3 tests/lector/lector-emulador.py abrir
    python3 tests/lector/lector-emulador.py apagar

    python3 tests/lector/recorrido-hablado.py [--salida ARCHIVO] [--pausa MS] [--aprobar]

`arrancar` enciende el emulador, pone root e idioma español, instala la
voz muda y TalkBack si faltan, y deja encendido el lector elegido. Si se
le pasa un APK, lo instala. `--aprobar` suma la corrida a
`recorrido-aprobado.txt`; conviene revisar la corrida antes.

## La voz muda

`voz-anotada/` es un motor de síntesis de voz mínimo. Cuando TalkBack le
pide decir una frase, la escribe en el registro con la etiqueta
`VozAnotada` y espera lo que tardaría una voz real, sin emitir audio.
La espera sigue la misma regla que la app: 80 ms por letra, cada dígito
cuenta como seis letras y el mínimo es 300 ms. Así el carril tarda lo que
una voz real. Una frase que el lector corta antes de terminar aparece
como `CORTADA`, y una que termina sin cortes se anota además con la
etiqueta `VozAnotadaFin`.

El ajuste global `voz_anotada_prisa` divide entre su valor la duración de
cada frase, para acelerar los recorridos largos. Sin el ajuste la espera
es la de una voz real, y `arrancar` lo borra al empezar.

Para armarlo, `voz-anotada/armar.sh` usa un SDK de Android de Linux, que
se toma de `ANDROID_HOME`. Ese SDK es distinto del de `LECTOR_SDK`,
porque la compilación corre en Linux aunque el emulador esté en Windows.
También necesita un JDK, que se toma de `JAVA_HOME` o de una instalación
habitual, y el keystore de depuración de `~/.android`. El APK resultante
no se versiona.

    tests/lector/voz-anotada/armar.sh [salida.apk]

## Vigía de memoria

`arrancar` enciende el emulador con 3072 MB sin `-lowram`, y la vigía
revisa en cada vuelta la memoria reservada por su proceso en Windows.
Si pasa de 14 GB, apaga solo el emulador de este puerto con `adb emu
kill`; cuando no puede leer el dato, no apaga nada.

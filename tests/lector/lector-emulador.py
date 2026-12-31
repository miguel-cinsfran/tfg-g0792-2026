#!/usr/bin/env python3
"""Un lector de pantalla en un emulador de Android, manejado desde el equipo y con lo que dice anotado.

    python tests/lector/lector-emulador.py arrancar [APK]
    python tests/lector/lector-emulador.py siguiente [N]
    python tests/lector/lector-emulador.py anterior [N]
    python tests/lector/lector-emulador.py activar
    python tests/lector/lector-emulador.py atras
    python tests/lector/lector-emulador.py abrir
    python tests/lector/lector-emulador.py apagar
    python tests/lector/lector-emulador.py vigilar-ocio

Hace falta la variable LECTOR_SDK, con la carpeta del SDK de Android que
tiene platform-tools y emulator. Corre el emulador de Windows (acelerado con
WHPX, sin ventana y sin audio, para que no suene junto a otro lector del
equipo) con la imagen de Android sin Play Store, que deja ser root. Con root,
las teclas se escriben en el teclado de hardware del emulador y pasan por
TalkBack como si fueran de verdad: `adb shell input` no sirve, porque lo
inyectado no pasa por el lector. Lo que TalkBack dice se lee del motor de voz
muda de `voz-anotada/`, puesto como voz del sistema: cada frase queda en el
registro y no suena nada.

El lector sale de `LECTOR_EMULADOR`: `talkback` (el de fábrica de Android) o
`sandfly` (un lector alternativo que se baja de su última publicación en
GitHub si falta). Las órdenes de movimiento usan su tecla de lector, Meta en
SandFly y Alt en TalkBack, con flecha derecha o izquierda para el elemento
siguiente o anterior, Intro para activar y Retroceso para volver. Cada una
imprime lo que dijo el lector.

`arrancar` deja todo listo: el emulador encendido, root, idioma español,
la voz muda, TalkBack encendido y, si se le pasa, el APK instalado. Lo que
toca es solo el emulador; el teléfono no se toca. Cuando lo enciende, deja
una vigía en segundo plano que apaga el emulador después de `LECTOR_OCIO`
minutos sin teclas ni frases del lector; son 15 por omisión y con 0 no se
lanza. Las frases cuentan como uso porque el recorrido hablado mueve la
vista web sin tocar la pantalla.
"""

import os
import re
import subprocess
import sys
import time

SDK = os.environ.get("LECTOR_SDK", "")
POWERSHELL = "powershell.exe"
AVD = "tesis-lector-root"
SERIE = "emulator-5554"
PUERTO = SERIE.split("-")[-1]
PAQUETE = "com.miguelinsfran.kinalan"
LECTORES = {
    "talkback": ("com.google.android.marvin.talkback/"
                 "com.google.android.marvin.talkback.TalkBackService", 56),
    "sandfly": ("io.github.aaron_gh.sandfly/"
                "com.google.android.marvin.talkback.TalkBackService", 125),
}
OTROS_LECTORES = {"com.nirenr.talkman"}
LECTOR = os.environ.get("LECTOR_EMULADOR", "talkback")
SERVICIO, TECLA_LECTOR = LECTORES[LECTOR]
VOZ = "com.herramientas.vozanotada"
PREFS = ("/data/user_de/0/com.google.android.marvin.talkback/shared_prefs/"
         "com.google.android.marvin.talkback_preferences.xml")
AQUI = os.path.dirname(os.path.abspath(__file__))
TECLADO = "/dev/input/event1"
DERECHA, IZQUIERDA, INTRO, RETROCESO = 106, 105, 28, 14
# Lo que tarda TalkBack en mover el foco y mandar la frase al motor.
PAUSA = 1.5
TOPE_MEMORIA_GB = 14


def adb_del_sdk(sdk):
    # Con un SDK de Windows el adb es adb.exe, y entonces las rutas que se le
    # pasan tienen que ser de Windows.
    carpeta = os.path.join(sdk, "platform-tools")
    if os.path.isfile(os.path.join(carpeta, "adb.exe")):
        return os.path.join(carpeta, "adb.exe")
    return os.path.join(carpeta, "adb")


ADB = adb_del_sdk(SDK)


def exigir_sdk():
    if not SDK:
                 sys.exit("[lector] Falta la variable LECTOR_SDK: la carpeta del SDK de Android "
                          "(la que tiene platform-tools y emulator). Ver tests/lector/README.md.")


def _salida(*orden):
    r = subprocess.run(orden, stdin=subprocess.DEVNULL, capture_output=True, text=True,
                       encoding="utf-8", errors="replace", check=True, timeout=60)
    return r.stdout.strip()


def ruta_windows(ruta):
    return _salida("wslpath", "-w", ruta)


def temp_windows():
    """La carpeta temporal de Windows, en ruta de WSL, como la informa Windows."""
    return _salida("wslpath", "-u", _salida(POWERSHELL, "-NoProfile", "-Command",
                                            "[IO.Path]::GetTempPath()"))


def ruta_para_adb(ruta):
    return ruta_windows(ruta) if ADB.endswith(".exe") else ruta


def adb(*args, tiempo=60):
    # Sin stdin propio: adb.exe deja vivo su servidor heredando la tubería,
    # y una captura de salida esperaba para siempre.
    r = subprocess.run([ADB, "-s", SERIE, *args], stdin=subprocess.DEVNULL,
                       capture_output=True, text=True, timeout=tiempo,
                       encoding="utf-8", errors="replace")
    return r.stdout.replace("\r", "")


def shell(orden, tiempo=60):
    return adb("shell", orden, tiempo=tiempo)


def encendido():
    try:
        return shell("getprop sys.boot_completed", tiempo=10).strip() == "1"
    except subprocess.TimeoutExpired:
        return False


def esperar_encendido(tope=300):
    fin = time.time() + tope
    while time.time() < fin:
        if encendido():
            return True
        time.sleep(5)
    return False


def a_windows(ruta):
    destino = os.path.join(temp_windows(), os.path.basename(ruta))
    # Abrir el destino para escribir lo vacía antes de leer: si el APK ya
    # estaba ahí, se copiaba sobre sí mismo y quedaba en cero bytes.
    if not (os.path.exists(destino) and os.path.samefile(ruta, destino)):
        with open(ruta, "rb") as origen, open(destino, "wb") as copia:
            copia.write(origen.read())
    return ruta_para_adb(destino)


def instalar(ruta_windows, *opciones, tiempo=180):
    """Instala un APK y corta si adb no dice Success: su error va a stderr."""
    r = subprocess.run([ADB, "-s", SERIE, "install", "-r", *opciones, ruta_windows],
                       stdin=subprocess.DEVNULL, capture_output=True, text=True,
                       timeout=tiempo, encoding="utf-8", errors="replace")
    salida = r.stdout.replace("\r", "").strip()
    if r.returncode != 0 or not salida.endswith("Success"):
        raise SystemExit(f"[lector] No se instaló {ruta_windows}: {r.stderr.strip() or salida}")
    return salida.splitlines()[-1]


def version_de_la_voz():
    ruta = os.path.join(AQUI, "voz-anotada", "AndroidManifest.xml")
    with open(ruta, encoding="utf-8") as manifiesto:
        return int(re.search(r'android:versionCode="(\d+)"', manifiesto.read()).group(1))


def version_instalada_de_la_voz():
    marca = re.search(r"versionCode=(\d+)", shell(f"dumpsys package {VOZ}"))
    return int(marca.group(1)) if marca else None


def hay_que_instalar_la_voz():
    """Instala la voz si no está o si la del emulador es más vieja que la del repositorio."""
    instalada = version_instalada_de_la_voz()
    return instalada is None or instalada < version_de_la_voz()


def memoria_del_emulador():
    """GB reservados por el emulador de este puerto, según el proceso de Windows."""
    orden = (
        "Get-CimInstance Win32_Process -Filter \"Name like 'qemu-system%'\" | "
        "ForEach-Object { $proc = Get-Process -Id $_.ProcessId -ErrorAction SilentlyContinue; "
        rf"if ($proc -and $_.CommandLine -match '-port\s+{PUERTO}\b') "
        f"{{ $proc.PagedMemorySize64 }} }}"
    )
    try:
        salida = _salida(POWERSHELL, "-NoProfile", "-Command", orden)
    except (OSError, subprocess.SubprocessError):
        return None
    lineas = [linea.strip() for linea in salida.splitlines() if linea.strip()]
    if len(lineas) != 1:
        return None
    try:
        return int(lineas[0]) / 1024 ** 3
    except ValueError:
        return None


def activar_lector():
    shell(f"settings put secure enabled_accessibility_services {SERVICIO}; "
          "settings put secure accessibility_enabled 1")
    time.sleep(6)


def servicio_conectado():
    """Mira en dumpsys accessibility si quedó enlazado algún servicio."""
    for linea in shell("dumpsys accessibility").splitlines():
        if "Bound services" in linea:
            return "Service[" in linea
    return False


def arrancar(apk=None):
    subprocess.run([ADB, "start-server"], stdin=subprocess.DEVNULL,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=30)
    enciende = not encendido()
    if enciende:
        emulador = ruta_windows(os.path.join(SDK, "emulator", "emulator.exe"))
        # Con poca memoria o con -lowram Android se queda sin memoria y el lector
        # se cierra a mitad de pantalla, así que se piden 3072 MB sin -lowram.
        subprocess.run([POWERSHELL, "-NoProfile", "-Command",
                        f"Start-Process -WindowStyle Hidden -FilePath '{emulador}' "
                        f"-ArgumentList '-avd','{AVD}','-no-window','-no-audio',"
                        "'-no-boot-anim','-no-snapshot-save','-gpu','swiftshader_indirect',"
                        f"'-port','{PUERTO}','-memory','3072'"],
                       stdin=subprocess.DEVNULL, capture_output=True, timeout=60)
        if not esperar_encendido():
            sys.exit("[lector] El emulador no terminó de arrancar en cinco minutos.")
    adb("root")
    time.sleep(4)
    adb("wait-for-device")
    if shell("getprop persist.sys.locale").strip() != "es-ES":
        shell("setprop persist.sys.locale es-ES; setprop ctl.restart zygote")
        time.sleep(20)
        esperar_encendido()
    if hay_que_instalar_la_voz():
        salida = os.path.join(AQUI, "voz-anotada", "voz-anotada.apk")
        subprocess.run([os.path.join(AQUI, "voz-anotada", "armar.sh"), salida],
                       check=True, capture_output=True)
        print(instalar(a_windows(salida), tiempo=120))
    shell("settings delete global voz_anotada_prisa")
    if apk:
        print(instalar(a_windows(apk)))
    if LECTOR == "sandfly" and "sandfly" not in shell("pm list packages sandfly"):
        instalar_sandfly()
    shell(f"settings put secure tts_default_synth {VOZ}")
    paquete = SERVICIO.split("/")[0]
    # Otro lector, con root, se vuelve a encender solo a mitad de un recorrido
    # y apaga TalkBack: por eso los lectores distintos del elegido quedan
    # deshabilitados mientras se prueba con uno.
    for otro in (OTROS_LECTORES | {s.split("/")[0] for s, _ in LECTORES.values()}) - {paquete}:
        if otro in shell(f"pm list packages {otro}"):
            shell(f"pm disable-user --user 0 {otro}")
    shell(f"pm enable {paquete}")
    shell(f"pm grant {paquete} android.permission.POST_NOTIFICATIONS")
    activar_lector()
    if not servicio_conectado():
        shell("settings put secure enabled_accessibility_services ''; "
              "settings put secure accessibility_enabled 0")
        activar_lector()
        if not servicio_conectado():
            sys.exit("[lector] El lector no se conectó al servicio de accesibilidad.")
    print("[lector] Listo:", shell("settings get secure enabled_accessibility_services").strip())
    if enciende:
        lanzar_vigia()


def instalar_sandfly():
    carpeta = os.path.join(temp_windows(), "sandfly")
    os.makedirs(carpeta, exist_ok=True)
    subprocess.run(["gh", "release", "download", "-R", "aaron-gh/SandFly", "-p", "sandfly.apk",
                    "--clobber", "-D", carpeta], check=True, capture_output=True)
    print(instalar(ruta_para_adb(os.path.join(carpeta, "sandfly.apk")), "-g", tiempo=300))


def teclas(*codigos):
    """Aprieta las teclas en orden y las suelta al revés, como un atajo."""
    lineas = [f"sendevent {TECLADO} 1 {c} 1; sendevent {TECLADO} 0 0 0" for c in codigos]
    lineas += [f"sendevent {TECLADO} 1 {c} 0; sendevent {TECLADO} 0 0 0"
               for c in reversed(codigos)]
    shell("; ".join(lineas))


def dicho(desde):
    """Las frases de la voz muda desde esa marca de tiempo del emulador."""
    salida = adb("logcat", "-d", "-v", "raw", "-T", desde, "-s", "VozAnotada:I")
    return [l for l in salida.splitlines() if l and not l.startswith("-----")]


def hora():
    return shell("date '+%m-%d %H:%M:%S.000'").strip()


def minutos_ocio():
    return int(os.environ.get("LECTOR_OCIO", "15"))


def ocio_de_toques():
    """Segundos desde la última tecla o toque, según dumpsys power."""
    salida = shell("dumpsys power")
    marca = re.search(r"^\s*lastUserActivityTime=\d+ \((\d+) ms ago\)", salida, re.M)
    return int(marca.group(1)) / 1000 if marca else None


def ocio_de_voz():
    """Segundos desde la última frase muda, con el reloj del emulador."""
    salida = adb("logcat", "-d", "-v", "epoch", "-s", "VozAnotada:I")
    marcas = []
    for linea in salida.splitlines():
        partes = linea.split(None, 5)
        if len(partes) < 6 or not partes[0].replace(".", "", 1).isdigit():
            continue
        marcas.append(float(partes[0]))
    if not marcas:
        return None
    ahora = shell("date +%s").strip()
    if not ahora:
        return None
    return float(ahora) - max(marcas)


def ocio():
    """Segundos desde el uso más reciente, o None si no se puede leer nada."""
    edades = [e for e in (ocio_de_toques(), ocio_de_voz()) if e is not None]
    return min(edades) if edades else None


def vigilar_ocio():
    plazo = minutos_ocio() * 60
    if plazo <= 0:
        return
    fallos = 0
    # Un fallo de adb no es un apagado: cinco consultas seguidas sin respuesta antes de terminar.
    while fallos < 5:
        if encendido():
            try:
                segundos = ocio()
            except subprocess.TimeoutExpired:
                segundos = None
            memoria = memoria_del_emulador()
        else:
            segundos = None
            memoria = None
        if (memoria is not None and memoria > TOPE_MEMORIA_GB) or (
                segundos is not None and segundos >= plazo):
            adb("emu", "kill")
            return
        if segundos is None:
            fallos += 1
        else:
            fallos = 0
        time.sleep(60)


def lanzar_vigia():
    if minutos_ocio() == 0:
        return
    subprocess.Popen([sys.executable, "-B", __file__, "vigilar-ocio"],
                     stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                     stderr=subprocess.DEVNULL, start_new_session=True)


def con_voz(accion, veces=1):
    for _ in range(veces):
        desde = hora()
        accion()
        time.sleep(PAUSA)
        frases = dicho(desde)
        print(" | ".join(frases) if frases else "(nada)")


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        return 2
    exigir_sdk()
    orden, resto = sys.argv[1], sys.argv[2:]
    veces = int(resto[0]) if resto and resto[0].isdigit() else 1
    if orden == "arrancar":
        arrancar(resto[0] if resto else None)
    elif orden == "siguiente":
        con_voz(lambda: teclas(TECLA_LECTOR, DERECHA), veces)
    elif orden == "anterior":
        con_voz(lambda: teclas(TECLA_LECTOR, IZQUIERDA), veces)
    elif orden == "activar":
        con_voz(lambda: teclas(TECLA_LECTOR, INTRO))
    elif orden == "atras":
        con_voz(lambda: teclas(TECLA_LECTOR, RETROCESO))
    elif orden == "abrir":
        con_voz(lambda: shell(f"am start -n {PAQUETE}/.MainActivity"))
    elif orden == "apagar":
        print(adb("emu", "kill").strip())
    elif orden == "vigilar-ocio":
        vigilar_ocio()
    else:
        print(__doc__)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())

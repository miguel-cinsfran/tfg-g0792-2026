#!/usr/bin/env python3
"""El recorrido real de la app dentro del emulador, con lo que dijo TalkBack en cada paso.

    python tests/lector/recorrido-hablado.py [--salida ARCHIVO] [--pausa MS] [--aprobar]

Hace falta la variable LECTOR_SDK, el emulador de `lector-emulador.py`
encendido (`arrancar`) y un APK de depuración instalado, que abre su WebView
por Playwright. Corre `tests/e2e/flujo-completo.mjs` con el node de
LECTOR_NODE (por omisión, `node`) contra esa WebView (BORRA los datos de la
app del emulador) mientras TalkBack está encendido, y después reparte las
frases de la voz muda entre los pasos del recorrido por la hora en que
llegaron.

Marca DOBLE cuando una frase dicha entera es igual a la frase entera
anterior: es lo que una persona con lector oye repetido. Una frase que el
lector cortó enseguida (la voz muda la anota como CORTADA) no cuenta,
porque con una voz real casi no suena. Marca también VISTA WEB, la parada
en el contenedor de la WebView, que no dice dónde se está. No juzga si
cada frase está bien: eso se lee.

Al final compara con `recorrido-aprobado.txt`, las frases
dichas enteras en las corridas revisadas y dadas por buenas, y lista
las que nunca se oyeron. Solo en esa dirección: TalkBack sobre la WebView
no dice lo mismo en cada corrida, así que una frase que falta no prueba
nada, y una que nunca se dijo casi siempre es un cambio real. `--aprobar`
suma la corrida a lo aprobado; conviene revisarla antes.
"""

import importlib.util
import os
import subprocess
import sys
import time

AQUI = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(os.path.dirname(AQUI))
_spec = importlib.util.spec_from_file_location("lector", os.path.join(AQUI, "lector-emulador.py"))
lector = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(lector)

# Lo que tarda TalkBack en decir una frase corta a velocidad real: con
# menos, cada acción del recorrido corta la frase anterior.
PAUSA_MS = 2500
AVISO_REVISION = "Hoy corresponde la revisión semanal"
SIN_FRASES = "NO SE HIZO: TalkBack no anotó ninguna frase; reinicia el lector con la voz muda"
SIN_AVISO = "FALLO  TalkBack no anotó el aviso de la revisión semanal entre las frases"
APROBADO = os.path.join(AQUI, "recorrido-aprobado.txt")
# Relativo a la carpeta de la aplicación, que es desde donde se lo lanza.
RECORRIDO = r"tests\e2e\flujo-completo.mjs"


def desfase():
    """Segundos que el reloj del emulador va por delante del de este equipo."""
    antes = time.time()
    emulador = float(lector.shell("date +%s.%N").strip())
    return emulador - (antes + time.time()) / 2


def abrir_app():
    lector.shell(f"am start -n {lector.PAQUETE}/.MainActivity")
    time.sleep(5)


def comando_del_recorrido(pausa_ms):
    # El node es de Windows: desde WSL no se llega al localhost de Windows.
    node = os.environ.get("LECTOR_NODE", "node")
    return (f"Set-Location '{lector.ruta_windows(APP)}'; $env:SMOKE_ANDROID='{lector.PAQUETE}'; "
            f"$env:SMOKE_PAUSA_MS='{int(pausa_ms)}'; "
            f"$env:SMOKE_ANDROID_SERIE='{lector.SERIE}'; "
            f"& '{node}' {RECORRIDO}")


def correr_recorrido(destino_parcial=None, pausa_ms=PAUSA_MS):
    proceso = subprocess.Popen([lector.POWERSHELL, "-NoProfile", "-Command",
                                comando_del_recorrido(pausa_ms)],
                               stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                               stderr=subprocess.STDOUT, text=True,
                               encoding="utf-8", errors="replace")
    lineas = []
    registro = open(destino_parcial, "w", encoding="utf-8") if destino_parcial else None
    for linea in proceso.stdout:
        linea = linea.rstrip("\r\n")
        if linea.strip():
            lineas.append((time.time(), linea))
            print(linea, flush=True)
            if registro:
                registro.write(f"{time.time():.3f}\t{linea}\n")
                registro.flush()
    proceso.wait()
    return lineas, proceso.returncode


def frases_desde(inicio_emulador):
    salida = lector.adb("logcat", "-d", "-v", "epoch", "-s", "VozAnotada:I")
    frases = []
    for linea in salida.splitlines():
        partes = linea.split(None, 5)
        if len(partes) < 6 or not partes[0].replace(".", "").isdigit():
            continue
        cuando = float(partes[0])
        if cuando >= inicio_emulador:
            texto = partes[5].split("VozAnotada:", 1)[-1].strip()
            frases.append((cuando, texto))
    return frases


def problema_en_frases(frases):
    """Devuelve el problema de lo que anotó el lector, o None si no hay."""
    if not frases:
        return SIN_FRASES
    if not any(AVISO_REVISION in frase for frase in frases):
        return SIN_AVISO
    return None


def repartir(pasos, frases, corrimiento):
    """Cada frase va al primer paso que terminó después de ella."""
    informe, i = [], 0
    for fin, paso in pasos:
        propias = []
        while i < len(frases) and frases[i][0] - corrimiento <= fin:
            propias.append(frases[i][1])
            i += 1
        informe.append((paso, propias))
    if i < len(frases):
        informe.append(("(después del último paso)", [f for _, f in frases[i:]]))
    return informe


def oidas(frases):
    """Las frases con la marca de si llegaron a decirse enteras."""
    lista = []
    for f in frases:
        if f.startswith("CORTADA tras ") and ": " in f:
            texto = f.split(": ", 1)[1]
            for i in range(len(lista) - 1, -1, -1):
                if lista[i][0] == texto and lista[i][1]:
                    lista[i] = (texto, False)
                    break
        else:
            lista.append((f, True))
    return lista


def escribir(informe, destino):
    dobles = vistas_web = 0
    salida = []
    for paso, frases in informe:
        salida.append(f"== {paso}")
        anterior = None
        for f, entera in oidas(frases):
            marca = ""
            if not entera:
                marca = "  (cortada)"
            elif f and f == anterior:
                marca = "  DOBLE"
            elif f == "Vista web":
                marca = "  VISTA WEB"
            dobles += marca == "  DOBLE"
            vistas_web += marca == "  VISTA WEB"
            if entera:
                anterior = f
            salida.append(f"   {f}{marca}")
    salida.append(f"\nFrases dichas enteras dos veces seguidas: {dobles}")
    salida.append(f"Paradas en «Vista web»: {vistas_web}")
    texto = "\n".join(salida) + "\n"
    if destino:
        with open(destino, "w", encoding="utf-8") as f:
            f.write(texto)
    print(texto)


def frases_enteras(informe):
    return {f for _, frases in informe for f, entera in oidas(frases) if entera and f}


def _aprobadas(ruta):
    try:
        with open(ruta, encoding="utf-8") as f:
            return {l.rstrip("\n") for l in f if l.strip()}
    except FileNotFoundError:
        return set()


def aprobar(frases, ruta=APROBADO):
    todas = _aprobadas(ruta) | set(frases)
    with open(ruta, "w", encoding="utf-8", newline="\n") as f:
        f.writelines(f"{x}\n" for x in sorted(todas))


def nuevas(frases, ruta=APROBADO):
    return sorted(set(frases) - _aprobadas(ruta))


def main():
    destino = sys.argv[sys.argv.index("--salida") + 1] if "--salida" in sys.argv else None
    pausa = int(sys.argv[sys.argv.index("--pausa") + 1]) if "--pausa" in sys.argv else PAUSA_MS
    lector.exigir_sdk()
    if not lector.encendido():
        sys.exit("[recorrido] El emulador está apagado: lector-emulador.py arrancar.")
    abrir_app()
    corrimiento = desfase()
    inicio = time.time() + corrimiento
    lector.adb("logcat", "-c")
    pasos, codigo = correr_recorrido(destino and destino + ".pasos", pausa)
    frases = frases_desde(inicio)
    informe = repartir(pasos, frases, corrimiento)
    escribir(informe, destino)
    problema = problema_en_frases([texto for _, texto in frases])
    if problema is not None:
        print(problema, flush=True)
        if problema == SIN_FRASES:
            return 2
        codigo = 1
    oidas_enteras = frases_enteras(informe)
    if "--aprobar" in sys.argv:
        aprobar(oidas_enteras)
        print(f"[recorrido] Aprobadas en {APROBADO}.")
        return codigo
    sin_oir = nuevas(oidas_enteras)
    print(f"Frases que nunca se oyeron en una corrida aprobada: {len(sin_oir)}")
    for f in sin_oir:
        print(f"   NUEVA  {f}")
    return codigo


if __name__ == "__main__":
    sys.exit(main())

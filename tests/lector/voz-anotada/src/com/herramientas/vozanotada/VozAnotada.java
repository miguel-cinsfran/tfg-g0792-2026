package com.herramientas.vozanotada;

import android.media.AudioFormat;
import android.os.SystemClock;
import android.speech.tts.SynthesisCallback;
import android.speech.tts.SynthesisRequest;
import android.speech.tts.TextToSpeech;
import android.speech.tts.TextToSpeechService;
import android.util.Log;

/**
 * Motor de voz muda: anota en el registro cada frase que le piden decir y
 * la «dice» en silencio durante lo que tardaría una voz real. Puesto como
 * motor del sistema en un emulador, deja leer con `adb logcat -s VozAnotada`
 * lo que dijo el lector de pantalla, en orden y sin audio.
 *
 * Una frase que el lector corta antes de terminar sale además como
 * «CORTADA tras N ms: texto». Así se distingue lo que se oye de lo que el
 * lector mandó y pisó enseguida, que con una voz real casi no suena.
 */
public class VozAnotada extends TextToSpeechService {
    private static final String ETIQUETA = "VozAnotada";
    private static final int MUESTREO = 16000;
    private static final int TROZO_MS = 20;
    // Una voz de lector a velocidad media dice unos 14 caracteres por segundo.
    private static final int MS_POR_CARACTER = 70;
    private static final int MS_MINIMO = 300;

    private volatile boolean detenida = false;
    private String[] idioma = {"spa", "ESP", ""};

    @Override
    protected int onIsLanguageAvailable(String lengua, String pais, String variante) {
        return TextToSpeech.LANG_COUNTRY_AVAILABLE;
    }

    @Override
    protected String[] onGetLanguage() {
        return idioma;
    }

    @Override
    protected int onLoadLanguage(String lengua, String pais, String variante) {
        idioma = new String[] {lengua, pais == null ? "" : pais, ""};
        return TextToSpeech.LANG_COUNTRY_AVAILABLE;
    }

    @Override
    protected void onStop() {
        detenida = true;
    }

    @Override
    protected void onSynthesizeText(SynthesisRequest pedido, SynthesisCallback respuesta) {
        detenida = false;
        CharSequence crudo = pedido.getCharSequenceText();
        String texto = crudo == null ? "" : crudo.toString().replace('\n', ' ');
        Log.i(ETIQUETA, texto);
        respuesta.start(MUESTREO, AudioFormat.ENCODING_PCM_16BIT, 1);
        long duracion = Math.max(MS_MINIMO, (long) texto.length() * MS_POR_CARACTER);
        byte[] trozo = new byte[Math.min(MUESTREO * TROZO_MS / 1000 * 2, respuesta.getMaxBufferSize())];
        long inicio = SystemClock.uptimeMillis();
        while (SystemClock.uptimeMillis() - inicio < duracion) {
            if (detenida) {
                Log.i(ETIQUETA, "CORTADA tras " + (SystemClock.uptimeMillis() - inicio) + " ms: " + texto);
                return;
            }
            respuesta.audioAvailable(trozo, 0, trozo.length);
            SystemClock.sleep(TROZO_MS);
        }
        respuesta.done();
    }
}

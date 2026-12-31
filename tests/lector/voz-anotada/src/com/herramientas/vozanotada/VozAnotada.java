package com.herramientas.vozanotada;

import android.media.AudioFormat;
import android.os.SystemClock;
import android.provider.Settings;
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
 *
 * El ajuste global `voz_anotada_prisa` divide la duración de cada frase entre su
 * valor, para acelerar los recorridos largos.
 * Una frase que termina sin cortes se anota además con la etiqueta
 * `VozAnotadaFin`.
 */
public class VozAnotada extends TextToSpeechService {
    private static final String ETIQUETA = "VozAnotada";
    private static final String ETIQUETA_FIN = "VozAnotadaFin";
    private static final String PRISA = "voz_anotada_prisa";
    private static final int MUESTREO = 16000;
    private static final int TROZO_MS = 20;
    // Cada dígito cuenta como seis letras: al leer cifras la voz se detiene
    // más que en una letra, y contarlas como una deja el carril corto.
    private static final int MS_POR_LETRA = 80;
    private static final int LETRAS_POR_DIGITO = 6;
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

    private long duracionDe(String texto) {
        int letras = 0;
        for (int i = 0; i < texto.length(); i++) {
            letras += Character.isDigit(texto.charAt(i)) ? LETRAS_POR_DIGITO : 1;
        }
        int prisa = Math.max(1, Settings.Global.getInt(getContentResolver(), PRISA, 1));
        return Math.max(MS_MINIMO, (long) letras * MS_POR_LETRA) / prisa;
    }

    @Override
    protected void onSynthesizeText(SynthesisRequest pedido, SynthesisCallback respuesta) {
        detenida = false;
        CharSequence crudo = pedido.getCharSequenceText();
        String texto = crudo == null ? "" : crudo.toString().replace('\n', ' ');
        Log.i(ETIQUETA, texto);
        respuesta.start(MUESTREO, AudioFormat.ENCODING_PCM_16BIT, 1);
        long duracion = duracionDe(texto);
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
        Log.i(ETIQUETA_FIN, texto);
    }
}

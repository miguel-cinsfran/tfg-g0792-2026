package com.miguelinsfran.kinalan;

import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.provider.Settings;
import android.view.MotionEvent;
import android.view.View;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.WebViewListener;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.PluginMethod;

public class MainActivity extends BridgeActivity {
    private static long ultimaCaida = -10000;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(LectorDePantalla.class);
        registerPlugin(AjustesDeNotificaciones.class);
        registerPlugin(FondoDeVentana.class);
        super.onCreate(savedInstanceState);
        // Hasta que la página carga y pide el color de su tema.
        ((View) getBridge().getWebView().getParent())
                .setBackgroundColor(Color.parseColor(getBridge().getConfig().getBackgroundColor()));
        getBridge().addWebViewListener(new WebViewListener() {
            @Override
            public boolean onRenderProcessGone(WebView vista, RenderProcessGoneDetail detalle) {
                return volverAArmar();
            }
        });
        getBridge().getWebView().setOnHoverListener((vista, evento) -> {
            if (evento.getActionMasked() == MotionEvent.ACTION_HOVER_EXIT) {
                vista.post(() -> avisarFinDeExploracion(vista));
            }
            return false;
        });
    }

    // Sin este listener Android cierra la app sin avisar al morir el proceso de la vista web.
    private boolean volverAArmar() {
        // Una actividad destruida no puede decidir: su false cerraría la app.
        if (isDestroyed() || isFinishing()) {
            return true;
        }
        long ahora = SystemClock.elapsedRealtime();
        if (ahora - ultimaCaida < 10000) {
            return false;
        }
        ultimaCaida = ahora;
        recreate();
        return true;
    }

    // Android da la exploración por terminada con este evento; la vista web no
    // lo manda y el doble toque inmediato se pierde.
    private void avisarFinDeExploracion(View vista) {
        vista.sendAccessibilityEvent(AccessibilityEvent.TYPE_VIEW_HOVER_EXIT);
    }

    // La vista web no puede cortar la lectura en curso: el sistema sí puede.
    @CapacitorPlugin(name = "LectorDePantalla")
    public static class LectorDePantalla extends Plugin {
        @PluginMethod
        public void anunciar(PluginCall call) {
            getActivity().runOnUiThread(() -> {
                String texto = call.getString("texto");
                boolean espera = call.getBoolean("espera", false);
                AccessibilityManager manager = (AccessibilityManager)
                        getContext().getSystemService(Context.ACCESSIBILITY_SERVICE);
                if (manager != null && manager.isEnabled() && texto != null && !texto.isEmpty()) {
                    WebView vista = getBridge().getWebView();
                    if (!espera) manager.interrupt();
                    vista.announceForAccessibility(texto);
                }
                call.resolve();
            });
        }

        @PluginMethod
        public void activo(PluginCall call) {
            getActivity().runOnUiThread(() -> {
                AccessibilityManager manager = (AccessibilityManager)
                        getContext().getSystemService(Context.ACCESSIBILITY_SERVICE);
                JSObject ret = new JSObject();
                ret.put("activo", manager != null && manager.isTouchExplorationEnabled());
                call.resolve(ret);
            });
        }
    }

    // Con una vista web anterior a la 140, la página empieza debajo de la hora
    // y lo que se ve detrás es el contenedor.
    @CapacitorPlugin(name = "FondoDeVentana")
    public static class FondoDeVentana extends Plugin {
        @PluginMethod
        public void pintar(PluginCall call) {
            int color = Color.parseColor(call.getString("color", "#F7F4EE"));
            getActivity().runOnUiThread(() -> {
                ((View) getBridge().getWebView().getParent()).setBackgroundColor(color);
                call.resolve();
            });
        }
    }

    @CapacitorPlugin(name = "AjustesDeNotificaciones")
    public static class AjustesDeNotificaciones extends Plugin {
        @PluginMethod
        public void abrir(PluginCall call) {
            getActivity().runOnUiThread(() -> {
                String canal = call.getString("canal");
                Intent intent;
                if (canal != null && !canal.isEmpty() && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    intent = new Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
                            .putExtra(Settings.EXTRA_APP_PACKAGE, getActivity().getPackageName())
                            .putExtra(Settings.EXTRA_CHANNEL_ID, canal);
                } else {
                    intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                            .putExtra(Settings.EXTRA_APP_PACKAGE, getActivity().getPackageName());
                }
                getActivity().startActivity(intent);
                call.resolve();
            });
        }
    }
}

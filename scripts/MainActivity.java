package com.miguelinsfran.kinalan;

import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.MotionEvent;
import android.view.View;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityManager;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.PluginMethod;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(LectorDePantalla.class);
        registerPlugin(AjustesDeNotificaciones.class);
        super.onCreate(savedInstanceState);
        getBridge().getWebView().setOnHoverListener((vista, evento) -> {
            if (evento.getActionMasked() == MotionEvent.ACTION_HOVER_EXIT) {
                vista.post(() -> avisarFinDeExploracion(vista));
            }
            return false;
        });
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

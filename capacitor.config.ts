import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.miguelinsfran.kinalan',
  appName: 'Kinalan',
  webDir: 'build',
  // Fondo de ventana con el color de superficie: evita el fogonazo
  // oscuro entre el splash y el primer pintado web.
  backgroundColor: '#F7F4EE',
  server: {
    errorPath: 'no-se-pudo-abrir.html'
  },
  android: {
    // Mínimo de WebView para lo que compilan Vite y Tailwind.
    minWebViewVersion: 111
  },
  plugins: {
    StatusBar: {
      // Mismo color de superficie; el tinte en runtime (ver
      // +layout.svelte) cubre los dispositivos donde la config no aplica.
      backgroundColor: '#F7F4EE'
    },
    Keyboard: {
      // WebView completa redimensionada con el teclado: la barra fixed
      // del pie queda visible por encima, sin JS propio de resize.
      resize: 'native'
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_kinalan',
      iconColor: '#3F5B3A'
    }
  }
};

export default config;

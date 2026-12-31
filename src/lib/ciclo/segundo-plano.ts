import { pausar, reanudar } from '$lib/sonido/musica';
import { mesa } from '$lib/sonido/mesa';
import { ponerAlDia, quitarEntregadas } from '$lib/recordatorios/poner-al-dia';

// Al pasar a segundo plano calla la música y duerme la mesa; al volver
// las dos despiertan. Los cambios hechos en la app se recalculan al
// pasar a segundo plano, y al volver se limpian las notificaciones
// entregadas y se recalcula de nuevo.
export function alCambiarDePlano(visible: boolean, enSesion: boolean): void {
	if (visible) {
		reanudar();
		mesa.despertar();
		void quitarEntregadas();
		void ponerAlDia(enSesion);
	} else {
		pausar();
		mesa.dormir();
		void ponerAlDia(enSesion);
	}
}

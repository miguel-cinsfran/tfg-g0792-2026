// Elección de la persona sobre la cantidad tras una pausa larga: se guarda
// asociada a la sesión anterior a la pausa, así vale antes y después de
// volver y deja de valer sola en la pausa siguiente.

import { AJUSTES } from '$lib/preferencias/ajustes';
import { vueltaTrasPausa, type VueltaTrasPausa } from '$lib/motor/vuelta';
import { M } from '$lib/mensajes/ui';
import { VUELTA } from '$lib/mensajes/vuelta';
import type { SesionCompletada } from '$lib/motor/schema';

export function estaElegida(ultimaAntes: number): boolean {
	return AJUSTES.sesion.vueltaCantidadCompleta.leer() === String(ultimaAntes);
}

export function elegirCantidadCompleta(ultimaAntes: number): void {
	AJUSTES.sesion.vueltaCantidadCompleta.guardar(String(ultimaAntes));
}

export function volverALaReducida(): void {
	AJUSTES.sesion.vueltaCantidadCompleta.borrar();
}

export interface EstadoVueltaEnInicio {
	vuelta: VueltaTrasPausa | null;
	elegida: boolean;
	antesDeVolver: boolean;
}

export function estadoVueltaEnInicio(
	historial: readonly SesionCompletada[],
	ahora: number,
): EstadoVueltaEnInicio {
	const vuelta = vueltaTrasPausa(historial, ahora);
	if (vuelta === null) return { vuelta: null, elegida: false, antesDeVolver: false };
	const ultimaCompletada = historial.find((s) => !s.cancelada_por_dolor)?.fecha ?? null;
	return {
		vuelta,
		elegida: estaElegida(vuelta.ultimaAntes),
		antesDeVolver: ultimaCompletada === vuelta.ultimaAntes,
	};
}

export function vueltaVigente(
	historial: readonly SesionCompletada[],
	ahora: number,
): VueltaTrasPausa | null {
	const { vuelta, elegida } = estadoVueltaEnInicio(historial, ahora);
	return vuelta === null || elegida ? null : vuelta;
}

export function avisoDeInicio(
	faltaPool: boolean,
	esRevision: boolean,
	porcentaje: number | null,
): string | null {
	if (faltaPool) return M.sesion.anuncioPatronesSinPool;
	if (esRevision) return M.sesion.avisoChequeo;
	if (porcentaje !== null) return VUELTA.avisoAlEmpezar(porcentaje);
	return null;
}

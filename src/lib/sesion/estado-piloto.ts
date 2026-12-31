// Lo que recuerda el conductor entre relojes: el estado de la acción, su
// puesta a cero y la cantidad registrada al terminar. Sin efectos ni relojes.

import type { Lados } from '$lib/motor/schema';
import type { Lado } from './cambio-de-lado';
import type { EntradaPiloto } from './piloto';

export type EstadoConductor = {
	accion: 'preparar' | 'arranque' | 'cambio' | 'sostener' | 'ritmo' | null;
	accionGuardada: 'sostener' | 'ritmo' | null;
	duracionGuardada: number;
	restantesGuardados: number;
	cantidadGuardada: number | null;
	enPausa: boolean;
	ciclo: number;
	restantes: number;
	duracion: number;
	repeticion: number;
	ultimoNumero: number;
	total: number;
	segPorRep: number;
	lados: Lados | undefined;
	lado: Lado | null;
	cantidadPrimero: number | null;
	ultimaEntrada: EntradaPiloto | null;
	avisoPendiente: ReturnType<typeof setTimeout> | null;
};

export function nuevoEstado(): EstadoConductor {
	return {
		accion: null,
		accionGuardada: null,
		duracionGuardada: 0,
		restantesGuardados: 0,
		cantidadGuardada: null,
		enPausa: false,
		ciclo: 0,
		restantes: 0,
		repeticion: 1,
		ultimoNumero: 0,
		total: 0,
		segPorRep: 0,
		lados: undefined,
		lado: null,
		cantidadPrimero: null,
		duracion: 0,
		ultimaEntrada: null,
		avisoPendiente: null,
	};
}

// La memoria de la acción anterior se borra igual al entrar, al terminar
// y al detener.
export function vaciar(estado: EstadoConductor): void {
	estado.accion = null;
	estado.enPausa = false;
	estado.accionGuardada = null;
	estado.duracionGuardada = 0;
	estado.restantesGuardados = 0;
	estado.cantidadGuardada = null;
	estado.ultimoNumero = 0;
	estado.lado = null;
	estado.cantidadPrimero = null;
}

// Al finalizar antes, se registra lo del último lado en el que se hizo
// trabajo: si el segundo quedó en cero, vale el primero.
export function cantidadAlFinalizar(estado: EstadoConductor): number | null {
	if (estado.accion === null) return null;
	if (estado.accion === 'preparar') return 0;
	if (estado.accion === 'cambio') return estado.cantidadPrimero ?? 0;
	if (estado.accion === 'arranque') {
		const guardada = estado.cantidadGuardada ?? 0;
		return guardada === 0 && estado.lado === 'segundo' ? estado.cantidadPrimero ?? 0 : guardada;
	}
	const hecha = estado.accion === 'ritmo'
		? estado.ultimoNumero
		: estado.duracion - estado.restantes;
	return hecha === 0 && estado.lado === 'segundo' ? estado.cantidadPrimero ?? 0 : hecha;
}

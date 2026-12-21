// Lo que recuerda el conductor entre relojes: el estado de la acción, su
// puesta a cero y la cantidad registrada al terminar. Sin efectos ni relojes.

import type { EntradaPiloto } from './piloto';

export type EstadoConductor = {
	accion: 'preparar' | 'arranque' | 'sostener' | 'ritmo' | null;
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
}

export function cantidadAlFinalizar(estado: EstadoConductor): number | null {
	if (estado.accion === null) return null;
	if (estado.accion === 'preparar') return 0;
	if (estado.accion === 'arranque') return estado.cantidadGuardada ?? 0;
	if (estado.accion === 'ritmo') return estado.ultimoNumero;
	return estado.duracion - estado.restantes;
}

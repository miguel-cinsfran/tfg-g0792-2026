import type { Lados } from '$lib/motor/schema';
import type { Subvista } from './fases';
import type { ModoSesion } from './ajustes-sesion';

// Ajustes que el piloto necesita: solo números, sin store ni Dexie.
export type AjustesPiloto = {
	segundosPorRepeticion: number;
	segundosDePreparacion: number;
};

// Por qué se entra a la acción: el descanso omitido y el "Iniciar" manual
// llevan cuenta de arranque; el descanso cumplido arranca directo.
export type OrigenPiloto = 'omitido' | 'nuevo' | 'iniciar';

type BasePiloto = {
	modo: ModoSesion;
	subvista: Subvista;
	vieneDeDescanso: boolean;
	// Segunda llamada del componente: la serie ya cumplió la
	// preparación y el piloto dice qué sigue, sin guardar estado.
	trasPreparar: boolean;
	origen?: OrigenPiloto;
	lados?: Lados;
	ajustes: AjustesPiloto;
};

export type EntradaPiloto =
	| (BasePiloto & { esPorTiempo: true; segundos: number })
	| (BasePiloto & { esPorTiempo: false; repeticiones: number });

export type AccionPiloto =
	| { tipo: 'nada' }
	| { tipo: 'preparar'; segundos: number }
	| { tipo: 'arranque' }
	| { tipo: 'sostener'; segundos: number }
	| { tipo: 'ritmo'; repeticiones: number; segundosPorRepeticion: number };

export function decidirPiloto(entrada: EntradaPiloto): AccionPiloto {
	if (entrada.modo === 'manual') {
		if (entrada.origen === 'iniciar' && entrada.esPorTiempo) {
			return entrada.trasPreparar
				? { tipo: 'sostener', segundos: entrada.segundos }
				: { tipo: 'arranque' };
		}
		return { tipo: 'nada' };
	}
	if (entrada.subvista !== 'EJERCICIO') return { tipo: 'nada' };
	if (entrada.origen === 'omitido' && !entrada.trasPreparar) return { tipo: 'arranque' };
	const serieLista = entrada.trasPreparar || (entrada.vieneDeDescanso && entrada.origen !== 'nuevo');
	if (!serieLista) return { tipo: 'preparar', segundos: entrada.ajustes.segundosDePreparacion };
	if (entrada.esPorTiempo) return { tipo: 'sostener', segundos: entrada.segundos };
	return {
		tipo: 'ritmo',
		repeticiones: entrada.repeticiones,
		segundosPorRepeticion: entrada.ajustes.segundosPorRepeticion,
	};
}

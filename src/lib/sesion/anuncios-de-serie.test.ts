import { describe, it, expect } from 'vitest';
import {
	contarSeriesDeSesion,
	textoEjercicioCompletado,
	textoSerieConDescanso,
} from './anuncios-de-serie';
import { M } from '$lib/mensajes/ui';
import type { SesionEnCurso } from '$lib/motor/schema';
import { AHORA } from '../../../tests/fixtures/ahora';

function sesion(sobre: Partial<SesionEnCurso>): SesionEnCurso {
	return {
		tipo: 'FULL_BODY',
		fecha_inicio: AHORA,
		plan: [],
		indice_ejercicio: 0,
		indice_serie: 0,
		ejecutados: [],
		cancelada_por_dolor: false,
		...sobre,
	};
}

describe('contarSeriesDeSesion', () => {
	it('suma las series de los ejercicios previos mas las ya hechas del actual', () => {
		const s = sesion({
			plan: [
				{ ejercicio_id: 'ej-a', series: 3, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
				{ ejercicio_id: 'ej-b', series: 2, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
			],
			indice_ejercicio: 1,
			indice_serie: 1,
		});

		expect(contarSeriesDeSesion(s)).toEqual({ hechas: 4, total: 5 });
	});

	it('sesion recien empezada: cero hechas y el total del plan', () => {
		const s = sesion({
			plan: [
				{ ejercicio_id: 'ej-a', series: 3, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
			],
			indice_ejercicio: 0,
			indice_serie: 0,
		});

		expect(contarSeriesDeSesion(s)).toEqual({ hechas: 0, total: 3 });
	});
});

describe('textoEjercicioCompletado', () => {
	it('nombra el ejercicio terminado, el avance y el que sigue, en ese orden', () => {
		expect(textoEjercicioCompletado('Sentadilla', 3, 6, 'Fondo')).toBe(
			M.sesion.anuncioEjercicioCompletado('Sentadilla', 3, 6, 'Fondo'),
		);
	});

	it('con numeros distintos el orden de los argumentos se conserva', () => {
		expect(textoEjercicioCompletado('Plancha', 1, 8, 'Remo')).toBe(
			M.sesion.anuncioEjercicioCompletado('Plancha', 1, 8, 'Remo'),
		);
	});
});

describe('textoSerieConDescanso', () => {
	it('dice la serie, el avance de la sesion y los segundos de descanso', () => {
		expect(textoSerieConDescanso(1, 3, 1, 6, 60)).toBe(
			M.sesion.anuncioSerieConDescanso(1, 3, 1, 6, 60),
		);
	});

	it('en la ultima serie de un ejercicio intermedio mantiene el formato', () => {
		expect(textoSerieConDescanso(3, 3, 5, 6, 90)).toBe(
			M.sesion.anuncioSerieConDescanso(3, 3, 5, 6, 90),
		);
	});
});

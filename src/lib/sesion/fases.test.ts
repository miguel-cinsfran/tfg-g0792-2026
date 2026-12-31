import { describe, it, expect } from 'vitest';
import { siguienteSubvista, armarEventoCerrarSerie } from './fases';
import type { Evento } from './fases';
import type { SesionEnCurso } from '$lib/motor/schema';

function sesionEn(indice: number, total: number, descanso?: 'transicion' | 'vuelta'): SesionEnCurso {
	return {
		tipo: 'FULL_BODY',
		fecha_inicio: 0,
		plan: Array.from({ length: total }, (_, i) => ({
			ejercicio_id: `ej-${i}`, series: 2, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60,
		})),
		indice_ejercicio: indice,
		indice_serie: 0,
		ejecutados: [],
		cancelada_por_dolor: false,
		...(descanso === undefined ? {} : { descanso_pendiente: descanso }),
	};
}

describe('siguienteSubvista', () => {
	describe('cerrarSerie', () => {
		it('EJERCICIO con pregunta de esfuerzo -> POST_SERIE', () => {
			// Caso del chequeo semanal: la pregunta solo sale en la última
			// serie del ejercicio, no ejercitable hoy desde el navegador.
			expect(
				siguienteSubvista('EJERCICIO', {
					tipo: 'cerrarSerie',
					mostrarPreguntaEsfuerzo: true,
					esFinDeSesion: false,
					descanso: 'ninguno',
				}),
			).toEqual({ tipo: 'ir-a', subvista: 'POST_SERIE' });
		});

		it('EJERCICIO al fin de sesion -> CIERRE', () => {
			expect(
				siguienteSubvista('EJERCICIO', {
					tipo: 'cerrarSerie',
					mostrarPreguntaEsfuerzo: false,
					esFinDeSesion: true,
					descanso: 'ninguno',
				}),
			).toEqual({ tipo: 'ir-a', subvista: 'CIERRE' });
		});

		it('EJERCICIO sin descanso -> EJERCICIO', () => {
			expect(
				siguienteSubvista('EJERCICIO', {
					tipo: 'cerrarSerie',
					mostrarPreguntaEsfuerzo: false,
					esFinDeSesion: false,
					descanso: 'ninguno',
				}),
			).toEqual({ tipo: 'ir-a', subvista: 'EJERCICIO' });
		});

		it('EJERCICIO con descanso de vuelta -> DESCANSO', () => {
			expect(
				siguienteSubvista('EJERCICIO', {
					tipo: 'cerrarSerie',
					mostrarPreguntaEsfuerzo: false,
					esFinDeSesion: false,
					descanso: 'vuelta',
				}),
			).toEqual({ tipo: 'ir-a', subvista: 'DESCANSO' });
		});

		it('EJERCICIO con descanso de transición -> DESCANSO', () => {
			expect(
				siguienteSubvista('EJERCICIO', {
					tipo: 'cerrarSerie',
					mostrarPreguntaEsfuerzo: false,
					esFinDeSesion: false,
					descanso: 'transicion',
				}),
			).toEqual({ tipo: 'ir-a', subvista: 'DESCANSO' });
		});
	});

	describe('continuarPostSerie', () => {
		it('POST_SERIE al fin de sesion -> CIERRE', () => {
			expect(
				siguienteSubvista('POST_SERIE', { tipo: 'continuarPostSerie', esFinDeSesion: true, descanso: 'ninguno' }),
			).toEqual({ tipo: 'ir-a', subvista: 'CIERRE' });
		});

		it('POST_SERIE con ejercicios restantes -> EJERCICIO', () => {
			expect(
				siguienteSubvista('POST_SERIE', { tipo: 'continuarPostSerie', esFinDeSesion: false, descanso: 'ninguno' }),
			).toEqual({ tipo: 'ir-a', subvista: 'EJERCICIO' });
		});

		it('POST_SERIE con descanso pendiente -> DESCANSO', () => {
			expect(
				siguienteSubvista('POST_SERIE', { tipo: 'continuarPostSerie', esFinDeSesion: false, descanso: 'vuelta' }),
			).toEqual({ tipo: 'ir-a', subvista: 'DESCANSO' });
		});
	});

	describe('finDescanso', () => {
		it('DESCANSO + finDescanso -> ir a EJERCICIO', () => {
			expect(siguienteSubvista('DESCANSO', { tipo: 'finDescanso' })).toEqual({
				tipo: 'ir-a',
				subvista: 'EJERCICIO',
			});
		});
	});

	describe('abrirDolor', () => {
		it('EJERCICIO + abrirDolor -> ir a DOLOR_ZONAS', () => {
			expect(siguienteSubvista('EJERCICIO', { tipo: 'abrirDolor', desde: 'EJERCICIO' })).toEqual({
				tipo: 'ir-a',
				subvista: 'DOLOR_ZONAS',
			});
		});

		it('DESCANSO + abrirDolor -> ir a DOLOR_ZONAS', () => {
			expect(siguienteSubvista('DESCANSO', { tipo: 'abrirDolor', desde: 'DESCANSO' })).toEqual({
				tipo: 'ir-a',
				subvista: 'DOLOR_ZONAS',
			});
		});
	});

	describe('confirmarZonas', () => {
		it('DOLOR_ZONAS con sustituto -> DOLOR_SUSTITUTO', () => {
			// El flujo actual no llega a DOLOR_SUSTITUTO en la práctica:
			// el pool nunca devuelve un sustituto hoy, pero la máquina
			// modela la rama completa del inventario.
			expect(
				siguienteSubvista('DOLOR_ZONAS', { tipo: 'confirmarZonas', haySustituto: true }),
			).toEqual({ tipo: 'ir-a', subvista: 'DOLOR_SUSTITUTO' });
		});

		it('DOLOR_ZONAS sin sustituto -> DOLOR_POOL', () => {
			expect(
				siguienteSubvista('DOLOR_ZONAS', { tipo: 'confirmarZonas', haySustituto: false }),
			).toEqual({ tipo: 'ir-a', subvista: 'DOLOR_POOL' });
		});
	});

	describe('cancelarDolorZonas', () => {
		it('DOLOR_ZONAS con origen EJERCICIO -> EJERCICIO', () => {
			expect(
				siguienteSubvista('DOLOR_ZONAS', { tipo: 'cancelarDolorZonas' }, { origenDolor: 'EJERCICIO' }),
			).toEqual({ tipo: 'ir-a', subvista: 'EJERCICIO' });
		});

		it('DOLOR_ZONAS con origen DESCANSO -> DESCANSO', () => {
			expect(
				siguienteSubvista('DOLOR_ZONAS', { tipo: 'cancelarDolorZonas' }, { origenDolor: 'DESCANSO' }),
			).toEqual({ tipo: 'ir-a', subvista: 'DESCANSO' });
		});

		it('DOLOR_ZONAS sin origen valido -> error', () => {
			expect(
				siguienteSubvista('DOLOR_ZONAS', { tipo: 'cancelarDolorZonas' }, { origenDolor: null }),
			).toEqual({ tipo: 'error', evento: 'cancelarDolorZonas', subvista: 'DOLOR_ZONAS' });
		});
	});

	describe('continuarSustituto', () => {
		it('DOLOR_SUSTITUTO + continuarSustituto -> ir a EJERCICIO', () => {
			expect(siguienteSubvista('DOLOR_SUSTITUTO', { tipo: 'continuarSustituto' })).toEqual({
				tipo: 'ir-a',
				subvista: 'EJERCICIO',
			});
		});
	});

	describe('interrumpirPorDolor', () => {
		it('DOLOR_SUSTITUTO + interrumpirPorDolor -> CIERRE', () => {
			expect(siguienteSubvista('DOLOR_SUSTITUTO', { tipo: 'interrumpirPorDolor' })).toEqual({
				tipo: 'ir-a',
				subvista: 'CIERRE',
			});
		});

		it('DOLOR_POOL + interrumpirPorDolor -> CIERRE', () => {
			expect(siguienteSubvista('DOLOR_POOL', { tipo: 'interrumpirPorDolor' })).toEqual({
				tipo: 'ir-a',
				subvista: 'CIERRE',
			});
		});
	});

	describe('omitirPatron', () => {
		it('DOLOR_POOL al fin de sesion -> CIERRE', () => {
			expect(siguienteSubvista('DOLOR_POOL', { tipo: 'omitirPatron', esFinDeSesion: true })).toEqual({
				tipo: 'ir-a',
				subvista: 'CIERRE',
			});
		});

		it('DOLOR_POOL con ejercicios restantes -> EJERCICIO', () => {
			expect(siguienteSubvista('DOLOR_POOL', { tipo: 'omitirPatron', esFinDeSesion: false })).toEqual({
				tipo: 'ir-a',
				subvista: 'EJERCICIO',
			});
		});
	});

	describe('revisarZonas', () => {
		it('DOLOR_POOL + revisarZonas -> DOLOR_ZONAS', () => {
			expect(siguienteSubvista('DOLOR_POOL', { tipo: 'revisarZonas' })).toEqual({
				tipo: 'ir-a',
				subvista: 'DOLOR_ZONAS',
			});
		});

		it('DOLOR_SUSTITUTO + revisarZonas -> DOLOR_ZONAS', () => {
			expect(siguienteSubvista('DOLOR_SUSTITUTO', { tipo: 'revisarZonas' })).toEqual({
				tipo: 'ir-a',
				subvista: 'DOLOR_ZONAS',
			});
		});
	});

	describe('cancelarPostSerie', () => {
		it('POST_SERIE + cancelarPostSerie -> ir a EJERCICIO', () => {
			expect(siguienteSubvista('POST_SERIE', { tipo: 'cancelarPostSerie' })).toEqual({
				tipo: 'ir-a',
				subvista: 'EJERCICIO',
			});
		});
	});

	describe('CAMBIO', () => {
		it('EJERCICIO + abrirCambio -> CAMBIO', () => {
			expect(siguienteSubvista('EJERCICIO', { tipo: 'abrirCambio' })).toEqual({
				tipo: 'ir-a',
				subvista: 'CAMBIO',
			});
		});

		it('CAMBIO + cancelarCambio -> EJERCICIO', () => {
			expect(siguienteSubvista('CAMBIO', { tipo: 'cancelarCambio' })).toEqual({
				tipo: 'ir-a',
				subvista: 'EJERCICIO',
			});
		});

		it('CAMBIO + cambiarPorHoy -> EJERCICIO', () => {
			expect(siguienteSubvista('CAMBIO', { tipo: 'cambiarPorHoy' })).toEqual({
				tipo: 'ir-a',
				subvista: 'EJERCICIO',
			});
		});

		it('CAMBIO + omitirHoy -> EJERCICIO o CIERRE', () => {
			expect(siguienteSubvista('CAMBIO', { tipo: 'omitirHoy', esFinDeSesion: false })).toEqual({
				tipo: 'ir-a',
				subvista: 'EJERCICIO',
			});
			expect(siguienteSubvista('CAMBIO', { tipo: 'omitirHoy', esFinDeSesion: true })).toEqual({
				tipo: 'ir-a',
				subvista: 'CIERRE',
			});
		});

		it('CAMBIO + salir -> CIERRE y eventos invalidos -> error', () => {
			expect(siguienteSubvista('CAMBIO', { tipo: 'salir' })).toEqual({
				tipo: 'ir-a',
				subvista: 'CIERRE',
			});
			expect(siguienteSubvista('CAMBIO', { tipo: 'abrirDolor', desde: 'EJERCICIO' })).toEqual({
				tipo: 'error',
				evento: 'abrirDolor',
				subvista: 'CAMBIO',
			});
		});
	});

	describe('salir', () => {
		it('EJERCICIO + salir -> CIERRE', () => {
			expect(siguienteSubvista('EJERCICIO', { tipo: 'salir' })).toEqual({
				tipo: 'ir-a',
				subvista: 'CIERRE',
			});
		});

		it('POST_SERIE + salir -> CIERRE', () => {
			expect(siguienteSubvista('POST_SERIE', { tipo: 'salir' })).toEqual({
				tipo: 'ir-a',
				subvista: 'CIERRE',
			});
		});

		it('DESCANSO + salir -> CIERRE', () => {
			expect(siguienteSubvista('DESCANSO', { tipo: 'salir' })).toEqual({
				tipo: 'ir-a',
				subvista: 'CIERRE',
			});
		});

		it('DOLOR_ZONAS + salir -> CIERRE', () => {
			expect(siguienteSubvista('DOLOR_ZONAS', { tipo: 'salir' })).toEqual({
				tipo: 'ir-a',
				subvista: 'CIERRE',
			});
		});

		it('DOLOR_SUSTITUTO + salir -> CIERRE', () => {
			expect(siguienteSubvista('DOLOR_SUSTITUTO', { tipo: 'salir' })).toEqual({
				tipo: 'ir-a',
				subvista: 'CIERRE',
			});
		});

		it('DOLOR_POOL + salir -> CIERRE', () => {
			expect(siguienteSubvista('DOLOR_POOL', { tipo: 'salir' })).toEqual({
				tipo: 'ir-a',
				subvista: 'CIERRE',
			});
		});
	});

	describe('eventos invalidos', () => {
		it('EJERCICIO + revisarZonas -> error', () => {
			expect(siguienteSubvista('EJERCICIO', { tipo: 'revisarZonas' })).toEqual({
				tipo: 'error',
				evento: 'revisarZonas',
				subvista: 'EJERCICIO',
			});
		});

		it('POST_SERIE + finDescanso -> error', () => {
			expect(siguienteSubvista('POST_SERIE', { tipo: 'finDescanso' })).toEqual({
				tipo: 'error',
				evento: 'finDescanso',
				subvista: 'POST_SERIE',
			});
		});

		it('DOLOR_ZONAS + omitirPatron -> error', () => {
			expect(
				siguienteSubvista('DOLOR_ZONAS', { tipo: 'omitirPatron', esFinDeSesion: false }),
			).toEqual({
				tipo: 'error',
				evento: 'omitirPatron',
				subvista: 'DOLOR_ZONAS',
			});
		});

		it('DOLOR_SUSTITUTO + confirmarZonas -> error', () => {
			expect(
				siguienteSubvista('DOLOR_SUSTITUTO', { tipo: 'confirmarZonas', haySustituto: false }),
			).toEqual({
				tipo: 'error',
				evento: 'confirmarZonas',
				subvista: 'DOLOR_SUSTITUTO',
			});
		});

		it('DOLOR_POOL + continuarSustituto -> error', () => {
			expect(siguienteSubvista('DOLOR_POOL', { tipo: 'continuarSustituto' })).toEqual({
				tipo: 'error',
				evento: 'continuarSustituto',
				subvista: 'DOLOR_POOL',
			});
		});

	});

	describe('determinismo', () => {
		it('cerrarSerie con la misma entrada devuelve el mismo resultado', () => {
			const evento: Evento = {
				tipo: 'cerrarSerie',
				mostrarPreguntaEsfuerzo: false,
				esFinDeSesion: false,
				descanso: 'vuelta',
			};
			expect(siguienteSubvista('EJERCICIO', evento)).toEqual(siguienteSubvista('EJERCICIO', evento));
		});

		it('cancelarDolorZonas con el mismo contexto devuelve el mismo resultado', () => {
			expect(
				siguienteSubvista('DOLOR_ZONAS', { tipo: 'cancelarDolorZonas' }, { origenDolor: 'DESCANSO' }),
			).toEqual(
				siguienteSubvista('DOLOR_ZONAS', { tipo: 'cancelarDolorZonas' }, { origenDolor: 'DESCANSO' }),
			);
		});

		it('omitirPatron con la misma entrada devuelve el mismo resultado', () => {
			expect(siguienteSubvista('DOLOR_POOL', { tipo: 'omitirPatron', esFinDeSesion: true })).toEqual(
				siguienteSubvista('DOLOR_POOL', { tipo: 'omitirPatron', esFinDeSesion: true }),
			);
		});
	});
});

describe('armarEventoCerrarSerie', () => {
	// Los índices ya apuntan a la serie que viene cuando se arma el evento.
	it('primera serie de un ejercicio intermedio, sesion normal', () => {
		expect(armarEventoCerrarSerie(sesionEn(1, 3), 1, 2, false)).toEqual({
			tipo: 'cerrarSerie',
			esFinDeSesion: false,
			mostrarPreguntaEsfuerzo: false,
			descanso: 'ninguno',
		});
	});

	it('el descanso pendiente llega al evento', () => {
		expect(armarEventoCerrarSerie(sesionEn(1, 2, 'transicion'), 1, 2, false)).toEqual({
			tipo: 'cerrarSerie',
			esFinDeSesion: false,
			mostrarPreguntaEsfuerzo: false,
			descanso: 'transicion',
		});
	});

	it('ultima serie del ultimo ejercicio, sesion normal', () => {
		expect(armarEventoCerrarSerie(sesionEn(3, 3), 2, 2, false)).toEqual({
			tipo: 'cerrarSerie',
			esFinDeSesion: true,
			mostrarPreguntaEsfuerzo: false,
			descanso: 'ninguno',
		});
	});

	it('ultima serie de un ejercicio intermedio, sesion de chequeo', () => {
		expect(armarEventoCerrarSerie(sesionEn(2, 3), 2, 2, true)).toEqual({
			tipo: 'cerrarSerie',
			esFinDeSesion: false,
			mostrarPreguntaEsfuerzo: true,
			descanso: 'ninguno',
		});
	});

	it('ultima serie del ultimo ejercicio, sesion de chequeo', () => {
		expect(armarEventoCerrarSerie(sesionEn(3, 3), 2, 2, true)).toEqual({
			tipo: 'cerrarSerie',
			esFinDeSesion: true,
			mostrarPreguntaEsfuerzo: true,
			descanso: 'ninguno',
		});
	});

	it('regresion: la primera serie del ultimo ejercicio con descanso lleva a DESCANSO, no a CIERRE', () => {
		const evento = armarEventoCerrarSerie(sesionEn(2, 3, 'vuelta'), 1, 2, false);
		expect(siguienteSubvista('EJERCICIO', evento)).toEqual({ tipo: 'ir-a', subvista: 'DESCANSO' });
	});
});

import { describe, it, expect } from 'vitest';
import { calcularDatosDeCierre } from './datos-de-cierre';
import type { Ejercicio, EjercicioEjecutado, SesionCompletada } from '$lib/motor/schema';
import { ejercicioBase } from '../../../tests/fixtures/ejercicio-base';
import { perfilBase } from '../../../tests/fixtures/perfil-base';
import { sesionBase } from '../../../tests/fixtures/sesion-base';

// Criterio de sesiones de chequeo consecutivas (rules.json,
// RULE-PROG-SESIONES-CONSEC): se pasa por argumento para que el
// módulo no importe el JSON.
const REGLA = 2;
const SEG_POR_REPETICION = 3;

// Semana de referencia: lunes 8 a domingo 14 de junio de 2026 local.
const LUNES = new Date(2026, 5, 8, 8, 0).getTime();
const MARTES = new Date(2026, 5, 9, 8, 0).getTime();
const MIERCOLES = new Date(2026, 5, 10, 8, 0).getTime();
const JUEVES = new Date(2026, 5, 11, 8, 0).getTime();
const AHORA_MIERCOLES = new Date(2026, 5, 10, 12, 0).getTime();
const AHORA_JUEVES = new Date(2026, 5, 11, 12, 0).getTime();
const LUNES_ANTERIOR = new Date(2026, 5, 1, 8, 0).getTime();

function catalogo(): Ejercicio[] {
	return [
		ejercicioBase({ id: 'ej-push-h', patron: 'PUSH_H' }),
		ejercicioBase({ id: 'ej-pull-h', patron: 'PULL_H', requiere_anclaje: true }),
		ejercicioBase({ id: 'ej-pull-v', patron: 'PULL_V', requiere_anclaje: true }),
		ejercicioBase({ id: 'ej-squat', patron: 'SQUAT' }),
		ejercicioBase({ id: 'ej-push-v', patron: 'PUSH_V' }),
		ejercicioBase({ id: 'ej-hinge', patron: 'HINGE' }),
		ejercicioBase({ id: 'ej-uni', patron: 'UNILATERAL' }),
		ejercicioBase({ id: 'ej-core-ae', patron: 'CORE', subpatron: 'ANTI_EXTENSION' }),
		ejercicioBase({ id: 'ej-core-ar', patron: 'CORE', subpatron: 'ANTI_ROTATION' }),
	];
}

function sesion(
	fecha: number,
	ejercicios: EjercicioEjecutado[],
	cancelada = false,
): SesionCompletada {
	return sesionBase({
		id: `sesion-${fecha}`,
		fecha,
		tipo: 'FULL_BODY',
		ejercicios,
		duracion_minutos: 30,
		cancelada_por_dolor: cancelada,
	});
}

describe('calcularDatosDeCierre', () => {
	it('sesion normal que cierra la semana: racha 1, progreso 3 de 3 y sonido racha', () => {
		const actual = sesion(MIERCOLES, []);
		const datos = calcularDatosDeCierre({
			perfil: perfilBase({ dias_semana: 3 }),
			estados: [],
			historial: [sesion(LUNES, []), sesion(MARTES, []), actual],
			resultado: actual,
			catalogo: catalogo(),
			reglaProgresion: REGLA,
			segPorRepeticion: SEG_POR_REPETICION,
			ahora: AHORA_MIERCOLES,
		});

		expect(datos.racha).toBe(1);
		expect(datos.progreso).toEqual({ hechas: 3, meta: 3 });
		expect(datos.vistaPrevia).not.toBeNull();
		expect(datos.sugerencias).toEqual([]);
		expect(datos.sonido).toBe('racha');
	});

	it('sesion normal que no cierra la semana: racha 0 y sonido sesion-completada', () => {
		const actual = sesion(MIERCOLES, []);
		const datos = calcularDatosDeCierre({
			perfil: perfilBase({ dias_semana: 3 }),
			estados: [],
			historial: [sesion(MARTES, []), actual],
			resultado: actual,
			catalogo: catalogo(),
			reglaProgresion: REGLA,
			segPorRepeticion: SEG_POR_REPETICION,
			ahora: AHORA_MIERCOLES,
		});

		expect(datos.racha).toBe(0);
		expect(datos.progreso).toEqual({ hechas: 2, meta: 3 });
		expect(datos.vistaPrevia).not.toBeNull();
		expect(datos.sugerencias).toEqual([]);
		expect(datos.sonido).toBe('sesion-completada');
	});

	it('semana ya completa de antes: suena sesion-completada y la racha sigue en 1', () => {
		const actual = sesion(JUEVES, []);
		const datos = calcularDatosDeCierre({
			perfil: perfilBase({ dias_semana: 3 }),
			estados: [],
			historial: [sesion(LUNES, []), sesion(MARTES, []), sesion(MIERCOLES, []), actual],
			resultado: actual,
			catalogo: catalogo(),
			reglaProgresion: REGLA,
			segPorRepeticion: SEG_POR_REPETICION,
			ahora: AHORA_JUEVES,
		});

		expect(datos.racha).toBe(1);
		expect(datos.progreso).toEqual({ hechas: 4, meta: 3 });
		expect(datos.sugerencias).toEqual([]);
		expect(datos.sonido).toBe('sesion-completada');
	});

	it('sesion cancelada por dolor: sin sonido ni sugerencias, con vista previa', () => {
		const actual = sesion(MIERCOLES, [], true);
		const datos = calcularDatosDeCierre({
			perfil: perfilBase({ dias_semana: 3 }),
			estados: [],
			historial: [sesion(MARTES, []), actual],
			resultado: actual,
			catalogo: catalogo(),
			reglaProgresion: REGLA,
			segPorRepeticion: SEG_POR_REPETICION,
			ahora: AHORA_MIERCOLES,
		});

		expect(datos.racha).toBe(0);
		expect(datos.progreso).toEqual({ hechas: 1, meta: 3 });
		expect(datos.vistaPrevia).not.toBeNull();
		expect(datos.sugerencias).toEqual([]);
		expect(datos.sonido).toBeNull();
	});

	it('sin perfil: sin racha, sin progreso y sin vista previa', () => {
		const actual = sesion(MIERCOLES, []);
		const datos = calcularDatosDeCierre({
			perfil: null,
			estados: [],
			historial: [sesion(MARTES, []), actual],
			resultado: actual,
			catalogo: catalogo(),
			reglaProgresion: REGLA,
			segPorRepeticion: SEG_POR_REPETICION,
			ahora: AHORA_MIERCOLES,
		});

		expect(datos.racha).toBeNull();
		expect(datos.progreso).toBeNull();
		expect(datos.vistaPrevia).toBeNull();
		expect(datos.sugerencias).toEqual([]);
		expect(datos.sonido).toBe('sesion-completada');
	});

	it('con la cerrada ya guardada en el historial igual sugiere subir', () => {
		const facil = ejercicioBase({ id: 'ej-facil', patron: 'PUSH_H', progresion_id: 'ej-dificil' });
		const dificil = ejercicioBase({ id: 'ej-dificil', patron: 'PUSH_H' });
		const lista = [...catalogo(), facil, dificil];
		const ejecutado: EjercicioEjecutado = {
			ejercicio_id: 'ej-facil',
			series_planificadas: 3,
			series_completadas: 1,
			reps_planificadas: 10,
			reps_reales: [10],
			rir_declarado: [3],
			zonas_dolor_reportadas: [],
		};
		const previa = sesion(LUNES_ANTERIOR, [ejecutado]);
		// Como lo devuelve la base después de cerrar: el historial ya
		// trae la sesión cerrada adentro.
		const actual = sesion(LUNES, [ejecutado]);
		const datos = calcularDatosDeCierre({
			perfil: perfilBase({ dias_semana: 3 }),
			estados: [],
			historial: [previa, actual],
			resultado: actual,
			catalogo: lista,
			reglaProgresion: REGLA,
			segPorRepeticion: SEG_POR_REPETICION,
			ahora: new Date(2026, 5, 8, 12, 0).getTime(),
		});

		expect(datos.sugerencias).toEqual([
			{
				ejercicio: facil,
				sentido: 'subir',
				valor_actual: 10,
				nuevo_valor: 12,
				unidad: 'repeticiones',
			},
		]);
	});

	it('dos chequeos cumpliendo con destino disponible sugieren subir', () => {
		const facil = ejercicioBase({ id: 'ej-facil', patron: 'PUSH_H', progresion_id: 'ej-dificil' });
		const dificil = ejercicioBase({ id: 'ej-dificil', patron: 'PUSH_H' });
		const lista = [...catalogo(), facil, dificil];
		const ejecutado: EjercicioEjecutado = {
			ejercicio_id: 'ej-facil',
			series_planificadas: 3,
			series_completadas: 1,
			reps_planificadas: 10,
			reps_reales: [10],
			rir_declarado: [3],
			zonas_dolor_reportadas: [],
		};
		const previa = sesion(LUNES_ANTERIOR, [ejecutado]);
		const actual = sesion(LUNES, [ejecutado]);
		const datos = calcularDatosDeCierre({
			perfil: perfilBase({ dias_semana: 3 }),
			estados: [],
			historial: [previa],
			resultado: actual,
			catalogo: lista,
			reglaProgresion: REGLA,
			segPorRepeticion: SEG_POR_REPETICION,
			ahora: new Date(2026, 5, 8, 12, 0).getTime(),
		});

		expect(datos.sugerencias).toEqual([
			{
				ejercicio: facil,
				sentido: 'subir',
				valor_actual: 10,
				nuevo_valor: 12,
				unidad: 'repeticiones',
			},
		]);
		expect(datos.sonido).toBe('sesion-completada');
	});

	it('el cableado del cierre propone en rango según el objetivo del perfil', () => {
		// Un perfil real de cada objetivo: el número propuesto sale del
		// rango, el paso y la holgura de ese objetivo.
		const casos = [
			{ objetivo: 'fuerza', plan: 5, rir: 3, nuevo: 6 },
			{ objetivo: 'hipertrofia', plan: 10, rir: 3, nuevo: 12 },
			{ objetivo: 'resistencia', plan: 17, rir: 5, nuevo: 19 },
		] as const;
		for (const { objetivo, plan, rir, nuevo } of casos) {
			const medio = ejercicioBase({ id: 'ej-medio', patron: 'PUSH_H' });
			const lista = [...catalogo(), medio];
			const ejecutado: EjercicioEjecutado = {
				ejercicio_id: 'ej-medio',
				series_planificadas: 3,
				series_completadas: 1,
				reps_planificadas: plan,
				reps_reales: [plan],
				rir_declarado: [rir],
				zonas_dolor_reportadas: [],
			};
			const previa = sesion(LUNES_ANTERIOR, [ejecutado]);
			const actual = sesion(LUNES, [ejecutado]);
			const datos = calcularDatosDeCierre({
				perfil: perfilBase({ dias_semana: 3, objetivo }),
				estados: [],
				historial: [previa],
				resultado: actual,
				catalogo: lista,
				reglaProgresion: REGLA,
			segPorRepeticion: SEG_POR_REPETICION,
				ahora: new Date(2026, 5, 8, 12, 0).getTime(),
			});
			expect(datos.sugerencias, `objetivo ${objetivo}`).toEqual([
				{
					ejercicio: medio,
					sentido: 'subir',
					valor_actual: plan,
					nuevo_valor: nuevo,
					unidad: 'repeticiones',
				},
			]);
		}
	});

	it('al cerrar tras una pausa la vista previa del cierre trae la duración reducida', () => {
		const antes = new Date(2026, 4, 1, 12, 0).getTime();
		const ahora = new Date(2026, 4, 25, 12, 0).getTime();
		const historial = [sesion(antes, [])];
		const actual = sesion(ahora, []);
		const datos = calcularDatosDeCierre({
			perfil: perfilBase({ dias_semana: 3 }),
			estados: [],
			historial: [...historial, actual],
			resultado: actual,
			catalogo: catalogo(),
			reglaProgresion: REGLA,
			segPorRepeticion: SEG_POR_REPETICION,
			ahora,
		});
		const completa = calcularDatosDeCierre({
			perfil: perfilBase({ dias_semana: 3 }),
			estados: [],
			historial: [],
			resultado: actual,
			catalogo: catalogo(),
			reglaProgresion: REGLA,
			segPorRepeticion: SEG_POR_REPETICION,
			ahora,
		});
		expect(datos.vistaPrevia?.vuelta?.porcentaje).toBe(50);
		expect(datos.vistaPrevia?.duracionEstimadaSeg).toBeLessThan(
			completa.vistaPrevia!.duracionEstimadaSeg,
		);
	});
});

// @vitest-environment jsdom
//
// Cambiar un ejercicio por una variante más fácil solo por hoy: la variante
// sale de la misma cadena, no toca el plan ni el estado de dolor, y deja las
// series que faltaban para que la cuenta de la sesión cierre.

import { describe, it, expect } from 'vitest';
import { cambiarPorHoy, varianteDeHoy } from './cambio-de-hoy';
import { aplicarSerieCompletada, seriesHechas } from './serie';
import { siguientePaso } from './bloques';
import { evaluarSugerenciasDeCierre } from './progresion-sugerida';
import { CatalogoSchema } from '$lib/catalogo/schema';
import type { Ejercicio, EjercicioEjecutado, EjercicioPlanificado, SesionCompletada, SesionEnCurso } from './schema';
import { sesionBase } from '../../../tests/fixtures/sesion-base';
import { perfilBase } from '../../../tests/fixtures/perfil-base';
import { estadoBase } from '../../../tests/fixtures/estado-base';
import { AHORA, DIA_MS } from '../../../tests/fixtures/ahora';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };

const catalogo = CatalogoSchema.parse(catalogoRaw).ejercicios;

function porId(id: string): Ejercicio {
	const ejercicio = catalogo.find((e) => e.id === id);
	if (!ejercicio) throw new Error(`Falta ${id} en el catálogo`);
	return ejercicio;
}

function slot(id: string, series = 3, bloque?: number): EjercicioPlanificado {
	return {
		ejercicio_id: id,
		series,
		reps_objetivo: 10,
		rir_objetivo: 2,
		descanso_segundos: 90,
		...(bloque === undefined ? {} : { bloque }),
	};
}

function sesionCon(plan: EjercicioPlanificado[]): SesionEnCurso {
	return {
		tipo: 'FULL_BODY',
		fecha_inicio: AHORA,
		plan,
		indice_ejercicio: 0,
		indice_serie: 0,
		ejecutados: [],
		cancelada_por_dolor: false,
	};
}

// Cuenta las series hasta el fin de la sesión; devuelve el total y los
// ejecutados para comprobar también el motivo que viaja al historial.
function completarHastaElFin(sesion: SesionEnCurso): SesionEnCurso {
	let s = sesion;
	for (let i = 0; i < 100; i++) {
		if (siguientePaso(s).tipo === 'fin') return s;
		const paso = siguientePaso(s);
		if (paso.tipo !== 'serie') return s;
		if (paso.indice_ejercicio !== s.indice_ejercicio || paso.indice_serie !== s.indice_serie) {
			s = { ...s, indice_ejercicio: paso.indice_ejercicio, indice_serie: paso.indice_serie };
		}
		s = aplicarSerieCompletada(s, 10, null, AHORA + i * 1000);
	}
	throw new Error('La sesión no cerró');
}

describe('varianteDeHoy', () => {
	it('ofrece la anterior más cercana de la misma cadena con el motivo de hoy', () => {
		const actual = porId('ej-003-push-h-flexion-rodillas');
		const variante = varianteDeHoy(actual, catalogo, [], perfilBase());
		expect(variante?.id).toBe('ej-002-push-h-flexion-inclinada');
		expect(variante?.regla).toBe('R-ELE-11');
	});

	it('no ofrece nada en la primera variante de una cadena', () => {
		expect(varianteDeHoy(porId('ej-001-push-h-flexion-pared'), catalogo, [], perfilBase())).toBeNull();
	});

	it('salta una anterior en pausa y baja a la siguiente permitida', () => {
		const estado = estadoBase({
			ejercicio_id: 'ej-002-push-h-flexion-inclinada',
			bloqueado: true,
			razon_bloqueo: 'Hombros',
			fecha_bloqueo: AHORA,
			fecha_revision: AHORA + 28 * DIA_MS,
		});
		const variante = varianteDeHoy(
			porId('ej-003-push-h-flexion-rodillas'), catalogo, [estado], perfilBase(),
		);
		expect(variante?.id).toBe('ej-001-push-h-flexion-pared');
	});

	it('no ofrece una anterior que pide barra si la persona no tiene anclaje', () => {
		expect(varianteDeHoy(
			porId('ej-022-pull-h-remo-pies-elevados'), catalogo, [],
			perfilBase({ tiene_anclaje: false }),
		)).toBeNull();
		expect(varianteDeHoy(
			porId('ej-020-pull-h-remo-suspension'), catalogo, [],
			perfilBase({ tiene_anclaje: false }),
		)).toBeNull();
		expect(varianteDeHoy(
			porId('ej-022-pull-h-remo-pies-elevados'), catalogo, [],
			perfilBase({ tiene_anclaje: true }),
		)?.id).toBe('ej-020-pull-h-remo-suspension');
	});

	it('salta una anterior que ya está en el plan de hoy o que carga una zona con dolor', () => {
		const variante = varianteDeHoy(
			porId('ej-003-push-h-flexion-rodillas'), catalogo, [], perfilBase(),
			[slot('ej-002-push-h-flexion-inclinada')],
		);
		expect(variante?.id).toBe('ej-001-push-h-flexion-pared');
		expect(varianteDeHoy(
			porId('ej-003-push-h-flexion-rodillas'), catalogo, [],
			perfilBase({ zonas_dolor_preexistente: ['muñecas'] }),
		)).toBeNull();
	});
});

describe('cambiarPorHoy', () => {
	const variante = varianteDeHoy(porId('ej-003-push-h-flexion-rodillas'), catalogo, [], perfilBase())!;

	it('en la primera serie deja todas las series y el motivo de hoy, sin tocar el plan ni el dolor', () => {
		const s = sesionCon([slot('ej-003-push-h-flexion-rodillas', 3)]);
		const tras = cambiarPorHoy(s, variante, [], 'hipertrofia', AHORA);
		expect(tras.plan[0].ejercicio_id).toBe('ej-002-push-h-flexion-inclinada');
		expect(tras.plan[0].series).toBe(3);
		expect(tras.plan[0].motivos).toContain('R-ELE-11');
		expect(tras.indice_serie).toBe(0);
		expect(tras.cancelada_por_dolor).toBe(false);
		expect(s.plan[0].ejercicio_id).toBe('ej-003-push-h-flexion-rodillas');
	});

	it('a mitad de un ejercicio solitario hace solo las series que faltaban', () => {
		let s = sesionCon([slot('ej-003-push-h-flexion-rodillas', 3)]);
		s = aplicarSerieCompletada(s, 10, null, AHORA);
		s = aplicarSerieCompletada(s, 10, null, AHORA + 1000);
		expect(s.indice_serie).toBe(2);
		const tras = cambiarPorHoy(s, variante, [], 'hipertrofia', AHORA + 2000);
		expect(tras.plan[0].series).toBe(1);
		expect(tras.indice_serie).toBe(0);
		const fin = completarHastaElFin(tras);
		expect(seriesHechas(fin.ejecutados)).toBe(3);
		expect(fin.ejecutados.find((e) => e.ejercicio_id === variante.id)?.motivos).toContain('R-ELE-11');
	});

	it('en pareja, cambiar en la primera serie cierra el total del plan', () => {
		const total = 3 + 3;
		const plan = [
			slot('ej-003-push-h-flexion-rodillas', 3, 0),
			slot('ej-041-squat-sentadilla-silla', 3, 0),
		];
		const tras = cambiarPorHoy(sesionCon(plan), variante, [], 'hipertrofia', AHORA);
		const fin = completarHastaElFin(tras);
		expect(seriesHechas(fin.ejecutados)).toBe(total);
	});

	it('en pareja, cambiar a mitad cierra el total del plan', () => {
		const total = 3 + 3;
		const plan = [
			slot('ej-003-push-h-flexion-rodillas', 3, 0),
			slot('ej-041-squat-sentadilla-silla', 3, 0),
		];
		let s = sesionCon(plan);
		s = aplicarSerieCompletada(s, 10, null, AHORA);
		s = aplicarSerieCompletada(s, 10, null, AHORA + 1000);
		const tras = cambiarPorHoy(s, variante, [], 'hipertrofia', AHORA + 2000);
		const fin = completarHastaElFin(tras);
		expect(seriesHechas(fin.ejecutados)).toBe(total);
	});

	it('con la cantidad reducida por una pausa larga, la variante de hoy va reducida', () => {
		const completa = 10;
		const s = sesionCon([slot('ej-003-push-h-flexion-rodillas', 3)]);
		const conVuelta: SesionEnCurso = {
			...s,
			vuelta: { porcentaje: 50, cantidades: { 'ej-003-push-h-flexion-rodillas': completa } },
		};
		const estados = [estadoBase({ ejercicio_id: variante.id, reps_objetivo: completa })];
		const tras = cambiarPorHoy(conVuelta, variante, estados, 'hipertrofia', AHORA);
		expect(tras.plan[0].reps_objetivo).toBe(Math.floor((completa * 50) / 100));
		expect(tras.plan[0].motivos).toContain('R-CAN-08');
		expect(tras.vuelta?.cantidades[variante.id]).toBe(completa);
	});
});

describe('series de hoy en el historial', () => {
	const LUNES_ANTERIOR = new Date(2026, 5, 1, 8, 0).getTime();
	const LUNES = new Date(2026, 5, 8, 8, 0).getTime();
	const variante = varianteDeHoy(porId('ej-003-push-h-flexion-rodillas'), catalogo, [], perfilBase())!;

	function conMotivo(repsReales: number, rir: number): EjercicioEjecutado {
		return {
			ejercicio_id: variante.id,
			series_planificadas: 3,
			series_completadas: 3,
			reps_planificadas: 10,
			reps_reales: [repsReales, repsReales, repsReales],
			rir_declarado: [null, null, rir],
			zonas_dolor_reportadas: [],
			motivos: ['R-ELE-11', 'R-CAN-01', 'R-CAN-03'],
		};
	}

	function revision(fecha: number, ejecutado: EjercicioEjecutado): SesionCompletada {
		return sesionBase({ id: `sesion-${fecha}`, fecha, ejercicios: [ejecutado] });
	}

	it('dos revisiones seguidas con la variante de hoy no proponen subir ni bajar', () => {
		const historial = [revision(LUNES_ANTERIOR, conMotivo(12, 3))];
		const actual = revision(LUNES, conMotivo(12, 3));
		expect(evaluarSugerenciasDeCierre(historial, actual, catalogo, 2, [], 'hipertrofia')).toEqual([]);
	});

	it('tampoco proponen bajar cuando la cantidad quedó por debajo del piso', () => {
		const historial = [revision(LUNES_ANTERIOR, conMotivo(2, 0))];
		const actual = revision(LUNES, conMotivo(2, 0));
		expect(evaluarSugerenciasDeCierre(historial, actual, catalogo, 2, [], 'hipertrofia')).toEqual([]);
	});

	it('una revisión anterior hecha con la variante de hoy no cuenta para la siguiente del mismo ejercicio', () => {
		const deHoy = conMotivo(12, 3);
		const sinMotivo: EjercicioEjecutado = { ...conMotivo(12, 3), motivos: ['R-CAN-01', 'R-CAN-03'] };
		const historial = [revision(LUNES_ANTERIOR, deHoy)];
		const actual = revision(LUNES, sinMotivo);
		expect(evaluarSugerenciasDeCierre(historial, actual, catalogo, 2, [], 'hipertrofia')).toEqual([]);
	});
});

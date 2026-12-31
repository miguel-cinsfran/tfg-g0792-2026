import { describe, it, expect } from 'vitest';
import {
	aplicarSerieCompletada,
	corregirUltimaSerie,
	ejercicioDeUltimaSerie,
	esDescansoEntreEjercicios,
	mismoGrupoMuscular,
	pasarSiguienteEjercicio,
	seriesHechas,
} from './serie';
import { crearEstadoInicial } from './cierre';
import type { EjercicioPlanificado } from './schema';
import { AHORA } from '../../../tests/fixtures/ahora';

function plan(): EjercicioPlanificado[] {
	return [
		{ ejercicio_id: 'ej-a', series: 3, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 90 },
		{ ejercicio_id: 'ej-b', series: 2, reps_objetivo: 8, rir_objetivo: 2, descanso_segundos: 90 },
	];
}

describe('aplicarSerieCompletada (ALG-05)', () => {
	it('la primera serie crea la entrada del ejercicio con lo planificado', () => {
		const s0 = crearEstadoInicial(plan(), 'FULL_BODY', AHORA);
		const s1 = aplicarSerieCompletada(s0, 9, 3, AHORA);
		expect(s1.ejecutados).toHaveLength(1);
		expect(s1.ejecutados[0]).toEqual({
			ejercicio_id: 'ej-a',
			series_planificadas: 3,
			series_completadas: 1,
			reps_planificadas: 10,
			reps_reales: [9],
			rir_declarado: [3],
			zonas_dolor_reportadas: [],
		});
		expect(s1.indice_serie).toBe(1);
	});

	it('las series siguientes acumulan en la misma entrada', () => {
		const s0 = crearEstadoInicial(plan(), 'FULL_BODY', AHORA);
		const s2 = aplicarSerieCompletada(aplicarSerieCompletada(s0, 10, 3, AHORA), 8, 1, AHORA);
		expect(s2.ejecutados).toHaveLength(1);
		expect(s2.ejecutados[0].series_completadas).toBe(2);
		expect(s2.ejecutados[0].reps_reales).toEqual([10, 8]);
		expect(s2.ejecutados[0].rir_declarado).toEqual([3, 1]);
		expect(s2.indice_serie).toBe(2);
	});

	it('una serie sin pregunta de esfuerzo guarda null (chequeo semanal)', () => {
		const s0 = crearEstadoInicial(plan(), 'FULL_BODY', AHORA);
		const s2 = aplicarSerieCompletada(aplicarSerieCompletada(s0, 10, null, AHORA), 8, 1, AHORA);
		expect(s2.ejecutados[0].rir_declarado).toEqual([null, 1]);
	});

	it('no muta la sesion recibida', () => {
		const s0 = crearEstadoInicial(plan(), 'FULL_BODY', AHORA);
		aplicarSerieCompletada(s0, 10, 3, AHORA);
		expect(s0.ejecutados).toEqual([]);
		expect(s0.indice_serie).toBe(0);
	});

	it('sin ejercicio en curso lanza', () => {
		const s0 = { ...crearEstadoInicial(plan(), 'FULL_BODY', AHORA), indice_ejercicio: 2 };
		expect(() => aplicarSerieCompletada(s0, 10, 3, AHORA)).toThrow();
	});
});

describe('crearEjecutado conserva la trazabilidad', () => {
	it('copia los motivos del slot al ejecutado', () => {
		const conMotivos: EjercicioPlanificado[] = [
			{ ...plan()[0], motivos: ['R-SEL-07', 'R-CAN-01'] },
		];
		const s0 = crearEstadoInicial(conMotivos, 'FULL_BODY', AHORA);
		const s1 = aplicarSerieCompletada(s0, 10, 3, AHORA);
		expect(s1.ejecutados[0].motivos).toEqual(['R-SEL-07', 'R-CAN-01']);
	});

	it('un plan sin motivos no inventa el campo', () => {
		const s0 = crearEstadoInicial(plan(), 'FULL_BODY', AHORA);
		const s1 = aplicarSerieCompletada(s0, 10, 3, AHORA);
		expect(s1.ejecutados[0]).not.toHaveProperty('motivos');
	});
});

describe('pasarSiguienteEjercicio', () => {
	it('avanza el indice y resetea la serie', () => {
		const s0 = crearEstadoInicial(plan(), 'FULL_BODY', AHORA);
		const s1 = aplicarSerieCompletada(s0, 10, 3, AHORA);
		const s2 = pasarSiguienteEjercicio(s1, AHORA);
		expect(s2.indice_ejercicio).toBe(1);
		expect(s2.indice_serie).toBe(0);
		// los acumulados del ejercicio anterior se conservan
		expect(s2.ejecutados).toHaveLength(1);
	});

	it('pasar del ultimo ejercicio deja el indice fuera del plan (sesion lista para cerrar)', () => {
		const s0 = crearEstadoInicial(plan(), 'FULL_BODY', AHORA);
		const fin = pasarSiguienteEjercicio(pasarSiguienteEjercicio(s0, AHORA), AHORA);
		expect(fin.indice_ejercicio).toBe(2);
		expect(() => pasarSiguienteEjercicio(fin, AHORA)).toThrow();
	});
});

describe('corregirUltimaSerie (F-03.2 registro por excepcion)', () => {
	it('reemplaza el ultimo reps_reales del ejercicio actual y mantiene rir_declarado', () => {
		const s0 = crearEstadoInicial(plan(), 'FULL_BODY', AHORA);
		const s1 = aplicarSerieCompletada(s0, 10, 3, AHORA);
		const s2 = corregirUltimaSerie(s1, 7, AHORA);
		expect(s2.ejecutados[0].reps_reales).toEqual([7]);
		expect(s2.ejecutados[0].rir_declarado).toEqual([3]);
	});

	it('corrige solo la ultima entrada de un ejercicio con varias series', () => {
		const s0 = crearEstadoInicial(plan(), 'FULL_BODY', AHORA);
		const s1 = aplicarSerieCompletada(s0, 10, 3, AHORA);
		const s2 = aplicarSerieCompletada(s1, 9, 1, AHORA);
		const s3 = aplicarSerieCompletada(s2, 8, 0, AHORA);
		const s4 = corregirUltimaSerie(s3, 5, AHORA);
		expect(s4.ejecutados[0].reps_reales).toEqual([10, 9, 5]);
		expect(s4.ejecutados[0].rir_declarado).toEqual([3, 1, 0]);
	});

	it('en una serie sin pregunta de esfuerzo (rir null) la correccion no toca rir_declarado', () => {
		const s0 = crearEstadoInicial(plan(), 'FULL_BODY', AHORA);
		const s1 = aplicarSerieCompletada(s0, 8, null, AHORA);
		const s2 = corregirUltimaSerie(s1, 6, AHORA);
		expect(s2.ejecutados[0].reps_reales).toEqual([6]);
		expect(s2.ejecutados[0].rir_declarado).toEqual([null]);
	});

	it('no afecta series de ejercicios anteriores', () => {
		const s0 = crearEstadoInicial(plan(), 'FULL_BODY', AHORA);
		const s1 = aplicarSerieCompletada(s0, 10, 3, AHORA);
		const s2 = aplicarSerieCompletada(s1, 9, 1, AHORA);
		const s3 = pasarSiguienteEjercicio(s2, AHORA);
		const s4 = aplicarSerieCompletada(s3, 8, 2, AHORA);
		const s5 = corregirUltimaSerie(s4, 4, AHORA);
		// ej-a queda como estaba
		expect(s5.ejecutados[0].reps_reales).toEqual([10, 9]);
		// ej-b recibe la corrección en su última serie
		expect(s5.ejecutados[1].reps_reales).toEqual([4]);
		expect(s5.ejecutados[1].rir_declarado).toEqual([2]);
	});

	it('no muta la sesion recibida', () => {
		const s0 = crearEstadoInicial(plan(), 'FULL_BODY', AHORA);
		const s1 = aplicarSerieCompletada(s0, 10, 3, AHORA);
		const antes = s1.ejecutados[0].reps_reales;
		corregirUltimaSerie(s1, 7, AHORA);
		expect(s1.ejecutados[0].reps_reales).toEqual(antes);
	});

	it('lanza si no hay ejercicio en curso', () => {
		const s0 = { ...crearEstadoInicial(plan(), 'FULL_BODY', AHORA), indice_ejercicio: 2 };
		expect(() => corregirUltimaSerie(s0, 5, AHORA)).toThrow();
	});

	it('lanza si el ejercicio actual no tiene series registradas', () => {
		const s0 = crearEstadoInicial(plan(), 'FULL_BODY', AHORA);
		expect(() => corregirUltimaSerie(s0, 5, AHORA)).toThrow();
	});
});

describe('la pareja y la serie recién hecha', () => {
	function planEnPareja(): EjercicioPlanificado[] {
		return [
			{ ejercicio_id: 'ej-a', series: 2, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 90, bloque: 0, transicion_segundos: 30 },
			{ ejercicio_id: 'ej-b', series: 2, reps_objetivo: 8, rir_objetivo: 2, descanso_segundos: 90, bloque: 0, transicion_segundos: 30 },
		];
	}

	it('registrar la serie guarda cuál fue y apunta a la de la pareja', () => {
		const s1 = aplicarSerieCompletada(crearEstadoInicial(planEnPareja(), 'FULL_BODY', AHORA), 10, null, AHORA);
		expect(s1.ultima_serie).toEqual({ indice_ejercicio: 0, indice_serie: 0 });
		expect(s1.descanso_pendiente).toBe('transicion');
		expect(s1.indice_ejercicio).toBe(1);
		expect(s1.indice_serie).toBe(0);
	});

	it('tras la serie de la pareja vuelve al primero con descanso del objetivo', () => {
		const s1 = aplicarSerieCompletada(crearEstadoInicial(planEnPareja(), 'FULL_BODY', AHORA), 10, null, AHORA);
		const s2 = aplicarSerieCompletada(s1, 8, null, AHORA);
		expect(s2.ultima_serie).toEqual({ indice_ejercicio: 1, indice_serie: 0 });
		expect(s2.descanso_pendiente).toBe('vuelta');
		expect(s2.indice_ejercicio).toBe(0);
		expect(s2.indice_serie).toBe(1);
	});

	it('la serie recién hecha se lee de ultima_serie aunque el índice ya esté en la pareja', () => {
		const s1 = aplicarSerieCompletada(crearEstadoInicial(planEnPareja(), 'FULL_BODY', AHORA), 10, null, AHORA);
		expect(ejercicioDeUltimaSerie(s1)?.ejercicio_id).toBe('ej-a');
	});

	it('corregir desde el descanso de transición corrige la serie recién hecha', () => {
		const s1 = aplicarSerieCompletada(crearEstadoInicial(planEnPareja(), 'FULL_BODY', AHORA), 10, null, AHORA);
		const s2 = corregirUltimaSerie(s1, 7, AHORA);
		expect(s2.ejecutados[0].reps_reales).toEqual([7]);
		expect(s2.ejecutados.find((e) => e.ejercicio_id === 'ej-b')).toBeUndefined();
	});
});

describe('esDescansoEntreEjercicios', () => {
	it('entre series del mismo ejercicio no separa dos ejercicios', () => {
		const s1 = aplicarSerieCompletada(crearEstadoInicial(plan(), 'FULL_BODY', AHORA), 10, 3, AHORA);
		expect(esDescansoEntreEjercicios(s1)).toBe(false);
	});

	it('con el índice ya avanzado a la pareja separa dos ejercicios', () => {
		const enPareja: EjercicioPlanificado[] = [
			{ ...plan()[0], bloque: 0, transicion_segundos: 30 },
			{ ...plan()[1], bloque: 0, transicion_segundos: 30 },
		];
		const s1 = aplicarSerieCompletada(crearEstadoInicial(enPareja, 'FULL_BODY', AHORA), 10, 3, AHORA);
		expect(esDescansoEntreEjercicios(s1)).toBe(true);
	});

	it('antes de la primera serie no separa dos ejercicios', () => {
		expect(esDescansoEntreEjercicios(crearEstadoInicial(plan(), 'FULL_BODY', AHORA))).toBe(false);
	});
});

describe('seriesHechas', () => {
	it('suma las series completadas de todos los ejercicios', () => {
		const s1 = aplicarSerieCompletada(crearEstadoInicial(plan(), 'FULL_BODY', AHORA), 10, null, AHORA);
		const s2 = aplicarSerieCompletada(s1, 9, null, AHORA);
		const s3 = pasarSiguienteEjercicio(s2, AHORA);
		const s4 = aplicarSerieCompletada(s3, 8, null, AHORA);
		expect(seriesHechas(s4.ejecutados)).toBe(3);
	});

	it('sin series registradas devuelve cero', () => {
		expect(seriesHechas([])).toBe(0);
	});
});

describe('descanso entre ejercicios del mismo grupo (ADR-0023)', () => {
	it('dos patrones de un mismo grupo descansan y los de grupos distintos no', () => {
		expect(mismoGrupoMuscular('SQUAT', 'HINGE')).toBe(true);
		expect(mismoGrupoMuscular('PUSH_H', 'PUSH_V')).toBe(true);
		expect(mismoGrupoMuscular('SQUAT', 'PULL_H')).toBe(false);
		expect(mismoGrupoMuscular(undefined, 'SQUAT')).toBe(false);
	});

	it('la última serie se atribuye al actual mientras sigue en él', () => {
		const s1 = aplicarSerieCompletada(crearEstadoInicial(plan(), 'FULL_BODY', AHORA), 10, 3, AHORA);
		expect(ejercicioDeUltimaSerie(s1)?.ejercicio_id).toBe('ej-a');
	});

	it('con el índice ya avanzado se atribuye al ejercicio anterior', () => {
		const s1 = aplicarSerieCompletada(crearEstadoInicial(plan(), 'FULL_BODY', AHORA), 10, 3, AHORA);
		const s2 = pasarSiguienteEjercicio(s1, AHORA);
		expect(ejercicioDeUltimaSerie(s2)?.ejercicio_id).toBe('ej-a');
	});

	it('antes de la primera serie no hay ejercicio de última serie', () => {
		expect(ejercicioDeUltimaSerie(crearEstadoInicial(plan(), 'FULL_BODY', AHORA))).toBeNull();
	});

	it('la corrección desde el descanso alcanza al ejercicio terminado, no al que viene', () => {
		const s1 = aplicarSerieCompletada(crearEstadoInicial(plan(), 'FULL_BODY', AHORA), 10, 3, AHORA);
		const s2 = aplicarSerieCompletada(s1, 9, 1, AHORA);
		const s3 = pasarSiguienteEjercicio(s2, AHORA);
		const s4 = corregirUltimaSerie(s3, 5, AHORA);
		expect(s4.ejecutados[0].reps_reales).toEqual([10, 5]);
		expect(s4.ejecutados).toHaveLength(1);
	});
});

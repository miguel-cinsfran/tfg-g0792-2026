import { describe, it, expect } from 'vitest';
import {
	evaluarSugerenciasDeCierre,
	esChequeoDeLaSesion,
	estadoConRepsObjetivo,
} from './progresion-sugerida';
import { esSesionDeChequeo } from './chequeo';
import type { Ejercicio, EjercicioEjecutado, SesionCompletada } from './schema';
import { ejercicioBase } from '../../../tests/fixtures/ejercicio-base';
import { sesionBase } from '../../../tests/fixtures/sesion-base';
import { estadoBase } from '../../../tests/fixtures/estado-base';
import { diasAntes } from '../../../tests/fixtures/ahora';

const REGLA = 2;

// Atajo para la sugerencia en rango de repeticiones: lo esperado cabe
// en una línea y el test sigue fijando cada campo.
function repsEsperadas(
	ejercicio: Ejercicio,
	sentido: 'subir' | 'bajar',
	valor_actual: number,
	nuevo_valor: number,
) {
	return { ejercicio, sentido, valor_actual, nuevo_valor, unidad: 'repeticiones' as const };
}

// Semana de referencia (lunes 8 jun 2026 a domingo 14 jun 2026 local).
const LUNES = new Date(2026, 5, 8, 8, 0).getTime();
const MIERCOLES = new Date(2026, 5, 10, 8, 0).getTime();
const LUNES_ANTERIOR = new Date(2026, 5, 1, 8, 0).getTime();

// Construye un EjercicioEjecutado cuyo `reps_reales` y `rir_declarado`
// reflejen lo que se vio en la ÚLTIMA serie: la spec del chequeo
// semanal guarda el esfuerzo SOLO en la última serie (rir null en el
// resto). Para tests compactos, una sola serie basta.
function ejecutado(
	id: string,
	reps_planificadas: number,
	reps_reales: number,
	rir_ultima: number | null,
): EjercicioEjecutado {
	return {
		ejercicio_id: id,
		series_planificadas: 3,
		series_completadas: 1,
		reps_planificadas,
		reps_reales: [reps_reales],
		rir_declarado: [rir_ultima],
		zonas_dolor_reportadas: [],
	};
}

function sesion(fecha: number, ejercicios: EjercicioEjecutado[], cancelada = false): SesionCompletada {
	return sesionBase({
		id: `sesion-${fecha}`,
		fecha,
		tipo: 'FULL_BODY',
		ejercicios,
		duracion_minutos: 30,
		cancelada_por_dolor: cancelada,
	});
}

describe('esChequeoDeLaSesion', () => {
	it('delega en esSesionDeChequeo con la fecha de la sesion actual', () => {
		const sesionAnterior = sesion(LUNES, []);
		const actual = sesion(MIERCOLES, []);
		expect(esChequeoDeLaSesion([sesionAnterior], actual)).toBe(
			esSesionDeChequeo([sesionAnterior], MIERCOLES),
		);
	});
});

describe('estadoConRepsObjetivo', () => {
	it('conserva la fecha del último uso del estado previo', () => {
		const fecha = diasAntes(7);
		const previo = estadoBase({
			ejercicio_id: 'ej-a',
			series_objetivo: 4,
			fecha_ultimo_uso: fecha,
		});
		const aplicado = estadoConRepsObjetivo(previo, 'ej-a', 3, 12);
		expect(aplicado.fecha_ultimo_uso).toBe(fecha);
		expect(aplicado.series_objetivo).toBe(4);
		expect(aplicado.reps_objetivo).toBe(12);
	});
});

describe('evaluarSugerenciasDeCierre (ALG-12)', () => {
	const EJ_FACIL: Ejercicio = ejercicioBase({
		id: 'ej-facil',
		progresion_id: 'ej-dificil',
	});
	const EJ_DIFICIL: Ejercicio = ejercicioBase({ id: 'ej-dificil' });
	const EJ_EXTREMO: Ejercicio = ejercicioBase({
		id: 'ej-extremo',
		progresion_id: null,
	});
	const EJ_OTRO: Ejercicio = ejercicioBase({ id: 'ej-otro', progresion_id: 'ej-otro-2' });
	const catalogo = [EJ_FACIL, EJ_DIFICIL, EJ_EXTREMO, EJ_OTRO];

	it('no sugiere nada si la sesion no es de chequeo', () => {
		// Hay dos sesiones esta semana: la actual NO es la primera.
		const previa = sesion(LUNES, [ejecutado('ej-facil', 10, 10, 3)]);
		const actual = sesion(MIERCOLES, [ejecutado('ej-facil', 10, 10, 3)]);
		expect(evaluarSugerenciasDeCierre([previa], actual, catalogo, REGLA, [], 'hipertrofia')).toEqual([]);
	});

	it('no sugiere si la sesion fue cancelada por dolor', () => {
		const previa = sesion(LUNES_ANTERIOR, [ejecutado('ej-facil', 10, 10, 3)]);
		const actual = sesion(LUNES, [ejecutado('ej-facil', 10, 10, 3)], true);
		expect(evaluarSugerenciasDeCierre([previa], actual, catalogo, REGLA, [], 'hipertrofia')).toEqual([]);
	});

	it('no sugiere si no hay suficientes sesiones de chequeo del ejercicio', () => {
		// Solo hay 1 sesión de chequeo (la actual) que cumple: faltan 2.
		const actual = sesion(LUNES, [ejecutado('ej-facil', 10, 10, 3)]);
		expect(evaluarSugerenciasDeCierre([], actual, catalogo, REGLA, [], 'hipertrofia')).toEqual([]);
	});

	it('sugiere cuando 2 chequeos cumplen: objetivo alcanzado y RIR >= 3', () => {
		const previa = sesion(LUNES_ANTERIOR, [ejecutado('ej-facil', 10, 10, 3)]);
		const actual = sesion(LUNES, [ejecutado('ej-facil', 10, 10, 3)]);
		const r = evaluarSugerenciasDeCierre([previa], actual, catalogo, REGLA, [], 'hipertrofia');
		expect(r).toEqual([repsEsperadas(EJ_FACIL, 'subir', 10, 12)]);
	});

	it('no sugiere si una de las 2 sesiones tuvo RIR < 3', () => {
		const previa = sesion(LUNES_ANTERIOR, [ejecutado('ej-facil', 10, 10, 1)]);
		const actual = sesion(LUNES, [ejecutado('ej-facil', 10, 10, 3)]);
		expect(evaluarSugerenciasDeCierre([previa], actual, catalogo, REGLA, [], 'hipertrofia')).toEqual([]);
	});

	it('no sugiere si en una sesion no se alcanzo el objetivo de reps', () => {
		const previa = sesion(LUNES_ANTERIOR, [ejecutado('ej-facil', 10, 7, 3)]);
		const actual = sesion(LUNES, [ejecutado('ej-facil', 10, 10, 3)]);
		expect(evaluarSugerenciasDeCierre([previa], actual, catalogo, REGLA, [], 'hipertrofia')).toEqual([]);
	});

	it('las sesiones que NO son de chequeo (rir null en la ultima serie) no cuentan', () => {
		// La sesión del lunes anterior SI es de chequeo (primera no
		// cancelada de su semana), pero su última serie sobre ej-facil
		// tiene rir_declarado null (la sesión de esa semana no preguntó
		// sobre ese ejercicio). Por eso falta el dato: no cuenta.
		const previa = sesion(LUNES_ANTERIOR, [ejecutado('ej-facil', 10, 10, null)]);
		const actual = sesion(LUNES, [ejecutado('ej-facil', 10, 10, 3)]);
		expect(evaluarSugerenciasDeCierre([previa], actual, catalogo, REGLA, [], 'hipertrofia')).toEqual([]);
	});

	it('una sesion cancelada por dolor no cuenta como chequeo (la siguiente de la semana vuelve a ser chequeo)', () => {
		// Misma semana, dos sesiones: la primera cancelada por dolor, la
		// segunda completa. La cancelada NO es chequeo (cancelada_por_dolor=true);
		// la segunda SI es chequeo porque, cancelaciones aparte, es la
		// primera de la semana. El rir_declarado capturado es el de la
		// segunda (no de la cancelada).
		const cancelada = sesion(
			new Date(2026, 5, 8, 8, 0).getTime(),
			[ejecutado('ej-facil', 10, 10, 3)],
			true,
		);
		const completa = sesion(
			new Date(2026, 5, 10, 8, 0).getTime(), // miércoles de la misma semana
			[ejecutado('ej-facil', 10, 10, 3)],
		);
		const actual = sesion(
			new Date(2026, 5, 15, 8, 0).getTime(), // lunes siguiente
			[ejecutado('ej-facil', 10, 10, 3)],
		);
		// cuentaChequeosCumplidos cuenta: completa (chequeo, cumple) + actual
		// (chequeo, cumple) = 2 últimas, todas cumplen. SUGIERE.
		const r = evaluarSugerenciasDeCierre([cancelada, completa], actual, catalogo, REGLA, [], 'hipertrofia');
		expect(r).toEqual([repsEsperadas(EJ_FACIL, 'subir', 10, 12)]);
	});

	it('no sugiere para un ejercicio en reintroduccion gradual post-dolor (ALG-08 x ALG-12)', () => {
		// ej-facil cumple el criterio en 2 chequeos, pero su objetivo viene
		// rebajado por la reintroducción (lo alcanza holgado justo por eso):
		// con el contador activo NO debe sugerirse progresión a la variante
		// más difícil.
		const previa = sesion(LUNES_ANTERIOR, [ejecutado('ej-facil', 10, 10, 3)]);
		const actual = sesion(LUNES, [ejecutado('ej-facil', 10, 10, 3)]);
		const estados = [estadoBase({ ejercicio_id: 'ej-facil', reintroduccion_sesiones_restantes: 1 })];
		expect(
			evaluarSugerenciasDeCierre([previa], actual, catalogo, REGLA, estados, 'hipertrofia'),
		).toEqual([]);
	});

	it('si la reintroduccion ya termino (contador null), vuelve a sugerir', () => {
		const previa = sesion(LUNES_ANTERIOR, [ejecutado('ej-facil', 10, 10, 3)]);
		const actual = sesion(LUNES, [ejecutado('ej-facil', 10, 10, 3)]);
		const estados = [estadoBase({ ejercicio_id: 'ej-facil', reintroduccion_sesiones_restantes: null })];
		const r = evaluarSugerenciasDeCierre([previa], actual, catalogo, REGLA, estados, 'hipertrofia');
		expect(r).toEqual([repsEsperadas(EJ_FACIL, 'subir', 10, 12)]);
	});

	it('en el tope del rango, un ejercicio sin progresion_id nunca genera sugerencia', () => {
		// ej-extremo cumple criterio en el tope (12 de 12) pero
		// progresion_id es null: no hay variante a la cual subir.
		const previa = sesion(LUNES_ANTERIOR, [ejecutado('ej-extremo', 12, 12, 3)]);
		const actual = sesion(LUNES, [ejecutado('ej-extremo', 12, 12, 3)]);
		expect(evaluarSugerenciasDeCierre([previa], actual, catalogo, REGLA, [], 'hipertrofia')).toEqual([]);
	});

	it('mezcla de ejercicios: los que cumplen en rango sugieren, el de una sola vez no', () => {
		// ej-facil cumple y tiene progresión -> sugiere en rango.
		// ej-extremo cumple en rango -> sugiere en rango aunque no tenga
		// progresión (el número no necesita variante).
		// ej-otro aparece solo en la sesión actual (1 sola vez) -> no sugiere.
		const previa = sesion(LUNES_ANTERIOR, [
			ejecutado('ej-facil', 10, 10, 3),
			ejecutado('ej-extremo', 10, 10, 3),
		]);
		const actual = sesion(LUNES, [
			ejecutado('ej-facil', 10, 10, 3),
			ejecutado('ej-extremo', 10, 10, 3),
			ejecutado('ej-otro', 10, 10, 3),
		]);
		const r = evaluarSugerenciasDeCierre([previa], actual, catalogo, REGLA, [], 'hipertrofia');
		expect(r).toEqual([repsEsperadas(EJ_EXTREMO, 'subir', 10, 12), repsEsperadas(EJ_FACIL, 'subir', 10, 12)]);
	});

	it('orden determinista por id (estable para la UI y los tests)', () => {
		const previa = sesion(LUNES_ANTERIOR, [
			ejecutado('ej-otro', 10, 10, 3),
			ejecutado('ej-facil', 10, 10, 3),
		]);
		const actual = sesion(LUNES, [
			ejecutado('ej-otro', 10, 10, 3),
			ejecutado('ej-facil', 10, 10, 3),
		]);
		const r = evaluarSugerenciasDeCierre([previa], actual, catalogo, REGLA, [], 'hipertrofia');
		expect(r.map((s) => s.ejercicio.id)).toEqual(['ej-facil', 'ej-otro']);
	});

	it('toma los N chequeos mas recientes aunque haya mas de N en el historial', () => {
		// 3 sesiones de chequeo para ej-facil. La MÁS antigua no cumple.
		// Las 2 más recientes sí: por lo tanto, SUGIERE.
		const antigua = sesion(diasAntes(30), [ejecutado('ej-facil', 10, 7, 3)]);
		const media = sesion(LUNES_ANTERIOR, [ejecutado('ej-facil', 10, 10, 3)]);
		const actual = sesion(LUNES, [ejecutado('ej-facil', 10, 10, 3)]);
		const r = evaluarSugerenciasDeCierre([antigua, media], actual, catalogo, REGLA, [], 'hipertrofia');
		expect(r).toEqual([repsEsperadas(EJ_FACIL, 'subir', 10, 12)]);
	});

	it('es determinista: dos llamadas con mismo input retornan identico', () => {
		const previa = sesion(LUNES_ANTERIOR, [ejecutado('ej-facil', 10, 10, 3)]);
		const actual = sesion(LUNES, [ejecutado('ej-facil', 10, 10, 3)]);
		const a = evaluarSugerenciasDeCierre([previa], actual, catalogo, REGLA, [], 'hipertrofia');
		const b = evaluarSugerenciasDeCierre([previa], actual, catalogo, REGLA, [], 'hipertrofia');
		expect(a).toEqual(b);
	});

	it('es pura: no muta el historial ni la sesion recibidos', () => {
		const previa = sesion(LUNES_ANTERIOR, [ejecutado('ej-facil', 10, 10, 3)]);
		const actual = sesion(LUNES, [ejecutado('ej-facil', 10, 10, 3)]);
		const copiaHist = JSON.parse(JSON.stringify([previa]));
		const copiaSes = JSON.parse(JSON.stringify(actual));
		evaluarSugerenciasDeCierre([previa], actual, catalogo, REGLA, [], 'hipertrofia');
		expect(previa).toEqual(copiaHist[0]);
		expect(actual).toEqual(copiaSes);
	});

	it('sanity del contrato de chequeo contra el predicado de motor/chequeo.ts', () => {
		// La sesión del lunes es la primera no cancelada de su semana,
		// por lo que es de chequeo. La guarda de ALG-03 (sin historial
		// no hay chequeo) sigue aplicando: con historial vacío NO es
		// chequeo; con historial previo de semanas anteriores SÍ.
		expect(esSesionDeChequeo([], LUNES)).toBe(false);
		const previa = sesion(diasAntes(14), []);
		expect(esSesionDeChequeo([previa], LUNES)).toBe(true);
	});

	it('rechazar no muta nada: la evaluacion es de solo lectura', () => {
		// El módulo solo EVALUA; aplicar es responsabilidad de la UI
		// (que reusa `progresar` de ALG-09 + `guardarEstado` de la db).
		// Verificamos que llamar la función repetidamente no muta el
		// historial ni la sesión.
		const previa = sesion(LUNES_ANTERIOR, [ejecutado('ej-facil', 10, 10, 3)]);
		const actual = sesion(LUNES, [ejecutado('ej-facil', 10, 10, 3)]);
		const copiaHist = JSON.parse(JSON.stringify([previa]));
		const copiaSes = JSON.parse(JSON.stringify(actual));
		evaluarSugerenciasDeCierre([previa], actual, catalogo, REGLA, [], 'hipertrofia');
		evaluarSugerenciasDeCierre([previa], actual, catalogo, REGLA, [], 'hipertrofia');
		expect(previa).toEqual(copiaHist[0]);
		expect(actual).toEqual(copiaSes);
	});

	it('la sugerencia en rango trae el número nuevo dentro del rango (integracion con ALG-09)', () => {
		// En el medio del rango no hay cambio de variante: la propuesta
		// es el planificado más el paso (10 más 2), sin pasar el tope.
		// Lo que la UI hace al confirmar es guardar ese número en el
		// estado; aquí verificamos que cae dentro del rango de hipertrofia.
		const previa = sesion(LUNES_ANTERIOR, [ejecutado('ej-facil', 10, 10, 3)]);
		const actual = sesion(LUNES, [ejecutado('ej-facil', 10, 10, 3)]);
		const [sug] = evaluarSugerenciasDeCierre([previa], actual, catalogo, REGLA, [], 'hipertrofia');
		expect(sug).toBeDefined();
		expect(sug).toEqual(repsEsperadas(EJ_FACIL, 'subir', 10, 12));
		if ('nuevo_valor' in sug) {
			expect(sug.nuevo_valor).toBeGreaterThanOrEqual(8);
			expect(sug.nuevo_valor).toBeLessThanOrEqual(12);
		}
	});
});

describe('evaluarSugerenciasDeCierre (ALG-13)', () => {
	const EJ_BAJA: Ejercicio = ejercicioBase({
		id: 'ej-baja',
		nombre: 'Ejercicio duro',
		progresion_id: null,
		regresion_id: 'ej-mas-facil',
	});
	const EJ_SUBE: Ejercicio = ejercicioBase({
		id: 'ej-sube',
		nombre: 'Ejercicio facil',
		progresion_id: 'ej-mas-dificil',
		regresion_id: null,
	});
	const EJ_SIN_RED: Ejercicio = ejercicioBase({
		id: 'ej-sin-red',
		progresion_id: null,
		regresion_id: null,
	});
	const catalogoCierre = [EJ_BAJA, EJ_SUBE, EJ_SIN_RED];

	it('sugiere bajar cuando 2 chequeos seguidos no llegan al objetivo con rir capturado', () => {
		const previa = sesion(LUNES_ANTERIOR, [ejecutado('ej-baja', 10, 7, 1)]);
		const actual = sesion(LUNES, [ejecutado('ej-baja', 10, 7, 1)]);
		expect(evaluarSugerenciasDeCierre([previa], actual, catalogoCierre, REGLA, [], 'hipertrofia')).toEqual([
			repsEsperadas(EJ_BAJA, 'bajar', 10, 8),
		]);
	});

	it('un solo chequeo no basta para la regla semanal, pero la serie por debajo del piso sugiere bajar', () => {
		const actual = sesion(LUNES, [ejecutado('ej-baja', 10, 7, 1)]);
		expect(evaluarSugerenciasDeCierre([], actual, catalogoCierre, REGLA, [], 'hipertrofia')).toEqual([
			{ ejercicio: EJ_BAJA, destino_id: 'ej-mas-facil', sentido: 'bajar' },
		]);
	});

	it('en el piso del rango, sin regresion_id no se sugiere bajar aunque no llegue en 2 chequeos', () => {
		const previa = sesion(LUNES_ANTERIOR, [ejecutado('ej-sin-red', 8, 5, 1)]);
		const actual = sesion(LUNES, [ejecutado('ej-sin-red', 8, 5, 1)]);
		expect(evaluarSugerenciasDeCierre([previa], actual, catalogoCierre, REGLA, [], 'hipertrofia')).toEqual([]);
	});

	it('en reintroduccion no se sugiere bajar aunque no llegue en 2 chequeos', () => {
		const previa = sesion(LUNES_ANTERIOR, [ejecutado('ej-baja', 10, 7, 1)]);
		const actual = sesion(LUNES, [ejecutado('ej-baja', 10, 7, 1)]);
		const estados = [estadoBase({ ejercicio_id: 'ej-baja', reintroduccion_sesiones_restantes: 1 })];
		expect(evaluarSugerenciasDeCierre([previa], actual, catalogoCierre, REGLA, estados, 'hipertrofia')).toEqual(
			[],
		);
	});

	it('sin rir el chequeo semanal no cuenta, pero el piso sugiere bajar de variante', () => {
		const previa = sesion(LUNES_ANTERIOR, [ejecutado('ej-baja', 10, 7, 1)]);
		const actual = sesion(LUNES, [ejecutado('ej-baja', 10, 7, null)]);
		expect(evaluarSugerenciasDeCierre([previa], actual, catalogoCierre, REGLA, [], 'hipertrofia')).toEqual([
			{ ejercicio: EJ_BAJA, destino_id: 'ej-mas-facil', sentido: 'bajar' },
		]);
	});

	it('un ejercicio que sube y otro que baja vuelven juntos ordenados por id', () => {
		const previa = sesion(LUNES_ANTERIOR, [
			ejecutado('ej-sube', 10, 10, 3),
			ejecutado('ej-baja', 10, 7, 1),
		]);
		const actual = sesion(LUNES, [
			ejecutado('ej-sube', 10, 10, 3),
			ejecutado('ej-baja', 10, 7, 1),
		]);
		expect(evaluarSugerenciasDeCierre([previa], actual, catalogoCierre, REGLA, [], 'hipertrofia')).toEqual([
			repsEsperadas(EJ_BAJA, 'bajar', 10, 8),
			repsEsperadas(EJ_SUBE, 'subir', 10, 12),
		]);
	});

	it('evaluarSugerenciasDeCierre marca sentido subir', () => {
		const previa = sesion(LUNES_ANTERIOR, [ejecutado('ej-sube', 10, 10, 3)]);
		const actual = sesion(LUNES, [ejecutado('ej-sube', 10, 10, 3)]);
		expect(evaluarSugerenciasDeCierre([previa], actual, catalogoCierre, REGLA, [], 'hipertrofia')).toEqual([
			repsEsperadas(EJ_SUBE, 'subir', 10, 12),
		]);
	});
});

describe('bajar por el piso del rango en cualquier sesión (R-PRO-09)', () => {
	const EJ_DURO = ejercicioBase({ id: 'ej-duro', regresion_id: 'ej-mas-facil', progresion_id: null });
	const EJ_FACIL = ejercicioBase({ id: 'ej-mas-facil', progresion_id: 'ej-duro' });
	const EJ_BASE = ejercicioBase({ id: 'ej-base-sin-red' });
	const catalogoPiso = [EJ_DURO, EJ_FACIL, EJ_BASE];
	const MARTES = new Date(2026, 5, 9, 8, 0).getTime();

	it('una sesión que no es de chequeo sugiere bajar si la última serie quedó por debajo del piso', () => {
		const previa = sesion(LUNES, [ejecutado('ej-duro', 10, 10, 3)]);
		const actual = sesion(MARTES, [ejecutado('ej-duro', 10, 7, null)]);
		expect(evaluarSugerenciasDeCierre([previa], actual, catalogoPiso, REGLA, [], 'hipertrofia')).toEqual([
			{ ejercicio: EJ_DURO, destino_id: 'ej-mas-facil', sentido: 'bajar' },
		]);
	});

	it('con la última serie en el piso no sugiere bajar', () => {
		const previa = sesion(LUNES, [ejecutado('ej-duro', 10, 10, 3)]);
		const actual = sesion(MARTES, [ejecutado('ej-duro', 10, 8, null)]);
		expect(evaluarSugerenciasDeCierre([previa], actual, catalogoPiso, REGLA, [], 'hipertrofia')).toEqual([]);
	});

	it('sin variante más fácil no sugiere bajar', () => {
		const previa = sesion(LUNES, [ejecutado('ej-base-sin-red', 10, 10, 3)]);
		const actual = sesion(MARTES, [ejecutado('ej-base-sin-red', 10, 5, null)]);
		expect(evaluarSugerenciasDeCierre([previa], actual, catalogoPiso, REGLA, [], 'hipertrofia')).toEqual([]);
	});

	it('en reintroducción tras dolor no sugiere bajar', () => {
		const previa = sesion(LUNES, [ejecutado('ej-duro', 10, 10, 3)]);
		const actual = sesion(MARTES, [ejecutado('ej-duro', 10, 7, null)]);
		const estados = [estadoBase({ ejercicio_id: 'ej-duro', reintroduccion_sesiones_restantes: 2 })];
		expect(evaluarSugerenciasDeCierre([previa], actual, catalogoPiso, REGLA, estados, 'hipertrofia')).toEqual([]);
	});

	it('no duplica la sugerencia semanal de bajar del mismo ejercicio', () => {
		const previa = sesion(LUNES_ANTERIOR, [ejecutado('ej-duro', 8, 5, 1)]);
		const actual = sesion(LUNES, [ejecutado('ej-duro', 8, 5, 1)]);
		const r = evaluarSugerenciasDeCierre([previa], actual, catalogoPiso, REGLA, [], 'hipertrofia');
		expect(r.filter((s) => s.ejercicio.id === 'ej-duro')).toHaveLength(1);
	});
});

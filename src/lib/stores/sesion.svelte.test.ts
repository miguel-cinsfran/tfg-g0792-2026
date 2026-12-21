// Tests del store de sesión en curso (ADR-0007).
// ADR-0001: nunca Date.now() en tests; usar timestamp literal AHORA.
// ADR-0012: vecino al código, fake-indexeddb para integración con Dexie.

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import 'fake-indexeddb/auto';
import { db } from '$lib/db/db';
import {
	obtenerSesion,
	comenzar,
	completarSerie,
	corregirUltimaSerie,
	siguienteEjercicio,
	cancelar,
	descartar,
	registrarDolor,
	corregirDolor,
	sustituir,
	cerrar,
} from './sesion.svelte';
import type { EjercicioPlanificado, TipoSesion } from '$lib/motor/schema';
import { AHORA } from '../../../tests/fixtures/ahora';
import { ejercicioBase } from '../../../tests/fixtures/ejercicio-base';

// Plan de fixture: 3 ejercicios x 2 series x 8 reps cada uno.
function plan3Ejercicios(): EjercicioPlanificado[] {
	return [
		{
			ejercicio_id: 'ej-a',
			series: 2,
			reps_objetivo: 8,
			rir_objetivo: 2,
			descanso_segundos: 90,
		},
		{
			ejercicio_id: 'ej-b',
			series: 2,
			reps_objetivo: 8,
			rir_objetivo: 2,
			descanso_segundos: 90,
		},
		{
			ejercicio_id: 'ej-c',
			series: 2,
			reps_objetivo: 8,
			rir_objetivo: 2,
			descanso_segundos: 90,
		},
	];
}

beforeEach(async () => {
	if (!db.isOpen()) {
		await db.open();
	}
});

afterEach(async () => {
	await Promise.all(db.tables.map((t) => t.clear()));
	// Limpiar el store entre tests para evitar fuga de estado.
	descartar();
});

describe('sesion store - obtenerSesion y comenzar', () => {
	it('obtenerSesion retorna null inicialmente', () => {
		expect(obtenerSesion()).toBeNull();
	});

	it('comenzar puebla obtenerSesion con estado inicial', () => {
		const plan = plan3Ejercicios();
		comenzar(plan, 'FULL_BODY' as TipoSesion, AHORA);
		const sesion = obtenerSesion();
		expect(sesion).not.toBeNull();
		expect(sesion!.tipo).toBe('FULL_BODY');
		expect(sesion!.plan).toEqual(plan);
		expect(sesion!.indice_ejercicio).toBe(0);
		expect(sesion!.indice_serie).toBe(0);
		expect(sesion!.ejecutados).toEqual([]);
		expect(sesion!.cancelada_por_dolor).toBe(false);
	});
});

describe('sesion store - trazabilidad', () => {
	const decisiones = [{ regla: 'R-DIV-01' as const }];

	it('comenzar guarda las decisiones en la sesion en curso', () => {
		comenzar(plan3Ejercicios(), 'FULL_BODY', AHORA, decisiones);
		expect(obtenerSesion()?.decisiones).toEqual(decisiones);
	});

	it('los motivos del plan llegan al ejecutado y las decisiones a la sesion guardada', async () => {
		const plan = plan3Ejercicios().map((p, i) => ({
			...p,
			motivos: ['R-SEL-07', 'R-CAN-01'] as ('R-SEL-07' | 'R-CAN-01')[],
			ejercicio_id: `ej-${i}`,
		}));
		comenzar(plan, 'FULL_BODY', AHORA, decisiones);
		completarSerie(8, 2, AHORA);
		const guardada = await db.sesion_en_curso.get(1);
		expect(guardada?.sesion.ejecutados[0].motivos).toEqual(['R-SEL-07', 'R-CAN-01']);
		expect(guardada?.sesion.decisiones).toEqual(decisiones);

		const cerrada = await cerrar(AHORA);
		expect(cerrada.ejercicios[0].motivos).toEqual(['R-SEL-07', 'R-CAN-01']);
		expect(cerrada.decisiones).toEqual(decisiones);
		const persistida = await db.sesiones.get(cerrada.id);
		expect(persistida?.ejercicios[0].motivos).toEqual(['R-SEL-07', 'R-CAN-01']);
		expect(persistida?.decisiones).toEqual(decisiones);
	});
});

describe('sesion store - transiciones sin sesion lanzan Error', () => {
	it('completarSerie sin sesion lanza "No hay sesion activa"', () => {
		expect(() => completarSerie(8, 2, AHORA)).toThrow('No hay sesión activa');
	});

	it('siguienteEjercicio sin sesion lanza', () => {
		expect(() => siguienteEjercicio(AHORA)).toThrow('No hay sesión activa');
	});

	it('cancelar sin sesion lanza', () => {
		expect(() => cancelar(AHORA)).toThrow('No hay sesión activa');
	});

	it('registrarDolor sin sesion lanza', () => {
		expect(() => registrarDolor(['hombros'], AHORA)).toThrow('No hay sesión activa');
	});

	it('corregirDolor sin sesion lanza', () => {
		expect(() => corregirDolor(['hombros'], [], AHORA)).toThrow('No hay sesión activa');
	});

	it('sustituir sin sesion lanza', () => {
		expect(() =>
			sustituir(
				{ ...ejercicioBase({ id: 'ej-alt' }), regla: 'R-DOL-03' },
				[], 'fuerza', AHORA,
			),
		).toThrow('No hay sesión activa');
	});

	it('sustituir reemplaza el slot actual y reinicia la serie', () => {
		comenzar(plan3Ejercicios(), 'FULL_BODY' as TipoSesion, AHORA);
		completarSerie(8, 2, AHORA);
		sustituir(
			{ ...ejercicioBase({ id: 'ej-alt', reps_iniciales: 5 }), regla: 'R-DOL-03' },
			[], 'fuerza', AHORA,
		);
		const sesion = obtenerSesion()!;
		expect(sesion.plan[0].ejercicio_id).toBe('ej-alt');
		// Sin estado del sustituto, sus reps iniciales pasan por el rango de fuerza.
		expect(sesion.plan[0].reps_objetivo).toBe(5);
		expect(sesion.indice_serie).toBe(0);
	});

	it('cerrar sin sesion lanza', async () => {
		await expect(cerrar(AHORA)).rejects.toThrow('No hay sesión activa');
	});
});

describe('sesion store - dolor del ejercicio en curso', () => {
	it('registrarDolor acumula sobre el mismo reporte sin duplicar', () => {
		comenzar(plan3Ejercicios(), 'FULL_BODY' as TipoSesion, AHORA);
		registrarDolor(['hombros'], AHORA);
		registrarDolor(['hombros', 'codos'], AHORA);
		const sesion = obtenerSesion()!;
		expect(sesion.ejecutados[0].zonas_dolor_reportadas).toEqual(['hombros', 'codos']);
	});

	it('corregirDolor quita las zonas que el reporte ya no confirma y agrega las nuevas', () => {
		comenzar(plan3Ejercicios(), 'FULL_BODY' as TipoSesion, AHORA);
		registrarDolor(['hombros', 'codos'], AHORA);
		// Segunda confirmación del mismo reporte: quita codos, agrega rodillas.
		corregirDolor(['hombros', 'codos'], ['hombros', 'rodillas'], AHORA);
		const sesion = obtenerSesion()!;
		expect(sesion.ejecutados[0].zonas_dolor_reportadas).toEqual(['hombros', 'rodillas']);
	});
});

describe('sesion store - completarSerie y siguienteEjercicio', () => {
	it('completarSerie avanza indice_serie y acumula ejecutados', () => {
		comenzar(plan3Ejercicios(), 'FULL_BODY' as TipoSesion, AHORA);
		completarSerie(8, 2, AHORA);
		const sesion = obtenerSesion()!;
		expect(sesion.indice_serie).toBe(1);
		expect(sesion.ejecutados).toHaveLength(1);
		expect(sesion.ejecutados[0].series_completadas).toBe(1);
		expect(sesion.ejecutados[0].reps_reales).toEqual([8]);
	});

	it('completar la ultima serie deja los indices en la serie que sigue', () => {
		comenzar(plan3Ejercicios(), 'FULL_BODY' as TipoSesion, AHORA);
		completarSerie(8, 2, AHORA);
		completarSerie(8, 2, AHORA);
		const sesion = obtenerSesion()!;
		expect(sesion.indice_ejercicio).toBe(1);
		expect(sesion.indice_serie).toBe(0);
		expect(sesion.ultima_serie).toEqual({ indice_ejercicio: 0, indice_serie: 1 });
	});
});

describe('sesion store - cancelar y descartar', () => {
	it('cancelar marca cancelada_por_dolor en true', () => {
		comenzar(plan3Ejercicios(), 'FULL_BODY' as TipoSesion, AHORA);
		cancelar(AHORA);
		const sesion = obtenerSesion()!;
		expect(sesion.cancelada_por_dolor).toBe(true);
	});

	it('descartar nullifica obtenerSesion', () => {
		comenzar(plan3Ejercicios(), 'FULL_BODY' as TipoSesion, AHORA);
		descartar();
		expect(obtenerSesion()).toBeNull();
	});
});

describe('sesion store - cerrar con Dexie', () => {
	it('cerrar persiste en Dexie y nullifica estado', async () => {
		const plan = plan3Ejercicios();
		comenzar(plan, 'FULL_BODY' as TipoSesion, AHORA);
		// Completar 1 serie del primer ejercicio.
		completarSerie(8, 2, AHORA);

		const resultado = await cerrar(AHORA + 31 * 60_000);
		expect(resultado.tipo).toBe('FULL_BODY');
		expect(resultado.ejercicios).toHaveLength(1);
		expect(obtenerSesion()).toBeNull();

		// Verificar que la sesión se persistio en Dexie.
		const sesiones = await db.sesiones.toArray();
		expect(sesiones).toHaveLength(1);
		expect(sesiones[0].id).toBe(resultado.id);
	});
});

describe('sesion store - duración sin interrupciones', () => {
	it('varios huecos cortos que suman más de diez minutos no se descuentan', async () => {
		comenzar(plan3Ejercicios(), 'FULL_BODY' as TipoSesion, AHORA);
		completarSerie(8, null, AHORA + 6 * 60_000);
		completarSerie(8, null, AHORA + 12 * 60_000);
		completarSerie(8, null, AHORA + 18 * 60_000);

		const cerrada = await cerrar(AHORA + 24 * 60_000);
		expect(cerrada.duracion_minutos).toBe(24);
	});

	it('un hueco de una hora en medio no cuenta y las series posteriores sí', async () => {
		comenzar(plan3Ejercicios(), 'FULL_BODY' as TipoSesion, AHORA);
		completarSerie(8, null, AHORA + 5 * 60_000);
		completarSerie(8, null, AHORA + 65 * 60_000);
		completarSerie(8, null, AHORA + 70 * 60_000);

		const cerrada = await cerrar(AHORA + 75 * 60_000);
		expect(cerrada.duracion_minutos).toBe(15);
	});
});

// F-03.2 registro por excepción: en el caso común (fuera de la sesión de
// chequeo, o series previas a la última de cada ejercicio dentro de ella)
// la serie se cierra con reps_reales = reps_objetivo y rir_declarado = null
// sin pedir confirmación. La acción "Registrar otra cantidad" en el
// descanso permite corregir el valor recién registrado.
describe('sesion store - registro por excepcion (F-03.2)', () => {
	it('caso comun: serie completada registra reps=objetivo y rir=null', () => {
		comenzar(plan3Ejercicios(), 'FULL_BODY' as TipoSesion, AHORA);
		completarSerie(8, null, AHORA);
		const sesion = obtenerSesion()!;
		expect(sesion.ejecutados[0].reps_reales).toEqual([8]);
		expect(sesion.ejecutados[0].rir_declarado).toEqual([null]);
		expect(sesion.ejecutados[0].series_completadas).toBe(1);
		expect(sesion.indice_serie).toBe(1);
	});

	it('caso comun isometrico: la cantidad registrada son los segundos del cronometro', () => {
		comenzar(plan3Ejercicios(), 'FULL_BODY' as TipoSesion, AHORA);
		// Cronometro parado a 42 s: la serie queda con 42 (no reps_objetivo).
		completarSerie(42, null, AHORA);
		const sesion = obtenerSesion()!;
		expect(sesion.ejecutados[0].reps_reales).toEqual([42]);
		expect(sesion.ejecutados[0].rir_declarado).toEqual([null]);
	});

	it('"Registrar otra cantidad" corrige la ultima serie sin afectar a las demas', () => {
		comenzar(plan3Ejercicios(), 'FULL_BODY' as TipoSesion, AHORA);
		// Dos series comunes (caso por excepción).
		completarSerie(8, null, AHORA);
		completarSerie(8, null, AHORA);
		// El usuario hizo 6 en la última; corrige desde el descanso.
		corregirUltimaSerie(6, AHORA);
		const sesion = obtenerSesion()!;
		expect(sesion.ejecutados[0].reps_reales).toEqual([8, 6]);
		expect(sesion.ejecutados[0].rir_declarado).toEqual([null, null]);
		// La corrección no mueve los índices: siguen en la serie que viene.
		expect(sesion.indice_serie).toBe(0);
		expect(sesion.indice_ejercicio).toBe(1);
	});

	it('la correccion de una serie no se propaga a ejercicios siguientes', () => {
		comenzar(plan3Ejercicios(), 'FULL_BODY' as TipoSesion, AHORA);
		completarSerie(8, null, AHORA);
		completarSerie(8, null, AHORA);
		siguienteEjercicio(AHORA);
		completarSerie(8, null, AHORA);
		corregirUltimaSerie(5, AHORA);
		const sesion = obtenerSesion()!;
		expect(sesion.ejecutados[0].reps_reales).toEqual([8, 8]);
		expect(sesion.ejecutados[1].reps_reales).toEqual([5]);
	});

	it('caso chequeo: la serie de esfuerzo guarda el rir y reps_reales (no null)', () => {
		comenzar(plan3Ejercicios(), 'FULL_BODY' as TipoSesion, AHORA);
		// En sesión de chequeo la última serie del ejercicio guarda esfuerzo.
		completarSerie(8, null, AHORA); // primera serie: sin pregunta
		completarSerie(7, 3, AHORA);    // última: con pregunta de esfuerzo
		const sesion = obtenerSesion()!;
		expect(sesion.ejecutados[0].reps_reales).toEqual([8, 7]);
		expect(sesion.ejecutados[0].rir_declarado).toEqual([null, 3]);
	});

	it('corregirUltimaSerie sin sesion lanza "No hay sesion activa"', () => {
		expect(() => corregirUltimaSerie(5, AHORA)).toThrow('No hay sesión activa');
	});
});
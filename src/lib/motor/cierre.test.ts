import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { crearEstadoInicial, cancelarSesionEnCurso, cerrarSesionEnCurso, anotarAvance } from './cierre';
import { aplicarSerieCompletada, pasarSiguienteEjercicio } from './serie';
import { registrarZonasDolor } from './dolor';
import type { EjercicioPlanificado, SesionEnCurso } from './schema';
import { estadoBase } from '../../../tests/fixtures/estado-base';
import { AHORA, diasAntes } from '../../../tests/fixtures/ahora';

function plan(): EjercicioPlanificado[] {
	return [
		{ ejercicio_id: 'ej-a', series: 2, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 90 },
		{ ejercicio_id: 'ej-b', series: 2, reps_objetivo: 8, rir_objetivo: 2, descanso_segundos: 90 },
	];
}

const INICIO = AHORA - 31 * 60_000; // la sesión empezó hace 31 minutos

describe('crearEstadoInicial (ADR-0007)', () => {
	it('arranca en el primer ejercicio, sin ejecutados y sin cancelar', () => {
		const s = crearEstadoInicial(plan(), 'FULL_BODY', AHORA);
		expect(s).toEqual({
			tipo: 'FULL_BODY',
			fecha_inicio: AHORA,
			ultimo_avance: AHORA,
			plan: plan(),
			indice_ejercicio: 0,
			indice_serie: 0,
			ejecutados: [],
			cancelada_por_dolor: false,
		});
	});
});

describe('anotarAvance (duración sin interrupciones)', () => {
	it('marca el inicio al crear la sesión', () => {
		expect(crearEstadoInicial(plan(), 'FULL_BODY', AHORA).ultimo_avance).toBe(AHORA);
	});

	it('suma el hueco mayor a diez minutos y mueve la marca', () => {
		const s = crearEstadoInicial(plan(), 'FULL_BODY', INICIO);
		const avanzada = anotarAvance(s, INICIO + 11 * 60_000);
		expect(avanzada.ultimo_avance).toBe(INICIO + 11 * 60_000);
		expect(avanzada.ausencia_ms).toBe(11 * 60_000);
	});

	it('un hueco de diez minutos o menos no se descuenta', () => {
		const s = crearEstadoInicial(plan(), 'FULL_BODY', INICIO);
		const avanzada = anotarAvance(s, INICIO + 10 * 60_000);
		expect(avanzada.ausencia_ms).toBe(0);
		expect(avanzada.ultimo_avance).toBe(INICIO + 10 * 60_000);
	});

	it('un respaldo sin marca no descuenta nada', () => {
		const s = crearEstadoInicial(plan(), 'FULL_BODY', INICIO);
		const viejo: SesionEnCurso = { ...s, ultimo_avance: undefined, ausencia_ms: undefined };
		expect(anotarAvance(viejo, INICIO + 12 * 60_000)).toEqual(viejo);
	});

	it('la duración descuenta el tiempo interrumpido y deja fecha_inicio intacta', () => {
		let s = crearEstadoInicial(plan(), 'FULL_BODY', INICIO);
		s = anotarAvance(s, INICIO + 5 * 60_000);
		s = anotarAvance(s, INICIO + 17 * 60_000);
		const { sesion } = cerrarSesionEnCurso(s, [], INICIO + 19 * 60_000);
		expect(sesion.duracion_minutos).toBe(7);
		expect(s.fecha_inicio).toBe(INICIO);
	});

	it('el cierre descuenta el hueco final aunque no hubiera avances posteriores', () => {
		const s = crearEstadoInicial(plan(), 'FULL_BODY', INICIO);
		const { sesion } = cerrarSesionEnCurso(s, [], INICIO + 12 * 60_000);
		expect(sesion.duracion_minutos).toBe(0);
	});

	it('con huecos al azar la duración no es negativa ni mayor que el tiempo transcurrido', () => {
		fc.assert(
			fc.property(
				fc.array(fc.integer({ min: 0, max: 15 * 60_000 }), { maxLength: 8 }),
				(huecos) => {
					let s = crearEstadoInicial(plan(), 'FULL_BODY', INICIO);
					let ahora = INICIO;
					for (const hueco of huecos) {
						ahora += hueco;
						s = anotarAvance(s, ahora);
					}
					const { sesion } = cerrarSesionEnCurso(s, [], ahora);
					const transcurrido = Math.round((ahora - INICIO) / 60_000);
					expect(sesion.duracion_minutos).toBeGreaterThanOrEqual(0);
					expect(sesion.duracion_minutos).toBeLessThanOrEqual(transcurrido);
					if (huecos.every((hueco) => hueco <= 10 * 60_000)) {
						expect(sesion.duracion_minutos).toBe(transcurrido);
					}
				},
			),
			{ numRuns: 100 },
		);
	});
});

describe('cancelarSesionEnCurso', () => {
	it('marca el flag sin tocar lo acumulado', () => {
		const s0 = aplicarSerieCompletada(crearEstadoInicial(plan(), 'FULL_BODY', INICIO), 10, 3, AHORA);
		const s1 = cancelarSesionEnCurso(s0, AHORA);
		expect(s1.cancelada_por_dolor).toBe(true);
		expect(s1.ejecutados).toEqual(s0.ejecutados);
		expect(s0.cancelada_por_dolor).toBe(false);
	});
});

describe('cerrarSesionEnCurso (ALG-10)', () => {
	function sesionCompleta() {
		let s = crearEstadoInicial(plan(), 'FULL_BODY', INICIO);
		s = aplicarSerieCompletada(s, 10, 3, INICIO);
		s = aplicarSerieCompletada(s, 9, 1, INICIO);
		s = aplicarSerieCompletada(s, 8, 3, INICIO);
		s = aplicarSerieCompletada(s, 7, 0, INICIO);
		return { ...s, ultimo_avance: AHORA };
	}

	it('construye la SesionCompletada con id determinista y duracion redondeada', () => {
		const { sesion } = cerrarSesionEnCurso(sesionCompleta(), [], AHORA);
		expect(sesion.id).toBe(`sesion-${AHORA}`);
		expect(sesion.fecha).toBe(AHORA);
		expect(sesion.tipo).toBe('FULL_BODY');
		expect(sesion.duracion_minutos).toBe(31);
		expect(sesion.cancelada_por_dolor).toBe(false);
		expect(sesion.ejercicios).toHaveLength(2);
		expect(sesion.ejercicios[0].reps_reales).toEqual([10, 9]);
		expect(sesion.ejercicios[1].reps_reales).toEqual([8, 7]);
	});

	it('nunca persiste una duracion negativa si el reloj retrocedio', () => {
		let s = crearEstadoInicial(plan(), 'FULL_BODY', INICIO);
		s = aplicarSerieCompletada(s, 10, 3, INICIO);
		// se cierra 10 minutos ANTES del inicio: reloj ajustado hacia atrás
		// o cambio de huso durante el entrenamiento.
		const { sesion } = cerrarSesionEnCurso(s, [], INICIO - 10 * 60_000);
		expect(sesion.duracion_minutos).toBe(0);
	});

	it('actualiza fecha_ultimo_uso del estado previo preservando el resto', () => {
		const previo = estadoBase({
			ejercicio_id: 'ej-a',
			reps_objetivo: 14,
			fecha_ultimo_uso: diasAntes(7),
		});
		const { estados } = cerrarSesionEnCurso(sesionCompleta(), [previo], AHORA);
		const actualizado = estados.find((e) => e.ejercicio_id === 'ej-a');
		// `reintroduccion_sesiones_restantes` se normaliza a null al
		// cerrar (ALG-10): registros previos sin reintroducción deben
		// terminar con el campo presente en null, no undefined.
		expect(actualizado).toEqual({
			...previo,
			fecha_ultimo_uso: AHORA,
			reintroduccion_sesiones_restantes: null,
		});
	});

	it('crea estado nuevo desde lo planificado cuando no habia previo', () => {
		const { estados } = cerrarSesionEnCurso(sesionCompleta(), [], AHORA);
		expect(estados.find((e) => e.ejercicio_id === 'ej-b')).toEqual({
			ejercicio_id: 'ej-b',
			series_objetivo: 2,
			reps_objetivo: 8,
			bloqueado: false,
			razon_bloqueo: null,
			fecha_bloqueo: null,
			fecha_revision: null,
			fecha_ultimo_uso: AHORA,
		});
	});

	it('una cancelacion por dolor cierra con los datos parciales', () => {
		let s = crearEstadoInicial(plan(), 'FULL_BODY', INICIO);
		s = aplicarSerieCompletada(s, 10, 3, INICIO);
		s = cancelarSesionEnCurso(s, AHORA);
		const { sesion, estados } = cerrarSesionEnCurso(s, [], AHORA);
		expect(sesion.cancelada_por_dolor).toBe(true);
		expect(sesion.ejercicios).toHaveLength(1);
		// solo el ejercicio tocado actualiza estado; ej-b nunca se ejecuto
		expect(estados.map((e) => e.ejercicio_id)).toEqual(['ej-a']);
	});

	it('una sesion cancelada sin ejecutar nada cierra vacia', () => {
		const s = cancelarSesionEnCurso(crearEstadoInicial(plan(), 'FULL_BODY', AHORA), AHORA);
		const { sesion, estados } = cerrarSesionEnCurso(s, [], AHORA);
		expect(sesion.ejercicios).toEqual([]);
		expect(estados).toEqual([]);
	});
});

describe('cerrarSesionEnCurso + reintroduccion gradual (ALG-10)', () => {
	it('decrementa restantes 2 -> 1 al ejecutar el ejercicio', () => {
		const previo = estadoBase({ ejercicio_id: 'ej-a', reintroduccion_sesiones_restantes: 2 });
		const s = crearEstadoInicial(plan(), 'FULL_BODY', INICIO);
		const sConSerie = aplicarSerieCompletada(s, 10, 3, INICIO);
		const { estados } = cerrarSesionEnCurso(sConSerie, [previo], AHORA);
		const a = estados.find((e) => e.ejercicio_id === 'ej-a');
		expect(a?.reintroduccion_sesiones_restantes).toBe(1);
	});

	it('decrementa restantes 1 -> 0 y normaliza a null (volumen completo desde la proxima)', () => {
		const previo = estadoBase({ ejercicio_id: 'ej-a', reintroduccion_sesiones_restantes: 1 });
		const s = crearEstadoInicial(plan(), 'FULL_BODY', INICIO);
		const sConSerie = aplicarSerieCompletada(s, 10, 3, INICIO);
		const { estados } = cerrarSesionEnCurso(sConSerie, [previo], AHORA);
		const a = estados.find((e) => e.ejercicio_id === 'ej-a');
		// 0 se persiste como null (no como 0): la generación distingue
		// null/undefined de 0 via `restantes > 0`, pero normalizar evita
		// arrastrar un contador que ya no aplica.
		expect(a?.reintroduccion_sesiones_restantes).toBeNull();
	});

	it('restantes = 0 no decrementa (queda 0 normalizado a null en el estado persistido)', () => {
		const previo = estadoBase({ ejercicio_id: 'ej-a', reintroduccion_sesiones_restantes: 0 });
		const s = crearEstadoInicial(plan(), 'FULL_BODY', INICIO);
		const sConSerie = aplicarSerieCompletada(s, 10, 3, INICIO);
		const { estados } = cerrarSesionEnCurso(sConSerie, [previo], AHORA);
		expect(estados.find((e) => e.ejercicio_id === 'ej-a')?.reintroduccion_sesiones_restantes).toBeNull();
	});

	it('restantes = null/undefined -> sigue null (sin reintroduccion activa)', () => {
		const conNull = estadoBase({ ejercicio_id: 'ej-a', reintroduccion_sesiones_restantes: null });
		const s = crearEstadoInicial(plan(), 'FULL_BODY', INICIO);
		const sConSerie = aplicarSerieCompletada(s, 10, 3, INICIO);
		const { estados } = cerrarSesionEnCurso(sConSerie, [conNull], AHORA);
		expect(estados.find((e) => e.ejercicio_id === 'ej-a')?.reintroduccion_sesiones_restantes).toBeNull();

		// sin el campo: registros previos a esta versión del schema.
		// El ?? null los normaliza a null al persistir, así que se
		// garantiza que el campo siempre esté presente en lo que devuelve
		// el motor (los consumidores pueden confiar en el contrato).
		const sinCampo = estadoBase({ ejercicio_id: 'ej-a' });
		const sConSerie2 = aplicarSerieCompletada(s, 10, 3, INICIO);
		const { estados: estados2 } = cerrarSesionEnCurso(sConSerie2, [sinCampo], AHORA);
		expect(estados2.find((e) => e.ejercicio_id === 'ej-a')?.reintroduccion_sesiones_restantes).toBeNull();
	});

	it('decremento aplica ejercicio por ejercicio, no globalmente', () => {
		// ej-a con restantes=1, ej-b sin reintroducción. Tras el cierre:
		// ej-a normalizado a null, ej-b también queda null (la rama "ya
		// estaba en null/undefined" se mantiene en null).
		const previoA = estadoBase({ ejercicio_id: 'ej-a', reintroduccion_sesiones_restantes: 1 });
		const previoB = estadoBase({ ejercicio_id: 'ej-b', reintroduccion_sesiones_restantes: null });
		const s = crearEstadoInicial(plan(), 'FULL_BODY', INICIO);
		const s1 = aplicarSerieCompletada(s, 10, 3, INICIO);
		const s2 = pasarSiguienteEjercicio(s1, INICIO);
		const s3 = aplicarSerieCompletada(s2, 8, 3, INICIO);
		const { estados } = cerrarSesionEnCurso(s3, [previoA, previoB], AHORA);
		expect(estados.find((e) => e.ejercicio_id === 'ej-a')?.reintroduccion_sesiones_restantes).toBeNull();
		expect(estados.find((e) => e.ejercicio_id === 'ej-b')?.reintroduccion_sesiones_restantes).toBeNull();
	});

	it('primer uso (sin estado previo) no setea reintroduccion', () => {
		const s = crearEstadoInicial(plan(), 'FULL_BODY', INICIO);
		const sConSerie = aplicarSerieCompletada(s, 10, 3, INICIO);
		const { estados } = cerrarSesionEnCurso(sConSerie, [], AHORA);
		const a = estados.find((e) => e.ejercicio_id === 'ej-a');
		// primer uso -> no aplica reintroducción (no viene de un bloqueo)
		expect(a?.reintroduccion_sesiones_restantes).toBeUndefined();
	});
});

describe('cerrarSesionEnCurso + dolor sin series', () => {
	// Dolor reportado antes de la primera serie deja un ejecutado con
	// series_completadas: 0 (dolor.ts, registrarZonasDolor). Ese ejecutado
	// no entrenó nada: el cierre no debe escribir estado para el.
	function sesionConDolorSinSeries(plan: EjercicioPlanificado[]) {
		return registrarZonasDolor(crearEstadoInicial(plan, 'FULL_BODY', INICIO), ['hombros']);
	}

	it('con reintroduccion en curso: no la descuenta ni toca la fecha', () => {
		const previo = estadoBase({
			ejercicio_id: 'ej-a',
			fecha_ultimo_uso: diasAntes(30),
			reintroduccion_sesiones_restantes: 2,
		});
		const s = sesionConDolorSinSeries(plan());
		const { estados } = cerrarSesionEnCurso(s, [previo], AHORA);
		expect(estados.find((e) => e.ejercicio_id === 'ej-a')).toBeUndefined();
	});

	it('con estado previo sin reintroduccion: no le pone fecha_ultimo_uso de hoy', () => {
		const previo = estadoBase({ ejercicio_id: 'ej-a', fecha_ultimo_uso: diasAntes(30) });
		const s = sesionConDolorSinSeries(plan());
		const { estados } = cerrarSesionEnCurso(s, [previo], AHORA);
		expect(estados.find((e) => e.ejercicio_id === 'ej-a')).toBeUndefined();
	});

	it('sin estado previo: no crea un estado de primer uso', () => {
		const s = sesionConDolorSinSeries(plan());
		const { estados } = cerrarSesionEnCurso(s, [], AHORA);
		expect(estados.find((e) => e.ejercicio_id === 'ej-a')).toBeUndefined();
	});

	it('un ejercicio con series si actualiza estado aunque otro del plan no tenga ninguna', () => {
		const previoA = estadoBase({ ejercicio_id: 'ej-a', fecha_ultimo_uso: diasAntes(30) });
		let s = sesionConDolorSinSeries(plan());
		s = aplicarSerieCompletada(pasarSiguienteEjercicio(s, INICIO), 8, 2, INICIO);
		const { estados } = cerrarSesionEnCurso(s, [previoA], AHORA);
		expect(estados.find((e) => e.ejercicio_id === 'ej-a')).toBeUndefined();
		expect(estados.find((e) => e.ejercicio_id === 'ej-b')?.fecha_ultimo_uso).toBe(AHORA);
	});

	// Contrapeso de las dos pruebas de arriba: no actualizar el estado no
	// es lo mismo que borrar el registro. El ejecutado de cero series tiene
	// que seguir en la sesión persistida, con las zonas de dolor intactas;
	// si no, el dato clínico se pierde y el motor no puede bloquear.
	it('el ejecutado de cero series sigue en sesion.ejercicios con sus zonas de dolor', () => {
		const s = sesionConDolorSinSeries(plan());
		const { sesion } = cerrarSesionEnCurso(s, [], AHORA);
		expect(sesion.ejercicios).toHaveLength(1);
		const ejecutado = sesion.ejercicios[0];
		expect(ejecutado.ejercicio_id).toBe('ej-a');
		expect(ejecutado.series_completadas).toBe(0);
		expect(ejecutado.zonas_dolor_reportadas).toEqual(['hombros']);
	});
});

describe('trazabilidad en el cierre', () => {
	const decisiones = [
		{ regla: 'R-DIV-01' as const },
		{ regla: 'R-ELE-09' as const, patron: 'CORE' as const },
	];

	it('crearEstadoInicial guarda las decisiones recibidas', () => {
		const s = crearEstadoInicial(plan(), 'FULL_BODY', AHORA, decisiones);
		expect(s.decisiones).toEqual(decisiones);
		expect(crearEstadoInicial(plan(), 'FULL_BODY', AHORA)).not.toHaveProperty('decisiones');
	});

	it('cerrarSesionEnCurso pasa las decisiones a la sesion completada', () => {
		const s = crearEstadoInicial(plan(), 'FULL_BODY', INICIO, decisiones);
		const { sesion } = cerrarSesionEnCurso(s, [], AHORA);
		expect(sesion.decisiones).toEqual(decisiones);
	});

	it('una sesion sin decisiones no inventa el campo al cerrar', () => {
		const s = crearEstadoInicial(plan(), 'FULL_BODY', INICIO);
		const { sesion } = cerrarSesionEnCurso(s, [], AHORA);
		expect(sesion).not.toHaveProperty('decisiones');
	});
});

describe('cierre de una sesión reducida por pausa', () => {
	it('crearEstadoInicial guarda la vuelta y el estado sin previo toma la cantidad completa', () => {
		const s = crearEstadoInicial(plan(), 'FULL_BODY', INICIO, undefined, {
			porcentaje: 50, cantidades: { 'ej-a': 10 },
		});
		expect(s.vuelta).toEqual({ porcentaje: 50, cantidades: { 'ej-a': 10 } });
		const reducida: EjercicioPlanificado[] = [
			{ ...plan()[0], reps_objetivo: 5, motivos: ['R-CAN-08'] },
		];
		const enCurso = crearEstadoInicial(reducida, 'FULL_BODY', INICIO, undefined, {
			porcentaje: 50, cantidades: { 'ej-a': 10 },
		});
		const ejecutada = aplicarSerieCompletada(
			aplicarSerieCompletada(enCurso, 5, null, AHORA), 5, null, AHORA,
		);
		const { estados } = cerrarSesionEnCurso(ejecutada, [], AHORA);
		expect(estados[0].reps_objetivo).toBe(10);
	});
});

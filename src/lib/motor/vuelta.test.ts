// @vitest-environment jsdom
// Vuelta tras una pausa larga: cuándo reduce, cuánto reduce y cómo se
// encadena con dolor, cierre, sustitución y sugerencias.

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fc from 'fast-check';
import { aplicarVuelta, vueltaTrasPausa } from './vuelta';
import { obtenerVistaPrevia } from './vista-previa';
import { cerrarSesionEnCurso, crearEstadoInicial } from './cierre';
import { aplicarSustitucion, buscarSustituto, type PerfilParaSustituto } from './dolor';
import { evaluarSugerenciasDeCierre } from './progresion-sugerida';
import { rules } from './reglas';
import { M } from '$lib/mensajes/ui';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { CatalogoSchema } from '$lib/catalogo/schema';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import { aplicarSerieCompletada } from './serie';
import { estadoBase } from '../../../tests/fixtures/estado-base';
import { ejercicioBase } from '../../../tests/fixtures/ejercicio-base';
import { perfilBase } from '../../../tests/fixtures/perfil-base';
import { sesionBase } from '../../../tests/fixtures/sesion-base';
import { AHORA, diasAntes } from '../../../tests/fixtures/ahora';
import type {
	Ejercicio,
	EjercicioEjecutado,
	EjercicioPlanificado,
	SesionCompletada,
} from './schema';

const PAUSA_DIAS = rules.vuelta['RULE-VUELTA-PAUSA-DIAS'];
const SEMANA_1 = rules.vuelta['RULE-VUELTA-PORCENTAJE-SEMANA-1'];
const SEMANA_2 = rules.vuelta['RULE-VUELTA-PORCENTAJE-SEMANA-2'];

function dia(diasDesdeAhora: number, hora = 12): number {
	return new Date(2026, 5, 10 + diasDesdeAhora, hora, 0).getTime();
}

function sesionEn(fecha: number, id = `sesion-${fecha}`): SesionCompletada {
	return sesionBase({ id, fecha });
}

describe('vueltaTrasPausa', () => {
	it('13 días no reduce y 14 sí, contados por calendario local', () => {
		const ultima = dia(0, 23);
		expect(vueltaTrasPausa([sesionEn(ultima)], dia(13, 8))).toBeNull();
		expect(vueltaTrasPausa([sesionEn(ultima)], dia(14, 8))).toEqual({
			porcentaje: SEMANA_1,
			dias: 14,
			semana: 1,
			ultimaAntes: ultima,
		});
	});

	it('una pausa que cruza un cambio de hora da la misma cuenta de días', () => {
		const zonaOriginal = process.env.TZ;
		process.env.TZ = 'America/New_York';
		try {
			const ultima = new Date(2026, 2, 7, 12, 0).getTime();
			expect(vueltaTrasPausa([sesionEn(ultima)], new Date(2026, 2, 20, 12, 0).getTime())).toBeNull();
			expect(vueltaTrasPausa([sesionEn(ultima)], new Date(2026, 2, 21, 12, 0).getTime())).toEqual({
				porcentaje: SEMANA_1,
				dias: 14,
				semana: 1,
				ultimaAntes: ultima,
			});
			const volvio = new Date(2026, 2, 21, 12, 0).getTime();
			expect(vueltaTrasPausa([sesionEn(ultima), sesionEn(volvio)], new Date(2026, 2, 22, 12, 0).getTime())).toEqual({
				porcentaje: SEMANA_1,
				dias: 14,
				semana: 1,
				ultimaAntes: ultima,
			});
		} finally {
			if (zonaOriginal === undefined) delete process.env.TZ;
			else process.env.TZ = zonaOriginal;
		}
	});

	it('los primeros siete días van con la mitad, los siete siguientes con el 70 % y después completa', () => {
		const antes = dia(-20);
		const volvio = dia(-6);
		const historial = [sesionEn(volvio, 'b'), sesionEn(antes, 'a')];
		for (const [desdeVuelta, semana, porcentaje] of [
			[0, 1, SEMANA_1],
			[6, 1, SEMANA_1],
			[7, 2, SEMANA_2],
			[13, 2, SEMANA_2],
		] as const) {
			expect(vueltaTrasPausa(historial, dia(desdeVuelta - 6))).toEqual({
				porcentaje,
				dias: 14,
				semana,
				ultimaAntes: antes,
			});
		}
		const conSesionesTrasVolver = [
			...historial,
			sesionEn(dia(4), 'c'),
		];
		expect(vueltaTrasPausa(conSesionesTrasVolver, dia(8))).toBeNull();
	});

	it('una sesión cancelada por dolor no cuenta como vuelta', () => {
		const completa = dia(-20);
		const cancelada = sesionBase({ id: 'dolor', fecha: dia(-5), cancelada_por_dolor: true });
		expect(vueltaTrasPausa([cancelada, sesionEn(completa)], AHORA)).toEqual({
			porcentaje: SEMANA_1,
			dias: 20,
			semana: 1,
			ultimaAntes: completa,
		});
		expect(vueltaTrasPausa([cancelada], AHORA)).toBeNull();
	});

	it('con dos pausas en el historial manda la más reciente, sin importar el orden', () => {
		const a = dia(-60);
		const b = dia(-46);
		const c = dia(-20);
		const d = dia(-6);
		const historial = [sesionEn(b, 'b'), sesionEn(d, 'd'), sesionEn(a, 'a'), sesionEn(c, 'c')];
		expect(vueltaTrasPausa(historial, AHORA)).toEqual({
			porcentaje: SEMANA_1,
			dias: 14,
			semana: 1,
			ultimaAntes: c,
		});
	});
});

describe('aplicarVuelta', () => {
	it('reduce cada cantidad, agrega R-CAN-08 y guarda las completas por id', () => {
		const plan: EjercicioPlanificado[] = [
			{ ejercicio_id: 'a', series: 3, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 90, motivos: ['R-CAN-01'] },
			{ ejercicio_id: 'b', series: 2, reps_objetivo: 3, rir_objetivo: 2, descanso_segundos: 90, motivos: ['R-CAN-01'] },
		];
		const { plan: reducido, cantidades } = aplicarVuelta(plan, 50);
		expect(reducido.map((p) => p.reps_objetivo)).toEqual([5, 1]);
		expect(reducido[0].motivos).toEqual(['R-CAN-01', 'R-CAN-08']);
		expect(cantidades).toEqual({ a: 10, b: 3 });
		expect(plan[0].reps_objetivo).toBe(10);
	});

	it('un ejercicio ya reducido por dolor no se reduce otra vez', () => {
		const plan: EjercicioPlanificado[] = [
			{ ejercicio_id: 'dolor', series: 3, reps_objetivo: 5, rir_objetivo: 2, descanso_segundos: 90, motivos: ['R-CAN-05'] },
			{ ejercicio_id: 'normal', series: 3, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 90, motivos: ['R-CAN-01'] },
		];
		const { plan: reducido, cantidades } = aplicarVuelta(plan, 50);
		expect(reducido[0].reps_objetivo).toBe(5);
		expect(reducido[0].motivos).toEqual(['R-CAN-05']);
		expect(reducido[1].reps_objetivo).toBe(5);
		expect(reducido[1].motivos).toContain('R-CAN-08');
		expect(cantidades).toEqual({ dolor: 5, normal: 10 });
	});

	it('propiedad: toda cantidad queda entre 1 y la completa, y solo cambian motivos', () => {
		const arbPlan = fc.array(
			fc.record({
				reps: fc.integer({ min: 1, max: 100 }),
				conDolor: fc.boolean(),
			}),
			{ minLength: 1, maxLength: 8 },
		);
		fc.assert(
			fc.property(arbPlan, fc.integer({ min: 1, max: 100 }), (entradas, porcentaje) => {
				const plan: EjercicioPlanificado[] = entradas.map((e, i) => ({
					ejercicio_id: `ej-${i}`,
					series: 3,
					reps_objetivo: e.reps,
					rir_objetivo: 2,
					descanso_segundos: 90,
					bloque: i,
					transicion_segundos: 30,
					motivos: e.conDolor ? ['R-CAN-05'] : ['R-CAN-01'],
				}));
				const { plan: reducido, cantidades } = aplicarVuelta(plan, porcentaje);
				expect(reducido).toHaveLength(plan.length);
				for (const [i, original] of plan.entries()) {
					const entry = reducido[i];
					const esperado = original.motivos!.includes('R-CAN-05')
						? original.reps_objetivo
						: Math.max(1, Math.floor((original.reps_objetivo * porcentaje) / 100));
					expect(entry.reps_objetivo).toBe(esperado);
					expect(entry.reps_objetivo).toBeLessThanOrEqual(original.reps_objetivo);
					expect(entry.reps_objetivo).toBeGreaterThanOrEqual(1);
					expect(cantidades[original.ejercicio_id]).toBe(original.reps_objetivo);
					const resto = (p: EjercicioPlanificado) => {
						const { motivos, reps_objetivo, ...campos } = p;
						void motivos;
						void reps_objetivo;
						return campos;
					};
					expect(resto(entry)).toEqual(resto(original));
				}
			}),
			{ seed: 4242, numRuns: 200 },
		);
	});
});

describe('P1 y P10: el plan de la vuelta conserva estructura y reduce la duración', () => {
	beforeAll(() => establecerCatalogo(CatalogoSchema.parse(catalogoRaw).ejercicios));
	afterAll(() => establecerCatalogo([]));

	it('perfil intermedio, 20, 30 y 45 minutos: ids, series y bloques iguales y cantidades a la mitad', () => {
		const catalogo = CatalogoSchema.parse(catalogoRaw).ejercicios;
		for (const minutos of [20, 30, 45]) {
			const perfil = perfilBase({ nivel_experiencia: 'intermedio', duracion_sesion_min: minutos });
			const ultima = sesionBase({ fecha: diasAntes(PAUSA_DIAS + 6) });
			const sinPausa = obtenerVistaPrevia(perfil, [], ultima, catalogo);
			const conPausa = obtenerVistaPrevia(perfil, [], ultima, catalogo, undefined, { porcentaje: SEMANA_1 });
			expect(conPausa.vuelta?.porcentaje).toBe(SEMANA_1);
			expect(conPausa.plan.map((p) => [p.ejercicio_id, p.series, p.bloque, p.transicion_segundos]))
				.toEqual(sinPausa.plan.map((p) => [p.ejercicio_id, p.series, p.bloque, p.transicion_segundos]));
			for (const [i, slot] of conPausa.plan.entries()) {
				expect(slot.reps_objetivo).toBe(
					Math.max(1, Math.floor((sinPausa.plan[i].reps_objetivo * SEMANA_1) / 100)),
				);
				expect(slot.motivos).toContain('R-CAN-08');
				expect(conPausa.vuelta?.cantidades[slot.ejercicio_id]).toBe(sinPausa.plan[i].reps_objetivo);
			}
			expect(conPausa.duracionEstimadaSeg).toBeLessThan(sinPausa.duracionEstimadaSeg);
		}
	});
});

describe('P4: reemplazo por dolor dentro de una sesión reducida', () => {
	const perfil: PerfilParaSustituto = {
		evaluacion_por_patron: {
			PUSH: 'principiante', PULL: 'principiante', LEGS: 'principiante', CORE: 'principiante',
		},
		zonas_dolor_preexistente: [],
		tiene_anclaje: true,
	};

	it('el sustituto entra reducido en la misma proporción y anota la completa', () => {
		const actual = ejercicioBase({
			id: 'ej-a', sustituciones: { hombros: 'ej-b' }, zonas_involucradas: ['hombros'], reps_iniciales: 10,
		});
		const sustitutoCatalogo = ejercicioBase({ id: 'ej-b', zonas_involucradas: ['lumbar'], reps_iniciales: 12 });
		const catalogo = [actual, sustitutoCatalogo];
		const sustituto = buscarSustituto(actual, ['hombros'], catalogo, [], perfil)!;
		const sesion = crearEstadoInicial(
			[{ ejercicio_id: 'ej-a', series: 3, reps_objetivo: 5, rir_objetivo: 2, descanso_segundos: 90, motivos: ['R-CAN-08'] }],
			'FULL_BODY',
			AHORA,
			undefined,
			{ porcentaje: 50, cantidades: { 'ej-a': 10 } },
		);
		const tras = aplicarSustitucion(sesion, sustituto, [], 'hipertrofia', AHORA);
		expect(tras.plan[0].ejercicio_id).toBe('ej-b');
		expect(tras.plan[0].reps_objetivo).toBe(6);
		expect(tras.plan[0].motivos).toContain('R-CAN-08');
		expect(tras.vuelta?.cantidades['ej-b']).toBe(12);
	});

	it('un sustituto ya reducido por dolor no se reduce por la pausa', () => {
		const actual = ejercicioBase({
			id: 'ej-a', sustituciones: { hombros: 'ej-b' }, zonas_involucradas: ['hombros'],
		});
		const sustitutoCatalogo = ejercicioBase({ id: 'ej-b', zonas_involucradas: ['lumbar'] });
		const sustituto = buscarSustituto(actual, ['hombros'], [actual, sustitutoCatalogo], [], perfil)!;
		const estado = estadoBase({
			ejercicio_id: 'ej-b', reps_objetivo: 10, reintroduccion_sesiones_restantes: 2,
		});
		const sesion = crearEstadoInicial(
			[{ ejercicio_id: 'ej-a', series: 3, reps_objetivo: 5, rir_objetivo: 2, descanso_segundos: 90 }],
			'FULL_BODY',
			AHORA,
			undefined,
			{ porcentaje: 50, cantidades: {} },
		);
		const tras = aplicarSustitucion(sesion, sustituto, [estado], 'hipertrofia', AHORA);
		expect(tras.plan[0].reps_objetivo).toBe(5);
		expect(tras.plan[0].motivos).toContain('R-CAN-05');
		expect(tras.plan[0].motivos).not.toContain('R-CAN-08');
	});
});

describe('P5 y P6: cierre de una sesión reducida', () => {
	it('cadena entera: sin estado previo guarda la completa y la sesión siguiente la planifica', () => {
		const catalogo: Ejercicio[] = [ejercicioBase({ id: 'ej-uno', reps_iniciales: 12 })];
		const perfil = perfilBase();
		const sinVuelta = obtenerVistaPrevia(perfil, [], null, catalogo);
		const completa = sinVuelta.plan[0].reps_objetivo;
		const vista = obtenerVistaPrevia(perfil, [], null, catalogo, undefined, { porcentaje: 50 });
		const reducida = vista.plan[0].reps_objetivo;
		expect(reducida).toBe(Math.max(1, Math.floor((completa * 50) / 100)));

		let sesion = crearEstadoInicial(vista.plan, vista.tipo, AHORA, vista.decisiones, vista.vuelta);
		sesion = aplicarSerieCompletada(sesion, reducida, null, AHORA);
		const { sesion: completada, estados } = cerrarSesionEnCurso(sesion, [], AHORA);
		expect(completada.ejercicios[0].reps_planificadas).toBe(reducida);
		expect(estados).toHaveLength(1);
		expect(estados[0].reps_objetivo).toBe(completa);

		const siguiente = obtenerVistaPrevia(perfil, estados, completada, catalogo);
		expect(siguiente.plan[0].reps_objetivo).toBe(completa);
	});

	it('una sesión guardada sin vuelta se reanuda y se cierra igual', () => {
		const plan: EjercicioPlanificado[] = [
			{ ejercicio_id: 'ej-uno', series: 1, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
		];
		const sesion = crearEstadoInicial(plan, 'FULL_BODY', AHORA);
		const ejecutada = aplicarSerieCompletada(sesion, 10, 3, AHORA);
		const { estados } = cerrarSesionEnCurso(ejecutada, [], AHORA);
		expect(estados[0].reps_objetivo).toBe(10);
	});

	it('dos revisiones fáciles previas y una sesión reducida que se cierra: ninguna sugerencia', () => {
		const facil = ejercicioBase({
			id: 'ej-facil', patron: 'PUSH_H', progresion_id: 'ej-dificil', regresion_id: 'ej-base',
		});
		const catalogo = [facil, ejercicioBase({ id: 'ej-dificil', patron: 'PUSH_H' }), ejercicioBase({ id: 'ej-base', patron: 'PUSH_H' })];
		const facilEjecutado = (): EjercicioEjecutado => ({
			ejercicio_id: 'ej-facil',
			series_planificadas: 3,
			series_completadas: 1,
			reps_planificadas: 10,
			reps_reales: [12],
			rir_declarado: [4],
			zonas_dolor_reportadas: [],
		});
		const historial = [
			sesionBase({ id: 'rev-1', fecha: dia(-21), ejercicios: [facilEjecutado()] }),
			sesionBase({ id: 'rev-2', fecha: dia(-14), ejercicios: [facilEjecutado()] }),
		];
		const resultado = sesionBase({
			id: 'vuelta-reducida',
			fecha: AHORA,
			ejercicios: [{
				ejercicio_id: 'ej-facil',
				series_planificadas: 3,
				series_completadas: 3,
				reps_planificadas: 5,
				reps_reales: [4, 4, 4],
				rir_declarado: [null, null, 3],
				zonas_dolor_reportadas: [],
				motivos: ['R-CAN-08'],
			}],
		});
		expect(evaluarSugerenciasDeCierre(historial, resultado, catalogo, 2, [], 'hipertrofia')).toEqual([]);
	});
});

describe('P9: objetivo sin margen cuando la cantidad está reducida', () => {
	it('margen null dice solo la cantidad, en lo visible y en lo leído', () => {
		expect(M.sesion.objetivoPartes(6, 'repeticiones', null)).toEqual({
			rotulo: 'Objetivo:',
			valor: '6 repeticiones.',
			resto: '',
		});
		expect(M.sesion.objetivo(6, 'repeticiones', null)).toBe('Objetivo: 6 repeticiones.');
		expect(M.sesion.objetivo(6, 'repeticiones', null)).not.toContain('más');
	});
});

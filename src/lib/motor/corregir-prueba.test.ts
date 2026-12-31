import { describe, it, expect } from 'vitest';
import { corregirPrueba } from './corregir-prueba';
import { perfilBase } from '../../../tests/fixtures/perfil-base';
import { AHORA, DIA_MS } from '../../../tests/fixtures/ahora';
import { CatalogoSchema } from '$lib/catalogo/schema';
import catalogoRaw from '../../../static/data/catalogo.json' with { type: 'json' };
import { cadenaDe, idBaseDe } from './variante-actual';
import { nivelDePrueba, PATRONES_POR_GRUPO, type GrupoEvaluable } from './evaluacion';
import type { Ejercicio, Objetivo, Perfil } from './schema';

const catalogo = CatalogoSchema.parse(catalogoRaw).ejercicios;
const PUSH = 'ej-001-push-h-flexion-pared';
const PULL = 'ej-021-pull-h-remo-rodillas';
const LEGS = 'ej-041-squat-sentadilla-silla';
const CORE = 'ej-071-core-plancha-rodillas';

const VARIANTES = {
	[PUSH]: 'ej-004-push-h-flexion-estandar',
	[PULL]: 'ej-022-pull-h-remo-pies-elevados',
	[LEGS]: 'ej-043-squat-sentadilla-salto',
	[CORE]: 'ej-072-core-hollow-hold',
};

function perfilCon(overrides: Partial<Perfil> = {}): Perfil {
	return perfilBase({
		resultados_prueba: { PUSH: 5, PULL: 4, LEGS: 20, CORE: 30 },
		evaluacion_por_patron: {
			PUSH: 'principiante',
			PULL: 'intermedio',
			LEGS: 'intermedio',
			CORE: 'intermedio',
		},
		variantes_actuales: { ...VARIANTES },
		...overrides,
	});
}

describe('corregirPrueba', () => {
	it('mismo número devuelve null', () => {
		const perfil = perfilCon();
		expect(corregirPrueba(perfil, 'PUSH', 5, catalogo, AHORA)).toBeNull();

		const sinNumero = perfilBase({ grupos_desde_base: ['PUSH'] });
		expect(corregirPrueba(sinNumero, 'PUSH', 0, catalogo, AHORA)).toBeNull();
	});

	it('mejora con variante actual más exigente que la propuesta: se conserva', () => {
		const perfil = perfilCon({
			objetivo: 'resistencia',
			resultados_prueba: { PUSH: 0, PULL: 4, LEGS: 20, CORE: 30 },
			evaluacion_por_patron: {
				PUSH: 'principiante', PULL: 'intermedio', LEGS: 'intermedio', CORE: 'intermedio',
			},
			variantes_actuales: { ...VARIANTES, [PUSH]: 'ej-004-push-h-flexion-estandar' },
			grupos_desde_base: ['PUSH'],
		});
		const parche = corregirPrueba(perfil, 'PUSH', 12, catalogo, AHORA);
		expect(parche?.variantes_actuales?.[PUSH]).toBe('ej-004-push-h-flexion-estandar');
		expect(parche?.evaluacion_por_patron?.PUSH).toBe('intermedio');
	});

	it('mejora con variante actual más fácil que la propuesta: sube', () => {
		const perfil = perfilCon({
			objetivo: 'resistencia',
			resultados_prueba: { PUSH: 5, PULL: 4, LEGS: 20, CORE: 30 },
			variantes_actuales: { ...VARIANTES, [PUSH]: 'ej-001-push-h-flexion-pared' },
		});
		const parche = corregirPrueba(perfil, 'PUSH', 12, catalogo, AHORA);
		expect(parche?.variantes_actuales?.[PUSH]).toBe('ej-003-push-h-flexion-rodillas');
	});

	it('empeora: baja según la propuesta', () => {
		const perfil = perfilCon({
			objetivo: 'fuerza',
			resultados_prueba: { PUSH: 20, PULL: 4, LEGS: 20, CORE: 30 },
			evaluacion_por_patron: {
				PUSH: 'avanzado', PULL: 'intermedio', LEGS: 'intermedio', CORE: 'intermedio',
			},
			variantes_actuales: { ...VARIANTES, [PUSH]: 'ej-004-push-h-flexion-estandar' },
		});
		const parche = corregirPrueba(perfil, 'PUSH', 5, catalogo, AHORA);
		expect(parche?.variantes_actuales?.[PUSH]).toBe('ej-003-push-h-flexion-rodillas');
		expect(parche?.evaluacion_por_patron?.PUSH).toBe('principiante');
	});

	it('empeora con variante actual más fácil que la propuesta: se conserva', () => {
		const perfil = perfilCon({
			objetivo: 'fuerza',
			resultados_prueba: { PUSH: 20, PULL: 4, LEGS: 20, CORE: 30 },
			evaluacion_por_patron: {
				PUSH: 'avanzado', PULL: 'intermedio', LEGS: 'intermedio', CORE: 'intermedio',
			},
			variantes_actuales: { ...VARIANTES, [PUSH]: 'ej-001-push-h-flexion-pared' },
		});
		const parche = corregirPrueba(perfil, 'PUSH', 5, catalogo, AHORA);
		expect(parche?.variantes_actuales?.[PUSH]).toBe('ej-001-push-h-flexion-pared');
	});

	it('perfil sin números y mismo nivel no cambia la variante', () => {
		const perfil = perfilBase({
			objetivo: 'resistencia',
			evaluacion_por_patron: {
				PUSH: 'intermedio', PULL: 'principiante', LEGS: 'principiante', CORE: 'principiante',
			},
			variantes_actuales: { ...VARIANTES, [PUSH]: 'ej-002-push-h-flexion-inclinada' },
		});
		const parche = corregirPrueba(perfil, 'PUSH', 12, catalogo, AHORA);
		expect(parche).not.toBeNull();
		expect(parche?.variantes_actuales?.[PUSH]).toBe('ej-002-push-h-flexion-inclinada');
		expect(parche?.resultados_prueba).toEqual({ PUSH: 12 });
	});

	it('una cadena del grupo sin variante guardada toma la propuesta', () => {
		const perfil = perfilCon({
			variantes_actuales: { [PUSH]: 'ej-001-push-h-flexion-pared' },
		});
		const parche = corregirPrueba(perfil, 'PUSH', 12, catalogo, AHORA);
		expect(parche?.variantes_actuales?.['ej-010-push-v-pike-inclinado']).toBe(
			'ej-011-push-v-pike-estandar',
		);
	});

	it('de 0 a más quita el grupo de grupos_desde_base y de más a 0 lo suma', () => {
		const desdeCero = perfilBase({ grupos_desde_base: ['PUSH'] });
		const sube = corregirPrueba(desdeCero, 'PUSH', 6, catalogo, AHORA);
		expect(sube?.grupos_desde_base).toEqual([]);

		const conNumero = perfilCon({ grupos_desde_base: [] });
		const baja = corregirPrueba(conNumero, 'PUSH', 0, catalogo, AHORA);
		expect(baja?.grupos_desde_base).toEqual(['PUSH']);
		expect(baja?.evaluacion_por_patron?.PUSH).toBe('principiante');
	});

	it('solo cambia lo del grupo: otros resultados, niveles, variantes y datos del perfil intactos', () => {
		const perfil = perfilCon({ nombre: 'Ada', objetivo: 'hipertrofia' });
		const parche = corregirPrueba(perfil, 'PUSH', 20, catalogo, AHORA);
		expect(parche?.resultados_prueba).toEqual({ PUSH: 20, PULL: 4, LEGS: 20, CORE: 30 });
		expect(parche?.evaluacion_por_patron?.PULL).toBe('intermedio');
		expect(parche?.evaluacion_por_patron?.LEGS).toBe('intermedio');
		expect(parche?.evaluacion_por_patron?.CORE).toBe('intermedio');
		expect(parche?.variantes_actuales?.[PULL]).toBe(VARIANTES[PULL]);
		expect(parche?.variantes_actuales?.[LEGS]).toBe(VARIANTES[LEGS]);
		expect(parche?.variantes_actuales?.[CORE]).toBe(VARIANTES[CORE]);
		expect(parche).not.toHaveProperty('nombre');
		expect(parche).not.toHaveProperty('objetivo');
		expect(parche).not.toHaveProperty('dias_semana');
		expect(parche?.fecha_evaluacion).toBe(AHORA);
		expect(parche?.split).toBe('FULL_BODY');
	});

	it('remo en quien sumó la barra después del registro', () => {
		const perfil = perfilBase({
			tiene_anclaje: true,
			objetivo: 'fuerza',
			resultados_prueba: { PUSH: 12, LEGS: 20, CORE: 30 },
			evaluacion_por_patron: {
				PUSH: 'intermedio', PULL: 'principiante', LEGS: 'intermedio', CORE: 'intermedio',
			},
			variantes_actuales: { ...VARIANTES, [PULL]: 'ej-021-pull-h-remo-rodillas' },
		});
		const parche = corregirPrueba(perfil, 'PULL', 8, catalogo, AHORA);
		expect(parche?.resultados_prueba).toEqual({ PUSH: 12, PULL: 8, LEGS: 20, CORE: 30 });
		expect(parche?.evaluacion_por_patron?.PULL).toBe('intermedio');
		expect(parche?.variantes_actuales?.[PULL]).toBe('ej-022-pull-h-remo-pies-elevados');
		expect(parche?.variantes_actuales?.[PUSH]).toBe(VARIANTES[PUSH]);
	});

	it('recalcula el split cuando cambia el nivel general con 4 días por semana', () => {
		const perfil = perfilCon({
			dias_semana: 4,
			split: 'FULL_BODY',
			nivel_experiencia: 'principiante',
			resultados_prueba: { PUSH: 5, PULL: 3, LEGS: 20, CORE: 25 },
			evaluacion_por_patron: {
				PUSH: 'principiante', PULL: 'principiante', LEGS: 'intermedio', CORE: 'intermedio',
			},
		});
		const parche = corregirPrueba(perfil, 'PUSH', 12, catalogo, AHORA);
		expect(parche?.nivel_experiencia).toBe('intermedio');
		expect(parche?.split).toBe('UPPER_LOWER');
	});

	it('crea el ajuste de desbalance cuando una corrección deja un grupo débil', () => {
		const perfil = perfilCon({
			resultados_prueba: { PUSH: 20, PULL: 12, LEGS: 50, CORE: 70 },
			evaluacion_por_patron: {
				PUSH: 'avanzado', PULL: 'avanzado', LEGS: 'avanzado', CORE: 'avanzado',
			},
			ajuste_desbalance_activo: null,
		});
		const parche = corregirPrueba(perfil, 'CORE', 10, catalogo, AHORA);
		expect(parche?.nivel_experiencia).toBe('avanzado');
		expect(parche?.ajuste_desbalance_activo).toEqual({
			patron: 'CORE',
			porcentaje: 15,
			fecha_inicio: AHORA,
			fecha_revision: AHORA + 4 * 7 * DIA_MS,
		});
	});

	it('quita el ajuste de desbalance cuando la corrección iguala los grupos', () => {
		const perfil = perfilCon({
			resultados_prueba: { PUSH: 20, PULL: 12, LEGS: 50, CORE: 10 },
			evaluacion_por_patron: {
				PUSH: 'avanzado', PULL: 'avanzado', LEGS: 'avanzado', CORE: 'principiante',
			},
			ajuste_desbalance_activo: {
				patron: 'CORE',
				porcentaje: 15,
				fecha_inicio: AHORA - DIA_MS,
				fecha_revision: AHORA + 4 * 7 * DIA_MS - DIA_MS,
			},
		});
		const parche = corregirPrueba(perfil, 'CORE', 70, catalogo, AHORA);
		expect(parche?.ajuste_desbalance_activo).toBeNull();
	});

	it('propiedad: mejorar nunca baja una variante y empeorar nunca la sube', () => {
		const objetivos: Objetivo[] = ['fuerza', 'hipertrofia', 'resistencia'];
		const grupos: GrupoEvaluable[] = ['PUSH', 'PULL', 'LEGS', 'CORE'];
		const valores = [0, 5, 12, 20, 60];
		const actualesPorGrupo: Record<GrupoEvaluable, string[]> = {
			PUSH: ['ej-001-push-h-flexion-pared', 'ej-003-push-h-flexion-rodillas', 'ej-004-push-h-flexion-estandar'],
			PULL: ['ej-021-pull-h-remo-rodillas', 'ej-020-pull-h-remo-suspension', 'ej-022-pull-h-remo-pies-elevados'],
			LEGS: ['ej-041-squat-sentadilla-silla', 'ej-040-squat-sentadilla', 'ej-043-squat-sentadilla-salto'],
			CORE: ['ej-071-core-plancha-rodillas', 'ej-070-core-plancha', 'ej-072-core-hollow-hold'],
		};
		function posicion(cadena: Ejercicio[], id: string): number {
			return cadena.findIndex((e) => e.id === id);
		}
		for (const grupo of grupos) {
			const bases = catalogo.filter(
				(e) => e.regresion_id === null && (PATRONES_POR_GRUPO[grupo] as readonly string[]).includes(e.patron),
			);
			for (const base of bases) {
				const cadena = cadenaDe(base, catalogo);
				for (const objetivo of objetivos) {
					for (const anterior of [undefined, 0, 5, 12, 20]) {
						for (const actual of actualesPorGrupo[grupo]) {
							for (const nuevo of valores) {
								if (anterior === nuevo) continue;
								const resultados: Partial<Record<GrupoEvaluable, number>> = {
									PUSH: 5, PULL: 4, LEGS: 20, CORE: 30,
								};
								if (anterior !== undefined) resultados[grupo] = anterior;
								else delete resultados[grupo];
								const perfil = perfilCon({
									objetivo,
									resultados_prueba: resultados,
									variantes_actuales: { ...VARIANTES, [idBaseDe(base, catalogo)]: actual },
								});
								const parche = corregirPrueba(perfil, grupo, nuevo, catalogo, AHORA);
								const resultante = parche?.variantes_actuales?.[idBaseDe(base, catalogo)] ?? actual;
								const antes = posicion(cadena, actual);
								const despues = posicion(cadena, resultante);
								const mejora = anterior === undefined
									? nivelDePrueba(grupo, nuevo) !== perfil.evaluacion_por_patron[grupo]
										&& ['principiante', 'intermedio', 'avanzado'].indexOf(nivelDePrueba(grupo, nuevo))
											> ['principiante', 'intermedio', 'avanzado'].indexOf(perfil.evaluacion_por_patron[grupo])
									: nuevo > anterior;
								const empeora = anterior === undefined
									? nivelDePrueba(grupo, nuevo) !== perfil.evaluacion_por_patron[grupo]
										&& ['principiante', 'intermedio', 'avanzado'].indexOf(nivelDePrueba(grupo, nuevo))
											< ['principiante', 'intermedio', 'avanzado'].indexOf(perfil.evaluacion_por_patron[grupo])
									: nuevo < anterior;
								if (mejora) {
									expect(despues, `${grupo} ${objetivo} ${anterior}->${nuevo} desde ${actual}`)
										.toBeGreaterThanOrEqual(antes);
								} else if (empeora) {
									expect(despues, `${grupo} ${objetivo} ${anterior}->${nuevo} desde ${actual}`)
										.toBeLessThanOrEqual(antes);
								} else {
									expect(resultante, `${grupo} ${objetivo} sin cambio de nivel mantiene ${actual}`).toBe(actual);
								}
							}
						}
					}
				}
			}
		}
	});
});

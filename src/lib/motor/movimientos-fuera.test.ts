// Qué cuenta como movimiento fuera del plan y cómo se cambia esa lista.
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
	esMovimientoFuera,
	movimientosFueraValidos,
	alDejarFuera,
	alIncluir,
} from './movimientos-fuera';
import { generarSesion } from './generador';
import { buscarSustituto } from './dolor';
import { idBaseDe } from './variante-actual';
import { CatalogoSchema } from '$lib/catalogo/schema';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import { perfilBase } from '../../../tests/fixtures/perfil-base';
import { ZONAS, NIVELES, OBJETIVOS, DIAS_POR_SEMANA, MINUTOS_POR_SESION } from './schema';

const catalogo = CatalogoSchema.parse(catalogoRaw).ejercicios;
const porId = new Map(catalogo.map((e) => [e.id, e]));
const de = (id: string) => porId.get(id)!;

const PUSH_H = 'ej-001-push-h-flexion-pared';
const PULL_H = 'ej-021-pull-h-remo-rodillas';
const ESTANDAR = 'ej-004-push-h-flexion-estandar';
const PLANCHA = 'ej-071-core-plancha-rodillas';
const EXTENSION = 'ej-073-core-extension-cruzada';
const bases = catalogo.filter((e) => e.regresion_id === null).map((e) => e.id);

describe('movimientos fuera del plan', () => {
	it('un movimiento se identifica por el id base y alcanza a todas sus variantes', () => {
		const perfil = perfilBase({ movimientos_fuera: [PUSH_H] });
		const cadena = catalogo.filter((e) => e.id === PUSH_H || e.id === ESTANDAR
			|| e.id === 'ej-003-push-h-flexion-rodillas' || e.id === 'ej-002-push-h-flexion-inclinada');
		for (const variante of cadena) {
			expect(esMovimientoFuera(variante, perfil, catalogo)).toBe(true);
		}
		expect(esMovimientoFuera(de('ej-010-push-v-pike-inclinado'), perfil, catalogo)).toBe(false);
		expect(movimientosFueraValidos(perfil, catalogo)).toEqual([PUSH_H]);
	});

	it('ausente o con ids que no están en el catálogo es lo mismo que vacío', () => {
		const sinCampo = perfilBase();
		delete sinCampo.movimientos_fuera;
		expect(movimientosFueraValidos(sinCampo, catalogo)).toEqual([]);
		expect(esMovimientoFuera(de(ESTANDAR), sinCampo, catalogo)).toBe(false);

		const colgado = perfilBase({ movimientos_fuera: ['ej-no-existe', 'otro-id'] });
		expect(movimientosFueraValidos(colgado, catalogo)).toEqual([]);
		expect(esMovimientoFuera(de(ESTANDAR), colgado, catalogo)).toBe(false);
	});

	it('los dos movimientos de CORE son independientes', () => {
		const perfil = perfilBase({ movimientos_fuera: [PLANCHA] });
		expect(esMovimientoFuera(de('ej-070-core-plancha'), perfil, catalogo)).toBe(true);
		expect(esMovimientoFuera(de('ej-072-core-hollow-hold'), perfil, catalogo)).toBe(true);
		expect(esMovimientoFuera(de(EXTENSION), perfil, catalogo)).toBe(false);
		expect(esMovimientoFuera(de('ej-075-core-plancha-lateral'), perfil, catalogo)).toBe(false);
	});

	it('dejar fuera y volver a incluir devuelve la lista sin duplicados ni ids colgados', () => {
		const conColgado = perfilBase({ movimientos_fuera: ['ej-no-existe', PLANCHA] });
		const fuera = alDejarFuera(conColgado, de(ESTANDAR), catalogo);
		expect(fuera).toEqual([PLANCHA, PUSH_H]);
		expect(alDejarFuera(perfilBase({ movimientos_fuera: fuera }), de(ESTANDAR), catalogo))
			.toEqual(fuera);
		expect(alIncluir(perfilBase({ movimientos_fuera: fuera }), de(ESTANDAR), catalogo))
			.toEqual([PLANCHA]);
		expect(alIncluir(perfilBase({ movimientos_fuera: fuera }), de(PLANCHA), catalogo))
			.toEqual([PUSH_H]);
	});
});

describe('clasificación de los lugares que quedan vacíos en el generador', () => {
	it('el movimiento fuera que vacía su lugar da R-ELE-10 y no entra en las otras dos listas', () => {
		const resultado = generarSesion(
			'FULL_BODY', perfilBase({ movimientos_fuera: [PUSH_H] }), catalogo, [],
		);
		expect(resultado.patrones_elegidos_fuera).toContain('PUSH_H');
		expect(resultado.patrones_sin_pool).not.toContain('PUSH_H');
		expect(resultado.patrones_fuera_del_plan).not.toContain('PUSH_H');
		expect(resultado.decisiones).toContainEqual({ regla: 'R-ELE-10', patron: 'PUSH_H' });
		expect(resultado.decisiones).not.toContainEqual({ regla: 'R-ELE-08', patron: 'PUSH_H' });
		expect(resultado.decisiones).not.toContainEqual({ regla: 'R-ELE-09', patron: 'PUSH_H' });
	});

	it('si el equipo o el dolor ya dejaban el lugar vacío, sigue siendo R-ELE-08 aunque el movimiento esté fuera', () => {
		const sinAnclaje = generarSesion(
			'FULL_BODY', perfilBase({ tiene_anclaje: false, movimientos_fuera: [PULL_H] }), catalogo, [],
		);
		expect(sinAnclaje.patrones_fuera_del_plan).toContain('PULL_H');
		expect(sinAnclaje.patrones_elegidos_fuera).not.toContain('PULL_H');
		expect(sinAnclaje.patrones_sin_pool).not.toContain('PULL_H');
		expect(sinAnclaje.decisiones).toContainEqual({ regla: 'R-ELE-08', patron: 'PULL_H' });
		expect(sinAnclaje.decisiones).not.toContainEqual({ regla: 'R-ELE-10', patron: 'PULL_H' });

		const conDolor = generarSesion(
			'FULL_BODY',
			perfilBase({ zonas_dolor_preexistente: ['muñecas'], movimientos_fuera: [PUSH_H] }),
			catalogo,
			[],
		);
		expect(conDolor.patrones_fuera_del_plan).toContain('PUSH_H');
		expect(conDolor.patrones_elegidos_fuera).not.toContain('PUSH_H');
		expect(conDolor.patrones_sin_pool).not.toContain('PUSH_H');
		expect(conDolor.decisiones).toContainEqual({ regla: 'R-ELE-08', patron: 'PUSH_H' });
		expect(conDolor.decisiones).not.toContainEqual({ regla: 'R-ELE-10', patron: 'PUSH_H' });
	});
});

describe('propiedad: ningún plan ni reemplazo usa un movimiento dejado fuera', () => {
	const ArbitrarioPerfil = fc.record({
		objetivo: fc.constantFrom(...OBJETIVOS),
		dias_semana: fc.constantFrom(...DIAS_POR_SEMANA),
		duracion_sesion_min: fc.constantFrom(...MINUTOS_POR_SESION),
		nivel_experiencia: fc.constantFrom(...NIVELES),
		tiene_anclaje: fc.boolean(),
		zonas_dolor_preexistente: fc.array(fc.constantFrom(...ZONAS), { maxLength: 3 }),
		fuera: fc.array(fc.constantFrom(...bases), { maxLength: 2 }),
		zonaDolor: fc.constantFrom(...ZONAS),
		tipo: fc.constantFrom('FULL_BODY', 'UPPER', 'LOWER' as const),
	});

	it('para cualquier perfil y hasta dos movimientos fuera, el plan, los reemplazos y el campo ausente concuerdan', () => {
		fc.assert(
			fc.property(ArbitrarioPerfil, (datos) => {
				const comun = {
					evaluacion_por_patron: {
						PUSH: datos.nivel_experiencia,
						PULL: datos.nivel_experiencia,
						LEGS: datos.nivel_experiencia,
						CORE: datos.nivel_experiencia,
					},
					duracion_sesion_min: datos.duracion_sesion_min,
					dias_semana: datos.dias_semana,
					nivel_experiencia: datos.nivel_experiencia,
					objetivo: datos.objetivo,
					tiene_anclaje: datos.tiene_anclaje,
					zonas_dolor_preexistente: datos.zonas_dolor_preexistente,
				};
				const sinCampo = perfilBase(comun);
				delete sinCampo.movimientos_fuera;
				const conFuera = perfilBase({ ...comun, movimientos_fuera: datos.fuera });
				const baseCon = new Set(datos.fuera);

				const plan = generarSesion(datos.tipo, conFuera, catalogo, []);
				for (const item of plan.plan) {
					expect(baseCon.has(idBaseDe(de(item.ejercicio_id), catalogo))).toBe(false);
				}

				for (const slot of plan.plan) {
					const sustituto = buscarSustituto(
						de(slot.ejercicio_id),
						[datos.zonaDolor],
						catalogo,
						[],
						conFuera,
						plan.plan,
					);
					if (sustituto !== null) {
						expect(baseCon.has(idBaseDe(sustituto, catalogo))).toBe(false);
					}
				}

				if (datos.fuera.length === 0) {
					expect(plan.plan).toEqual(generarSesion(datos.tipo, sinCampo, catalogo, []).plan);
				}
			}),
			{ seed: 20261224, numRuns: 60 },
		);
	});
});

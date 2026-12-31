// Variante actual: qué variante de cada cadena entrena una persona y cómo
// se decide. Funciones puras, sin base ni reloj.
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
	cadenaDe,
	idBaseDe,
	varianteInicialDe,
	varianteInicialConObjetivo,
	variantesIniciales,
	variantesDeMigracion,
	idVarianteActualDe,
	elegirVarianteDisponible,
	relacionConPersona,
	ID_BASE_PRUEBA,
} from './variante-actual';
import { parametrosDeObjetivo } from './reglas';
import { CatalogoSchema } from '$lib/catalogo/schema';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import { perfilBase } from '../../../tests/fixtures/perfil-base';
import { estadoBase } from '../../../tests/fixtures/estado-base';
import { AHORA, DIA_MS } from '../../../tests/fixtures/ahora';

const catalogo = CatalogoSchema.parse(catalogoRaw).ejercicios;
const porId = new Map(catalogo.map((e) => [e.id, e]));
const de = (id: string) => porId.get(id)!;

const PUSH_H = 'ej-001-push-h-flexion-pared';
const RODILLAS = 'ej-003-push-h-flexion-rodillas';
const ESTANDAR = 'ej-004-push-h-flexion-estandar';
const PUSH_V = 'ej-010-push-v-pike-inclinado';
const PIES = 'ej-012-push-v-pike-pies-elevados';
const PLANCHA = 'ej-070-core-plancha';
const PLANCHA_RODILLAS = 'ej-071-core-plancha-rodillas';

describe('cadenaDe', () => {
	it('devuelve la cadena completa desde la base, aunque se pida una variante del medio', () => {
		expect(cadenaDe(de(RODILLAS), catalogo).map((e) => e.id)).toEqual([
			PUSH_H,
			'ej-002-push-h-flexion-inclinada',
			RODILLAS,
			ESTANDAR,
		]);
		expect(idBaseDe(de(ESTANDAR), catalogo)).toBe(PUSH_H);
	});

	it('termina ante una referencia colgada o un ciclo', () => {
		const colgado = { ...de(PUSH_H), regresion_id: 'no-existe' };
		expect(cadenaDe(colgado, catalogo).map((e) => e.id)).toEqual([
			PUSH_H,
			'ej-002-push-h-flexion-inclinada',
			RODILLAS,
			ESTANDAR,
		]);
		const cicloA = { ...de(PUSH_H), progresion_id: 'b', regresion_id: 'b' };
		const cicloB = { ...de(RODILLAS), id: 'b', progresion_id: PUSH_H, regresion_id: PUSH_H };
		expect(() => cadenaDe(cicloA, [cicloA, cicloB])).not.toThrow();
	});
});

describe('variante inicial (P2)', () => {
	it('elige la más exigente cuyo nivel no supera el del grupo', () => {
		const principiante = perfilBase();
		expect(varianteInicialDe(de(PUSH_H), principiante, catalogo).id).toBe(RODILLAS);
		expect(varianteInicialDe(de(PUSH_V), principiante, catalogo).id).toBe(PUSH_V);

		const intermedio = perfilBase({
			evaluacion_por_patron: { PUSH: 'intermedio', PULL: 'intermedio', LEGS: 'intermedio', CORE: 'intermedio' },
		});
		expect(varianteInicialDe(de(PUSH_H), intermedio, catalogo).id).toBe(ESTANDAR);
		expect(varianteInicialDe(de(PUSH_V), intermedio, catalogo).id).toBe('ej-011-push-v-pike-estandar');

		const avanzado = perfilBase({
			evaluacion_por_patron: { PUSH: 'avanzado', PULL: 'avanzado', LEGS: 'avanzado', CORE: 'avanzado' },
		});
		expect(varianteInicialDe(de(PUSH_H), avanzado, catalogo).id).toBe(ESTANDAR);
		expect(varianteInicialDe(de(PUSH_V), avanzado, catalogo).id).toBe(PIES);
	});

	it('con grupos_desde_base arranca en la primera de la cadena', () => {
		const avanzadoDesdeBase = perfilBase({
			grupos_desde_base: ['PUSH'],
			evaluacion_por_patron: { PUSH: 'avanzado', PULL: 'avanzado', LEGS: 'avanzado', CORE: 'avanzado' },
		});
		expect(varianteInicialDe(de(PUSH_H), avanzadoDesdeBase, catalogo).id).toBe(PUSH_H);
	});

	it('guarda una entrada por cada cadena del catálogo', () => {
		const variantes = variantesIniciales(perfilBase(), catalogo);
		expect(Object.keys(variantes)).toHaveLength(9);
		expect(variantes[PUSH_H]).toBe(RODILLAS);
		expect(variantes['ej-073-core-extension-cruzada']).toBe('ej-074-core-plancha-lateral-rodillas');
	});
});

describe('migración de un perfil guardado (P3)', () => {
	it('toma la variante usada más recientemente de cada cadena y la inicial si ninguna se usó', () => {
		const estados = [
			estadoBase({ ejercicio_id: PUSH_H, fecha_ultimo_uso: AHORA - 10 * DIA_MS }),
			estadoBase({ ejercicio_id: ESTANDAR, fecha_ultimo_uso: AHORA - DIA_MS }),
			estadoBase({ ejercicio_id: PUSH_V, fecha_ultimo_uso: null }),
		];
		const variantes = variantesDeMigracion(perfilBase(), estados, catalogo);
		expect(variantes[PUSH_H]).toBe(ESTANDAR);
		expect(variantes[PUSH_V]).toBe(PUSH_V);
		expect(Object.keys(variantes)).toHaveLength(9);
	});

	it('la realizada sobre un perfil ya migrado devuelve lo que dice el perfil', () => {
		const perfil = perfilBase({ variantes_actuales: { [PUSH_H]: PUSH_H } });
		expect(idVarianteActualDe(de(PUSH_H), perfil, catalogo)).toBe(PUSH_H);
		const estados = [estadoBase({ ejercicio_id: ESTANDAR, fecha_ultimo_uso: AHORA })];
		expect(variantesDeMigracion(perfil, estados, catalogo)[PUSH_H]).toBe(ESTANDAR);
	});
});

describe('elección con respaldo (P5)', () => {
	const disponibles = new Set([PUSH_H, 'ej-002-push-h-flexion-inclinada', RODILLAS, ESTANDAR]);

	it('usa la actual cuando está disponible', () => {
		expect(elegirVarianteDisponible(de(RODILLAS), disponibles, catalogo)).toEqual({
			ejercicio: de(RODILLAS),
			esRespaldo: false,
		});
	});

	it('si la actual está en pausa, baja a la más exigente de las más fáciles disponibles', () => {
		const sinLaActual = new Set([PUSH_H, RODILLAS]);
		expect(elegirVarianteDisponible(de(ESTANDAR), sinLaActual, catalogo)).toEqual({
			ejercicio: de(RODILLAS),
			esRespaldo: true,
		});
	});

	it('si no queda ninguna más fácil, el lugar queda sin ejercicio', () => {
		expect(elegirVarianteDisponible(de(PUSH_H), new Set(), catalogo)).toEqual({
			ejercicio: null,
			esRespaldo: false,
		});
	});
});

describe('relación de un ejercicio con la persona (P12)', () => {
	const perfil = perfilBase({
		tiene_anclaje: true,
		variantes_actuales: { [PUSH_H]: RODILLAS },
	});

	it('reconoce la variante actual y las demás posiciones de su cadena', () => {
		expect(relacionConPersona(de(RODILLAS), perfil, [], catalogo)).toBe('actual');
		expect(relacionConPersona(de(PUSH_H), perfil, [], catalogo)).toBe('anterior_superada');
		expect(relacionConPersona(de(ESTANDAR), perfil, [], catalogo)).toBe('siguiente');
		const masAdelante = perfilBase({ variantes_actuales: { [PUSH_H]: PUSH_H } });
		expect(relacionConPersona(de(ESTANDAR), masAdelante, [], catalogo)).toBe('mas_adelante');
	});

	it('reconoce equipo, dolor declarado y pausa por dolor', () => {
		const sinAnclaje = perfilBase({ tiene_anclaje: false });
		expect(relacionConPersona(de('ej-030-pull-v-dead-hang'), sinAnclaje, [], catalogo)).toBe('fuera_por_equipo');
		const conDolor = perfilBase({ zonas_dolor_preexistente: ['rodillas'] });
		expect(relacionConPersona(de('ej-041-squat-sentadilla-silla'), conDolor, [], catalogo)).toBe('fuera_por_dolor');
		const enPausa = [estadoBase({ ejercicio_id: RODILLAS, bloqueado: true })];
		expect(relacionConPersona(de(RODILLAS), perfil, enPausa, catalogo)).toBe('en_pausa_por_dolor');
	});

	it('la elección gana a la posición en la cadena, después de la pausa, el equipo y el dolor, y conserva la variante actual', () => {
		const fuera = perfilBase({ ...perfil, movimientos_fuera: [PUSH_H] });
		for (const variante of cadenaDe(de(RODILLAS), catalogo)) {
			expect(relacionConPersona(variante, fuera, [], catalogo)).toBe('fuera_por_eleccion');
		}
		expect(idVarianteActualDe(de(RODILLAS), fuera, catalogo)).toBe(RODILLAS);
		expect(relacionConPersona(de(RODILLAS), fuera, [estadoBase({ ejercicio_id: RODILLAS, bloqueado: true })], catalogo))
			.toBe('en_pausa_por_dolor');
		expect(relacionConPersona(de(RODILLAS), { ...fuera, zonas_dolor_preexistente: ['rodillas'] }, [], catalogo))
			.toBe('fuera_por_dolor');
	});
});

describe('lo que el equipo y el dolor declarado permiten', () => {
	const INCLINADA = 'ej-002-push-h-flexion-inclinada';
	const conDolorDeRodillas = perfilBase({ zonas_dolor_preexistente: ['rodillas'] });

	it('la inicial es la más exigente del nivel que permite el dolor declarado', () => {
		expect(varianteInicialDe(de(PUSH_H), conDolorDeRodillas, catalogo).id).toBe(INCLINADA);
	});

	it('la inicial excluye la variante que requiere un equipo ausente', () => {
		const conBarra = catalogo.map((e) =>
			e.id === ESTANDAR ? { ...e, requiere_anclaje: true } : e,
		);
		const intermedioSinBarra = perfilBase({
			tiene_anclaje: false,
			evaluacion_por_patron: {
				PUSH: 'intermedio', PULL: 'intermedio', LEGS: 'intermedio', CORE: 'intermedio',
			},
		});
		expect(varianteInicialDe(de(PUSH_H), intermedioSinBarra, conBarra).id).toBe(RODILLAS);
	});

	it('la actual es la guardada si está permitida y la anterior permitida si no', () => {
		const guardadaFuera = perfilBase({
			zonas_dolor_preexistente: ['rodillas'],
			variantes_actuales: { [PUSH_H]: RODILLAS },
		});
		expect(idVarianteActualDe(de(PUSH_H), guardadaFuera, catalogo)).toBe(INCLINADA);
		expect(relacionConPersona(de(INCLINADA), guardadaFuera, [], catalogo)).toBe('actual');
		expect(relacionConPersona(de(PUSH_H), guardadaFuera, [], catalogo)).toBe('anterior_superada');
		expect(relacionConPersona(de(ESTANDAR), guardadaFuera, [], catalogo)).toBe('mas_adelante');
		expect(relacionConPersona(de(RODILLAS), guardadaFuera, [], catalogo)).toBe('fuera_por_dolor');
	});
});

describe('variante inicial según el objetivo', () => {
	const intermedio = perfilBase({
		evaluacion_por_patron: { PUSH: 'intermedio', PULL: 'intermedio', LEGS: 'intermedio', CORE: 'intermedio' },
	});
	const principiante = perfilBase();
	const INCLINADA = 'ej-002-push-h-flexion-inclinada';
	const push = () => de(ID_BASE_PRUEBA.PUSH);
	const core = () => de(ID_BASE_PRUEBA.CORE);

	it('con doce flexiones, el piso más la reserva decide cada objetivo', () => {
		expect(
			varianteInicialConObjetivo(push(), intermedio, catalogo, 12, parametrosDeObjetivo('fuerza')).id,
		).toBe(ESTANDAR);
		expect(
			varianteInicialConObjetivo(push(), intermedio, catalogo, 12, parametrosDeObjetivo('hipertrofia')).id,
		).toBe(ESTANDAR);
		expect(
			varianteInicialConObjetivo(push(), intermedio, catalogo, 12, parametrosDeObjetivo('resistencia')).id,
		).toBe(RODILLAS);
	});

	it('nueve flexiones con hipertrofia bajan porque diez es lo necesario', () => {
		expect(
			varianteInicialConObjetivo(push(), intermedio, catalogo, 9, parametrosDeObjetivo('hipertrofia')).id,
		).toBe(RODILLAS);
	});

	it('con veinticinco segundos de plancha, el paso de segundos decide', () => {
		expect(
			varianteInicialConObjetivo(core(), principiante, catalogo, 25, parametrosDeObjetivo('fuerza')).id,
		).toBe(PLANCHA);
		expect(
			varianteInicialConObjetivo(core(), principiante, catalogo, 25, parametrosDeObjetivo('hipertrofia')).id,
		).toBe(PLANCHA_RODILLAS);
		expect(
			varianteInicialConObjetivo(core(), principiante, catalogo, 25, parametrosDeObjetivo('resistencia')).id,
		).toBe(PLANCHA_RODILLAS);
	});

	it('sin barra, el remo se queda con la variante de hoy', () => {
		const sinBarra = perfilBase({ tiene_anclaje: false });
		const hoy = varianteInicialDe(de(ID_BASE_PRUEBA.PULL), sinBarra, catalogo).id;
		const conObjetivo = varianteInicialConObjetivo(
			de(ID_BASE_PRUEBA.PULL),
			sinBarra,
			catalogo,
			6,
			parametrosDeObjetivo('resistencia'),
		).id;
		expect(conObjetivo).toBe(hoy);
	});

	it('con dolor que excluye la inmediata, baja a la siguiente permitida', () => {
		const conDolor = perfilBase({
			zonas_dolor_preexistente: ['rodillas'],
			evaluacion_por_patron: { PUSH: 'intermedio', PULL: 'intermedio', LEGS: 'intermedio', CORE: 'intermedio' },
		});
		expect(
			varianteInicialConObjetivo(push(), conDolor, catalogo, 12, parametrosDeObjetivo('resistencia')).id,
		).toBe(INCLINADA);
	});

	it('una cadena sin prueba en el registro no se mira el objetivo', () => {
		const conObjetivo = varianteInicialConObjetivo(
			de(PUSH_V),
			principiante,
			catalogo,
			9,
			parametrosDeObjetivo('resistencia'),
		).id;
		expect(conObjetivo).toBe(varianteInicialDe(de(PUSH_V), principiante, catalogo).id);
	});

	it('nunca elige una variante más difícil que la de hoy', () => {
		fc.assert(
			fc.property(
				fc.constantFrom(...catalogo.filter((e) => e.regresion_id === null).map((e) => e.id)),
				fc.constantFrom('principiante', 'intermedio', 'avanzado'),
				fc.constantFrom('fuerza', 'hipertrofia', 'resistencia'),
				fc.integer({ min: 0, max: 60 }),
				(idBase, nivel, objetivo, cantidad) => {
					const perfil = perfilBase({
						evaluacion_por_patron: { PUSH: nivel, PULL: nivel, LEGS: nivel, CORE: nivel },
					});
					const base = de(idBase);
					const hoy = varianteInicialDe(base, perfil, catalogo);
					const elegida = varianteInicialConObjetivo(
						base,
						perfil,
						catalogo,
						cantidad,
						parametrosDeObjetivo(objetivo),
					);
					const cadena = cadenaDe(base, catalogo);
					expect(cadena.findIndex((e) => e.id === elegida.id)).toBeLessThanOrEqual(
						cadena.findIndex((e) => e.id === hoy.id),
					);
				},
			),
			{ seed: 20261221, numRuns: 200 },
		);
	});
});

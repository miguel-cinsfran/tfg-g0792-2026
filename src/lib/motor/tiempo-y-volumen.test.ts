// @vitest-environment jsdom
// El tiempo elegido decide el volumen: con tres días, cada objetivo y nivel
// da un plan distinto a 20, 30 y 45 minutos, y las series no bajan al subir
// el tiempo. Los perfiles salen del registro, como en matriz-perfiles.test.ts.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { construirPerfil } from '$lib/onboarding/finalizar';
import { determinarTipoSesion } from '$lib/motor/split';
import { generarSesion } from '$lib/motor/generador';
import { duracionEstimada, recortarAPresupuesto } from '$lib/motor/presupuesto';
import { obtenerVistaPrevia } from '$lib/motor/vista-previa';
import type { GeneracionResultado } from '$lib/motor/generador';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { CatalogoSchema } from '$lib/catalogo/schema';
import { parametrosDeObjetivo, rules, templates } from '$lib/motor/reglas';
import { grupoDePatron } from '$lib/motor/evaluacion';
import {
	MINUTOS_POR_SESION,
	type EjercicioPlanificado,
	type Nivel,
	type Objetivo,
	type Perfil,
} from '$lib/motor/schema';
import type { EstadoOnboarding } from '$lib/onboarding/estado';
import type { EsPorTiempo, ItemPlanConPrioridad, Prioridad } from '$lib/motor/presupuesto';
import { estadoOnboardingCompleto } from '../../../tests/fixtures/onboarding-base';
import { AHORA } from '../../../tests/fixtures/ahora';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };

const catalogo = CatalogoSchema.parse(catalogoRaw).ejercicios;
const porId = new Map(catalogo.map((e) => [e.id, e]));

const PRUEBAS_NIVEL: Record<Nivel, Partial<EstadoOnboarding>> = {
	principiante: { reps_push: 4, reps_pull: 2, reps_legs: 10, segundos_core: 15 },
	intermedio: { reps_push: 10, reps_pull: 6, reps_legs: 25, segundos_core: 40 },
	avanzado: { reps_push: 20, reps_pull: 12, reps_legs: 50, segundos_core: 90 },
};

function perfilDe(
	objetivo: Objetivo,
	nivel: Nivel,
	minutos: number,
	dias: number,
	tieneAnclaje: boolean,
	sobreescrituras: Partial<EstadoOnboarding> = {},
): Perfil {
	const estado = estadoOnboardingCompleto({
		objetivo,
		dias_semana: dias,
		duracion_sesion_min: minutos,
		tiene_anclaje: tieneAnclaje,
		zonas_dolor_preexistente: [],
		...PRUEBAS_NIVEL[nivel],
		...sobreescrituras,
	});
	return { ...construirPerfil(estado, AHORA).perfil, id: 1 };
}

function planDePerfil(perfil: Perfil): GeneracionResultado {
	const tipo = determinarTipoSesion(perfil.split, null);
	return generarSesion(tipo, perfil, catalogo, []);
}

function planDe(
	objetivo: Objetivo,
	nivel: Nivel,
	minutos: number,
	sobreescrituras: Partial<EstadoOnboarding> = {},
): GeneracionResultado {
	return planDePerfil(perfilDe(objetivo, nivel, minutos, 3, true, sobreescrituras));
}

function firma(resultado: GeneracionResultado): string {
	return resultado.plan.map((i) => `${i.ejercicio_id}:${i.series}`).join(',');
}

function series(resultado: GeneracionResultado): number {
	return resultado.plan.reduce((total, i) => total + i.series, 0);
}

function vistaCon(perfil: Perfil, segPorRepeticion: number) {
	return obtenerVistaPrevia(perfil, [], null, catalogo, segPorRepeticion);
}

describe('duración y volumen con tres días', () => {
	beforeAll(() => establecerCatalogo(catalogo));
	afterAll(() => establecerCatalogo([]));

	for (const objetivo of ['fuerza', 'hipertrofia', 'resistencia'] as const) {
		for (const nivel of ['principiante', 'intermedio', 'avanzado'] as const) {
			it(`${objetivo} ${nivel}: los tres tiempos dan planes distintos y las series no bajan`, () => {
				const [corto, medio, largo] = [20, 30, 45].map((m) => planDe(objetivo, nivel, m));
				const donde = `${objetivo} ${nivel}`;
				expect(new Set([corto, medio, largo].map(firma)).size, donde).toBe(3);
				expect(series(corto), `${donde}: 20 a 30`).toBeLessThanOrEqual(series(medio));
				expect(series(medio), `${donde}: 30 a 45`).toBeLessThanOrEqual(series(largo));
			});
		}
	}

	it('sin barra, el opcional de tirar vertical se omite sin aviso', () => {
		const sinBarra = { tiene_anclaje: false, reps_pull: null };
		const medio = planDe('hipertrofia', 'intermedio', 30, sinBarra);
		const largo = planDe('hipertrofia', 'intermedio', 45, sinBarra);
		const patrones = largo.plan.map((i) => porId.get(i.ejercicio_id)!.patron);
		expect(patrones, 'tirar vertical entró en el plan').not.toContain('PULL_V');
		expect(largo.patrones_sin_pool, 'aviso de pool sin barra').not.toContain('PULL_V');
		expect(largo.patrones_fuera_del_plan, 'patrón fuera del plan').not.toContain('PULL_V');
		expect(largo.patrones_fuera_del_plan, 'cambió el fuera del plan con el tiempo').toEqual(
			medio.patrones_fuera_del_plan,
		);
		expect(largo.decisiones, 'decisión de tiempo u omisión').not.toContainEqual({
			regla: 'R-ELE-08', patron: 'PULL_V',
		});
		expect(largo.decisiones, 'decisión de pool').not.toContainEqual({
			regla: 'R-ELE-09', patron: 'PULL_V',
		});
	});

	it('los opcionales que no entran no se informan, pero un obligatorio quitado sí', () => {
		const opcionales = new Set(
			templates.FULL_BODY.slots.filter((s) => s.opcional).map((s) => s.patron),
		);
		const corto = planDe('hipertrofia', 'intermedio', 20);
		const informados = corto.decisiones.flatMap((d) =>
			d.patron !== undefined && opcionales.has(d.patron) ? [d.patron] : [],
		);
		expect(informados, 'decisiones sobre lugares opcionales').toEqual([]);

		const fuerza = planDe('fuerza', 'intermedio', 20);
		expect(fuerza.decisiones, 'obligatorio quitado por tiempo').toContainEqual({
			regla: 'R-TIE-03', patron: 'PUSH_V',
		});
		expect(fuerza.decisiones, 'opcional informado como quitado').not.toContainEqual({
			regla: 'R-TIE-03', patron: 'PULL_V',
		});
	});
});

const INTERMEDIO_EN_TODO: Perfil['evaluacion_por_patron'] = {
	PUSH: 'intermedio', PULL: 'intermedio', LEGS: 'intermedio', CORE: 'intermedio',
};

const esPorTiempoDeCatalogo: EsPorTiempo = (id) => porId.get(id)?.medido_en === 'segundos';

function estimar(plan: readonly EjercicioPlanificado[], objetivo: Objetivo): number {
	return duracionEstimada(
		plan.map((entry) => ({ entry, prioridad: 'alta' as const })),
		rules.presupuesto['RULE-PRESUPUESTO-SEG-POR-REPETICION'],
		rules.presupuesto['RULE-PRESUPUESTO-CALENTAMIENTO-SEG'],
		esPorTiempoDeCatalogo,
		parametrosDeObjetivo(objetivo).transicion_seg,
	);
}

function esDeGrupo(entry: EjercicioPlanificado, grupo: string): boolean {
	return grupoDePatron(porId.get(entry.ejercicio_id)!.patron) === grupo;
}

describe('la serie extra con experiencia en el grupo', () => {
	beforeAll(() => establecerCatalogo(catalogo));
	afterAll(() => establecerCatalogo([]));

	it('resistencia intermedio en todo, cinco días y 45 minutos llega a 4 y suma series', () => {
		const base = perfilDe('resistencia', 'intermedio', 45, 5, false);
		const perfil: Perfil = { ...base, evaluacion_por_patron: INTERMEDIO_EN_TODO };
		const largo = planDePerfil(perfil);
		expect(Math.max(...largo.plan.map((e) => e.series)), 'alguna serie llega a 4').toBe(4);
		for (const entry of largo.plan) {
			expect(entry.motivos, `${entry.ejercicio_id}: motivo de la serie extra`).toContain('R-CAN-07');
		}

		const sinRegla = planDePerfil({
			...perfil,
			duracion_sesion_min: 20,
			evaluacion_por_patron: {
				PUSH: 'principiante', PULL: 'principiante',
				LEGS: 'principiante', CORE: 'principiante',
			},
		});
		expect(series(sinRegla), 'el plan base sin la regla').toBe(12);
		expect(series(largo), 'la regla suma sobre el plan base').toBe(16);
		for (const entry of sinRegla.plan) {
			expect(entry.motivos, `${entry.ejercicio_id}: sin serie extra`).not.toContain('R-CAN-07');
		}

		const conBarra = { ...perfil, tiene_anclaje: true };
		const corto = planDePerfil({ ...conBarra, duracion_sesion_min: 20 });
		const largoConBarra = planDePerfil(conBarra);
		expect(series(corto), 'veinte minutos con barra').toBe(16);
		expect(series(largoConBarra), '45 dan más series que 20 con barra').toBeGreaterThan(series(corto));
	});

	it('tirar principiante no pasa de 3 aunque el nivel general sea intermedio', () => {
		const base = perfilDe('resistencia', 'intermedio', 45, 5, true);
		const perfil: Perfil = {
			...base,
			evaluacion_por_patron: { ...INTERMEDIO_EN_TODO, PULL: 'principiante' },
		};
		expect(perfil.nivel_experiencia, 'el nivel general sigue siendo intermedio').toBe('intermedio');
		const resultado = planDePerfil(perfil);
		const deTirar = resultado.plan.filter((e) => esDeGrupo(e, 'PULL'));
		const deEmpujar = resultado.plan.filter((e) => esDeGrupo(e, 'PUSH'));
		expect(deTirar.length, 'hay ejercicios de tirar').toBeGreaterThan(0);
		expect(Math.max(...deEmpujar.map((e) => e.series)), 'los demás grupos sí suman').toBe(4);
		for (const entry of deTirar) {
			expect(entry.series, `${entry.ejercicio_id} pasó de 3`).toBeLessThanOrEqual(3);
		}
	});

	it('principiante en todo: ningún ejercicio pasa de 3 con ningún tiempo', () => {
		for (const minutos of [20, 30, 45]) {
			const perfil = perfilDe('resistencia', 'principiante', minutos, 5, true);
			expect(perfil.nivel_experiencia).toBe('principiante');
			for (const entry of planDePerfil(perfil).plan) {
				expect(entry.series, `${minutos}: ${entry.ejercicio_id}`).toBeLessThanOrEqual(3);
			}
		}
	});

	it('ningún plan pasa de 4 series, respeta el tiempo y no baja series al subir el tiempo', () => {
		const minutos = [20, 30, 45];
		for (const objetivo of ['fuerza', 'hipertrofia', 'resistencia'] as const) {
			for (const nivel of ['principiante', 'intermedio', 'avanzado'] as const) {
				for (const dias of [2, 3, 4, 5]) {
					for (const anclaje of [true, false]) {
						const planes = minutos.map((m) => planDePerfil(perfilDe(objetivo, nivel, m, dias, anclaje)));
						const donde = `${objetivo} ${nivel} ${dias} días ${anclaje ? 'con' : 'sin'} barra`;
						planes.forEach((resultado, i) => {
							const tope = minutos[i] * 60;
							const maximo = Math.max(...resultado.plan.map((e) => e.series));
							expect(maximo, `${donde} ${minutos[i]}: pasa de 4`).toBeLessThanOrEqual(4);
							const estimado = estimar(resultado.plan, objetivo);
							if (estimado > tope) {
								expect(maximo, `${donde} ${minutos[i]}: sumó sobre el tiempo`).toBeLessThanOrEqual(3);
							} else {
								expect(estimado, `${donde} ${minutos[i]}`).toBeLessThanOrEqual(tope);
							}
						});
						expect(series(planes[1]), `${donde}: 20 a 30`).toBeGreaterThanOrEqual(series(planes[0]));
						expect(series(planes[2]), `${donde}: 30 a 45`).toBeGreaterThanOrEqual(series(planes[1]));
					}
				}
			}
		}
	});
});

function item(
	id: string,
	prioridad: Prioridad,
	series = 3,
	opcional = false,
	bloque?: number,
): ItemPlanConPrioridad {
	return {
		entry: {
			ejercicio_id: id,
			series,
			reps_objetivo: 10,
			rir_objetivo: 2,
			descanso_segundos: 90,
			transicion_segundos: 30,
			...(bloque === undefined ? {} : { bloque }),
		},
		prioridad,
		...(opcional ? { opcional: true } : {}),
	};
}

function planConOpcional(): ItemPlanConPrioridad[] {
	return [
		item('a', 'alta'),
		item('b', 'alta'),
		item('c', 'alta'),
		item('d', 'media'),
		item('e', 'media'),
		item('f', 'baja'),
		item('opcional', 'baja', 3, true),
	];
}

describe('el recorte quita los opcionales antes que las series', () => {
	it('con tiempo justo sale el opcional y ningún obligatorio pierde series', () => {
		const recortado = recortarAPresupuesto(planConOpcional(), 2300, 3, 0, 2);
		expect(recortado.map((i) => i.entry.ejercicio_id), 'el opcional sigue en el plan').not.toContain('opcional');
		for (const i of recortado) {
			expect(i.entry.series, `${i.entry.ejercicio_id} perdió series`).toBe(3);
		}
	});

	it('si todavía no entra, después baja una serie de un obligatorio', () => {
		const recortado = recortarAPresupuesto(planConOpcional(), 2000, 3, 0, 2);
		expect(recortado.map((i) => i.entry.ejercicio_id), 'el opcional sigue en el plan').not.toContain('opcional');
		expect(recortado.find((i) => i.entry.ejercicio_id === 'f')?.entry.series, 'bajó la baja').toBe(2);
		expect(recortado.find((i) => i.entry.ejercicio_id === 'a')?.entry.series, 'tocó alta').toBe(3);
	});
});

describe('la estimación termina con la última serie', () => {
	it('un bloque de dos ejercicios y dos vueltas suma un solo descanso', () => {
		const pareja = [item('a', 'alta', 2, false, 0), item('b', 'alta', 2, false, 0)];
		// Dos vueltas de 60 segundos de trabajo y 30 de transición, y un descanso.
		expect(duracionEstimada(pareja, 3, 0, undefined, 30)).toBe(270);
	});
});

describe('la velocidad de las repeticiones ajusta el plan y la duración', () => {
	beforeAll(() => establecerCatalogo(catalogo));
	afterAll(() => establecerCatalogo([]));

	for (const objetivo of ['fuerza', 'hipertrofia', 'resistencia'] as const) {
		it(`${objetivo}: lento entra en el tiempo o llega a su piso, rápido no cambia el plan`, () => {
			for (const minutos of MINUTOS_POR_SESION) {
				const perfil = perfilDe(objetivo, 'intermedio', minutos, 3, true);
				const lenta = vistaCon(perfil, 4);
				const normal = vistaCon(perfil, 3);
				const rapida = vistaCon(perfil, 2);
				const piso = vistaCon(perfil, 100);
				const donde = `${objetivo} ${minutos} minutos`;
				const entra = lenta.duracionEstimadaSeg <= minutos * 60;
				expect(entra || firma(lenta) === firma(piso), `${donde}: entra o está en su piso`).toBe(true);
				expect(firma(rapida), `${donde}: el plan rápido es el de tres segundos`).toBe(firma(normal));
				expect(rapida.duracionEstimadaSeg, `${donde}: la duración rápida`).toBeLessThan(
					normal.duracionEstimadaSeg,
				);
			}
		});
	}
});

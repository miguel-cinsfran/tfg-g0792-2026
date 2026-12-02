// Rango de trabajo por objetivo: lo planificado cae siempre dentro
// del rango del objetivo, salvo reintroducción.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import 'fake-indexeddb/auto';
import { db } from '$lib/db/db';
import { obtenerPerfil } from '$lib/db/perfil';
import { validarExporte } from '$lib/importar/importar';
import { generarSesion, recortarAPresupuesto, duracionEstimada, limitarAlRango } from './generador';
import type { ItemPlanConPrioridad } from './generador';
import { ordenarParaSeleccion } from './seleccion';
import { parametrosDeObjetivo } from './reglas';
import { construirPerfil } from '$lib/onboarding/finalizar';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { CatalogoSchema } from '$lib/catalogo/schema';
import { estadoOnboardingCompleto } from '../../../tests/fixtures/onboarding-base';
import { AHORA, DIA_MS } from '../../../tests/fixtures/ahora';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import type { Ejercicio, EstadoEjercicio, Objetivo, Perfil } from './schema';
import { ejercicioBase } from '../../../tests/fixtures/ejercicio-base';
import { estadoBase } from '../../../tests/fixtures/estado-base';
import { perfilBase } from '../../../tests/fixtures/perfil-base';
import { sesionBase } from '../../../tests/fixtures/sesion-base';
import { VERSION_EXPORTE } from '$lib/importar/schema';

beforeEach(async () => {
	if (!db.isOpen()) await db.open();
});

afterEach(async () => {
	await Promise.all(db.tables.map((t) => t.clear()));
});

// Catálogo mínimo: un ejercicio de repeticiones y uno por tiempo por
// cada patrón del FULL_BODY real.
function catalogoRango(): Ejercicio[] {
	return [
		ejercicioBase({ id: 'ej-push-h', patron: 'PUSH_H', zonas_involucradas: ['hombros'] }),
		ejercicioBase({ id: 'ej-pull-h', patron: 'PULL_H', zonas_involucradas: ['codos'] }),
		ejercicioBase({ id: 'ej-squat', patron: 'SQUAT', zonas_involucradas: ['rodillas'] }),
		ejercicioBase({ id: 'ej-push-v', patron: 'PUSH_V', zonas_involucradas: ['hombros'] }),
		ejercicioBase({ id: 'ej-hinge', patron: 'HINGE', zonas_involucradas: ['lumbar'] }),
		ejercicioBase({
			id: 'ej-core',
			patron: 'CORE',
			subpatron: 'ANTI_EXTENSION',
			zonas_involucradas: ['lumbar'],
			reps_iniciales: 20,
			medido_en: 'segundos',
		}),
	];
}

describe('P2: lo planificado cae dentro del rango del objetivo', () => {
	it('recorta por arriba en repeticiones: estado en 30 con hipertrofia planifica 12', () => {
		const estados = [estadoBase({ ejercicio_id: 'ej-push-h', reps_objetivo: 30 })];
		const perfil = perfilBase({ objetivo: 'hipertrofia', duracion_sesion_min: 45 });
		const r = generarSesion('FULL_BODY', perfil, catalogoRango(), estados, []);
		expect(r.plan.find((p) => p.ejercicio_id === 'ej-push-h')?.reps_objetivo).toBe(12);
	});

	it('eleva por abajo en repeticiones: estado en 2 con hipertrofia planifica 8', () => {
		const estados = [estadoBase({ ejercicio_id: 'ej-push-h', reps_objetivo: 2 })];
		const perfil = perfilBase({ objetivo: 'hipertrofia', duracion_sesion_min: 45 });
		const r = generarSesion('FULL_BODY', perfil, catalogoRango(), estados, []);
		expect(r.plan.find((p) => p.ejercicio_id === 'ej-push-h')?.reps_objetivo).toBe(8);
	});

	it('recorta por arriba en tiempo: estado en 90 segundos con hipertrofia planifica 40', () => {
		const estados = [estadoBase({ ejercicio_id: 'ej-core', reps_objetivo: 90 })];
		const perfil = perfilBase({ objetivo: 'hipertrofia', duracion_sesion_min: 45 });
		const r = generarSesion('FULL_BODY', perfil, catalogoRango(), estados, []);
		expect(r.plan.find((p) => p.ejercicio_id === 'ej-core')?.reps_objetivo).toBe(40);
	});

	it('eleva por abajo en tiempo: estado en 5 segundos con hipertrofia planifica 20', () => {
		const estados = [estadoBase({ ejercicio_id: 'ej-core', reps_objetivo: 5 })];
		const perfil = perfilBase({ objetivo: 'hipertrofia', duracion_sesion_min: 45 });
		const r = generarSesion('FULL_BODY', perfil, catalogoRango(), estados, []);
		expect(r.plan.find((p) => p.ejercicio_id === 'ej-core')?.reps_objetivo).toBe(20);
	});

	it('la reintroducción tras dolor se aplica después del límite', () => {
		// Estado en 30 con hipertrofia: el límite da 12 y la reintroducción
		// reduce ese 12 a la mitad, no los 30 originales.
		const estados = [
			estadoBase({ ejercicio_id: 'ej-push-h', reps_objetivo: 30, reintroduccion_sesiones_restantes: 2 }),
		];
		const perfil = perfilBase({ objetivo: 'hipertrofia', duracion_sesion_min: 45 });
		const r = generarSesion('FULL_BODY', perfil, catalogoRango(), estados, []);
		expect(r.plan.find((p) => p.ejercicio_id === 'ej-push-h')?.reps_objetivo).toBe(6);
	});
});

describe('P3: preferencia de variante por objetivo', () => {
	// Cadena PUSH_H de tres: ej-a (base) <- ej-b <- ej-c (exigente).
	function cadena(): Ejercicio[] {
		const base = ejercicioBase({
			id: 'ej-a',
			patron: 'PUSH_H',
			zonas_involucradas: ['hombros'],
			progresion_id: 'ej-b',
			regresion_id: null,
		});
		const medio = ejercicioBase({
			id: 'ej-b',
			patron: 'PUSH_H',
			zonas_involucradas: ['hombros'],
			progresion_id: 'ej-c',
			regresion_id: 'ej-a',
		});
		const exigente = ejercicioBase({
			id: 'ej-c',
			patron: 'PUSH_H',
			zonas_involucradas: ['hombros'],
			progresion_id: null,
			regresion_id: 'ej-b',
		});
		return [base, medio, exigente];
	}

	it('fuerza elige la variante más exigente del slot', () => {
		const r = ordenarParaSeleccion(cadena(), [], 'fuerza', cadena());
		expect(r[0].id).toBe('ej-c');
	});

	it('resistencia elige la variante más accesible del slot', () => {
		const r = ordenarParaSeleccion(cadena(), [], 'resistencia', cadena());
		expect(r[0].id).toBe('ej-a');
	});

	it('resistencia prefiere la accesible aunque se haya usado hace más', () => {
		// Candidatos en orden inverso y fechas que favorecen a la
		// exigente: sin preferencia ganaría ej-c por fecha de último uso
		// más vieja; con preferencia gana ej-a por dificultad aunque se
		// haya usado ayer.
		const estados = [
			estadoBase({ ejercicio_id: 'ej-a', fecha_ultimo_uso: AHORA - DIA_MS }),
			estadoBase({ ejercicio_id: 'ej-b', fecha_ultimo_uso: AHORA - 10 * DIA_MS }),
			estadoBase({ ejercicio_id: 'ej-c', fecha_ultimo_uso: AHORA - 30 * DIA_MS }),
		];
		const candidatos = [...cadena()].reverse();
		const r = ordenarParaSeleccion(candidatos, estados, 'resistencia', cadena());
		expect(r.map((e) => e.id)).toEqual(['ej-a', 'ej-b', 'ej-c']);
	});

	it('el generador con fuerza planifica la exigente y con resistencia la accesible', () => {
		const soloPush: Ejercicio[] = [
			...cadena(),
			ejercicioBase({ id: 'ej-pull-h', patron: 'PULL_H', zonas_involucradas: ['codos'] }),
			ejercicioBase({ id: 'ej-squat', patron: 'SQUAT', zonas_involucradas: ['rodillas'] }),
			ejercicioBase({ id: 'ej-push-v', patron: 'PUSH_V', zonas_involucradas: ['hombros'] }),
			ejercicioBase({ id: 'ej-hinge', patron: 'HINGE', zonas_involucradas: ['lumbar'] }),
			ejercicioBase({
				id: 'ej-core',
				patron: 'CORE',
				subpatron: 'ANTI_EXTENSION',
				zonas_involucradas: ['lumbar'],
				medido_en: 'segundos',
			}),
		];
		const fuerza = generarSesion(
			'FULL_BODY',
			perfilBase({ objetivo: 'fuerza', duracion_sesion_min: 45 }),
			soloPush,
			[],
			[],
		);
		expect(fuerza.plan.find((p) => ['ej-a', 'ej-b', 'ej-c'].includes(p.ejercicio_id))?.ejercicio_id).toBe(
			'ej-c',
		);
		const resistencia = generarSesion(
			'FULL_BODY',
			perfilBase({ objetivo: 'resistencia', duracion_sesion_min: 45 }),
			soloPush,
			[],
			[],
		);
		expect(
			resistencia.plan.find((p) => ['ej-a', 'ej-b', 'ej-c'].includes(p.ejercicio_id))?.ejercicio_id,
		).toBe('ej-a');
	});
});

describe('P7: el tiempo estimado depende de lo que se hace en la serie', () => {
	it('una serie de repeticiones cuesta reps por segundos por repetición más el descanso', () => {
		const items: ItemPlanConPrioridad[] = [
			{
				entry: { ejercicio_id: 'a', series: 3, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 90 },
				prioridad: 'alta',
			},
		];
		// 3 series de (10 reps x 3 s + 90 s de descanso) = 360 s.
		expect(duracionEstimada(items, 3, 0, () => false)).toBe(360);
	});

	it('una serie por tiempo cuesta sus segundos más el descanso', () => {
		const items: ItemPlanConPrioridad[] = [
			{
				entry: { ejercicio_id: 'a', series: 2, reps_objetivo: 40, rir_objetivo: 2, descanso_segundos: 60 },
				prioridad: 'alta',
			},
		];
		// 2 series de (40 s + 60 s de descanso) = 200 s.
		expect(duracionEstimada(items, 3, 0, () => true)).toBe(200);
	});
});

describe('P8: el recorte en fuerza protege la prioridad alta', () => {
	function itemsRecorte(): ItemPlanConPrioridad[] {
		return [
			{ entry: { ejercicio_id: 'a1', series: 4, reps_objetivo: 5, rir_objetivo: 2, descanso_segundos: 150 }, prioridad: 'alta' },
			{ entry: { ejercicio_id: 'm1', series: 3, reps_objetivo: 5, rir_objetivo: 2, descanso_segundos: 150 }, prioridad: 'media' },
			{ entry: { ejercicio_id: 'b1', series: 3, reps_objetivo: 5, rir_objetivo: 2, descanso_segundos: 150 }, prioridad: 'baja' },
		];
	}

	it('con fuerza, la alta queda intacta mientras haya media o baja que recortar', () => {
		const r = recortarAPresupuesto(itemsRecorte(), 1000, 3, 0, 2, () => false, 'fuerza');
		expect(r.find((i) => i.entry.ejercicio_id === 'a1')?.entry.series).toBe(4);
		expect(r.map((i) => i.entry.ejercicio_id)).not.toContain('b1');
	});

	it('con hipertrofia, el mismo presupuesto sí baja la alta', () => {
		const r = recortarAPresupuesto(itemsRecorte(), 1000, 3, 0, 2, () => false, 'hipertrofia');
		expect(r.find((i) => i.entry.ejercicio_id === 'a1')?.entry.series).toBeLessThan(4);
	});

	it('con fuerza y presupuesto cero, quita media y baja y deja la alta en el piso', () => {
		const r = recortarAPresupuesto(itemsRecorte(), 0, 3, 0, 2, () => false, 'fuerza');
		expect(r.map((i) => i.entry.ejercicio_id)).toEqual(['a1']);
		expect(r[0].entry.series).toBe(2);
	});
});

describe('P1: perdida_peso se lee como resistencia', () => {
	it('un perfil guardado con perdida_peso se lee como resistencia', async () => {
		await db.perfil.put({ ...perfilBase(), objetivo: 'perdida_peso' as unknown as Objetivo });
		expect((await obtenerPerfil())?.objetivo).toBe('resistencia');
	});

	it('una copia de seguridad con perdida_peso se lee como resistencia, sin error', () => {
		const copia = {
			version: VERSION_EXPORTE,
			perfil: { ...perfilBase(), objetivo: 'perdida_peso' },
			estado_ejercicios: [],
			sesiones: [sesionBase({ id: 'sesion-import', fecha: 1000000 })],
			historial_dolor: [],
		};
		expect(validarExporte(copia).perfil?.objetivo).toBe('resistencia');
	});
});

describe('propiedad: lo planificado siempre dentro del rango', () => {
	const objetivos: Objetivo[] = ['fuerza', 'hipertrofia', 'resistencia'];

	it('limitarAlRango deja cualquier base dentro del rango, en ambas unidades', () => {
		for (const objetivo of objetivos) {
			const params = parametrosDeObjetivo(objetivo);
			const bases = [-100, -1, 0, 1, 999];
			for (const base of bases) {
				const enReps = limitarAlRango(base, 'repeticiones', objetivo);
				expect(enReps).toBeGreaterThanOrEqual(params.reps_min);
				expect(enReps).toBeLessThanOrEqual(params.reps_max);
				const enSeg = limitarAlRango(base, 'segundos', objetivo);
				expect(enSeg).toBeGreaterThanOrEqual(params.seg_min);
				expect(enSeg).toBeLessThanOrEqual(params.seg_max);
			}
		}
	});

	it('generarSesion con estados fuera de rango planifica dentro del rango, sin reintroducción', () => {		for (const objetivo of objetivos) {
			const params = parametrosDeObjetivo(objetivo);
			const porId = new Map(catalogoRango().map((e) => [e.id, e]));
			const estados: EstadoEjercicio[] = [
				estadoBase({ ejercicio_id: 'ej-push-h', reps_objetivo: 999 }),
				estadoBase({ ejercicio_id: 'ej-core', reps_objetivo: 0 }),
			];
			const perfil: Perfil = perfilBase({ objetivo, duracion_sesion_min: 45 });
			const r = generarSesion('FULL_BODY', perfil, catalogoRango(), estados, []);
			for (const p of r.plan) {
				const ejercicio = porId.get(p.ejercicio_id)!;
				if (ejercicio.medido_en === 'segundos') {
					expect(p.reps_objetivo).toBeGreaterThanOrEqual(params.seg_min);
					expect(p.reps_objetivo).toBeLessThanOrEqual(params.seg_max);
				} else {
					expect(p.reps_objetivo).toBeGreaterThanOrEqual(params.reps_min);
					expect(p.reps_objetivo).toBeLessThanOrEqual(params.reps_max);
				}
			}
		}
	});
});

describe('cuenta por objetivo y duración (plantilla de cuerpo completo)', () => {
	it('cada sesión entra en su presupuesto, con ejercicios por series y minutos reales', () => {
		const catalogo = CatalogoSchema.parse(catalogoRaw).ejercicios;
		establecerCatalogo(catalogo);
		try {
			for (const objetivo of ['fuerza', 'hipertrofia', 'resistencia'] as const) {
				for (const minutos of [20, 30, 45]) {
					const construido = construirPerfil(
						estadoOnboardingCompleto({
							objetivo,
							duracion_sesion_min: minutos,
							tiene_anclaje: true,
							zonas_dolor_preexistente: [],
							reps_push: 10,
							reps_pull: 6,
							reps_legs: 25,
							segundos_core: 40,
						}),
						AHORA,
					);
					const perfil: Perfil = { ...construido.perfil, id: 1 };
					const r = generarSesion('FULL_BODY', perfil, catalogo, [], []);
					const params = parametrosDeObjetivo(objetivo);
					const porId = new Map(catalogo.map((e) => [e.id, e]));
					const items = r.plan.map((entry) => ({ entry, prioridad: 'alta' as const }));
					const estimada = duracionEstimada(
						items,
						3,
						0,
						(id) => porId.get(id)?.medido_en === 'segundos',
					);
					const detalle = r.plan.map((p) => `${p.ejercicio_id}x${p.series}`).join(' ');
					console.log(
						`CUENTA ${objetivo} ${minutos}min: ${r.plan.length} ejercicios, ` +
							`${r.plan.reduce((acc, p) => acc + p.series, 0)} series, ` +
							`${Math.round(estimada / 60)} min estimados, ` +
							`descanso ${params.descanso_seg}s rir ${params.rir} [${detalle}]`,
					);
					expect(estimada).toBeLessThanOrEqual(minutos * 60);
				}
			}
		} finally {
			establecerCatalogo([]);
		}
	});
});

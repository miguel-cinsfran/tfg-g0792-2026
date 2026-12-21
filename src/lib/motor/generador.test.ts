import { describe, it, expect } from 'vitest';
import { generarSesion, recortarAPresupuesto, duracionEstimada } from './generador';
import type { ItemPlanConPrioridad, Prioridad } from './generador';
import type { Ejercicio, EjercicioEjecutado, Nivel, Perfil } from './schema';
import { CatalogoSchema } from '$lib/catalogo/schema';
import { variantesIniciales } from './variante-actual';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import { ejercicioBase } from '../../../tests/fixtures/ejercicio-base';
import { estadoBase } from '../../../tests/fixtures/estado-base';
import { perfilBase } from '../../../tests/fixtures/perfil-base';
import { sesionBase } from '../../../tests/fixtures/sesion-base';
import { AHORA, diasAntes } from '../../../tests/fixtures/ahora';

const catalogoReal = CatalogoSchema.parse(catalogoRaw).ejercicios;
const PUSH_H = 'ej-001-push-h-flexion-pared';
const RODILLAS = 'ej-003-push-h-flexion-rodillas';
const ESTANDAR = 'ej-004-push-h-flexion-estandar';
const PIES = 'ej-012-push-v-pike-pies-elevados';

function perfilDeNivel(nivel: Nivel, objetivo: Perfil['objetivo']): Perfil {
	const evaluacion_por_patron = {
		PUSH: nivel, PULL: nivel, LEGS: nivel, CORE: nivel,
	};
	return perfilBase({
		objetivo,
		nivel_experiencia: nivel,
		evaluacion_por_patron,
		duracion_sesion_min: 45,
		variantes_actuales: variantesIniciales(
			{
				evaluacion_por_patron,
				grupos_desde_base: [],
				tiene_anclaje: true,
				zonas_dolor_preexistente: [],
			},
			catalogoReal,
		),
	});
}

// Catálogo mínimo que cubre los 6 slots del template FULL_BODY real:
// PUSH_H, PULL_H, SQUAT (novedad, alta), PUSH_V, HINGE (novedad, media),
// CORE ANTI_EXTENSION (sin novedad, baja). Perfil hipertrofia:
// series 3, rir 2, descanso 90 (valores reales de objetivos.json).
function catalogoMinimo(): Ejercicio[] {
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

function ejecutado(ejercicio_id: string): EjercicioEjecutado {
	return {
		ejercicio_id,
		series_planificadas: 3,
		series_completadas: 3,
		reps_planificadas: 10,
		reps_reales: [10, 10, 10],
		rir_declarado: [3, 3, 1],
		zonas_dolor_reportadas: [],
	};
}

describe('generarSesion (ALG-04)', () => {
	it('llena los 6 slots de FULL_BODY y aplica presupuesto del perfil', () => {
		// perfilBase() tiene duracion_sesion_min=30 y objetivo=hipertrofia.
		// 6 ejercicios: 6×3 series = 18 series, descanso 90.
		// Costo: 16 series de 120 s + 2 de core de 110 s = 1500 s <= 1800 s, sin recorte.
		const r = generarSesion('FULL_BODY', perfilBase(), catalogoMinimo(), [], []);
		expect(r.patrones_sin_pool).toEqual([]);
		expect(r.plan).toHaveLength(6);
		expect(r.plan.map((p) => p.ejercicio_id)).toEqual([
			'ej-push-h',
			'ej-pull-h',
			'ej-squat',
			'ej-push-v',
			'ej-hinge',
			'ej-core',
		]);
		expect(r.plan.map((p) => p.series)).toEqual([3, 3, 3, 3, 3, 3]);
		for (const p of r.plan) {
			expect(p.rir_objetivo).toBe(2);
			expect(p.descanso_segundos).toBe(90);
		}
		// reps desde reps_iniciales al no haber estado.
		expect(r.plan[0].reps_objetivo).toBe(10);
		expect(r.plan[5].reps_objetivo).toBe(20);
	});

	it('cada ejercicio sale con su bloque y con el motivo de la forma de la sesión', () => {
		const r = generarSesion(
			'FULL_BODY',
			perfilBase({ duracion_sesion_min: 45, objetivo: 'hipertrofia' }),
			catalogoMinimo(),
			[],
			[],
		);
		// PUSH_H + PULL_H, SQUAT + PUSH_V, HINGE + CORE.
		expect(r.plan.map((p) => p.bloque)).toEqual([0, 0, 1, 1, 2, 2]);
		for (const p of r.plan) {
			expect(p.motivos).toContain('R-ORD-01');
		}
	});

	it('los bloques se numeran desde cero y sin huecos también tras el recorte', () => {
		const r = generarSesion(
			'FULL_BODY',
			perfilBase({ duracion_sesion_min: 20, objetivo: 'fuerza' }),
			catalogoMinimo(),
			[],
			[],
		);
		const bloques = [...new Set(r.plan.map((p) => p.bloque ?? 0))].sort((a, b) => a - b);
		expect(bloques).toEqual(bloques.map((_, i) => i));
	});

	it('usa reps_objetivo del estado cuando existe, limitado al rango del objetivo', () => {
		const estados = [estadoBase({ ejercicio_id: 'ej-push-h', reps_objetivo: 14 })];
		const r = generarSesion('FULL_BODY', perfilBase(), catalogoMinimo(), estados, []);
		expect(r.plan.find((p) => p.ejercicio_id === 'ej-push-h')?.reps_objetivo).toBe(12);
	});

	it('el nivel del grupo decide la variante inicial, no filtra la generación', () => {
		const catalogo = catalogoMinimo().map((e) =>
			e.id === 'ej-squat' ? { ...e, nivel_requerido: 'intermedio' as const } : e,
		);
		const r = generarSesion('FULL_BODY', perfilBase(), catalogo, [], []);
		expect(r.patrones_sin_pool).toEqual([]);
		expect(r.plan.map((p) => p.ejercicio_id)).toContain('ej-squat');
	});

	it('el nivel del grupo se lee del grupo, no del global, para la variante inicial', () => {
		const catalogo = catalogoMinimo().map((e) =>
			e.id === 'ej-squat' ? { ...e, nivel_requerido: 'intermedio' as const } : e,
		);
		const perfil = perfilBase({
			nivel_experiencia: 'intermedio',
			evaluacion_por_patron: {
				PUSH: 'intermedio',
				PULL: 'intermedio',
				LEGS: 'principiante',
				CORE: 'intermedio',
			},
		});
		const r = generarSesion('FULL_BODY', perfil, catalogo, [], []);
		expect(r.plan.map((p) => p.ejercicio_id)).toContain('ej-squat');
		expect(r.plan.find((p) => p.ejercicio_id === 'ej-squat')?.motivos).toContain('R-SEL-08');
	});

	it('con LEGS intermedio el SQUAT intermedio si entra', () => {
		const catalogo = catalogoMinimo().map((e) =>
			e.id === 'ej-squat' ? { ...e, nivel_requerido: 'intermedio' as const } : e,
		);
		const perfil = perfilBase({
			nivel_experiencia: 'intermedio',
			evaluacion_por_patron: {
				PUSH: 'intermedio',
				PULL: 'intermedio',
				LEGS: 'intermedio',
				CORE: 'intermedio',
			},
		});
		const r = generarSesion('FULL_BODY', perfil, catalogo, [], []);
		expect(r.patrones_sin_pool).toEqual([]);
		expect(r.plan.map((p) => p.ejercicio_id)).toContain('ej-squat');
	});

	it('la variante guardada se usa aunque supere el nivel del grupo', () => {
		const catalogo = catalogoMinimo().map((e) =>
			e.id === 'ej-squat' ? { ...e, nivel_requerido: 'intermedio' as const } : e,
		);
		const perfil = perfilBase({ variantes_actuales: { 'ej-squat': 'ej-squat' } });
		const r = generarSesion('FULL_BODY', perfil, catalogo, [], []);
		expect(r.patrones_sin_pool).toEqual([]);
		expect(r.plan.map((p) => p.ejercicio_id)).toContain('ej-squat');
	});

	it('un usuario avanzado puede recibir ejercicios de nivel menor', () => {
		const r = generarSesion(
			'FULL_BODY',
			perfilBase({ nivel_experiencia: 'avanzado' }),
			catalogoMinimo(),
			[],
			[],
		);
		expect(r.plan).toHaveLength(6);
	});

	it('sin anclaje excluye los que requieren anclaje y reporta el patron', () => {
		const catalogo = catalogoMinimo().map((e) =>
			e.patron === 'PULL_H' ? { ...e, requiere_anclaje: true } : e,
		);
		const r = generarSesion('FULL_BODY', perfilBase({ tiene_anclaje: false }), catalogo, [], []);
		expect(r.patrones_sin_pool).toEqual([]);
		expect(r.patrones_fuera_del_plan).toEqual(['PULL_H']);
		expect(r.plan).toHaveLength(5);
		expect(r.plan.map((p) => p.ejercicio_id)).not.toContain('ej-pull-h');
	});

	it('con anclaje los PULL siguen disponibles', () => {
		const catalogo = catalogoMinimo().map((e) =>
			e.patron === 'PULL_H' ? { ...e, requiere_anclaje: true } : e,
		);
		const r = generarSesion('FULL_BODY', perfilBase({ tiene_anclaje: true }), catalogo, [], []);
		expect(r.patrones_sin_pool).toEqual([]);
		expect(r.plan.map((p) => p.ejercicio_id)).toContain('ej-pull-h');
	});

	it('con LEGS en grupos_desde_base el pool se limita a la base de cada cadena', () => {
		const catalogo = [
			...catalogoMinimo(),
			ejercicioBase({
				id: 'ej-squat-2',
				patron: 'SQUAT',
				zonas_involucradas: ['rodillas'],
				regresion_id: 'ej-squat',
			}),
		];
		const perfil = perfilBase({ grupos_desde_base: ['LEGS'] });
		// ej-squat ya se usó: sin el límite, la novedad elegiría ej-squat-2.
		const historial = [sesionBase({ ejercicios: [ejecutado('ej-squat')] })];
		const r = generarSesion('FULL_BODY', perfil, catalogo, [], historial);
		expect(r.plan.map((p) => p.ejercicio_id)).toContain('ej-squat');
		expect(r.plan.map((p) => p.ejercicio_id)).not.toContain('ej-squat-2');
	});

	it('el estado propio levanta el limite de base (progresion aceptada)', () => {
		const catalogo = [
			...catalogoMinimo(),
			ejercicioBase({
				id: 'ej-squat-2',
				patron: 'SQUAT',
				zonas_involucradas: ['rodillas'],
				regresion_id: 'ej-squat',
			}),
		];
		const perfil = perfilBase({
			grupos_desde_base: ['LEGS'],
			variantes_actuales: { 'ej-squat': 'ej-squat-2' },
		});
		const estados = [estadoBase({ ejercicio_id: 'ej-squat-2', reps_objetivo: 8 })];
		const historial = [sesionBase({ ejercicios: [ejecutado('ej-squat')] })];
		const r = generarSesion('FULL_BODY', perfil, catalogo, estados, historial);
		expect(r.plan.map((p) => p.ejercicio_id)).toContain('ej-squat-2');
	});

	it('perfil viejo sin variantes guardadas usa la variante inicial de la cadena', () => {
		const catalogo = [
			...catalogoMinimo().map((e) =>
				e.id === 'ej-squat' ? { ...e, progresion_id: 'ej-squat-2' } : e,
			),
			ejercicioBase({
				id: 'ej-squat-2',
				patron: 'SQUAT',
				zonas_involucradas: ['rodillas'],
				regresion_id: 'ej-squat',
			}),
		];
		// perfilBase() no trae el campo: así llegan los perfiles viejos.
		const historial = [sesionBase({ ejercicios: [ejecutado('ej-squat')] })];
		const r = generarSesion('FULL_BODY', perfilBase(), catalogo, [], historial);
		expect(r.plan.map((p) => p.ejercicio_id)).toContain('ej-squat-2');
	});

	it('sin anclaje y sin bloqueos: los PULL van fuera del plan, no a sin_pool', () => {
		const catalogo = [
			...catalogoMinimo(),
			ejercicioBase({ id: 'ej-pull-v', patron: 'PULL_V', zonas_involucradas: ['codos'] }),
		].map((e) =>
			e.patron === 'PULL_H' || e.patron === 'PULL_V' ? { ...e, requiere_anclaje: true } : e,
		);
		const r = generarSesion('UPPER', perfilBase({ tiene_anclaje: false }), catalogo, [], []);
		expect(r.patrones_sin_pool).toEqual([]);
		expect(r.patrones_fuera_del_plan).toEqual(['PULL_H', 'PULL_V']);
		expect(r.plan).toHaveLength(3);
	});

	it('el bloqueo en sesion va a sin_pool; el equipo, fuera del plan', () => {
		const catalogo = [
			...catalogoMinimo(),
			ejercicioBase({ id: 'ej-pull-v', patron: 'PULL_V', zonas_involucradas: ['codos'] }),
		].map((e) =>
			e.patron === 'PULL_H' || e.patron === 'PULL_V' ? { ...e, requiere_anclaje: true } : e,
		);
		const estados = [estadoBase({ ejercicio_id: 'ej-push-h', bloqueado: true })];
		const r = generarSesion('UPPER', perfilBase({ tiene_anclaje: false }), catalogo, estados, []);
		expect(r.patrones_sin_pool).toEqual(['PUSH_H']);
		expect(r.patrones_fuera_del_plan).toEqual(['PULL_H', 'PULL_V']);
	});

	it('excluye ejercicios bloqueados', () => {
		const estados = [estadoBase({ ejercicio_id: 'ej-pull-h', bloqueado: true })];
		const r = generarSesion('FULL_BODY', perfilBase(), catalogoMinimo(), estados, []);
		expect(r.patrones_sin_pool).toEqual(['PULL_H']);
	});

	it('excluye ejercicios que tocan zonas de dolor preexistente', () => {
		const perfil = perfilBase({ zonas_dolor_preexistente: ['rodillas'] });
		const r = generarSesion('FULL_BODY', perfil, catalogoMinimo(), [], []);
		expect(r.patrones_sin_pool).toEqual([]);
		expect(r.patrones_fuera_del_plan).toEqual(['SQUAT']);
	});

	it('respeta el subpatron del slot de CORE', () => {
		const catalogo = catalogoMinimo().map((e) =>
			e.id === 'ej-core' ? { ...e, subpatron: 'ANTI_ROTATION' as const } : e,
		);
		const r = generarSesion('FULL_BODY', perfilBase(), catalogo, [], []);
		expect(r.patrones_sin_pool).toEqual([]);
		expect(r.patrones_fuera_del_plan).toEqual(['CORE']);
	});

	it('la variante actual se usa aunque la otra esté menos usada', () => {
		const catalogo = [
			...catalogoMinimo().map((e) =>
				e.id === 'ej-push-h' ? { ...e, progresion_id: 'ej-push-h-2' } : e,
			),
			ejercicioBase({
				id: 'ej-push-h-2',
				patron: 'PUSH_H',
				zonas_involucradas: ['hombros'],
				regresion_id: 'ej-push-h',
			}),
		];
		const perfil = perfilBase({ variantes_actuales: { 'ej-push-h': 'ej-push-h' } });
		const estados = [
			estadoBase({ ejercicio_id: 'ej-push-h', fecha_ultimo_uso: diasAntes(10) }),
			estadoBase({ ejercicio_id: 'ej-push-h-2', fecha_ultimo_uso: diasAntes(1) }),
		];
		const recientes = [
			sesionBase({ id: 's1', fecha: diasAntes(2), ejercicios: [ejecutado('ej-push-h')] }),
		];
		const r = generarSesion('FULL_BODY', perfil, catalogo, estados, recientes);
		expect(r.plan[0].ejercicio_id).toBe('ej-push-h');
	});

	it('novedad: si todos los candidatos son recientes, cae al pool completo', () => {
		const catalogo = [
			...catalogoMinimo(),
			ejercicioBase({ id: 'ej-push-h-2', patron: 'PUSH_H', zonas_involucradas: ['hombros'] }),
		];
		const estados = [
			estadoBase({ ejercicio_id: 'ej-push-h', fecha_ultimo_uso: diasAntes(4) }),
			estadoBase({ ejercicio_id: 'ej-push-h-2', fecha_ultimo_uso: diasAntes(2) }),
		];
		const recientes = [
			sesionBase({
				id: 's1',
				fecha: diasAntes(2),
				ejercicios: [ejecutado('ej-push-h'), ejecutado('ej-push-h-2')],
			}),
		];
		const r = generarSesion('FULL_BODY', perfilBase(), catalogo, estados, recientes);
		// Del pool completo gana el de uso menos reciente.
		expect(r.plan[0].ejercicio_id).toBe('ej-push-h');
	});

	it('la ventana de historial respeta RULE-SEL-HISTORIAL-SESIONES (2)', () => {
		// ej-push-h aparece hace 3 sesiones: fuera de la ventana de 2,
		// así que sigue contando como fresco y gana por fecha más vieja.
		const catalogo = [
			...catalogoMinimo(),
			ejercicioBase({ id: 'ej-push-h-2', patron: 'PUSH_H', zonas_involucradas: ['hombros'] }),
		];
		const estados = [
			estadoBase({ ejercicio_id: 'ej-push-h', fecha_ultimo_uso: diasAntes(6) }),
			estadoBase({ ejercicio_id: 'ej-push-h-2', fecha_ultimo_uso: diasAntes(1) }),
		];
		const recientes = [
			sesionBase({ id: 's1', fecha: diasAntes(6), ejercicios: [ejecutado('ej-push-h')] }),
			sesionBase({ id: 's2', fecha: diasAntes(4), ejercicios: [] }),
			sesionBase({ id: 's3', fecha: diasAntes(2), ejercicios: [] }),
		];
		const r = generarSesion('FULL_BODY', perfilBase(), catalogo, estados, recientes);
		expect(r.plan[0].ejercicio_id).toBe('ej-push-h');
	});

	it('es determinista: mismo input produce identico output', () => {
		const catalogo = catalogoMinimo();
		const estados = [estadoBase({ ejercicio_id: 'ej-push-h', fecha_ultimo_uso: AHORA })];
		const a = generarSesion('FULL_BODY', perfilBase(), catalogo, estados, []);
		const b = generarSesion('FULL_BODY', perfilBase(), catalogo, estados, []);
		expect(a).toEqual(b);
	});

	it('UPPER usa su propio template (5 slots, sin piernas)', () => {
		const catalogo = [
			...catalogoMinimo(),
			ejercicioBase({ id: 'ej-pull-v', patron: 'PULL_V', zonas_involucradas: ['codos'] }),
		];
		const r = generarSesion('UPPER', perfilBase(), catalogo, [], []);
		expect(r.patrones_sin_pool).toEqual([]);
		expect(r.plan).toHaveLength(5);
		expect(r.plan.some((p) => p.ejercicio_id === 'ej-squat')).toBe(false);
	});
});

describe('recortarAPresupuesto (ALG-04 + REQ-PRES-*)', () => {
	it('presupuesto holgado: no toca nada', () => {
		const items: ItemPlanConPrioridad[] = [
			{ entry: { ejercicio_id: 'a', series: 3, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 90 }, prioridad: 'alta' },
			{ entry: { ejercicio_id: 'b', series: 2, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 90 }, prioridad: 'baja' },
		];
		const r = recortarAPresupuesto(items, 60 * 60, 3, 0, 2);
		expect(r.map((i) => i.entry.series)).toEqual([3, 2]);
	});

	it('presupuesto 0: devuelve el piso (solo ALTA en MIN_SERIES)', () => {
		const items: ItemPlanConPrioridad[] = [
			{ entry: { ejercicio_id: 'a', series: 4, reps_objetivo: 5, rir_objetivo: 2, descanso_segundos: 180 }, prioridad: 'alta' },
			{ entry: { ejercicio_id: 'b', series: 3, reps_objetivo: 5, rir_objetivo: 2, descanso_segundos: 180 }, prioridad: 'media' },
			{ entry: { ejercicio_id: 'c', series: 3, reps_objetivo: 5, rir_objetivo: 2, descanso_segundos: 180 }, prioridad: 'baja' },
		];
		const r = recortarAPresupuesto(items, 0, 3, 0, 2);
		// Piso: solo 'a' (alta) en MIN_SERIES. Las media y baja se quitaron.
		expect(r.map((i) => i.entry.ejercicio_id)).toEqual(['a']);
		expect(r[0].entry.series).toBe(2);
	});

	it('cascada completa: agota series por tier y luego quita ejercicios baja', () => {
		// 9 series a 120 s (10 reps x 3 s + 90): base 1080, presupuesto 600.
		// Pasada 1 baja b1, b2 y a1 a 2; pasada 2 quita b1 y quedan 4*120 = 480.
		const items: ItemPlanConPrioridad[] = [
			{ entry: { ejercicio_id: 'a1', series: 3, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 90 }, prioridad: 'alta' },
			{ entry: { ejercicio_id: 'b1', series: 3, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 90 }, prioridad: 'baja' },
			{ entry: { ejercicio_id: 'b2', series: 3, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 90 }, prioridad: 'baja' },
		];
		const r = recortarAPresupuesto(items, 600, 3, 0, 2);
		expect(r.map((i) => i.entry.ejercicio_id)).toEqual(['a1', 'b2']);
		expect(r[0].entry.series).toBe(2);
		expect(r[1].entry.series).toBe(2);
	});

	it('pasa 1 simple: baja una serie del tier mas bajo', () => {
		// 6 series a 120 s = 630, presupuesto 600: baja 3→2 deja 5*120 = 510.
		const items: ItemPlanConPrioridad[] = [
			{ entry: { ejercicio_id: 'a1', series: 3, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 90 }, prioridad: 'alta' },
			{ entry: { ejercicio_id: 'b1', series: 3, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 90 }, prioridad: 'baja' },
		];
		const r = recortarAPresupuesto(items, 600, 3, 0, 2);
		expect(r.find((i) => i.entry.ejercicio_id === 'b1')?.entry.series).toBe(2);
		expect(r.find((i) => i.entry.ejercicio_id === 'a1')?.entry.series).toBe(3);
	});

	it('pasa 2: cuando todos llegan a MIN_SERIES, quita ejercicios baja->media sin tocar alta', () => {
		// 2 alta (ya en 2) + 1 media (ya en 2) + 1 baja (ya en 2). Descanso 180.
		// Costo por serie = 5 reps x 3 s + 180 = 195. Total = 0 + 6*195 = 1170.
		// Presupuesto: 500. No entra. Pasada 1 no puede (todo en MIN). Pasada 2 quita baja primero.
		const items: ItemPlanConPrioridad[] = [
			{ entry: { ejercicio_id: 'a1', series: 2, reps_objetivo: 5, rir_objetivo: 2, descanso_segundos: 180 }, prioridad: 'alta' },
			{ entry: { ejercicio_id: 'a2', series: 2, reps_objetivo: 5, rir_objetivo: 2, descanso_segundos: 180 }, prioridad: 'alta' },
			{ entry: { ejercicio_id: 'm1', series: 2, reps_objetivo: 5, rir_objetivo: 2, descanso_segundos: 180 }, prioridad: 'media' },
			{ entry: { ejercicio_id: 'b1', series: 2, reps_objetivo: 5, rir_objetivo: 2, descanso_segundos: 180 }, prioridad: 'baja' },
		];
		const r = recortarAPresupuesto(items, 500, 3, 0, 2);
		// Las baja se quitaron, después las media, hasta entrar. Los alta se quedan.
		const ids = r.map((i) => i.entry.ejercicio_id);
		expect(ids).toContain('a1');
		expect(ids).toContain('a2');
		expect(ids).not.toContain('b1');
		expect(ids).not.toContain('m1');
	});

	it('piso: solo quedan ALTA y no entra, devuelve as-is', () => {
		// 2 alta a 4 series, 5 reps x 3 s + 180 de descanso.
		// Costo = 0 + 8*195 = 1560. Presupuesto 200.
		const items: ItemPlanConPrioridad[] = [
			{ entry: { ejercicio_id: 'a1', series: 4, reps_objetivo: 5, rir_objetivo: 2, descanso_segundos: 180 }, prioridad: 'alta' },
			{ entry: { ejercicio_id: 'a2', series: 4, reps_objetivo: 5, rir_objetivo: 2, descanso_segundos: 180 }, prioridad: 'alta' },
		];
		const r = recortarAPresupuesto(items, 200, 3, 0, 2);
		// Las alta bajan a MIN_SERIES=2 pero aún no entra. Piso: todas en 2.
		expect(r.map((i) => i.entry.ejercicio_id)).toEqual(['a1', 'a2']);
		expect(r.every((i) => i.entry.series === 2)).toBe(true);
	});

	it('determinismo: misma entrada -> mismo plan en dos llamadas', () => {
		const itemsA: ItemPlanConPrioridad[] = [
			{ entry: { ejercicio_id: 'a1', series: 3, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 90 }, prioridad: 'alta' },
			{ entry: { ejercicio_id: 'b1', series: 3, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 90 }, prioridad: 'baja' },
		];
		const itemsB = itemsA.map((i) => ({ entry: { ...i.entry }, prioridad: i.prioridad }));
		const ra = recortarAPresupuesto(itemsA, 600, 3, 0, 2);
		const rb = recortarAPresupuesto(itemsB, 600, 3, 0, 2);
		expect(ra.map((i) => i.entry.series)).toEqual(rb.map((i) => i.entry.series));
		// Pureza: la entrada no se muta (trabaja sobre una copia).
		expect(itemsA.map((i) => i.entry.series)).toEqual([3, 3]);
		expect(itemsA).toHaveLength(2);
	});
});

describe('generarSesion + presupuesto (ALG-04 REQ-PRES-007..009)', () => {
	it('45 min + hipertrofia FULL_BODY: plan intacto, 18 series', () => {
		const r = generarSesion('FULL_BODY', perfilBase({ duracion_sesion_min: 45 }), catalogoMinimo(), [], []);
		expect(r.patrones_sin_pool).toEqual([]);
		// 6 lugares x 3 = 18 series
		expect(r.plan).toHaveLength(6);
		expect(r.plan.reduce((acc, p) => acc + p.series, 0)).toBe(18);
		// Costo: 16 series de 120 s + 2 de core de 110 s = 2140 s < 2700 s.
		const items = r.plan.map((p, i) => ({
			entry: p,
			prioridad: ['alta', 'alta', 'alta', 'media', 'media', 'baja'][i] as Prioridad,
		}));
		expect(duracionEstimada(items, 3, 0, (id) => id === 'ej-core')).toBeLessThanOrEqual(45 * 60);
	});

	it('el recorte estima con parejas: con 30 min conserva las series y con 25 min gana', () => {
		const a30 = generarSesion(
			'FULL_BODY', perfilBase({ duracion_sesion_min: 30, objetivo: 'hipertrofia' }),
			catalogoMinimo(), [], [],
		);
		expect(a30.plan.reduce((acc, p) => acc + p.series, 0)).toBe(18);
		expect(a30.plan.every((p) => p.transicion_segundos === 30)).toBe(true);

		const a25 = generarSesion(
			'FULL_BODY', perfilBase({ duracion_sesion_min: 25, objetivo: 'hipertrofia' }),
			catalogoMinimo(), [], [],
		);
		const seriesConParejas = a25.plan.reduce((acc, p) => acc + p.series, 0);
		const sinParejas = a25.plan.map((p, i) => ({
			entry: {
				ejercicio_id: p.ejercicio_id,
				series: p.series,
				reps_objetivo: p.reps_objetivo,
				rir_objetivo: p.rir_objetivo,
				descanso_segundos: p.descanso_segundos,
			},
			prioridad: (['alta', 'alta', 'alta', 'media', 'media', 'baja'] as const)[i],
		}));
		const recortado = recortarAPresupuesto(
			sinParejas, 25 * 60, 3, 0, 2, (id) => id === 'ej-core', 'hipertrofia', 30,
		);
		expect(seriesConParejas).toBeGreaterThanOrEqual(
			recortado.reduce((acc, i) => acc + i.entry.series, 0),
		);
		expect(seriesConParejas).toBe(18);
	});

	it('20 min + fuerza FULL_BODY: recorta, nunca quita ALTA, respeta MIN_SERIES', () => {
		const r = generarSesion(
			'FULL_BODY',
			perfilBase({ duracion_sesion_min: 20, objetivo: 'fuerza' }),
			catalogoMinimo(),
			[],
			[],
		);
		expect(r.plan.length).toBeGreaterThan(0);
		// Las ALTA (PUSH_H, PULL_H, SQUAT en FULL_BODY) siempre presentes.
		for (const id of ['ej-push-h', 'ej-pull-h', 'ej-squat']) {
			expect(r.plan.find((p) => p.ejercicio_id === id)).toBeDefined();
		}
		// Ningún ejercicio por debajo de MIN_SERIES=2.
		for (const p of r.plan) {
			expect(p.series).toBeGreaterThanOrEqual(2);
		}
	});

	it('45 min + fuerza FULL_BODY: recorta, nunca quita ALTA', () => {
		const r = generarSesion(
			'FULL_BODY',
			perfilBase({ duracion_sesion_min: 45, objetivo: 'fuerza' }),
			catalogoMinimo(),
			[],
			[],
		);
		// Las ALTA (PUSH_H, PULL_H, SQUAT) siempre presentes.
		for (const id of ['ej-push-h', 'ej-pull-h', 'ej-squat']) {
			expect(r.plan.find((p) => p.ejercicio_id === id)).toBeDefined();
		}
	});

	it('determinismo: misma entrada -> mismo plan', () => {
		const a = generarSesion(
			'FULL_BODY',
			perfilBase({ duracion_sesion_min: 20, objetivo: 'fuerza' }),
			catalogoMinimo(),
			[],
			[],
		);
		const b = generarSesion(
			'FULL_BODY',
			perfilBase({ duracion_sesion_min: 20, objetivo: 'fuerza' }),
			catalogoMinimo(),
			[],
			[],
		);
		expect(a).toEqual(b);
	});
});

describe('generarSesion + reintroduccion gradual (ALG-04 + ALG-08)', () => {
	// 45 min + hipertrofia = plan intacto (18 series), necesario para
	// que los asserts de series no se mezclen con el recorte de presupuesto.
	const perfil = perfilBase({ duracion_sesion_min: 45, objetivo: 'hipertrofia' });

	it('reintroduccion_sesiones_restantes=2 reduce reps del plan al 50% (floor), sin tocar series', () => {
		const estados = [
			estadoBase({ ejercicio_id: 'ej-push-h', reps_objetivo: 10, reintroduccion_sesiones_restantes: 2 }),
		];
		const r = generarSesion('FULL_BODY', perfil, catalogoMinimo(), estados, []);
		const push = r.plan.find((p) => p.ejercicio_id === 'ej-push-h');
		expect(push?.reps_objetivo).toBe(5); // floor(10 * 50 / 100) = 5
		// series intactas (prioridad ALTA en hipertrofia)
		expect(push?.series).toBe(3);
	});

	it('reintroduccion_sesiones_restantes=0 o null -> plan con reps reales del estado', () => {
		const conCero = [
			estadoBase({ ejercicio_id: 'ej-push-h', reps_objetivo: 10, reintroduccion_sesiones_restantes: 0 }),
		];
		const rCero = generarSesion('FULL_BODY', perfil, catalogoMinimo(), conCero, []);
		expect(rCero.plan.find((p) => p.ejercicio_id === 'ej-push-h')?.reps_objetivo).toBe(10);

		const conNull = [
			estadoBase({ ejercicio_id: 'ej-push-h', reps_objetivo: 10, reintroduccion_sesiones_restantes: null }),
		];
		const rNull = generarSesion('FULL_BODY', perfil, catalogoMinimo(), conNull, []);
		expect(rNull.plan.find((p) => p.ejercicio_id === 'ej-push-h')?.reps_objetivo).toBe(10);

		// sin el campo: tratar como null (registros previos a esta versión)
		const conUndefined = [estadoBase({ ejercicio_id: 'ej-push-h', reps_objetivo: 10 })];
		const rUndef = generarSesion('FULL_BODY', perfil, catalogoMinimo(), conUndefined, []);
		expect(rUndef.plan.find((p) => p.ejercicio_id === 'ej-push-h')?.reps_objetivo).toBe(10);
	});

	it('con reps_objetivo=1 el límite lo sube al piso y la reducción no deja en cero', () => {
		const estados = [
			estadoBase({ ejercicio_id: 'ej-push-h', reps_objetivo: 1, reintroduccion_sesiones_restantes: 2 }),
		];
		const r = generarSesion('FULL_BODY', perfil, catalogoMinimo(), estados, []);
		expect(r.plan.find((p) => p.ejercicio_id === 'ej-push-h')?.reps_objetivo).toBe(4);
	});

	it('la reduccion NO muta el estado.reps_objetivo almacenado', () => {
		// Lo que el motor escribe al cerrar persiste en la db; la reducción
		// del plan es solo para esta sesión. La progresión acumulada vive en
		// el estado y no debe bajar.
		const estados = [
			estadoBase({ ejercicio_id: 'ej-push-h', reps_objetivo: 10, reintroduccion_sesiones_restantes: 2 }),
		];
		const r = generarSesion('FULL_BODY', perfil, catalogoMinimo(), estados, []);
		// la entrada del array estados original no se toca
		expect(estados[0].reps_objetivo).toBe(10);
		// el plan lleva 5 (reducción) sin tocar el estado
		expect(r.plan.find((p) => p.ejercicio_id === 'ej-push-h')?.reps_objetivo).toBe(5);
	});

	it('reintroduccion_sesiones_restantes=1 todavia aplica la reduccion (es > 0)', () => {
		const estados = [
			estadoBase({ ejercicio_id: 'ej-push-h', reps_objetivo: 10, reintroduccion_sesiones_restantes: 1 }),
		];
		const r = generarSesion('FULL_BODY', perfil, catalogoMinimo(), estados, []);
		expect(r.plan.find((p) => p.ejercicio_id === 'ej-push-h')?.reps_objetivo).toBe(5);
	});

	it('ejercicio bloqueado no entra al plan aunque tenga reintroduccion pendiente', () => {
		// Caso defensa (ALG-08): re-bloqueado durante reintroducción. El
		// contador puede tener un valor residual, pero el ejercicio no
		// debe contar ni recibir reducción.
		const estados = [
			estadoBase({
				ejercicio_id: 'ej-push-h',
				bloqueado: true,
				reps_objetivo: 10,
				reintroduccion_sesiones_restantes: 1,
			}),
		];
		const r = generarSesion('FULL_BODY', perfil, catalogoMinimo(), estados, []);
		expect(r.plan.find((p) => p.ejercicio_id === 'ej-push-h')).toBeUndefined();
		expect(r.patrones_sin_pool).toContain('PUSH_H');
	});
});

describe('variante actual en la generación (P4, P5 y P13)', () => {
	it('el avanzado con resistencia recibe la estándar y la pica con pies elevados en cinco sesiones', () => {
		const perfil = perfilDeNivel('avanzado', 'resistencia');
		for (let i = 0; i < 5; i++) {
			const r = generarSesion('FULL_BODY', perfil, catalogoReal, [], []);
			expect(r.plan.find((p) => catalogoReal.find((e) => e.id === p.ejercicio_id)?.patron === 'PUSH_H')?.ejercicio_id).toBe(ESTANDAR);
			expect(r.plan.find((p) => catalogoReal.find((e) => e.id === p.ejercicio_id)?.patron === 'PUSH_V')?.ejercicio_id).toBe(PIES);
		}
	});

	it('el intermedio con hipertrofia recibe la estándar en cinco sesiones', () => {
		const perfil = perfilDeNivel('intermedio', 'hipertrofia');
		for (let i = 0; i < 5; i++) {
			const r = generarSesion('FULL_BODY', perfil, catalogoReal, [], []);
			expect(r.plan.some((p) => p.ejercicio_id === ESTANDAR)).toBe(true);
			expect(r.plan.some((p) => p.ejercicio_id === RODILLAS)).toBe(false);
		}
	});

	it('quien bajó de la estándar a la de rodillas recibe la de rodillas en cinco sesiones', () => {
		// El nivel de PUSH daría la estándar; la bajada a mano guarda la
		// de rodillas y esa es la que manda en la generación.
		const perfil = perfilDeNivel('intermedio', 'fuerza');
		perfil.nivel_experiencia = 'principiante';
		perfil.variantes_actuales = { ...perfil.variantes_actuales, [PUSH_H]: RODILLAS };
		const estados = [
			estadoBase({ ejercicio_id: ESTANDAR, fecha_ultimo_uso: AHORA - 2 * 86_400_000 }),
			estadoBase({ ejercicio_id: RODILLAS, fecha_ultimo_uso: AHORA }),
		];
		for (let i = 0; i < 5; i++) {
			const r = generarSesion('FULL_BODY', perfil, catalogoReal, estados, []);
			expect(r.plan.some((p) => p.ejercicio_id === RODILLAS)).toBe(true);
			expect(r.plan.some((p) => p.ejercicio_id === ESTANDAR)).toBe(false);
		}
	});

	it('la variante actual sale con su motivo y el respaldo con el suyo', () => {
		const perfil = perfilDeNivel('avanzado', 'fuerza');
		const actual = generarSesion('FULL_BODY', perfil, catalogoReal, [], []);
		expect(actual.plan.find((p) => p.ejercicio_id === ESTANDAR)?.motivos).toContain('R-SEL-08');

		const estados = [estadoBase({ ejercicio_id: ESTANDAR, bloqueado: true })];
		const respaldo = generarSesion('FULL_BODY', perfil, catalogoReal, estados, []);
		const push = respaldo.plan.find((p) => p.ejercicio_id.startsWith('ej-00'));
		expect(push?.ejercicio_id).toBe(RODILLAS);
		expect(push?.motivos).toContain('R-SEL-09');
		expect(push?.motivos).not.toContain('R-SEL-08');
	});

	it('si la actual y todas las más fáciles están en pausa, el lugar queda sin ejercicio', () => {
		const perfil = perfilDeNivel('principiante', 'hipertrofia');
		const estados = [PUSH_H, 'ej-002-push-h-flexion-inclinada', RODILLAS].map((ejercicio_id) =>
			estadoBase({ ejercicio_id, bloqueado: true }),
		);
		const r = generarSesion('FULL_BODY', perfil, catalogoReal, estados, []);
		expect(r.patrones_sin_pool).toContain('PUSH_H');
		expect(r.plan.some((p) => p.ejercicio_id === RODILLAS)).toBe(false);
	});

	it('el equipo y el dolor declarado siguen dejando fuera lo que dejaban fuera', () => {
		const sinAnclaje = perfilDeNivel('avanzado', 'fuerza');
		sinAnclaje.tiene_anclaje = false;
		const r = generarSesion('UPPER', sinAnclaje, catalogoReal, [], []);
		expect(r.patrones_fuera_del_plan).toContain('PULL_H');
		expect(r.patrones_fuera_del_plan).toContain('PULL_V');

		const conDolor = perfilDeNivel('principiante', 'fuerza');
		conDolor.zonas_dolor_preexistente = ['rodillas'];
		const conDolorResultado = generarSesion('FULL_BODY', conDolor, catalogoReal, [], []);
		expect(conDolorResultado.patrones_fuera_del_plan).toContain('SQUAT');
	});
});

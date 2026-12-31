// @vitest-environment jsdom
// Matriz de perfiles: la primera semana sale sana también fuera del
// caso feliz. Cada perfil nace de respuestas del registro
// (construirPerfil) y cada sesión del generador real con el catálogo
// real; el tipo de cada día lo da determinarTipoSesion.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { construirPerfil } from '$lib/onboarding/finalizar';
import { generarSesion } from '$lib/motor/generador';
import { duracionEstimada } from '$lib/motor/presupuesto';
import type { GeneracionResultado } from '$lib/motor/generador';
import { determinarTipoSesion } from '$lib/motor/split';
import { grupoDePatron } from '$lib/motor/evaluacion';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { CatalogoSchema } from '$lib/catalogo/schema';
import { rules } from '$lib/motor/reglas';
import type { Perfil, SesionCompletada, TipoSesion } from '$lib/motor/schema';
import type { EstadoOnboarding } from '$lib/onboarding/estado';
import { estadoOnboardingCompleto } from '../../../tests/fixtures/onboarding-base';
import { sesionBase } from '../../../tests/fixtures/sesion-base';
import { AHORA, DIA_MS } from '../../../tests/fixtures/ahora';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };

const catalogo = CatalogoSchema.parse(catalogoRaw).ejercicios;
const porId = new Map(catalogo.map((e) => [e.id, e]));

// Extremos que ofrece el registro (disponibilidad/+page.svelte,
// listas DIAS y DURACIONES): se citan acá, no se inventan.
const DIAS_MIN = 2;
const DIAS_MAX = 5;
const MINUTOS_MIN = 20;
const MINUTOS_MAX = 45;

interface SesionSemana {
	tipo: TipoSesion;
	resultado: GeneracionResultado;
}

interface CasoPerfil {
	perfil: Perfil;
	sesiones: SesionSemana[];
}

// Primera semana desde cero, como la vista previa del alta: sin
// estados ni historial; solo el tipo alterna según el día anterior.
function armarSemana(respuestas: Partial<EstadoOnboarding>): CasoPerfil {
	const construido = construirPerfil(estadoOnboardingCompleto(respuestas), AHORA);
	const perfil: Perfil = { ...construido.perfil, id: 1 };
	const sesiones: SesionSemana[] = [];
	let ultima: SesionCompletada | null = null;
	for (let dia = 0; dia < perfil.dias_semana; dia++) {
		const tipo = determinarTipoSesion(perfil.split, ultima);
		sesiones.push({ tipo, resultado: generarSesion(tipo, perfil, catalogo, []) });
		ultima = sesionBase({ id: `matriz-dia-${dia + 1}`, fecha: AHORA + dia * DIA_MS, tipo });
	}
	return { perfil, sesiones };
}

// Recorre el plan de cada sesión ya probado no vacío; con plan vacío
// exige la explicación del generador en lugar de mirar ejercicios.
function paraCadaEjercicio(
	nombre: string,
	sesiones: SesionSemana[],
	fn: (donde: string, ejercicioId: string) => void,
): number {
	let vistos = 0;
	sesiones.forEach((s, dia) => {
		const donde = `${nombre} día ${dia + 1} (${s.tipo})`;
		if (s.resultado.plan.length === 0) {
			const explicado =
				s.resultado.patrones_sin_pool.length + s.resultado.patrones_fuera_del_plan.length;
			expect(explicado, `${donde}: plan vacío sin explicación`).toBeGreaterThan(0);
			return;
		}
		for (const item of s.resultado.plan) {
			fn(donde, item.ejercicio_id);
			vistos += 1;
		}
	});
	return vistos;
}

function comprobarMatriz(nombre: string, caso: () => CasoPerfil): void {
	describe(nombre, () => {
		it('ningún ejercicio toca una zona de dolor declarada', () => {
			const { perfil, sesiones } = caso();
			if (perfil.zonas_dolor_preexistente.length === 0) {
				expect(perfil.zonas_dolor_preexistente, `${nombre}: sin dolor declarado`).toEqual([]);
				return;
			}
			const vistos = paraCadaEjercicio(nombre, sesiones, (donde, id) => {
				const ejercicio = porId.get(id)!;
				for (const zona of perfil.zonas_dolor_preexistente) {
					expect(ejercicio.zonas_involucradas, `${donde} ${id} toca ${zona}`).not.toContain(zona);
				}
			});
			expect(vistos, `${nombre}: semana sin ejercicios para mirar`).toBeGreaterThan(0);
		});

		it('sin barra, ningún ejercicio pide anclaje', () => {
			const { perfil, sesiones } = caso();
			if (perfil.tiene_anclaje) {
				expect(perfil.tiene_anclaje, `${nombre}: con anclaje`).toBe(true);
			}
			const vistos = paraCadaEjercicio(nombre, sesiones, (donde, id) => {
				if (porId.get(id)!.requiere_anclaje) {
					expect(perfil.tiene_anclaje, `${donde} ${id} pide anclaje`).toBe(true);
				}
			});
			if (!perfil.tiene_anclaje) {
				expect(vistos, `${nombre}: semana sin ejercicios para mirar`).toBeGreaterThan(0);
			}
		});

		it('en un grupo que empezó desde la base, cada ejercicio de ese grupo es base de su cadena', () => {
			const { perfil, sesiones } = caso();
			const base = new Set(perfil.grupos_desde_base ?? []);
			if (base.size === 0) {
				expect(perfil.grupos_desde_base ?? [], `${nombre}: sin grupos desde la base`).toEqual([]);
				return;
			}
			let mirados = 0;
			paraCadaEjercicio(nombre, sesiones, (donde, id) => {
				const ejercicio = porId.get(id)!;
				if (!base.has(grupoDePatron(ejercicio.patron))) return;
				expect(ejercicio.regresion_id, `${donde} ${id} no es base de su cadena`).toBeNull();
				mirados += 1;
			});
			expect(mirados, `${nombre}: ningún ejercicio de grupo base en la semana`).toBeGreaterThan(0);
		});

		it('ningún ejercicio se repite dentro de la sesión', () => {
			const { sesiones } = caso();
			sesiones.forEach((s, dia) => {
				const donde = `${nombre} día ${dia + 1} (${s.tipo})`;
				if (s.resultado.plan.length === 0) {
					const explicado =
						s.resultado.patrones_sin_pool.length + s.resultado.patrones_fuera_del_plan.length;
					expect(explicado, `${donde}: plan vacío sin explicación`).toBeGreaterThan(0);
					return;
				}
				const ids = s.resultado.plan.map((p) => p.ejercicio_id);
				expect(new Set(ids).size, `${donde}: repetidos (${ids.join(', ')})`).toBe(ids.length);
			});
		});

		it('la sesión trae al menos un ejercicio, o el resultado dice por qué no', () => {
			const { sesiones } = caso();
			sesiones.forEach((s, dia) => {
				const donde = `${nombre} día ${dia + 1} (${s.tipo})`;
				const fuera = [...s.resultado.patrones_sin_pool, ...s.resultado.patrones_fuera_del_plan];
				const vale = s.resultado.plan.length > 0 || fuera.length > 0;
				expect(vale, `${donde}: plan vacío sin explicación (fuera: ${fuera.join(', ')})`).toBe(true);
			});
		});

		it('la duración estimada no pasa de los minutos elegidos', () => {
			const { perfil, sesiones } = caso();
			const segPorRep = rules.presupuesto['RULE-PRESUPUESTO-SEG-POR-REPETICION'];
			const calentamiento = rules.presupuesto['RULE-PRESUPUESTO-CALENTAMIENTO-SEG'];
			const esPorTiempo = (id: string): boolean => porId.get(id)?.medido_en === 'segundos';
			sesiones.forEach((s, dia) => {
				const donde = `${nombre} día ${dia + 1} (${s.tipo})`;
				// La prioridad no entra en la suma: solo series y descanso.
				const items = s.resultado.plan.map((entry) => ({ entry, prioridad: 'alta' as const }));
				const estimada = duracionEstimada(items, segPorRep, calentamiento, esPorTiempo);
				const tope = perfil.duracion_sesion_min * 60;
				expect(estimada, `${donde}: ${estimada}s pasa los ${tope}s`).toBeLessThanOrEqual(tope);
			});
		});

		it('generar dos veces con las mismas entradas da el mismo plan', () => {
			const { perfil, sesiones } = caso();
			sesiones.forEach((s) => {
				const donde = `${nombre} (${s.tipo})`;
				expect(
					generarSesion(s.tipo, perfil, catalogo, []),
					`${donde}: cambió entre llamadas`,
				).toEqual(s.resultado);
			});
		});
	});
}

describe('matriz de perfiles: semanas sanas fuera del caso feliz', () => {
	let feliz: CasoPerfil;
	let sinBarra: CasoPerfil;
	let todoCero: CasoPerfil;
	let avanzado: CasoPerfil;
	let hombrosMunecas: CasoPerfil;

	beforeAll(() => {
		establecerCatalogo(catalogo);
		feliz = armarSemana({
			dias_semana: 3,
			duracion_sesion_min: 45,
			tiene_anclaje: true,
			zonas_dolor_preexistente: [],
			reps_push: 10,
			reps_pull: 6,
			reps_legs: 25,
			segundos_core: 40,
		});
		sinBarra = armarSemana({
			dias_semana: 3,
			duracion_sesion_min: 30,
			tiene_anclaje: false,
			zonas_dolor_preexistente: ['muñecas'],
			reps_push: null,
			reps_pull: null,
			reps_legs: 0,
			segundos_core: 20,
		});
		todoCero = armarSemana({
			dias_semana: DIAS_MIN,
			duracion_sesion_min: MINUTOS_MIN,
			tiene_anclaje: true,
			zonas_dolor_preexistente: ['rodillas', 'lumbar'],
			reps_push: 0,
			reps_pull: 0,
			reps_legs: null,
			segundos_core: 0,
		});
		avanzado = armarSemana({
			dias_semana: DIAS_MAX,
			duracion_sesion_min: MINUTOS_MAX,
			tiene_anclaje: true,
			zonas_dolor_preexistente: [],
			reps_push: 20,
			reps_pull: 12,
			reps_legs: 50,
			segundos_core: 90,
		});
		hombrosMunecas = armarSemana({
			dias_semana: 3,
			duracion_sesion_min: 30,
			tiene_anclaje: true,
			zonas_dolor_preexistente: ['hombros', 'muñecas'],
			reps_push: null,
			reps_pull: null,
			reps_legs: 20,
			segundos_core: 30,
		});
	});

	afterAll(() => {
		establecerCatalogo([]);
	});

	comprobarMatriz(
		'feliz: 3 días de 45 minutos, con barra, sin dolor y valores medios',
		() => feliz,
	);
	comprobarMatriz('sin barra, con dolor de muñecas y 0 en piernas', () => sinBarra);
	comprobarMatriz(
		'todo en 0, con dolor de rodillas y lumbar, mínimo de días y minutos',
		() => todoCero,
	);
	comprobarMatriz('avanzado: máximo de días y minutos, con barra y valores altos', () => avanzado);
	comprobarMatriz('dolor en hombros y muñecas a la vez, con barra', () => hombrosMunecas);
});

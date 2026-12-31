// Cierre del onboarding: ensambla el Perfil via
// evaluación + split, persiste, limpia estado. `ahora` por argumento
// para no depender de Date.now() (tests deterministas).

import type { EstadoOnboarding } from '$lib/onboarding/estado';
import { reiniciar } from '$lib/onboarding/estado';
import { evaluarNivelInicial } from '$lib/motor/evaluacion';
import type { EntradaEvaluacion, ResultadoEvaluacion, GrupoEvaluable } from '$lib/motor/evaluacion';
import { grupoVaciadoPorDolor, PATRONES_POR_GRUPO } from '$lib/motor/evaluacion';
import { obtenerCatalogo } from '$lib/catalogo/estado';
import { variantesIniciales, ID_BASE_PRUEBA } from '$lib/motor/variante-actual';
import { parametrosDeObjetivo } from '$lib/motor/reglas';
import { elegirSplit } from '$lib/motor/split';
import type { AjusteDesbalance, Nivel, Perfil, Zona } from '$lib/motor/schema';
import { guardarPerfil } from '$lib/db/perfil';
import { crearError } from '$lib/errores/crear';

// Perfil armado sin persistir: lo usa finalizar (que guarda) y el
// resumen del alta (que muestra la vista previa antes de guardar).
export interface PerfilConstruido {
	perfil: Omit<Perfil, 'id'>;
	omitidos: Set<GrupoEvaluable>;
}

export function construirPerfil(estado: EstadoOnboarding, ahora: number): PerfilConstruido {
	const omitidos = calcularGruposOmitidosPorDolor(estado);
	validarCamposRequeridos(estado, omitidos);

	const reps_pull = estado.reps_pull ?? 0;
	// Tras las guardas, un null solo puede ser prueba salteada por dolor.
	const vPush = estado.reps_push ?? 0;
	const vLegs = estado.reps_legs ?? 0;
	const vCore = estado.segundos_core ?? 0;
	// Copia plana: el array puede llegar como proxy reactivo de Svelte 5
	// (bind:group en la página) e IndexedDB no clona proxies.
	const zonas_dolor = [...(estado.zonas_dolor_preexistente ?? [])];
	const fecha_disc = estado.fecha_aceptacion_disclaimer ?? ahora;

	const entrada: EntradaEvaluacion = {
		reps_push: vPush,
		reps_pull,
		reps_legs: vLegs,
		segundos_core: vCore,
		tiene_anclaje: estado.tiene_anclaje,
	};
	const { nivel_global, evaluacion_por_patron, ajuste_desbalance_activo }: ResultadoEvaluacion =
		evaluarNivelInicial(entrada, ahora);

	const grupos_desde_base = calcularGruposDesdeBase(
		{ vPush, repsPull: reps_pull, vLegs, vCore, tieneAnclaje: estado.tiene_anclaje },
		omitidos,
	);

	const perfil = armarPerfil(
		estado,
		ahora,
		nivel_global,
		evaluacion_por_patron,
		ajuste_desbalance_activo,
		grupos_desde_base,
		zonas_dolor,
		fecha_disc,
	);

	return { perfil, omitidos };
}

function resultadosDePrueba(estado: EstadoConRequeridos): NonNullable<Perfil['resultados_prueba']> {
	const resultados: NonNullable<Perfil['resultados_prueba']> = {};
	if (estado.reps_push !== null) resultados.PUSH = estado.reps_push;
	if (estado.tiene_anclaje && estado.reps_pull !== null) resultados.PULL = estado.reps_pull;
	if (estado.reps_legs !== null) resultados.LEGS = estado.reps_legs;
	if (estado.segundos_core !== null) resultados.CORE = estado.segundos_core;
	return resultados;
}

type EstadoConRequeridos = EstadoOnboarding & {
	nombre: NonNullable<EstadoOnboarding['nombre']>;
	anio_nacimiento: NonNullable<EstadoOnboarding['anio_nacimiento']>;
	objetivo: NonNullable<EstadoOnboarding['objetivo']>;
	tiene_anclaje: NonNullable<EstadoOnboarding['tiene_anclaje']>;
	dias_semana: NonNullable<EstadoOnboarding['dias_semana']>;
	duracion_sesion_min: NonNullable<EstadoOnboarding['duracion_sesion_min']>;
};

function validarCamposRequeridos(
	estado: EstadoOnboarding,
	omitidos: Set<GrupoEvaluable>,
): asserts estado is EstadoConRequeridos {
	// Validar requeridos. Sin "!": si un campo llega null, se lanza
	// aquí con nombre, no fluye al motor como 0.
	if (
		estado.nombre === null ||
		estado.anio_nacimiento === null ||
		estado.objetivo === null ||
		estado.tiene_anclaje === null ||
		estado.dias_semana === null ||
		estado.duracion_sesion_min === null
	) {
		throw new TypeError('EstadoOnboarding incompleto: campos requeridos nulos');
	}

	if (estado.reps_push === null && !omitidos.has('PUSH'))
		throw new TypeError('EstadoOnboarding incompleto: reps_push');
	if (estado.reps_legs === null && !omitidos.has('LEGS'))
		throw new TypeError('EstadoOnboarding incompleto: reps_legs');
	if (estado.segundos_core === null && !omitidos.has('CORE'))
		throw new TypeError('EstadoOnboarding incompleto: segundos_core');
	if (estado.tiene_anclaje && estado.reps_pull === null && !omitidos.has('PULL')) {
		throw new TypeError('EstadoOnboarding incompleto: reps_pull');
	}
}

function calcularGruposOmitidosPorDolor(estado: EstadoOnboarding): Set<GrupoEvaluable> {
	// Prueba salteada por dolor: vale 0 y no exige respuesta ni base.
	const omitidos = new Set<GrupoEvaluable>();
	const catalogo = obtenerCatalogo();
	if (catalogo.length > 0) {
		const zonas = estado.zonas_dolor_preexistente ?? [];
		for (const grupo of Object.keys(PATRONES_POR_GRUPO) as GrupoEvaluable[]) {
			if (grupoVaciadoPorDolor(grupo, zonas, catalogo)) omitidos.add(grupo);
		}
	}
	return omitidos;
}

function calcularGruposDesdeBase(
	valores: {
		vPush: number;
		repsPull: number;
		vLegs: number;
		vCore: number;
		tieneAnclaje: boolean;
	},
	omitidos: Set<GrupoEvaluable>,
): GrupoEvaluable[] {
	// Prueba en 0 = arranca desde la base de cada cadena del grupo.
	// Pull solo si se probó (con anclaje reps_pull nunca es null).
	const grupos_desde_base: GrupoEvaluable[] = [];
	if (valores.vPush === 0 && !omitidos.has('PUSH')) grupos_desde_base.push('PUSH');
	if (valores.tieneAnclaje && valores.repsPull === 0 && !omitidos.has('PULL'))
		grupos_desde_base.push('PULL');
	if (valores.vLegs === 0 && !omitidos.has('LEGS')) grupos_desde_base.push('LEGS');
	if (valores.vCore === 0 && !omitidos.has('CORE')) grupos_desde_base.push('CORE');
	return grupos_desde_base;
}

function armarPerfil(
	estado: EstadoConRequeridos,
	ahora: number,
	nivelGlobal: Nivel,
	evaluacionPorPatron: ResultadoEvaluacion['evaluacion_por_patron'],
	ajusteDesbalance: AjusteDesbalance | null,
	gruposDesdeBase: GrupoEvaluable[],
	zonasDolor: Zona[],
	fechaDisc: number,
): Omit<Perfil, 'id'> {
	const cantidades = {
		[ID_BASE_PRUEBA.PUSH]: estado.reps_push,
		[ID_BASE_PRUEBA.PULL]: estado.reps_pull,
		[ID_BASE_PRUEBA.LEGS]: estado.reps_legs,
		[ID_BASE_PRUEBA.CORE]: estado.segundos_core,
	};
	const variantes_actuales = variantesIniciales(
		{
			evaluacion_por_patron: evaluacionPorPatron,
			grupos_desde_base: gruposDesdeBase,
			tiene_anclaje: estado.tiene_anclaje,
			zonas_dolor_preexistente: zonasDolor,
		},
		obtenerCatalogo(),
		cantidades,
		parametrosDeObjetivo(estado.objetivo),
	);
	return {
		nombre: estado.nombre,
		anio_nacimiento: estado.anio_nacimiento,
		...(estado.peso_kg !== null ? { peso_kg: estado.peso_kg } : {}),
		...(estado.altura_cm !== null ? { altura_cm: estado.altura_cm } : {}),
		disclaimer_aceptado: estado.disclaimer_aceptado,
		fecha_aceptacion_disclaimer: fechaDisc,
		objetivo: estado.objetivo,
		nivel_experiencia: nivelGlobal,
		evaluacion_por_patron: evaluacionPorPatron,
		resultados_prueba: resultadosDePrueba(estado),
		grupos_desde_base: gruposDesdeBase,
		variantes_actuales,
		ajuste_desbalance_activo: ajusteDesbalance,
		fecha_evaluacion: ahora,
		dias_semana: estado.dias_semana,
		duracion_sesion_min: estado.duracion_sesion_min,
		split: elegirSplit(estado.dias_semana, nivelGlobal).split,
		zonas_dolor_preexistente: zonasDolor,
		tiene_anclaje: estado.tiene_anclaje,
		fecha_primera_sesion: null,
	};
}

export async function finalizar(
	estado: EstadoOnboarding,
	ahora: number,
): Promise<Perfil> {
	const { perfil } = construirPerfil(estado, ahora);

	try {
		await guardarPerfil(perfil);
	} catch (error) {
		throw crearError('ERR-DB-WRITE', 'Error al guardar perfil', error);
	}

	// Limpiar estado solo tras persistencia exitosa.
	reiniciar();

	return { id: 1, ...perfil };
}

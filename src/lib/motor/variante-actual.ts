// Variante actual de cada cadena del catálogo. Reúne lo puro: la cadena de
// un ejercicio, la variante inicial, la de migración, la elección con
// respaldo y la relación de un ejercicio con la persona. Su única razón
// para cambiar es cómo se decide la variante actual de una persona.

import type { Ejercicio, EstadoEjercicio, Perfil } from './schema.js';
import { grupoDePatron, nivelNumerico } from './evaluacion.js';
import { esMovimientoFuera } from './movimientos-fuera.js';
import type { ParametrosObjetivo } from './reglas.js';

// Cadenas con prueba en el registro. El id del ejercicio de la prueba se
// busca en el catálogo: si no está, la cadena conserva su variante de hoy.
export const ID_BASE_PRUEBA = {
	PUSH: 'ej-001-push-h-flexion-pared',
	PULL: 'ej-021-pull-h-remo-rodillas',
	LEGS: 'ej-041-squat-sentadilla-silla',
	CORE: 'ej-071-core-plancha-rodillas',
} as const;

const PRUEBA_POR_BASE: Readonly<Record<string, string>> = {
	[ID_BASE_PRUEBA.PUSH]: 'ej-004-push-h-flexion-estandar',
	[ID_BASE_PRUEBA.PULL]: 'ej-020-pull-h-remo-suspension',
	[ID_BASE_PRUEBA.LEGS]: 'ej-040-squat-sentadilla',
	[ID_BASE_PRUEBA.CORE]: 'ej-070-core-plancha',
};

type DatosVariante = Pick<
	Perfil,
	| 'evaluacion_por_patron'
	| 'grupos_desde_base'
	| 'tiene_anclaje'
	| 'zonas_dolor_preexistente'
>;

// Permitida = no pide un equipo ausente ni involucra una zona que la
// persona marcó con dolor al registrarse. Es el filtro permanente; el
// bloqueo de una sesión es temporal y no entra aquí.
function esPermitida(ejercicio: Ejercicio, perfil: DatosVariante): boolean {
	return (
		(!ejercicio.requiere_anclaje || perfil.tiene_anclaje) &&
		ejercicio.zonas_involucradas.every((z) => !perfil.zonas_dolor_preexistente.includes(z))
	);
}

// Cadena de un ejercicio, de la base al extremo más exigente. Una
// referencia colgada o un ciclo corta el recorrido donde está.
export function cadenaDe(ejercicio: Ejercicio, catalogo: readonly Ejercicio[]): Ejercicio[] {
	const porId = new Map(catalogo.map((e) => [e.id, e]));
	let base = ejercicio;
	const vistosAtras = new Set([ejercicio.id]);
	for (;;) {
		const anteriorId = base.regresion_id;
		if (anteriorId === null) break;
		const anterior = porId.get(anteriorId);
		if (anterior === undefined || vistosAtras.has(anteriorId)) break;
		vistosAtras.add(anteriorId);
		base = anterior;
	}
	const cadena = [base];
	const vistosAdelante = new Set([base.id]);
	for (;;) {
		const siguienteId = cadena[cadena.length - 1].progresion_id;
		if (siguienteId === null) break;
		const siguiente = porId.get(siguienteId);
		if (siguiente === undefined || vistosAdelante.has(siguienteId)) break;
		vistosAdelante.add(siguienteId);
		cadena.push(siguiente);
	}
	return cadena;
}

export function idBaseDe(ejercicio: Ejercicio, catalogo: readonly Ejercicio[]): string {
	return cadenaDe(ejercicio, catalogo)[0]?.id ?? ejercicio.id;
}

// Variante inicial: la más exigente entre las que permiten el equipo y
// el dolor declarado cuyo nivel no supera el del grupo; si el grupo
// arranca desde la base, la primera permitida.
export function varianteInicialDe(
	ejercicio: Ejercicio,
	perfil: DatosVariante,
	catalogo: readonly Ejercicio[],
): Ejercicio {
	const cadena = cadenaDe(ejercicio, catalogo);
	const permitidas = cadena.filter((e) => esPermitida(e, perfil));
	if ((perfil.grupos_desde_base ?? []).includes(grupoDePatron(ejercicio.patron))) {
		return permitidas[0] ?? cadena[0];
	}
	const nivel = nivelNumerico(perfil.evaluacion_por_patron[grupoDePatron(ejercicio.patron)]);
	const dentroDelNivel = permitidas.filter((e) => nivelNumerico(e.nivel_requerido) <= nivel);
	return dentroDelNivel[dentroDelNivel.length - 1] ?? permitidas[0] ?? cadena[0];
}

// La prueba del registro puede pedir una variante más accesible que la
// que fija el nivel. Solo baja: si la prueba alcanza o la de hoy ya es más
// fácil, se queda la de hoy.
export function varianteInicialConObjetivo(
	ejercicio: Ejercicio,
	perfil: DatosVariante,
	catalogo: readonly Ejercicio[],
	cantidadPrueba: number,
	params: ParametrosObjetivo,
): Ejercicio {
	const deHoy = varianteInicialDe(ejercicio, perfil, catalogo);
	const idPrueba = PRUEBA_POR_BASE[idBaseDe(ejercicio, catalogo)];
	const prueba = idPrueba === undefined ? undefined : catalogo.find((e) => e.id === idPrueba);
	if (prueba === undefined) return deHoy;

	const cadena = cadenaDe(ejercicio, catalogo);
	const indiceHoy = cadena.findIndex((e) => e.id === deHoy.id);
	const indicePrueba = cadena.findIndex((e) => e.id === prueba.id);
	if (indiceHoy < 0 || indicePrueba < 0 || indiceHoy < indicePrueba) return deHoy;

	const necesario =
		prueba.medido_en === 'segundos'
			? params.seg_min + params.rir * params.paso_seg
			: params.reps_min + params.rir;
	if (cantidadPrueba >= necesario) return deHoy;

	const masFaciles = cadena.slice(0, indicePrueba).filter((e) => esPermitida(e, perfil));
	return masFaciles[masFaciles.length - 1] ?? deHoy;
}

export function variantesIniciales(
	perfil: DatosVariante,
	catalogo: readonly Ejercicio[],
	cantidades?: Readonly<Record<string, number | null | undefined>>,
	params?: ParametrosObjetivo,
): Record<string, string> {
	const variantes: Record<string, string> = {};
	for (const base of catalogo.filter((e) => e.regresion_id === null)) {
		const cantidad = cantidades?.[base.id];
		variantes[base.id] =
			cantidad !== undefined && cantidad !== null && params !== undefined
				? varianteInicialConObjetivo(base, perfil, catalogo, cantidad, params).id
				: varianteInicialDe(base, perfil, catalogo).id;
	}
	return variantes;
}

// Migración de un perfil sin variantes guardadas: la usada más
// recientemente de cada cadena, o la inicial si ninguna se usó. El desempate
// por id hace la migración determinista.
export function variantesDeMigracion(
	perfil: DatosVariante,
	estados: readonly EstadoEjercicio[],
	catalogo: readonly Ejercicio[],
): Record<string, string> {
	const variantes: Record<string, string> = {};
	for (const base of catalogo.filter((e) => e.regresion_id === null)) {
		const ids = new Set(cadenaDe(base, catalogo).map((e) => e.id));
		const usadas = estados
			.filter((e) => ids.has(e.ejercicio_id) && e.fecha_ultimo_uso !== null)
			.sort(
				(a, b) =>
					b.fecha_ultimo_uso! - a.fecha_ultimo_uso! ||
					a.ejercicio_id.localeCompare(b.ejercicio_id),
			);
		variantes[base.id] = usadas[0]?.ejercicio_id ?? varianteInicialDe(base, perfil, catalogo).id;
	}
	return variantes;
}

// La variante que la sesión usa de verdad: la guardada si el equipo y el
// dolor declarado la permiten, si no la anterior permitida de la cadena.
// La inicial es el respaldo para perfiles viejos o copias sin todas las
// claves.
export function idVarianteActualDe(
	ejercicio: Ejercicio,
	perfil: Perfil,
	catalogo: readonly Ejercicio[],
): string {
	const guardada =
		perfil.variantes_actuales?.[idBaseDe(ejercicio, catalogo)] ??
		varianteInicialDe(ejercicio, perfil, catalogo).id;
	const permitidas = new Set(
		cadenaDe(ejercicio, catalogo).filter((e) => esPermitida(e, perfil)).map((e) => e.id),
	);
	const usada = elegirVarianteDisponible(
		catalogo.find((e) => e.id === guardada) ?? ejercicio,
		permitidas,
		catalogo,
	);
	return usada.ejercicio?.id ?? guardada;
}

export interface EleccionVariante {
	ejercicio: Ejercicio | null;
	esRespaldo: boolean;
}

// Si la actual no está disponible, baja a la más exigente de las más
// fáciles que sí lo estén. Nunca elige una más difícil.
export function elegirVarianteDisponible(
	actual: Ejercicio,
	disponibles: ReadonlySet<string>,
	catalogo: readonly Ejercicio[],
): EleccionVariante {
	if (disponibles.has(actual.id)) return { ejercicio: actual, esRespaldo: false };
	const cadena = cadenaDe(actual, catalogo);
	const indice = cadena.findIndex((e) => e.id === actual.id);
	const masFaciles = cadena.slice(0, indice < 0 ? 0 : indice).filter((e) => disponibles.has(e.id));
	const elegida = masFaciles[masFaciles.length - 1] ?? null;
	return { ejercicio: elegida, esRespaldo: elegida !== null };
}

export type RelacionVariante =
	| 'actual'
	| 'anterior_superada'
	| 'siguiente'
	| 'mas_adelante'
	| 'fuera_por_equipo'
	| 'fuera_por_dolor'
	| 'en_pausa_por_dolor'
	| 'fuera_por_eleccion';

// Relación de un ejercicio con la persona. Primero lo que impide
// entrenarlo, después su posición en la cadena respecto de la variante
// que la sesión usa de verdad.
export function relacionConPersona(
	ejercicio: Ejercicio,
	perfil: Perfil,
	estados: readonly EstadoEjercicio[],
	catalogo: readonly Ejercicio[],
): RelacionVariante {
	if (estados.some((e) => e.ejercicio_id === ejercicio.id && e.bloqueado)) return 'en_pausa_por_dolor';
	if (ejercicio.requiere_anclaje && !perfil.tiene_anclaje) return 'fuera_por_equipo';
	if (ejercicio.zonas_involucradas.some((z) => perfil.zonas_dolor_preexistente.includes(z))) return 'fuera_por_dolor';
	if (esMovimientoFuera(ejercicio, perfil, catalogo)) return 'fuera_por_eleccion';

	const cadena = cadenaDe(ejercicio, catalogo);
	const actualId = idVarianteActualDe(ejercicio, perfil, catalogo);
	const indiceActual = cadena.findIndex((e) => e.id === actualId);
	const indice = cadena.findIndex((e) => e.id === ejercicio.id);
	if (indice === indiceActual) return 'actual';
	if (indiceActual < 0 || indice < indiceActual) return 'anterior_superada';
	return indice === indiceActual + 1 ? 'siguiente' : 'mas_adelante';
}

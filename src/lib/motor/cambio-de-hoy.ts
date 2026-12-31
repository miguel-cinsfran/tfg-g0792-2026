// Cambiar un ejercicio por una variante anterior solo por hoy. No toca el
// plan guardado ni los bloqueos por dolor: sustituye el lugar en curso y
// ajusta las series a las que faltaban.

import type {
	Ejercicio, EjercicioPlanificado, EstadoEjercicio, Objetivo, Perfil, SesionEnCurso,
} from './schema.js';
import type { Sustituto } from './dolor.js';
import { aplicarSustitucion } from './dolor.js';
import { cadenaDe } from './variante-actual.js';

type PermisosCambio = Pick<Perfil, 'tiene_anclaje' | 'zonas_dolor_preexistente'>;

export function varianteDeHoy(
	ejercicio: Ejercicio,
	catalogo: readonly Ejercicio[],
	estados: readonly EstadoEjercicio[],
	perfil: PermisosCambio,
	plan: readonly EjercicioPlanificado[] = [],
): Sustituto | null {
	const cadena = cadenaDe(ejercicio, catalogo);
	const indice = cadena.findIndex((e) => e.id === ejercicio.id);
	const bloqueados = new Set(estados.filter((e) => e.bloqueado).map((e) => e.ejercicio_id));
	const enPlan = new Set(plan.map((p) => p.ejercicio_id));
	for (let i = indice - 1; i >= 0; i--) {
		const candidato = cadena[i];
		if (candidato.requiere_anclaje && !perfil.tiene_anclaje) continue;
		if (candidato.zonas_involucradas.some((z) => perfil.zonas_dolor_preexistente.includes(z))) continue;
		if (bloqueados.has(candidato.id) || enPlan.has(candidato.id)) continue;
		return { ...candidato, regla: 'R-ELE-11' };
	}
	return null;
}

export function cambiarPorHoy(
	sesion: SesionEnCurso,
	sustituto: Sustituto,
	estados: readonly EstadoEjercicio[],
	objetivo: Objetivo,
	ahora: number,
): SesionEnCurso {
	if (sesion.indice_ejercicio >= sesion.plan.length) {
		throw new Error('cambiarPorHoy: no hay ejercicio en curso');
	}
	const hechas = sesion.ejecutados.find(
		(e) => e.ejercicio_id === sesion.plan[sesion.indice_ejercicio].ejercicio_id,
	)?.series_completadas ?? 0;
	const tras = aplicarSustitucion(sesion, sustituto, [...estados], objetivo, ahora);
	const plan = [...tras.plan];
	plan[tras.indice_ejercicio] = {
		...plan[tras.indice_ejercicio],
		series: Math.max(1, plan[tras.indice_ejercicio].series - hechas),
	};
	return { ...tras, plan };
}

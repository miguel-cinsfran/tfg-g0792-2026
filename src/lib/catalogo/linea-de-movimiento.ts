// Lo que resume la fila de un movimiento en la pestaña: la variante actual de
// cada cadena, el motivo cuando ninguna está en el plan y la cantidad sin
// perfil. Su única razón para cambiar es qué resume la fila.

import type { Ejercicio, EstadoEjercicio, Patron, Perfil } from '$lib/motor/schema';
import { idVarianteActualDe, relacionConPersona } from '$lib/motor/variante-actual';
import type { RelacionVariante } from '$lib/motor/variante-actual';
import { M } from '$lib/mensajes/ui';
import { etiquetaZona } from './etiquetas';

export interface LineaMovimiento {
	texto: string;
	idFigura: string;
	candado: boolean;
}

function motivoDe(
	relacion: RelacionVariante,
	ejercicio: Ejercicio,
	perfil: Perfil,
): { texto: string; candado: boolean } {
	switch (relacion) {
		case 'en_pausa_por_dolor':
			return { texto: M.biblioteca.movimientoEnPausa(ejercicio.nombre), candado: true };
		case 'fuera_por_dolor': {
			const zonas = ejercicio.zonas_involucradas
				.filter((z) => perfil.zonas_dolor_preexistente.includes(z))
				.map((z) => etiquetaZona(z).toLowerCase())
				.join(', ');
			return { texto: M.biblioteca.fueraPorDolor(zonas), candado: false };
		}
		case 'fuera_por_eleccion':
			return { texto: M.biblioteca.fueraPorEleccion, candado: false };
		default:
			return { texto: M.biblioteca.fueraPorAnclaje, candado: false };
	}
}

export function lineaDeMovimiento(
	patron: Patron,
	catalogo: readonly Ejercicio[],
	perfil: Perfil | null,
	bloqueos: readonly EstadoEjercicio[],
): LineaMovimiento {
	const ejercicios = catalogo.filter((e) => e.patron === patron);
	const bases = ejercicios.filter((e) => e.regresion_id === null);
	const primeraBase = bases[0]?.id ?? ejercicios[0]?.id ?? '';
	if (perfil === null) {
		return {
			texto: M.biblioteca.cantidadDeEjercicios(ejercicios.length),
			idFigura: primeraBase,
			candado: false,
		};
	}

	const porId = new Map(catalogo.map((e) => [e.id, e]));
	const variantes = bases.map((base) => {
		const ejercicio = porId.get(idVarianteActualDe(base, perfil, catalogo)) ?? base;
		return {
			ejercicio,
			relacion: relacionConPersona(ejercicio, perfil, bloqueos, catalogo),
		};
	});
	const enPlan = variantes.filter((v) =>
		v.relacion !== 'en_pausa_por_dolor' &&
		v.relacion !== 'fuera_por_equipo' &&
		v.relacion !== 'fuera_por_dolor' &&
		v.relacion !== 'fuera_por_eleccion',
	);
	if (enPlan.length > 0) {
		return {
			texto: M.biblioteca.varianteDeMovimiento(enPlan.map((v) => v.ejercicio.nombre)),
			idFigura: enPlan[0].ejercicio.id,
			candado: false,
		};
	}

	const primera = variantes[0];
	const motivo = primera
		? motivoDe(primera.relacion, primera.ejercicio, perfil)
		: { texto: M.biblioteca.fueraPorAnclaje, candado: false };
	return {
		texto: motivo.texto,
		idFigura: primera?.ejercicio.id ?? primeraBase,
		candado: motivo.candado,
	};
}

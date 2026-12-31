// Qué cuenta como movimiento fuera del plan. Un movimiento se identifica
// por el id de su variante base; los ids que no están en el catálogo se
// ignoran, igual que un Perfil sin el campo.
import type { Ejercicio, Perfil } from './schema.js';
import { idBaseDe } from './variante-actual.js';

type ConMovimientosFuera = Pick<Perfil, 'movimientos_fuera'>;

export function movimientosFueraValidos(
	perfil: ConMovimientosFuera,
	catalogo: readonly Ejercicio[],
): string[] {
	const bases = new Set(catalogo.map((e) => idBaseDe(e, catalogo)));
	return (perfil.movimientos_fuera ?? []).filter(
		(id, i, lista) => bases.has(id) && lista.indexOf(id) === i,
	);
}

export function esMovimientoFuera(
	ejercicio: Ejercicio,
	perfil: ConMovimientosFuera,
	catalogo: readonly Ejercicio[],
): boolean {
	return movimientosFueraValidos(perfil, catalogo).includes(idBaseDe(ejercicio, catalogo));
}

export function alDejarFuera(
	perfil: ConMovimientosFuera,
	ejercicio: Ejercicio,
	catalogo: readonly Ejercicio[],
): string[] {
	const lista = movimientosFueraValidos(perfil, catalogo);
	const base = idBaseDe(ejercicio, catalogo);
	return lista.includes(base) ? lista : [...lista, base];
}

export function alIncluir(
	perfil: ConMovimientosFuera,
	ejercicio: Ejercicio,
	catalogo: readonly Ejercicio[],
): string[] {
	const base = idBaseDe(ejercicio, catalogo);
	return movimientosFueraValidos(perfil, catalogo).filter((id) => id !== base);
}

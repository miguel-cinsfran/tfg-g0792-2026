// Estado de los consejos de Kin en el dispositivo: si están activados y
// cuáles ya se mostraron. Sin respuesta en el registro, la fábrica depende
// de si hay perfil: con perfil los consejos arrancan apagados.

import { AJUSTES } from '$lib/preferencias/ajustes';
import { kinSeMuestra } from '$lib/kin/presencia';

export type IdConsejo =
	| 'inicio'
	| 'ejercicios'
	| 'progreso'
	| 'perfil'
	| 'configuracion'
	| 'primer-entrenamiento';

function vistos(): IdConsejo[] {
	const crudo = AJUSTES.consejos.vistos.leer();
	if (crudo === null) return [];
	try {
		const datos: unknown = JSON.parse(crudo);
		return Array.isArray(datos) ? (datos.filter((d) => typeof d === 'string') as IdConsejo[]) : [];
	} catch {
		return [];
	}
}

export function activados(hayPerfil = false): boolean {
	return AJUSTES.consejos.activados.leer(!hayPerfil);
}

export function activar(encendidos: boolean): void {
	AJUSTES.consejos.activados.guardar(encendidos);
}

export function tocaMostrar(id: IdConsejo, hayPerfil = false): boolean {
	return kinSeMuestra() && activados(hayPerfil) && !vistos().includes(id);
}

export function marcarVisto(id: IdConsejo): void {
	const actuales = vistos();
	if (actuales.includes(id)) return;
	AJUSTES.consejos.vistos.guardar(JSON.stringify([...actuales, id]));
}

export function olvidarVistos(): void {
	AJUSTES.consejos.vistos.guardar(JSON.stringify([]));
}

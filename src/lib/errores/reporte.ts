// Texto del reporte para compartir. Función pura: la fecha y los datos del
// teléfono entran por argumento y solo se copian código, ruta y pila de los
// errores guardados, nunca su mensaje.
import paquete from '../../../package.json' with { type: 'json' };
import { configuracion } from '$lib/mensajes/configuracion';
import type { ErrorGuardado } from './registro';

const R = configuracion.reportar;

const FORMATO_FECHA = new Intl.DateTimeFormat('es', {
	day: 'numeric',
	month: 'long',
	year: 'numeric',
	hour: 'numeric',
	minute: '2-digit'
});

function textoFecha(ahora: number): string {
	const partes = Object.fromEntries(
		FORMATO_FECHA.formatToParts(ahora).map((p) => [p.type, p.value])
	);
	return `${partes['day']} de ${partes['month']} de ${partes['year']}, ${partes['hour']}:${partes['minute']}`;
}

// Los lectores de pantalla deletrean el agente de usuario. Solo se extraen
// las tres piezas que ayudan a ubicar el fallo; si el agente no trae esa
// forma, se copia entero para no perder información.
function textoTelefono(userAgent: string): string {
	const android = userAgent.match(/Android\s+([\d.]+)\s*;\s*([^);]+)/);
	const vista = userAgent.match(/(?:Chrome|CriOS)\/(\d+)/);
	if (android === null || vista === null) return userAgent;
	const modelo = android[2].trim().split(' Build/')[0];
	return `Android ${android[1]}, ${modelo}. Vista web ${vista[1]}.`;
}

export function armarReporte(
	descripcion: string,
	errores: readonly ErrorGuardado[],
	ahora: number,
	userAgent: string
): string {
	const lineas = [
		R.nombreApp,
		`${R.etiquetaVersion}: ${paquete.version}`,
		`${R.etiquetaFecha}: ${textoFecha(ahora)}`,
		`${R.etiquetaTelefono}: ${textoTelefono(userAgent)}`,
	];
	const quePaso = descripcion.trim();
	if (quePaso !== '') lineas.push(R.etiquetaQuePaso, quePaso);
	lineas.push(R.etiquetaErrores);
	if (errores.length === 0) {
		lineas.push(R.sinErrores);
	} else {
		for (const error of errores) {
			lineas.push(`${error.fecha} | ${error.codigo} | ${error.ruta} | ${error.nombre}`);
			for (const linea of error.pila) lineas.push(`    ${linea}`);
		}
	}
	return lineas.join('\n');
}

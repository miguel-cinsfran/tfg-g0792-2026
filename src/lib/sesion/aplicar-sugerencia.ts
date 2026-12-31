import { obtenerCatalogo } from '$lib/catalogo/estado';
import { cambiarVarianteActual, guardarEstado, obtenerEstado } from '$lib/db/estado';
import { progresar, retroceder } from '$lib/motor/progresion';
import { estadoConRepsObjetivo } from '$lib/motor/progresion-sugerida';
import type {
	SugerenciaProgresion,
	SugerenciaReps,
} from '$lib/motor/progresion-sugerida';
import { parametrosDeObjetivo } from '$lib/motor/reglas';
import type { Objetivo, SesionCompletada } from '$lib/motor/schema';

function esReps(sug: SugerenciaProgresion): sug is SugerenciaReps {
	return 'nuevo_valor' in sug;
}

// Escribe la sugerencia aceptada y devuelve el nombre que hay que anunciar.
// Sin destino en la cadena no escribe nada y devuelve null.
export async function aplicarSugerencia(
	sugerencia: SugerenciaProgresion,
	objetivo: Objetivo,
	completada: SesionCompletada | null,
): Promise<string | null> {
	if (esReps(sugerencia)) {
		// Subida o bajada dentro del rango (ALG-12/13 en rango):
		// se guarda el número aceptado, sin cambiar de variante.
		const previo = await obtenerEstado(sugerencia.ejercicio.id);
		const series =
			previo?.series_objetivo ??
			completada?.ejercicios.find((e) => e.ejercicio_id === sugerencia.ejercicio.id)
				?.series_planificadas ??
			parametrosDeObjetivo(objetivo).series_por_ejercicio;
		await guardarEstado(
			estadoConRepsObjetivo(previo, sugerencia.ejercicio.id, series, sugerencia.nuevo_valor),
		);
		return sugerencia.ejercicio.nombre;
	}
	// Bajar sigue `regresion_id` (ALG-13) y subir `progresion_id`
	// (ALG-12): el resto del cierre es el mismo.
	const resultado =
		sugerencia.sentido === 'bajar'
			? retroceder(sugerencia.ejercicio, [...obtenerCatalogo()], objetivo)
			: progresar(sugerencia.ejercicio, [...obtenerCatalogo()], objetivo);
	if (resultado.tipo !== 'cambio') return null;
	await cambiarVarianteActual(resultado.estado_nuevo);
	return resultado.destino.nombre;
}

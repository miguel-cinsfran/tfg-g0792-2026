// Elegir la grabación de Kin que toca en cada momento. Sin DOM ni audio:
// solo decide ruta y duración a partir del json que escribe la herramienta.
import tomas from './tomas-kin.json' with { type: 'json' };
import type { EventoSonido } from './catalogo';

export type EventoVozKin = Extract<EventoSonido, `kin-${string}`>;
export type TomaKin = { ruta: string; duracion: number };

const RESERVA: Partial<Record<EventoVozKin, readonly string[]>> = {
	'kin-perfil': ['inicio'],
	'kin-ejercicios': ['doble-toque-1', 'doble-toque-2'],
	'kin-progreso': ['feliz'],
	'kin-triste': ['inicio', 'descanso'],
};

let ultimaRuta = '';

function clavesDe(evento: EventoVozKin): readonly string[] {
	const nombre = evento.slice(4);
	return (tomas as Record<string, number[]>)[nombre]
		? [nombre]
		: RESERVA[evento] ?? [nombre];
}

function opcionesDe(evento: EventoVozKin): TomaKin[] {
	return clavesDe(evento).flatMap((clave) =>
		((tomas as Record<string, number[]>)[clave] ?? []).map((duracion, i) => ({
			ruta: `kin/${clave}-${i + 1}.ogg`, duracion,
		})));
}

/** Todas las grabaciones que suenan para un evento, para precargarlas sin sonar. */
export function rutasDe(evento: EventoVozKin): string[] {
	return opcionesDe(evento).map((toma) => toma.ruta);
}

/** Una toma distinta de la grabación que acaba de sonar. */
export function elegirToma(
	evento: EventoVozKin,
	azar: () => number = Math.random,
): TomaKin {
	const opciones = opcionesDe(evento);
	if (opciones.length === 0) return { ruta: '', duracion: 0 };
	const elegido = Math.max(
		0,
		Math.min(Math.floor(azar() * opciones.length), opciones.length - 1),
	);
	const indice = opciones.length > 1 && opciones[elegido]!.ruta === ultimaRuta
		? (elegido + 1) % opciones.length
		: elegido;
	ultimaRuta = opciones[indice]!.ruta;
	return opciones[indice]!;
}

let cuentaAmbiente = 0;
let metaAmbiente = 0;

/** Un sonido por cada dos o tres gestos, con la cuenta global de la app. */
export function tocaVozAmbiente(azar: () => number = Math.random): boolean {
	if (metaAmbiente === 0) metaAmbiente = azar() < 0.5 ? 2 : 3;
	cuentaAmbiente += 1;
	if (cuentaAmbiente < metaAmbiente) return false;
	cuentaAmbiente = 0;
	metaAmbiente = 0;
	return true;
}

/** La mitad de un descanso, con un segundo de ventana a cada lado. */
export function tocaVozMitad(total: number, restantes: number): boolean {
	if (total < 20) return false;
	const mitad = Math.floor(total / 2);
	return restantes >= mitad - 1 && restantes <= mitad + 1;
}

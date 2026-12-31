// Elegir la grabación de Kin que toca en cada momento. Sin DOM ni audio:
// solo decide ruta y duración a partir del json que escribe la herramienta.
import tomas from './tomas-kin.json' with { type: 'json' };
import type { EventoSonido } from './catalogo';

export type EventoVozKin = Extract<EventoSonido, `kin-${string}`>;
export type TomaKin = { ruta: string; duracion: number };

const ULTIMAS = new Map<EventoVozKin, number>();

function nombreDe(evento: EventoVozKin): string {
	return evento.slice(4);
}

function duracionesDe(evento: EventoVozKin): readonly number[] {
	return (tomas as Record<string, number[]>)[nombreDe(evento)] ?? [];
}

/** Todas las grabaciones de un evento, para precargarlas sin sonar. */
export function rutasDe(evento: EventoVozKin): string[] {
	return duracionesDe(evento).map((_, indice) => `kin/${nombreDe(evento)}-${indice + 1}.ogg`);
}

/** Una toma distinta de la anterior del mismo evento. */
export function elegirToma(
	evento: EventoVozKin,
	azar: () => number = Math.random,
): TomaKin {
	const duraciones = duracionesDe(evento);
	if (duraciones.length === 0) return { ruta: '', duracion: 0 };
	const ultima = ULTIMAS.get(evento) ?? -1;
	let indice = 0;
	if (duraciones.length > 1) {
		const elegido = Math.max(
			0,
			Math.min(Math.floor(azar() * duraciones.length), duraciones.length - 1),
		);
		indice = elegido === ultima ? (elegido + 1) % duraciones.length : elegido;
	}
	ULTIMAS.set(evento, indice);
	return { ruta: `kin/${nombreDe(evento)}-${indice + 1}.ogg`, duracion: duraciones[indice]! };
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

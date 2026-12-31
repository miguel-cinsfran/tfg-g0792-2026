import { LLEGADA_MS } from '$lib/figuras/celebracion';
import { sonidoEncendido } from '$lib/sonido/catalogo';
import { sonar } from '$lib/sonido/reproducir';
import { elegirToma } from '$lib/sonido/voces-kin';
import { kinSeMuestra } from '$lib/kin/presencia';
import type { SesionCompletada } from '$lib/motor/schema';
import type { SonidoDeCierre } from './datos-de-cierre';

export interface ProgramacionSonido {
	completada: SesionCompletada | null;
	completo: boolean;
	celebra: boolean;
	cierre: SonidoDeCierre;
}

// Decide cuándo suenan la voz de Kin y el acorde del cierre. La voz se
// programa para terminar en la llegada; el acorde espera a la llegada salvo
// cuando no hay ni celebración ni voz, que suena al instante.
export function sonidoDeCierre() {
	const montaje = performance.now();
	let inicioCelebracion: number | null = null;
	let tomaCelebracion: ReturnType<typeof elegirToma> | null | undefined;
	let cierreProgramado = false;
	let temporizadorVoz: ReturnType<typeof setTimeout> | null = null;
	let temporizadorCierre: ReturnType<typeof setTimeout> | null = null;

	function programar({ completada, completo, celebra, cierre }: ProgramacionSonido): void {
		if (celebra && inicioCelebracion === null) inicioCelebracion = performance.now();
		const comienzo = inicioCelebracion ?? montaje;
		if (tomaCelebracion === undefined && completada !== null) {
			tomaCelebracion = completo && kinSeMuestra() && sonidoEncendido('kin-celebra-sesion')
				? elegirToma('kin-celebra-sesion')
				: null;
			const toma = tomaCelebracion;
			if (toma !== null) {
				const inicio = comienzo + LLEGADA_MS - toma.duracion * 1000;
				temporizadorVoz = setTimeout(
					() => sonar('kin-celebra-sesion', toma),
					Math.max(0, inicio - performance.now()),
				);
			}
		}
		if (cierreProgramado || cierre === null) return;
		cierreProgramado = true;
		const sonido = cierre;
		const transcurrido = performance.now() - comienzo;
		const inmediato = !completo || (!celebra && tomaCelebracion === null);
		temporizadorCierre = setTimeout(
			() => sonar(sonido),
			inmediato ? 0 : Math.max(0, LLEGADA_MS - transcurrido),
		);
	}

	function soltar(): void {
		if (temporizadorVoz !== null) clearTimeout(temporizadorVoz);
		if (temporizadorCierre !== null) clearTimeout(temporizadorCierre);
	}

	return { programar, soltar };
}

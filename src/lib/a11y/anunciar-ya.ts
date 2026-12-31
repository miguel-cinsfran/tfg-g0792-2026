// Lo que tiene que oírse en su segundo no puede esperar a que el lector
// termine la frase en curso: dentro de la WebView las regiones vivas no
// cortan la lectura. El plugin nativo pide al sistema que interrumpa y
// anuncie; si no está, el texto vuelve a la región cortés.

import { Capacitor, registerPlugin } from '@capacitor/core';
import { anunciarPolite } from '$lib/a11y/live-region';
import { decirConVoz } from '$lib/voz/voz-propia';

type LectorDePantalla = {
	anunciar: (opciones: { texto: string; espera?: boolean }) => Promise<void>;
};

const lector = registerPlugin<LectorDePantalla>('LectorDePantalla');

function anunciar(texto: string, espera: boolean): void {
	if (texto.length === 0) return;
	if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('LectorDePantalla')) {
		void lector.anunciar(espera ? { texto, espera: true } : { texto }).catch(() => anunciarPolite(texto));
	} else {
		anunciarPolite(texto);
	}
	void decirConVoz(texto, espera);
}

export function anunciarYa(texto: string): void {
	anunciar(texto, false);
}

// Lo que informa durante el descanso no tiene segundo propio: el sistema
// lo dice cuando el lector termina la frase en curso, sin cortarla.
export function anunciarEnTurno(texto: string): void {
	anunciar(texto, true);
}

// Lo que tiene que oírse en su segundo no puede esperar a que el lector
// termine la frase en curso: dentro de la WebView las regiones vivas no
// cortan la lectura. El plugin nativo pide al sistema que interrumpa y
// anuncie; si no está, el texto vuelve a la región cortés.

import { Capacitor, registerPlugin } from '@capacitor/core';
import { anunciarPolite } from '$lib/a11y/live-region';

type LectorDePantalla = {
	anunciar: (opciones: { texto: string }) => Promise<void>;
};

const lector = registerPlugin<LectorDePantalla>('LectorDePantalla');

export function anunciarYa(texto: string): void {
	if (texto.length === 0) return;
	if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('LectorDePantalla')) {
		void lector.anunciar({ texto }).catch(() => anunciarPolite(texto));
		return;
	}
	anunciarPolite(texto);
}

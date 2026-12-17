// Anuncio assertivo y sonido de error para fallos reales. Si llega el
// error original, queda guardado antes de anunciar; nunca lanza.
import { anunciarAssertive } from '$lib/a11y/live-region';
import { sonar } from '$lib/sonido/reproducir';
import { mensajePara } from './mensajes';
import { guardarError } from './registro';

export function anunciarError(code: string, e?: unknown): void {
	if (e !== undefined) guardarError(e, undefined, code);
	anunciarAssertive(mensajePara(code));
	sonar('error');
}

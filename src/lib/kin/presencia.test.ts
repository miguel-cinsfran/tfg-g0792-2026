// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { establecerKinSeMuestra, kinSeMuestra } from './presencia';
import { activar, tocaMostrar } from '$lib/consejos-primera-vez/consejos';
import { preferenciaAnunciosGestos } from '$lib/kin/gestos';
import { vozKinActivada } from '$lib/sonido/ajustes-kin';

const OTRAS_CLAVES = [
	'voz-kin-activada',
	'volumen-voz-kin',
	'kin-anunciar-gestos',
	'consejos-de-kin',
	'consejos-vistos',
	'sonidos-elegidos',
] as const;

describe('la presencia de Kin', () => {
	beforeEach(() => {
		localStorage.clear();
	});

	it('está activada de fábrica y guarda el cambio en mostrar-kin', () => {
		expect(kinSeMuestra()).toBe(true);
		establecerKinSeMuestra(false);
		expect(localStorage.getItem('mostrar-kin')).toBe('0');
		expect(kinSeMuestra()).toBe(false);
		establecerKinSeMuestra(true);
		expect(localStorage.getItem('mostrar-kin')).toBe('1');
		expect(kinSeMuestra()).toBe(true);
	});

	it('apagar y volver a encender no toca las otras claves ni sus preferencias', () => {
		localStorage.setItem('voz-kin-activada', '1');
		localStorage.setItem('volumen-voz-kin', '0.7');
		localStorage.setItem('kin-anunciar-gestos', '1');
		localStorage.setItem('consejos-de-kin', '1');
		localStorage.setItem('consejos-vistos', '["inicio"]');
		localStorage.setItem('sonidos-elegidos', '{"kin-feliz":true}');
		const antes = OTRAS_CLAVES.map((clave) => localStorage.getItem(clave));

		establecerKinSeMuestra(false);
		establecerKinSeMuestra(true);

		expect(OTRAS_CLAVES.map((clave) => localStorage.getItem(clave))).toEqual(antes);
		expect(vozKinActivada()).toBe(true);
		expect(preferenciaAnunciosGestos()).toBe('algunos');
		activar(true);
		expect(tocaMostrar('progreso', true)).toBe(true);
	});
});

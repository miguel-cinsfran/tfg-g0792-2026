// @vitest-environment jsdom

import { describe, it, expect, beforeEach } from 'vitest';
import {
	activados,
	activar,
	tocaMostrar,
	marcarVisto,
	olvidarVistos
} from './consejos';
import { establecerKinSeMuestra } from '$lib/kin/presencia';

describe('consejos de Kin', () => {
	beforeEach(() => {
		localStorage.clear();
	});

	it('sin perfil y sin respuesta, los consejos están activados', () => {
		expect(activados(false)).toBe(true);
		expect(tocaMostrar('inicio', false)).toBe(true);
	});

	it('con perfil y sin respuesta, los consejos quedan apagados', () => {
		expect(activados(true)).toBe(false);
		expect(tocaMostrar('inicio', true)).toBe(false);
	});

	it('una respuesta guardada manda por encima de la fabrica', () => {
		activar(false);
		expect(activados(false)).toBe(false);
		activar(true);
		expect(activados(true)).toBe(true);
	});

	it('marcar visto evita que el consejo vuelva a tocar', () => {
		activar(true);
		expect(tocaMostrar('ejercicios', false)).toBe(true);
		marcarVisto('ejercicios');
		expect(tocaMostrar('ejercicios', false)).toBe(false);
		expect(tocaMostrar('progreso', false)).toBe(true);
	});

	it('olvidar los vistos hace que vuelvan a tocar', () => {
		activar(true);
		marcarVisto('inicio');
		marcarVisto('perfil');
		expect(tocaMostrar('inicio', false)).toBe(false);
		olvidarVistos();
		expect(tocaMostrar('inicio', false)).toBe(true);
		expect(tocaMostrar('perfil', false)).toBe(true);
	});

	it('las claves viejas quedan donde están y no cambian los consejos', () => {
		localStorage.setItem('consejos-mostrados', 'inicio');
		localStorage.setItem('consejos-arranques', '1');

		expect(activados(false)).toBe(true);

		expect(localStorage.getItem('consejos-mostrados')).toBe('inicio');
		expect(localStorage.getItem('consejos-arranques')).toBe('1');
	});

	it('sin Kin no toca mostrar ningún consejo y reactivarlo los devuelve', () => {
		activar(true);
		establecerKinSeMuestra(false);
		expect(tocaMostrar('inicio', false)).toBe(false);
		expect(tocaMostrar('primer-entrenamiento', true)).toBe(false);
		expect(localStorage.getItem('consejos-vistos')).toBeNull();

		establecerKinSeMuestra(true);
		expect(tocaMostrar('inicio', false)).toBe(true);
		expect(tocaMostrar('primer-entrenamiento', true)).toBe(true);
	});
});

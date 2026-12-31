// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { publicarTamanoDeLetra } from './letra';

const raiz = document.documentElement;

describe('publicarTamanoDeLetra', () => {
	afterEach(() => {
		raiz.removeAttribute('style');
		raiz.removeAttribute('data-letra');
	});

	it('marca la letra al doble', () => {
		raiz.style.fontSize = '32px';
		publicarTamanoDeLetra();
		expect(raiz.getAttribute('data-letra')).toBe('grande');
	});

	it('no marca la de fábrica ni la un poco agrandada, y quita la marca anterior', () => {
		raiz.setAttribute('data-letra', 'grande');
		raiz.style.fontSize = '20.8px';
		publicarTamanoDeLetra();
		expect(raiz.hasAttribute('data-letra')).toBe(false);
	});
});

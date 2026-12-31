// @vitest-environment jsdom

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { mount, unmount, flushSync, createRawSnippet } from 'svelte';
import GloboKin from './GloboKin.svelte';

const fuente = readFileSync('src/lib/components/GloboKin.svelte', 'utf-8');

describe('GloboKin', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	function montar(punta: 'izquierda' | 'arriba' | 'abajo'): void {
		instancia = mount(GloboKin, {
			target: document.body,
			props: {
				punta,
				children: createRawSnippet(() => ({ render: () => 'Hola, ya tengo lista tu sesión' })),
			},
		});
		flushSync();
	}

	beforeEach(() => {
		document.body.innerHTML = '';
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
	});

	it('muestra el contenido como texto común y la punta queda fuera del lector', () => {
		montar('izquierda');
		const globo = document.querySelector('.globo')!;
		expect(globo.textContent).toContain('Hola, ya tengo lista tu sesión');
		expect(globo.querySelector('p')).toBeNull();
		expect(globo.querySelector('.cola')?.getAttribute('aria-hidden')).toBe('true');
		expect(globo.getAttribute('aria-live')).toBeNull();
	});

	it('la punta sale de izquierda o de arriba según lo que pida la escena', () => {
		montar('izquierda');
		expect(document.querySelector('.globo')?.className).not.toContain('arriba');
		unmount(instancia!);

		document.body.innerHTML = '';
		montar('arriba');
		expect(document.querySelector('.globo')?.className).toContain('arriba');
		unmount(instancia!);

		document.body.innerHTML = '';
		montar('abajo');
		expect(document.querySelector('.globo')?.className).toContain('abajo');
	});

	it('con la punta hacia abajo la cola cuelga del centro del borde inferior', () => {
		const abajo = fuente.match(/\.globo\.abajo \.cola\s*\{([\s\S]*?)\}/)?.[1] ?? '';
		expect(abajo).toMatch(/left:\s*calc\(50% - 7px\)/);
		expect(abajo).toMatch(/bottom:\s*-7px/);
	});

	it('en alto contraste el globo lleva borde y la punta solo dos lados', () => {
		const estilo = fuente.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? '';
		const globo = estilo.match(
			/:global\(:root\[data-tema="contraste"\]\) \.globo\s*\{([\s\S]*?)\}/
		)?.[1] ?? '';
		const izquierda = estilo.match(
			/:global\(:root\[data-tema="contraste"\]\) \.cola\s*\{([\s\S]*?)\}/
		)?.[1] ?? '';
		const arriba = estilo.match(
			/:global\(:root\[data-tema="contraste"\]\) \.globo\.arriba \.cola\s*\{([\s\S]*?)\}/
		)?.[1] ?? '';
		const abajo = estilo.match(
			/:global\(:root\[data-tema="contraste"\]\) \.globo\.abajo \.cola\s*\{([\s\S]*?)\}/
		)?.[1] ?? '';

		expect(globo).toMatch(/border:/);
		expect(izquierda).toMatch(/border-left:/);
		expect(izquierda).toMatch(/border-bottom:/);
		expect(izquierda).not.toMatch(/(^|[^-])border:/);
		expect(arriba).toMatch(/border-top:/);
		expect(arriba).toMatch(/border-bottom:\s*0/);
		expect(abajo).toMatch(/border-right:/);
		expect(abajo).toMatch(/border-top:\s*0/);
	});
});

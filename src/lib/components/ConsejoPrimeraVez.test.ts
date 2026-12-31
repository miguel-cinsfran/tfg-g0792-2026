// @vitest-environment jsdom

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import ConsejoPrimeraVez from './ConsejoPrimeraVez.svelte';
import { M } from '$lib/mensajes/ui';

vi.mock('$lib/sonido/reproducir', () => ({ sonar: vi.fn() }));

const PAGINAS = [{ texto: 'Primera página del consejo' }, { texto: 'Segunda página del consejo' }];

describe('ConsejoPrimeraVez', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	function montar(props: Record<string, unknown> = {}): void {
		instancia = mount(ConsejoPrimeraVez, {
			target: document.body,
			props: {
				id: 'inicio',
				titulo: 'Inicio',
				paginas: PAGINAS,
				textoFinal: M.consejos.entendido,
				...props
			}
		});
		flushSync();
	}

	function dialogo(): HTMLElement | null {
		return document.querySelector('[role="dialog"]');
	}

	function boton(texto: string): HTMLButtonElement | undefined {
		return [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === texto);
	}

	function vistos(): string[] {
		const crudo = localStorage.getItem('consejos-vistos');
		return crudo === null ? [] : JSON.parse(crudo) as string[];
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		localStorage.setItem('consejos-de-kin', '1');
		localStorage.setItem('animaciones', 'desactivadas');
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
	});

	it('se abre si toca y cierra el diálogo al pulsar el botón final', async () => {
		const alTerminar = vi.fn();
		montar({ alTerminar });

		expect(dialogo()).not.toBeNull();
		expect(dialogo()?.querySelector('h2')?.textContent?.trim()).toBe('Inicio');
		boton(M.kin.dialogo.siguiente)?.click();
		flushSync();
		boton(M.consejos.entendido)?.click();
		flushSync();

		expect(alTerminar).toHaveBeenCalledOnce();
		expect(vistos()).toContain('inicio');
	});

	it('no se abre si el consejo ya está visto', () => {
		localStorage.setItem('consejos-vistos', JSON.stringify(['inicio']));
		montar();

		expect(dialogo()).toBeNull();
	});

	it('no se abre con los consejos apagados', () => {
		localStorage.setItem('consejos-de-kin', '0');
		montar();

		expect(dialogo()).toBeNull();
	});

	it('cerrar antes del botón final también da el consejo por visto', () => {
		const alTerminar = vi.fn();
		montar({ alTerminar });
		const cerrar = document.querySelector<HTMLButtonElement>('[aria-label="Cerrar"]');
		cerrar?.click();
		flushSync();

		expect(dialogo()).toBeNull();
		expect(alTerminar).not.toHaveBeenCalled();
		expect(vistos()).toContain('inicio');
	});

	it('sin marcar al cerrar, cerrar no da el consejo por visto ni termina', () => {
		const alTerminar = vi.fn();
		montar({ marcarAlCerrar: false, alTerminar });
		document.querySelector<HTMLButtonElement>('[aria-label="Cerrar"]')?.click();
		flushSync();

		expect(dialogo()).toBeNull();
		expect(alTerminar).not.toHaveBeenCalled();
		expect(vistos()).not.toContain('inicio');
	});
});

// @vitest-environment jsdom
//
// Lista de Ejercicios: un movimiento dejado fuera se dice por decisión de la
// persona y Kin no lo nombra entre las variantes actuales.
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaBiblioteca from './+page.svelte';
import { popularCatalogo } from '$lib/catalogo/cargar';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import { db } from '$lib/db/db';
import { guardarPerfil } from '$lib/db/perfil';
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { M } from '$lib/mensajes/ui';

const estadoMock = vi.hoisted(() => ({
	gotoMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
	anunciarAssertiveMock: vi.fn(),
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estadoMock.gotoMock(...args),
}));

vi.mock('$app/paths', () => ({ resolve: (ruta: string) => ruta }));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...args: unknown[]) => estadoMock.anunciarPoliteMock(...args),
	anunciarAssertive: (...args: unknown[]) => estadoMock.anunciarAssertiveMock(...args),
}));

const PUSH_H = 'ej-001-push-h-flexion-pared';
const RODILLAS = 'ej-003-push-h-flexion-rodillas';

describe('Biblioteca: movimiento fuera por decisión de la persona', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(async () => {
		vi.useFakeTimers({ toFake: ['performance'] });
		document.body.innerHTML = '';
		popularCatalogo(catalogoRaw);
		await Promise.all(db.tables.map((t) => t.clear()));
		estadoMock.anunciarPoliteMock.mockClear();
	});

	afterEach(async () => {
		if (instancia) unmount(instancia);
		vi.useRealTimers();
		await Promise.all(db.tables.map((t) => t.clear()));
	});

	it('la fila del movimiento fuera dice la decisión en una sola parada', async () => {
		await guardarPerfil(perfilBase({
			variantes_actuales: { [PUSH_H]: RODILLAS },
			movimientos_fuera: [PUSH_H],
		}));
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();

		const fila = document.getElementById('mov-PUSH_H');
		await vi.waitFor(() => {
			expect(fila?.querySelectorAll('span.block')[1]?.textContent?.trim()).toBe(M.biblioteca.fueraPorEleccion);
		});
		expect(fila?.getAttribute('aria-label')).toBe(
			'Empujar hacia delante, fuera de tu plan por decisión tuya'
		);
		expect(document.getElementById('mov-PUSH_V')?.getAttribute('aria-label')).toMatch(/^Empujar hacia arriba, variante actual: /);
	});

	it('Kin no nombra entre las variantes actuales el movimiento dejado fuera', async () => {
		await guardarPerfil(perfilBase({
			nombre: 'Ana',
			variantes_actuales: { [PUSH_H]: RODILLAS },
			movimientos_fuera: [PUSH_H],
		}));
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();
		await vi.waitFor(() => {
			expect(document.querySelector('[aria-label^="Kin: "]')).not.toBeNull();
		});

		const kin = document.querySelector<HTMLButtonElement>('[aria-label^="Kin: "]')!;
		const frases: string[] = [];
		for (let i = 0; i < 14; i += 1) {
			kin.click();
			flushSync();
			frases.push(kin.getAttribute('aria-label') ?? '');
			vi.advanceTimersByTime(500);
		}
		expect(frases.some((f) => f.includes('vamos por flexión de rodillas'))).toBe(false);
		expect(frases.some((f) => f.includes('Empujar hacia delante'))).toBe(false);
		expect(frases.some((f) => f.includes('vamos por '))).toBe(true);
	});
});

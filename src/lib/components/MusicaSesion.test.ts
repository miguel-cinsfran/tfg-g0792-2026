// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import MusicaSesion from './MusicaSesion.svelte';

vi.mock('$lib/sonido/musica', () => ({
	reproducirSesion: vi.fn(),
	reproducirFondo: vi.fn(),
	musicaActivada: () => true,
	establecerMusicaActivada: vi.fn()
}));

vi.mock('$lib/a11y/avisar.svelte', () => ({ avisar: vi.fn() }));

describe('MusicaSesion', () => {
	let instancia: ReturnType<typeof mount> | null = null;

	beforeEach(() => {
		document.body.innerHTML = '';
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = null;
	});

	it('la fila de musica se separa del contenido anterior con mt-6', () => {
		instancia = mount(MusicaSesion, { target: document.body });
		flushSync();

		const fila = document.body.querySelector('button') as HTMLButtonElement;
		expect(fila).not.toBeNull();
		expect(fila.parentElement?.className).toContain('mt-6');
	});
});

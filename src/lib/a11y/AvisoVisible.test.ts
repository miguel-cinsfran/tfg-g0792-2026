// @vitest-environment jsdom
// Tests del componente AvisoVisible. Cubre:
// - No renderiza nada cuando el store está vacío.
// - Renderiza el mensaje cuando hay un aviso.
// - El contenedor va aria-hidden="true" (canal visual, NO duplica voz).
// - Aplica el estilo de éxito vs error según el tipo.
// - El temporizador limpia el aviso al expirar (fake timers).
// - Un aviso nuevo reemplaza al anterior y reinicia el temporizador.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { mount, unmount, flushSync } from 'svelte';
import AvisoVisible from './AvisoVisible.svelte';
import { anunciarPolite } from './live-region';
import {
	avisar,
	limpiarAvisoVisible,
	resetearAvisoVisible
} from './avisar.svelte';

const fuente = readFileSync('src/lib/a11y/AvisoVisible.svelte', 'utf-8');

function fotogramas(nombre: string): string {
	const inicio = fuente.indexOf(`@keyframes ${nombre} {`);
	if (inicio === -1) return '';
	const fin = fuente.indexOf('\n\t}', inicio);
	return fuente.slice(inicio, fin === -1 ? undefined : fin);
}

vi.mock('./live-region', () => ({
	anunciarPolite: vi.fn(),
	anunciarAssertive: vi.fn()
}));

describe('AvisoVisible', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	beforeEach(() => {
		vi.useFakeTimers();
		document.body.innerHTML = '';
		resetearAvisoVisible();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		document.documentElement.removeAttribute('data-movimiento');
		vi.useRealTimers();
	});

	it('no renderiza nada cuando el store esta vacio', () => {
		instancia = mount(AvisoVisible, { target: document.body });
		flushSync();
		expect(document.body.querySelector('.aviso-visible')).toBeNull();
	});

	it('muestra el mensaje cuando hay un aviso', () => {
		instancia = mount(AvisoVisible, { target: document.body });
		flushSync();
		avisar('Sonidos activados', 'exito');
		flushSync();
		const aviso = document.body.querySelector('.aviso-visible');
		expect(aviso).not.toBeNull();
		expect(aviso?.textContent).toContain('Sonidos activados');
	});

	it('el contenedor va aria-hidden=true (no duplica la voz del lector)', () => {
		instancia = mount(AvisoVisible, { target: document.body });
		flushSync();
		avisar('Algo', 'exito');
		flushSync();
		const aviso = document.body.querySelector('.aviso-visible');
		expect(aviso?.getAttribute('aria-hidden')).toBe('true');
	});

	it('aplica clase de exito y muestra el icono de cheque', () => {
		instancia = mount(AvisoVisible, { target: document.body });
		flushSync();
		avisar('Listo', 'exito');
		flushSync();
		const aviso = document.body.querySelector('.aviso-visible');
		expect(aviso?.classList.contains('aviso-visible--exito')).toBe(true);
		expect(aviso?.classList.contains('aviso-visible--error')).toBe(false);
		// CirculoCheque de Phosphor: la mancha y el trazo macizo
		expect(aviso?.querySelectorAll('svg path').length).toBe(2);
	});

	it('aplica clase de error y muestra el icono de alerta', () => {
		instancia = mount(AvisoVisible, { target: document.body });
		flushSync();
		avisar('No se pudo importar', 'error');
		flushSync();
		const aviso = document.body.querySelector('.aviso-visible');
		expect(aviso?.classList.contains('aviso-visible--error')).toBe(true);
		expect(aviso?.classList.contains('aviso-visible--exito')).toBe(false);
		// Alerta (warning) de Phosphor: la mancha y el trazo
		expect(aviso?.querySelectorAll('svg path').length).toBe(2);
	});

	it('se vacia al expirar el temporizador de exito (4s)', () => {
		instancia = mount(AvisoVisible, { target: document.body });
		flushSync();
		avisar('Listo', 'exito');
		flushSync();
		expect(document.body.querySelector('.aviso-visible')).not.toBeNull();

		vi.advanceTimersByTime(3_999);
		flushSync();
		expect(document.body.querySelector('.aviso-visible')).not.toBeNull();

		vi.advanceTimersByTime(1);
		flushSync();
		expect(document.body.querySelector('.aviso-visible')).toBeNull();
	});

	it('se vacia al expirar el temporizador de error (8s)', () => {
		instancia = mount(AvisoVisible, { target: document.body });
		flushSync();
		avisar('Revento', 'error');
		flushSync();
		expect(document.body.querySelector('.aviso-visible')).not.toBeNull();

		vi.advanceTimersByTime(7_999);
		flushSync();
		// A 7.999s todavía debe estar
		expect(document.body.querySelector('.aviso-visible')).not.toBeNull();

		vi.advanceTimersByTime(1);
		flushSync();
		expect(document.body.querySelector('.aviso-visible')).toBeNull();
	});

	it('un aviso nuevo reemplaza al anterior (mensaje y temporizador)', () => {
		instancia = mount(AvisoVisible, { target: document.body });
		flushSync();
		avisar('Primero', 'exito');
		flushSync();

		// Pasaron 2s del primer aviso; el segundo debe reiniciar a 4s.
		vi.advanceTimersByTime(2_000);
		avisar('Segundo', 'exito');
		flushSync();

		const aviso = document.body.querySelector('.aviso-visible');
		expect(aviso?.textContent).toContain('Segundo');

		// A los 2s del segundo aviso, el primero ya estaría cerrado
		// (van 4s), pero el nuevo debe seguir.
		vi.advanceTimersByTime(2_000);
		flushSync();
		expect(document.body.querySelector('.aviso-visible')).not.toBeNull();

		// Y al cerrar el ciclo de 4s del segundo, se vacía.
		vi.advanceTimersByTime(2_000);
		flushSync();
		expect(document.body.querySelector('.aviso-visible')).toBeNull();
	});

	it('limpiarAvisoVisible directo vacia la pantalla', () => {
		instancia = mount(AvisoVisible, { target: document.body });
		flushSync();
		avisar('Algo', 'exito');
		flushSync();
		expect(document.body.querySelector('.aviso-visible')).not.toBeNull();

		limpiarAvisoVisible();
		flushSync();
		expect(document.body.querySelector('.aviso-visible')).toBeNull();
	});

	it('flota abajo sobre la barra que haya, sin fijarse arriba', () => {
		instancia = mount(AvisoVisible, { target: document.body });
		flushSync();
		avisar('Algo', 'exito');
		flushSync();
		const aviso = document.body.querySelector('.aviso-visible') as HTMLElement;
		expect(aviso.className).not.toMatch(/top-\[/);
		expect(aviso.getAttribute('style') ?? '').toContain('bottom');
	});

	it('el centrado lo hace solo la clase, sin translateX en los fotogramas', () => {
		const entrada = fotogramas('aviso-entrar');
		const salida = fotogramas('aviso-salir');
		expect(fuente).not.toContain('translateX');
		expect(entrada).toContain('opacity: 0;');
		expect(entrada).toContain('transform: translateY(8px);');
		expect(entrada).toContain('opacity: 1;');
		expect(entrada).toContain('transform: translateY(0);');
		expect(salida).toContain('opacity: 1;');
		expect(salida).toContain('opacity: 0;');
		expect(salida).not.toContain('transform');
		expect(fuente).toContain('animation: aviso-entrar var(--duracion-corta) var(--curva-respuesta) both;');
		expect(fuente).toContain('animation: aviso-salir 150ms linear both;');
	});

	it('el contenedor conserva el centrado de clase y el contrato del lector', () => {
		document.documentElement.setAttribute('data-movimiento', 'activo');
		instancia = mount(AvisoVisible, { target: document.body });
		flushSync();
		const focoPrevio = document.activeElement;
		avisar('Cambios guardados', 'exito');
		flushSync();
		const aviso = document.body.querySelector('.aviso-visible');
		expect(aviso?.classList.contains('left-1/2')).toBe(true);
		expect(aviso?.classList.contains('-translate-x-1/2')).toBe(true);
		expect(aviso?.getAttribute('aria-hidden')).toBe('true');
		expect(anunciarPolite).toHaveBeenCalledWith('Cambios guardados');
		expect(document.activeElement).toBe(focoPrevio);

		vi.advanceTimersByTime(4_000);
		flushSync();
		const alSalir = document.body.querySelector('.aviso-visible--salida');
		expect(alSalir?.classList.contains('left-1/2')).toBe(true);
		expect(alSalir?.classList.contains('-translate-x-1/2')).toBe(true);
	});
});

// @vitest-environment jsdom

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import EscenarioCali from './EscenarioCali.svelte';
import FiguraEjercicio from './FiguraEjercicio.svelte';
import { CALI_REPOSO_ID } from '$lib/figuras/poses-cali';
import { anunciarPolite } from '$lib/a11y/live-region';

vi.mock('$lib/a11y/live-region', () => ({ anunciarPolite: vi.fn() }));

const anunciarPoliteMock = vi.mocked(anunciarPolite);

const EJERCICIO = 'ej-001-push-h-flexion-pared';
const TEXTO = 'Cuerpo completo, 6 ejercicios, unos 20 minutos';
const NOMBRE = 'Flexión de rodillas';
const DESCRIPCION_BASE =
	'Kin es el personaje de la app. Lleva vincha deportiva y anteojos oscuros, como los que usan muchas personas ciegas.';

function respuestaMedia(matches: boolean, consulta: string) {
	return {
		matches,
		media: consulta,
		onchange: null,
		addListener: vi.fn(),
		removeListener: vi.fn(),
		addEventListener: vi.fn(),
		removeEventListener: vi.fn(),
		dispatchEvent: vi.fn(),
	};
}

function dibujoReferencia(id: string): string {
	const referencia = mount(FiguraEjercicio, {
		target: document.body,
		props: { id, panel: true, encuadrar: true, clase: 'w-full h-auto' },
	});
	flushSync();
	const dibujo = document.querySelector('svg')!.innerHTML;
	unmount(referencia);
	document.body.innerHTML = '';
	return dibujo;
}

describe('EscenarioCali', () => {
	let instancia: ReturnType<typeof mount>;
	const matchMediaOriginal = window.matchMedia;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		anunciarPoliteMock.mockClear();
		vi.useFakeTimers();
		vi.stubGlobal('matchMedia', vi.fn((consulta: string) => respuestaMedia(false, consulta)));
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		vi.useRealTimers();
		vi.unstubAllGlobals();
		window.matchMedia = matchMediaOriginal;
	});

	function montar(
		estado: 'lista' | 'en_curso' | 'descansando',
		id: string,
		nombreEjercicio = NOMBRE,
	): void {
		instancia = mount(EscenarioCali, {
			target: document.body,
			props: { estado, id, texto: TEXTO, nombreEjercicio },
		});
		flushSync();
	}

	function sobreLaTarima(): Element {
		const tarima = document.querySelector('[style*="--figura-fondo"]')!;
		expect(tarima).not.toBeNull();
		return tarima;
	}

	it('en lista muestra el ejercicio que recibe y el globo dice el resumen', () => {
		const esperado = dibujoReferencia(EJERCICIO);
		montar('lista', EJERCICIO);
		const tarima = sobreLaTarima();
		const svg = tarima.querySelector('svg')!;
		expect(svg.innerHTML).toBe(esperado);
		expect(tarima.querySelector('p')?.textContent).toBe(TEXTO);
		expect(tarima.querySelector('.cola')?.getAttribute('aria-hidden')).toBe('true');
	});

	it('en curso muestra la figura recibida y no se anima', async () => {
		montar('en_curso', EJERCICIO);
		const alMontar = document.querySelector('svg')!.outerHTML;
		await vi.advanceTimersByTimeAsync(2000);
		flushSync();
		expect(document.querySelector('svg')!.outerHTML).toBe(alMontar);
	});

	it('descansando muestra la pose de reposo y no se anima', async () => {
		const esperado = dibujoReferencia(CALI_REPOSO_ID);
		montar('descansando', CALI_REPOSO_ID);
		expect(document.querySelector('svg')!.innerHTML).toBe(esperado);
		const alMontar = document.querySelector('svg')!.outerHTML;
		await vi.advanceTimersByTimeAsync(2000);
		flushSync();
		expect(document.querySelector('svg')!.outerHTML).toBe(alMontar);
	});

	it('en lista hace dos repeticiones y se queda quieto', async () => {
		montar('lista', EJERCICIO);
		const alMontar = document.querySelector('svg')!.outerHTML;
		await vi.advanceTimersByTimeAsync(2000);
		flushSync();
		const enMedio = document.querySelector('svg')!.outerHTML;
		expect(enMedio).not.toBe(alMontar);
		await vi.advanceTimersByTimeAsync(3000);
		flushSync();
		const alFinal = document.querySelector('svg')!.outerHTML;
		await vi.advanceTimersByTimeAsync(2000);
		flushSync();
		expect(document.querySelector('svg')!.outerHTML).toBe(alFinal);
	});

	it('con quitar animaciones activado, en lista no se mueve', async () => {
		localStorage.setItem('quitar-animaciones', '1');
		montar('lista', EJERCICIO);
		const alMontar = document.querySelector('svg')!.outerHTML;
		await vi.advanceTimersByTimeAsync(2000);
		flushSync();
		expect(document.querySelector('svg')!.outerHTML).toBe(alMontar);
	});

	it('con el movimiento reducido del teléfono, en lista no se mueve', async () => {
		vi.stubGlobal('matchMedia', vi.fn((consulta: string) => respuestaMedia(true, consulta)));
		montar('lista', EJERCICIO);
		const alMontar = document.querySelector('svg')!.outerHTML;
		await vi.advanceTimersByTimeAsync(2000);
		flushSync();
		expect(document.querySelector('svg')!.outerHTML).toBe(alMontar);
	});

	it('en lista el control se llama Kin con el ejercicio y la figura queda oculta al lector', () => {
		montar('lista', EJERCICIO);
		const boton = document.querySelector('button')!;
		expect(boton.getAttribute('aria-label')).toBe('Kin, Flexión de rodillas');
		expect(boton.getAttribute('type')).toBe('button');
		expect(document.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
	});

	it('en descanso el control se llama Kin, descansando', () => {
		montar('descansando', CALI_REPOSO_ID, '');
		expect(document.querySelector('button')?.getAttribute('aria-label')).toBe('Kin, descansando');
	});

	it('al activarlo en lista anuncia su descripción, repite la demostración y conserva el foco', () => {
		montar('lista', EJERCICIO);
		const boton = document.querySelector('button')!;
		const figuraAntes = document.querySelector('svg')!;
		boton.focus();
		boton.click();
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledWith(
			`${DESCRIPCION_BASE} Ahora hace ${NOMBRE}, el primero de tu próxima sesión.`
		);
		expect(document.querySelector('svg')).not.toBe(figuraAntes);
		expect(document.activeElement).toBe(boton);
	});

	it('al activarlo en curso anuncia dónde quedó la sesión', () => {
		montar('en_curso', EJERCICIO);
		document.querySelector('button')!.click();
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledWith(
			`${DESCRIPCION_BASE} Ahora hace ${NOMBRE}, donde quedó tu sesión.`
		);
	});

	it('en curso, después de activar, la figura repite la demostración', async () => {
		montar('en_curso', EJERCICIO);
		const quieto = document.querySelector('svg')!.outerHTML;
		document.querySelector('button')!.click();
		flushSync();
		await vi.advanceTimersByTimeAsync(2000);
		flushSync();
		expect(document.querySelector('svg')!.outerHTML).not.toBe(quieto);
	});

	it('al activarlo en descanso anuncia que hoy ya entrenó', () => {
		montar('descansando', CALI_REPOSO_ID, '');
		document.querySelector('button')!.click();
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledWith(
			`${DESCRIPCION_BASE} Hoy ya entrenaste, así que está sentado descansando.`
		);
	});
});

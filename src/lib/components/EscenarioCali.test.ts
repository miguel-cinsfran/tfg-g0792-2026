// @vitest-environment jsdom

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import EscenarioCali from './EscenarioCali.svelte';
import FiguraEjercicio from './FiguraEjercicio.svelte';
import { CALI_DE_PIE_ID, CALI_REPOSO_ID } from '$lib/figuras/poses-cali';
import { anunciarAssertive, anunciarPolite } from '$lib/a11y/live-region';

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: vi.fn(),
	anunciarAssertive: vi.fn(),
}));

const anunciarPoliteMock = vi.mocked(anunciarPolite);
const anunciarAssertiveMock = vi.mocked(anunciarAssertive);

const peticiones: string[] = [];

class BufferFalso {
	constructor(readonly archivo: string) {}
}

class ContextoFalso {
	destination = {};
	state = 'running';
	createBufferSource() {
		return { connect() {}, start() {}, stop() {}, onended: null, buffer: null };
	}
	createGain() {
		return { gain: { value: 1 }, connect() {} };
	}
	decodeAudioData(datos: { archivo: string }): Promise<AudioBuffer> {
		return Promise.resolve(new BufferFalso(datos.archivo) as unknown as AudioBuffer);
	}
	resume(): Promise<void> { return Promise.resolve(); }
	suspend(): Promise<void> { return Promise.resolve(); }
}

const EJERCICIO = 'ej-001-push-h-flexion-pared';
const TEXTO = 'Cuerpo completo, 6 ejercicios, unos 20 minutos';
const NOMBRE = 'Flexión de rodillas';
const DESCRIPCION_BASE =
	'Soy Kin. Tengo la cabeza grande y redonda, una vincha terracota con dos cintas que me quedan atrás, y lentes oscuros, como los que usan muchas personas ciegas. Visto camiseta terracota, y short y zapatillas azul marino.';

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
		peticiones.length = 0;
		anunciarPoliteMock.mockClear();
		anunciarAssertiveMock.mockClear();
		vi.spyOn(Math, 'random').mockReturnValue(0);
		vi.useFakeTimers();
		vi.stubGlobal('AudioContext', function () { return new ContextoFalso(); });
		vi.stubGlobal('fetch', vi.fn(async (url: string) => {
			const archivo = String(url).split('/').pop() ?? '';
			peticiones.push(archivo);
			return { ok: true, arrayBuffer: async () => ({ archivo }) };
		}));
		vi.stubGlobal('matchMedia', vi.fn((consulta: string) => respuestaMedia(false, consulta)));
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		vi.useRealTimers();
		vi.restoreAllMocks();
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

	it('al tocar Kin pide el primer sonido en el toque y el segundo a los 2200 ms del último', async () => {
		montar('lista', EJERCICIO);
		const boton = document.querySelector('button')!;
		boton.click();
		flushSync();
		await Promise.resolve();
		expect(peticiones).toEqual(['doble-toque-1-1.ogg']);
		await vi.advanceTimersByTimeAsync(1000);
		boton.click();
		flushSync();
		await Promise.resolve();
		await vi.advanceTimersByTimeAsync(2199);
		await Promise.resolve();
		expect(peticiones).not.toContain('doble-toque-2-1.ogg');
		await vi.advanceTimersByTimeAsync(1);
		await Promise.resolve();
		expect(peticiones.filter((p) => p === 'doble-toque-2-1.ogg')).toHaveLength(1);
	});

	it('en lista muestra Kin de pie esperando y el globo dice el resumen', () => {
		const esperado = dibujoReferencia(CALI_DE_PIE_ID);
		montar('lista', EJERCICIO);
		const tarima = sobreLaTarima();
		const svg = tarima.querySelector('svg')!;
		expect(svg.innerHTML).toBe(esperado);
		expect(tarima.querySelector('p')?.textContent).toBe(TEXTO);
		expect(tarima.querySelector('.cola')?.getAttribute('aria-hidden')).toBe('true');
	});

	it('en curso muestra Kin de pie esperando y no se anima', async () => {
		const esperado = dibujoReferencia(CALI_DE_PIE_ID);
		montar('en_curso', EJERCICIO);
		expect(document.querySelector('svg')!.innerHTML).toBe(esperado);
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

	it('en lista muestra el ejercicio al activar y vuelve a esperar al terminar', async () => {
		montar('lista', EJERCICIO);
		const espera = document.querySelector('svg')!.outerHTML;
		document.querySelector('button')!.click();
		flushSync();
		expect(document.querySelector('svg')!.outerHTML).not.toBe(espera);
		expect(document.querySelector('[data-figura]')).toBeNull();
		await vi.advanceTimersByTimeAsync(4400);
		flushSync();
		expect(document.querySelector('[data-figura]')?.getAttribute('data-figura'))
			.toBe(CALI_DE_PIE_ID);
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
		localStorage.setItem('animaciones', 'sistema');
		vi.stubGlobal('matchMedia', vi.fn((consulta: string) => respuestaMedia(true, consulta)));
		montar('lista', EJERCICIO);
		const alMontar = document.querySelector('svg')!.outerHTML;
		await vi.advanceTimersByTimeAsync(2000);
		flushSync();
		expect(document.querySelector('svg')!.outerHTML).toBe(alMontar);
	});

	it('en lista el control se llama Kin y la figura queda oculta al lector', () => {
		montar('lista', EJERCICIO);
		const boton = document.querySelector('button')!;
		expect(boton.getAttribute('aria-label')).toBe('Kin');
		expect(boton.getAttribute('type')).toBe('button');
		expect(document.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
	});

	it('en descanso el control también se llama Kin', () => {
		montar('descansando', CALI_REPOSO_ID, '');
		expect(document.querySelector('button')?.getAttribute('aria-label')).toBe('Kin');
	});

	it('al activarlo en lista anuncia su descripción, repite la demostración y conserva el foco', () => {
		montar('lista', EJERCICIO);
		const boton = document.querySelector('button')!;
		const figuraAntes = document.querySelector('svg')!;
		boton.focus();
		boton.click();
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledWith(
			`${DESCRIPCION_BASE} Estoy haciendo un par de movimientos de ${NOMBRE}, el primero de tu próxima sesión.`
		);
		expect(document.querySelector('svg')).not.toBe(figuraAntes);
		expect(document.activeElement).toBe(boton);
	});

	it('al activarlo en curso anuncia dónde quedó la sesión', () => {
		montar('en_curso', EJERCICIO);
		document.querySelector('button')!.click();
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledWith(
			`${DESCRIPCION_BASE} Estoy haciendo un par de movimientos de ${NOMBRE}, el de tu sesión en curso.`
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
			`${DESCRIPCION_BASE} Hoy ya entrenaste, así que estoy descansando.`
		);
	});

	it('anuncia cortésmente el primer gesto de espera', async () => {
		montar('lista', EJERCICIO);
		await vi.advanceTimersByTimeAsync(8000);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledWith('Kin se acomoda los lentes');
		expect(anunciarAssertiveMock).not.toHaveBeenCalled();
	});

	it('no anuncia otro gesto hasta que pasen treinta segundos', async () => {
		montar('lista', EJERCICIO);
		await vi.advanceTimersByTimeAsync(8000);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(9400);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledTimes(1);
	});

	it('con un diálogo abierto no anuncia ningún gesto', async () => {
		const modal = document.createElement('div');
		modal.setAttribute('aria-modal', 'true');
		document.body.append(modal);
		montar('lista', EJERCICIO);
		await vi.advanceTimersByTimeAsync(8000);
		flushSync();
		expect(anunciarPoliteMock).not.toHaveBeenCalled();
	});

	it('con la preferencia apagada no anuncia ningún gesto', async () => {
		localStorage.setItem('kin-anunciar-gestos', '0');
		montar('lista', EJERCICIO);
		await vi.advanceTimersByTimeAsync(8000);
		flushSync();
		expect(anunciarPoliteMock).not.toHaveBeenCalled();
	});

});

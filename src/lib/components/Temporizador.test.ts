// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import { readFileSync } from 'node:fs';
import Temporizador from './Temporizador.svelte';

const codigoAnillo = readFileSync('src/lib/components/AnilloTiempo.svelte', 'utf-8');

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: vi.fn(),
	anunciarAssertive: vi.fn(),
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: vi.fn(),
}));

import { anunciarPolite } from '$lib/a11y/live-region';
import { sonar } from '$lib/sonido/reproducir';

const anunciarPoliteMock = vi.mocked(anunciarPolite);
const sonarMock = vi.mocked(sonar);

describe('Temporizador - hitos de voz', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		vi.useFakeTimers();
		anunciarPoliteMock.mockClear();
		sonarMock.mockClear();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		vi.useRealTimers();
	});

	it('descanso de 90s: anuncia hitos de voz en 60, 30 y 10', () => {
		const alTerminar = vi.fn();
		instancia = mount(Temporizador, {
			target: document.body,
			props: { segundos: 90, alTerminar },
		});
		flushSync();

		// Avanzar a restantes = 60 (90 - 30 = 60)
		vi.advanceTimersByTime(30_000);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledWith('Falta 1 minuto');

		// Avanzar a restantes = 30 (60 - 30 = 30)
		vi.advanceTimersByTime(30_000);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledWith('Faltan 30 segundos');

		// Avanzar a restantes = 10 (30 - 20 = 10)
		vi.advanceTimersByTime(20_000);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledWith('Faltan 10 segundos');

		// Finalizar: alTerminar se dispara. Los últimos 5s (5,4,3,2,1)
		// SÍ se anuncian, pero NO se anuncia "0 segundos" ni "1 minuto"
		// al pisar 0. El "Siguiente serie" del descanso lo emite el
		// padre, no el componente.
		anunciarPoliteMock.mockClear();
		vi.advanceTimersByTime(10_000);
		flushSync();
		expect(alTerminar).toHaveBeenCalledOnce();
		const mensajes = anunciarPoliteMock.mock.calls.map((c) => c[0]);
		expect(mensajes.some((m: string) => m === 'Faltan 0 segundos')).toBe(false);
	});

	it('descanso de 120s: anuncia hitos en 90, 60, 30 y 10', () => {
		instancia = mount(Temporizador, {
			target: document.body,
			props: { segundos: 120 },
		});
		flushSync();

		// restantes = 90 (120 - 30 = 90)
		vi.advanceTimersByTime(30_000);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledWith('Falta 1 minuto 30 segundos');

		// restantes = 60 (90 - 30 = 60)
		vi.advanceTimersByTime(30_000);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledWith('Falta 1 minuto');

		// restantes = 30 (60 - 30 = 30)
		vi.advanceTimersByTime(30_000);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledWith('Faltan 30 segundos');

		// restantes = 10 (30 - 20 = 10)
		vi.advanceTimersByTime(20_000);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledWith('Faltan 10 segundos');
	});

	it('descanso de 30s (<= 60): solo anuncia en 10', () => {
		instancia = mount(Temporizador, {
			target: document.body,
			props: { segundos: 30 },
		});
		flushSync();

		// Avanzar a restantes = 20: no debe anunciar
		vi.advanceTimersByTime(10_000);
		flushSync();
		expect(anunciarPoliteMock).not.toHaveBeenCalled();

		// restantes = 10 (30 - 20 = 10)
		vi.advanceTimersByTime(10_000);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledWith('Faltan 10 segundos');

		// Finalizar: alTerminar se dispara, sin anuncio de voz en 0
		anunciarPoliteMock.mockClear();
		const alTerminar = vi.fn();
		instancia = mount(Temporizador, {
			target: document.body,
			props: { segundos: 10, alTerminar },
		});
		flushSync();

		vi.advanceTimersByTime(10_000);
		flushSync();
		expect(alTerminar).toHaveBeenCalledOnce();
		const mensajes = anunciarPoliteMock.mock.calls.map((c) => c[0]);
		expect(mensajes.some((m: string) => m === 'Faltan 0 segundos')).toBe(false);
	});

	it('alAviso legacy se dispara en aviso_segundos', () => {
		const alAviso = vi.fn();
		instancia = mount(Temporizador, {
			target: document.body,
			props: { segundos: 10, alAviso, aviso_segundos: 3 },
		});
		flushSync();

		// Avanzar a restantes = 3 (10 - 7 = 3)
		vi.advanceTimersByTime(7_000);
		flushSync();
		expect(alAviso).toHaveBeenCalledOnce();
	});
});

describe('Temporizador - ultimos 5 segundos anunciados de a uno', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		vi.useFakeTimers();
		anunciarPoliteMock.mockClear();
		sonarMock.mockClear();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		vi.useRealTimers();
	});

	it('descanso de 10s: anuncia 5, 4, 3, 2, 1 de a uno (no se anuncia 10 porque el conteo arranca en 10)', () => {
		const alTerminar = vi.fn();
		instancia = mount(Temporizador, {
			target: document.body,
			props: { segundos: 10, alTerminar, reloj: false },
		});
		flushSync();
		anunciarPoliteMock.mockClear();

		// Con segundos=10, el conteo arranca en 10; el primer tick
		// decrementa a 9, y la regla del componente chequea hitos
		// contra el nuevo valor. Por lo tanto "Faltan 10 segundos" no
		// se anuncia (arrancamos en 10, no "quedan 10"). Lo que SÍ se
		// anuncia es la cuenta final de a uno.
		vi.advanceTimersByTime(5_000);
		flushSync();
		const cinco = anunciarPoliteMock.mock.calls.filter(
			(c) => c[0] === '5',
		);
		expect(cinco.length).toBe(1);

		vi.advanceTimersByTime(1_000);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledWith('4');

		vi.advanceTimersByTime(1_000);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledWith('3');

		vi.advanceTimersByTime(1_000);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledWith('2');

		vi.advanceTimersByTime(1_000);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledWith('1');
	});

	it('descanso de 30s: cada anuncio de los ultimos 5s aparece UNA sola vez (sin duplicar)', () => {
		instancia = mount(Temporizador, {
			target: document.body,
			props: { segundos: 30, reloj: false },
		});
		flushSync();
		anunciarPoliteMock.mockClear();

		// Llevar de 30 a 0: emite hitos en 10, 5, 4, 3, 2, 1.
		// Cada uno debe aparecer exactamente UNA vez.
		vi.advanceTimersByTime(30_000);
		flushSync();

		const llamadas = anunciarPoliteMock.mock.calls.map((c) => c[0]);
		for (const n of [10, 5, 4, 3, 2, 1]) {
			const texto = n <= 5 ? String(n) : `Faltan ${n} segundos`;
			expect(llamadas.filter((m) => m === texto).length).toBe(1);
		}
	});

	it('descanso de 6s: anuncia 5, 4, 3, 2, 1 (no hitos de 30/10 que no aplican)', () => {
		// segundos > 5 para que 5 sea un hito (la regla es n < segundos).
		instancia = mount(Temporizador, {
			target: document.body,
			props: { segundos: 6, reloj: false },
		});
		flushSync();
		anunciarPoliteMock.mockClear();

		vi.advanceTimersByTime(1_000);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledWith('5');

		vi.advanceTimersByTime(1_000);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledWith('4');

		vi.advanceTimersByTime(1_000);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledWith('3');

		vi.advanceTimersByTime(1_000);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledWith('2');

		vi.advanceTimersByTime(1_000);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledWith('1');
	});
});

describe('Temporizador - agregarSegundos', () => {
	let instancia: { agregarSegundos: (n: number) => number } | undefined;

	beforeEach(() => {
		document.body.innerHTML = '';
		vi.useFakeTimers();
		anunciarPoliteMock.mockClear();
		sonarMock.mockClear();
	});

	afterEach(() => {
		instancia = undefined;
		vi.useRealTimers();
	});

	it('suma exactamente 30 al restante visible', () => {
		const montado = mount(Temporizador, {
			target: document.body,
			props: { segundos: 60, reloj: false },
		});
		instancia = montado as unknown as { agregarSegundos: (n: number) => number };
		flushSync();

		expect(instancia.agregarSegundos(30)).toBe(90);
		flushSync();
		expect(document.body.textContent).toContain('1:30');
	});

	it('dos llamadas acumulan sin tocar lo ya contado', () => {
		const montado = mount(Temporizador, {
			target: document.body,
			props: { segundos: 60, reloj: false },
		});
		instancia = montado as unknown as { agregarSegundos: (n: number) => number };
		flushSync();

		vi.advanceTimersByTime(10_000);
		flushSync();
		expect(document.body.textContent).toContain('0:50');

		expect(instancia.agregarSegundos(30)).toBe(80);
		expect(instancia.agregarSegundos(30)).toBe(110);
		flushSync();
		expect(document.body.textContent).toContain('1:50');
	});

	it('sumar tiempo vuelve a decir los números por debajo del nuevo restante', () => {
		const montado = mount(Temporizador, {
			target: document.body,
			props: { segundos: 8, reloj: false },
		});
		instancia = montado as unknown as { agregarSegundos: (n: number) => number };
		flushSync();

		// Se dicen 5 y 4 antes de sumar.
		vi.advanceTimersByTime(4_000);
		flushSync();
		expect(anunciarPoliteMock.mock.calls.map((c) => c[0])).toEqual(['5', '4']);

		// Con 14 restantes, el hito de 10 y la cuenta de 5 a 1 vuelven a
		// decirse enteros: agregar tiempo rearma lo que ya había sonado.
		instancia.agregarSegundos(10);
		flushSync();
		anunciarPoliteMock.mockClear();
		vi.advanceTimersByTime(13_000);
		flushSync();
		expect(anunciarPoliteMock.mock.calls.map((c) => c[0])).toEqual([
			'Faltan 10 segundos', '5', '4', '3', '2', '1',
		]);
	});
});

describe('Temporizador - reloj visible y texto del lector', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	function relojVisible(): string {
		return document.querySelector('p [aria-hidden="true"]')?.textContent?.trim() ?? '';
	}

	function textoAccesible(): string {
		const partes: string[] = [];
		const visitar = (nodo: Node): void => {
			if (nodo.nodeType === Node.ELEMENT_NODE) {
				const elemento = nodo as Element;
				if (elemento.getAttribute('aria-hidden') === 'true') return;
				for (const hijo of elemento.childNodes) visitar(hijo);
			} else if (nodo.nodeType === Node.TEXT_NODE) {
				partes.push(nodo.textContent ?? '');
			}
		};
		visitar(document.body);
		return partes.join('');
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		vi.useFakeTimers();
		anunciarPoliteMock.mockClear();
		sonarMock.mockClear();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		vi.useRealTimers();
	});

	it('el reloj visible pasa de 1:30 a 1:29 al correr un segundo y sube con +30', () => {
		const montado = mount(Temporizador, {
			target: document.body,
			props: { segundos: 90, reloj: false },
		});
		instancia = montado;
		flushSync();
		expect(relojVisible()).toBe('1:30');

		vi.advanceTimersByTime(1_000);
		flushSync();
		expect(relojVisible()).toBe('1:29');

		(montado as unknown as { agregarSegundos: (n: number) => number }).agregarSegundos(30);
		flushSync();
		expect(relojVisible()).toBe('1:59');
	});

	it('el texto del lector es el mismo en 149, 60 y 5 segundos', () => {
		const casos = [
			{ segundos: 149, esperado: 'Descanso: 2 minutos 29 segundos' },
			{ segundos: 60, esperado: 'Descanso: 1 minuto' },
			{ segundos: 5, esperado: 'Descanso: 5 segundos' },
		];
		for (const caso of casos) {
			const montado = mount(Temporizador, {
				target: document.body,
				props: { segundos: caso.segundos, reloj: false },
			});
			flushSync();
			expect(document.querySelector('.sr-only')?.textContent?.trim()).toBe(caso.esperado);
			unmount(montado);
		}
	});

	it('el reloj grande y el anillo no existen para el lector', () => {
		instancia = mount(Temporizador, {
			target: document.body,
			props: { segundos: 90, reloj: false },
		});
		flushSync();

		const accesible = textoAccesible();
		expect(accesible).toContain('Descanso: 1 minuto 30 segundos');
		expect(accesible).not.toContain('1:30');
	});
});

// jsdom no aplica CSS: el ancho del anillo y el tamaño de los números se
// fijan leyendo el componente, como en estilos-globales.test.ts. El anillo
// no puede ensanchar su contenedor ni dejar los números por fuera.
describe('AnilloTiempo - ancho del anillo y tamaño de los números', () => {
	it('el anillo limita su ancho y los números escalan con cqi', () => {
		const contenedor = codigoAnillo.match(/<span[^>]*class="([^"]*anillo-tiempo[^"]*)"/)?.[1] ?? '';
		expect(contenedor).toMatch(/w-48/);
		expect(contenedor).not.toMatch(/h-48/);

		const estilo = codigoAnillo.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? '';
		const anillo = estilo.match(/\.anillo-tiempo\s*\{([\s\S]*?)\}/)?.[1] ?? '';
		expect(anillo).toMatch(/max-width:\s*100%/);
		expect(anillo).toMatch(/aspect-ratio:\s*1/);
		expect(anillo).toMatch(/container-type:\s*inline-size/);

		const numeros = estilo.match(/\.numeros\s*\{([\s\S]*?)\}/)?.[1] ?? '';
		expect(numeros).toMatch(/font-size:\s*3\.75rem/);
		expect(numeros).toMatch(/font-size:\s*min\(3\.75rem,\s*32cqi\)/);
		expect(numeros).toMatch(/line-height:\s*1/);

		const claseNumeros = codigoAnillo.match(/<span class="([^"]*\bnumeros\b[^"]*)"[^>]*>{formatearReloj/)?.[1] ?? '';
		expect(claseNumeros).not.toMatch(/text-6xl/);
	});
});

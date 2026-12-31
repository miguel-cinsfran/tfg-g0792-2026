// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import { SvelteSet } from 'svelte/reactivity';
import { readFileSync } from 'node:fs';
import Temporizador from './Temporizador.svelte';

const codigoAnillo = readFileSync('src/lib/components/AnilloTiempo.svelte', 'utf-8');

const mocks = vi.hoisted(() => ({
	politico: vi.fn(), inmediato: vi.fn(), enTurno: vi.fn(), sonido: vi.fn(),
}));

vi.mock('$lib/a11y/live-region', () => ({ anunciarPolite: mocks.politico, anunciarAssertive: vi.fn() }));
vi.mock('$lib/a11y/anunciar-ya', () => ({
	anunciarYa: (t: string) => { mocks.inmediato(t); mocks.politico(t); },
	anunciarEnTurno: (t: string) => { mocks.enTurno(t); mocks.politico(t); },
}));
vi.mock('$lib/sonido/reproducir', () => ({ sonar: mocks.sonido }));

const anunciarPoliteMock = mocks.politico;
const sonarMock = mocks.sonido;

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

		vi.advanceTimersByTime(30_000);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledWith('Falta 1 minuto');

		vi.advanceTimersByTime(30_000);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledWith('Faltan 30 segundos');

		vi.advanceTimersByTime(20_000);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledWith('Faltan 10 segundos. Ponte en posición.');

		// Al terminar, los últimos 5s se anuncian pero no el 0.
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

		vi.advanceTimersByTime(30_000);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledWith('Falta 1 minuto 30 segundos');

		vi.advanceTimersByTime(30_000);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledWith('Falta 1 minuto');

		vi.advanceTimersByTime(30_000);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledWith('Faltan 30 segundos');

		vi.advanceTimersByTime(20_000);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledWith('Faltan 10 segundos. Ponte en posición.');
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
		expect(anunciarPoliteMock).toHaveBeenCalledWith('Faltan 10 segundos. Ponte en posición.');

		// Al terminar no se anuncia el 0.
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

		// El conteo arranca en 10, así que el hito de 10 no se anuncia:
		// solo la cuenta final de a uno.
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
			const texto = n <= 5 ? String(n) : n === 10 ? 'Faltan 10 segundos. Ponte en posición.' : `Faltan ${n} segundos`;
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
		expect(document.body.textContent).toContain('50');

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
			'5', '4', '3', '2', '1',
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

	it('con total 45 el texto oculto no cambia en los segundos de aviso', () => {
		const casos: [number, string][] = [
			[45, 'Descanso: 45 segundos'],
			[30, 'Descanso: menos de 40 segundos'],
			[29, 'Descanso: menos de 30 segundos'],
			[20, 'Descanso: menos de 30 segundos'],
			[10, 'Descanso: menos de 30 segundos'],
			[5, 'Descanso: menos de 30 segundos'],
		];
		for (const [restantes, esperado] of casos) {
			instancia = mount(Temporizador, {
				target: document.body,
				props: { segundos: 45, restantesIniciales: restantes, reloj: false },
			});
			flushSync();
			expect(document.querySelector('.sr-only')?.textContent?.trim(), `faltan ${restantes}`).toBe(esperado);
			unmount(instancia);
			instancia = undefined;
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

describe('Temporizador - la cuenta sale de la hora real', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	function relojVisible(): string {
		return document.querySelector('p [aria-hidden="true"]')?.textContent?.trim() ?? '';
	}

	function segundosVisibles(): number {
		const partes = relojVisible().split(':').map(Number);
		return partes.length === 1 ? partes[0]! : partes[0]! * 60 + partes[1]!;
	}

	function dichos(): string[] {
		return anunciarPoliteMock.mock.calls.map((c) => String(c[0]));
	}

	function anuncioCadaNumero(_total: number, restantes: number): string {
		return `n${restantes}`;
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		vi.useFakeTimers();
		vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
		anunciarPoliteMock.mockClear();
		sonarMock.mockClear();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		vi.useRealTimers();
	});

	it('un salto de treinta segundos baja treinta y uno y solo dice el número final', () => {
		instancia = mount(Temporizador, {
			target: document.body,
			props: { segundos: 90, reloj: false, anuncioDelSegundo: anuncioCadaNumero },
		});
		flushSync();
		expect(relojVisible()).toBe('1:30');

		vi.setSystemTime(Date.now() + 30_000);
		vi.advanceTimersByTime(1_000);
		flushSync();

		expect(relojVisible()).toBe('59');
		expect(dichos()).toEqual(['n60', 'n59']);
		for (let n = 61; n <= 89; n++) expect(dichos()).not.toContain(`n${n}`);
	});

	it('un salto de cinco segundos baja seis y solo dice el número final', () => {
		instancia = mount(Temporizador, {
			target: document.body,
			props: { segundos: 30, reloj: false, anuncioDelSegundo: anuncioCadaNumero },
		});
		flushSync();
		expect(relojVisible()).toBe('30');

		vi.setSystemTime(Date.now() + 5_000);
		vi.advanceTimersByTime(1_000);
		flushSync();

		expect(relojVisible()).toBe('24');
		expect(dichos()).toEqual(['n25', 'n24']);
		for (let n = 26; n <= 30; n++) expect(dichos()).not.toContain(`n${n}`);
	});

	it('pausado diez segundos no cambia el número y al reanudar sigue desde ahí', () => {
		const pausas = new SvelteSet<boolean>();
		pausas.add(true);
		instancia = mount(Temporizador, {
			target: document.body,
			props: { segundos: 60, reloj: false, get pausado() { return pausas.has(true); } },
		});
		flushSync();
		expect(relojVisible()).toBe('1:00');

		vi.advanceTimersByTime(10_000);
		flushSync();
		expect(relojVisible()).toBe('1:00');

		pausas.delete(true);
		flushSync();
		vi.advanceTimersByTime(2_000);
		flushSync();
		expect(relojVisible()).toBe('58');
	});

	it('dos pausas seguidas no pierden un segundo por pausa', () => {
		const pausas = new SvelteSet<boolean>();
		instancia = mount(Temporizador, {
			target: document.body,
			props: { segundos: 60, reloj: false, get pausado() { return pausas.has(true); } },
		});
		flushSync();
		expect(relojVisible()).toBe('1:00');

		vi.advanceTimersByTime(10_000);
		flushSync();
		expect(relojVisible()).toBe('50');

		pausas.add(true);
		flushSync();
		vi.advanceTimersByTime(10_000);
		flushSync();
		expect(relojVisible()).toBe('50');
		pausas.delete(true);
		flushSync();

		vi.advanceTimersByTime(5_000);
		flushSync();
		expect(relojVisible()).toBe('45');

		pausas.add(true);
		flushSync();
		vi.advanceTimersByTime(10_000);
		flushSync();
		expect(relojVisible()).toBe('45');
		pausas.delete(true);
		flushSync();

		vi.advanceTimersByTime(5_000);
		flushSync();
		expect(relojVisible()).toBe('40');
	});

	it('agregarSegundos después de un salto suma sobre el número real', () => {
		const montado = mount(Temporizador, {
			target: document.body,
			props: { segundos: 60, reloj: false },
		});
		instancia = montado;
		flushSync();

		vi.setSystemTime(Date.now() + 5_000);
		vi.advanceTimersByTime(1_000);
		flushSync();
		expect(relojVisible()).toBe('54');

		const agregar = (montado as unknown as { agregarSegundos: (n: number) => number }).agregarSegundos;
		expect(agregar(30)).toBe(84);
		flushSync();
		expect(relojVisible()).toBe('1:24');

		vi.advanceTimersByTime(1_000);
		flushSync();
		expect(relojVisible()).toBe('1:23');
	});

	it('alTerminar recibe cero a tiempo y un negativo cuando el salto pasa el final', () => {
		const aTiempo = vi.fn();
		instancia = mount(Temporizador, {
			target: document.body,
			props: { segundos: 10, reloj: false, alTerminar: aTiempo },
		});
		flushSync();
		vi.advanceTimersByTime(10_000);
		flushSync();
		expect(aTiempo).toHaveBeenCalledWith(0);
		if (instancia) { unmount(instancia); instancia = undefined; }

		document.body.innerHTML = '';
		const tarde = vi.fn();
		instancia = mount(Temporizador, {
			target: document.body,
			props: { segundos: 10, reloj: false, alTerminar: tarde },
		});
		flushSync();
		vi.setSystemTime(Date.now() + 20_000);
		vi.advanceTimersByTime(1_000);
		flushSync();
		expect(tarde).toHaveBeenCalledWith(-10);
		expect(relojVisible()).toBe('0');
	});

	it('un salto que pasa el final muestra cero y solo alTerminar recibe el negativo', () => {
		const alTerminar = vi.fn();
		const alEstado = vi.fn();
		const pausas = new SvelteSet<boolean>();
		instancia = mount(Temporizador, {
			target: document.body,
			props: {
				segundos: 10, reloj: false, alTerminar, alEstado,
				get pausado() { return pausas.has(true); },
			},
		});
		flushSync();

		vi.setSystemTime(Date.now() + 40_000);
		vi.advanceTimersByTime(1_000);
		flushSync();

		expect(relojVisible()).toBe('0');
		expect(alEstado).toHaveBeenCalledWith(0, expect.any(Number));
		expect(alTerminar).toHaveBeenCalledWith(-30);

		pausas.add(true);
		flushSync();
		expect(document.querySelector('.sr-only')?.textContent?.trim()).toBe('Descanso: 0 segundos');
	});

	it('tras reanudar con fracción de 999 ms cada segundo cambia una sola vez', () => {
		const pausas = new SvelteSet<boolean>();
		instancia = mount(Temporizador, {
			target: document.body,
			props: { segundos: 10, get pausado() { return pausas.has(true); } },
		});
		flushSync();

		vi.setSystemTime(Date.now() + 999);
		pausas.add(true);
		flushSync();
		vi.advanceTimersByTime(10_000);
		flushSync();
		expect(relojVisible()).toBe('10');

		pausas.delete(true);
		flushSync();
		const vistos: string[] = [];
		for (let i = 0; i < 20; i++) {
			vi.advanceTimersByTime(250);
			flushSync();
			const actual = relojVisible();
			if (vistos[vistos.length - 1] !== actual) vistos.push(actual);
		}
		expect(vistos).toEqual(['9', '8', '7', '6', '5']);
		expect(sonarMock).toHaveBeenCalledTimes(5);
	});

	it('la reanudación sigue los corridos desde donde quedaron', () => {
		const alEstado = vi.fn();
		const pausas = new SvelteSet<boolean>();
		instancia = mount(Temporizador, {
			target: document.body,
			props: {
				segundos: 60, reloj: false, alEstado,
				get pausado() { return pausas.has(true); },
			},
		});
		flushSync();

		vi.advanceTimersByTime(10_000);
		flushSync();
		expect(alEstado).toHaveBeenLastCalledWith(50, 10);

		pausas.add(true);
		flushSync();
		vi.advanceTimersByTime(10_000);
		flushSync();
		alEstado.mockClear();
		pausas.delete(true);
		flushSync();

		vi.advanceTimersByTime(3_000);
		flushSync();
		expect(alEstado.mock.calls.map((c) => c[1])).toEqual([11, 12, 13]);
	});

	it('otra reanudación no suma un corrido al conservar los anteriores', () => {
		const alEstado = vi.fn();
		const pausas = new SvelteSet<boolean>();
		instancia = mount(Temporizador, {
			target: document.body,
			props: {
				segundos: 30, reloj: false, alEstado,
				get pausado() { return pausas.has(true); },
			},
		});
		flushSync();

		vi.advanceTimersByTime(5_000);
		flushSync();
		expect(alEstado).toHaveBeenLastCalledWith(25, 5);

		pausas.add(true);
		flushSync();
		vi.advanceTimersByTime(7_000);
		flushSync();
		alEstado.mockClear();
		pausas.delete(true);
		flushSync();

		vi.advanceTimersByTime(2_000);
		flushSync();
		expect(alEstado.mock.calls.map((c) => [c[0], c[1]])).toEqual([[24, 6], [23, 7]]);
	});

	it('con saltos de reloj al azar el número nunca sube ni baja de cero', () => {
		let semilla = 12345;
		const azar = (): number => {
			semilla = (semilla * 1103515245 + 12345) % 2147483648;
			return semilla / 2147483648;
		};
		instancia = mount(Temporizador, {
			target: document.body,
			props: { segundos: 120, reloj: false },
		});
		flushSync();
		let anterior = 120;
		for (let i = 0; i < 40; i++) {
			const salto = Math.floor(azar() * 4);
			if (salto > 0) vi.setSystemTime(Date.now() + salto * 1_000);
			vi.advanceTimersByTime(1_000);
			flushSync();
			const visible = segundosVisibles();
			expect(visible).toBeLessThanOrEqual(anterior);
			expect(visible).toBeGreaterThanOrEqual(0);
			anterior = visible;
		}
	});
});

// jsdom no aplica CSS: el ancho del anillo y el tamaño de los números se
// fijan leyendo el componente, como en estilos-globales.test.ts. El anillo
// no puede ensanchar su contenedor ni dejar los números por fuera.
describe('AnilloTiempo - ancho del anillo y tamaño de los números', () => {
	it('el anillo limita su ancho y los números escalan con cqi', () => {
		const contenedor = codigoAnillo.match(/<span[^>]*class="([^"]*anillo-tiempo[^"]*)"/)?.[1] ?? '';
		expect(contenedor).toMatch(/w-\[min\(13\.5rem,75vw\)\]/);
		expect(contenedor).not.toMatch(/h-48/);

		const estilo = codigoAnillo.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? '';
		const anillo = estilo.match(/\.anillo-tiempo\s*\{([\s\S]*?)\}/)?.[1] ?? '';
		expect(anillo).toMatch(/max-width:\s*100%/);
		expect(anillo).toMatch(/aspect-ratio:\s*1/);
		expect(anillo).toMatch(/container-type:\s*inline-size/);

		const numeros = estilo.match(/\.numeros\s*\{([\s\S]*?)\}/)?.[1] ?? '';
		expect(numeros).toMatch(/font-size:\s*5rem/);
		expect(numeros).toMatch(/font-size:\s*min\(5rem,\s*37cqi\)/);
		expect(numeros).toMatch(/line-height:\s*1/);

		const claseNumeros = codigoAnillo.match(/<span class="([^"]*\bnumeros\b[^"]*)"[^>]*>{formatearReloj/)?.[1] ?? '';
		expect(claseNumeros).not.toMatch(/text-6xl/);
	});
});

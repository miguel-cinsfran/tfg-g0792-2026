// @vitest-environment jsdom

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';
import EscenarioKin from './EscenarioKin.svelte';
import FiguraEjercicio, { cuadroRecortadoDe } from './FiguraEjercicio.svelte';
import { GESTOS_BASTON, GESTOS_SENTADO, idDeGesto } from '$lib/figuras/gestos-kin';
import { KIN_BASTON_ID, KIN_FESTEJO_ID, KIN_REPOSO_ID, POSICIONES_KIN } from '$lib/figuras/poses-kin';
import { escenaDeInicio, type EscenaKin } from '$lib/kin/escena';
import { FIGURAS } from '$lib/figuras/figuras';
import { anunciarAssertive, anunciarPolite } from '$lib/a11y/live-region';
import { precargar, sonar } from '$lib/sonido/reproducir';
import { respuestasDeKin, type DatosRespuestasKin } from '$lib/mensajes/saludos-kin';
import { cuadrosEspaciados } from '../../../tests/fixtures/cuadros-espaciados';

vi.mock('$lib/a11y/live-region', () => ({ anunciarPolite: vi.fn(), anunciarAssertive: vi.fn() }));

vi.mock('$lib/sonido/reproducir', () => ({ sonar: vi.fn(), precargar: vi.fn() }));

const anunciarPoliteMock = vi.mocked(anunciarPolite);
const anunciarAssertiveMock = vi.mocked(anunciarAssertive);
const sonarMock = vi.mocked(sonar);
const precargarMock = vi.mocked(precargar);

const EJERCICIO = 'ej-001-push-h-flexion-pared';
const TEXTO = 'Cuerpo completo, 6 ejercicios, unos 20 minutos';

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
	const svg = document.querySelector('svg')!;
	svg.querySelector('path.ent[d="M4 91L96 91"]')?.remove();
	svg.firstChild?.remove();
	const dibujo = svg.innerHTML;
	unmount(referencia);
	document.body.innerHTML = '';
	return dibujo;
}

function cuadroEsperado(id: string, sentado: boolean, piso = 91): string {
	const espera = sentado ? KIN_REPOSO_ID : KIN_BASTON_ID;
	const gestos = sentado ? GESTOS_SENTADO : GESTOS_BASTON;
	const [x, y, ancho] = cuadroRecortadoDe([
		POSICIONES_KIN[espera]!,
		...gestos.map((g) => POSICIONES_KIN[g]!),
		...(FIGURAS[id] ? [FIGURAS[id]!] : []),
	]).split(/\s+/).map(Number);
	return `${x} ${y} ${ancho} ${piso - y!}`;
}

describe('EscenarioKin', () => {
	let instancia: ReturnType<typeof mount>;
	const matchMediaOriginal = window.matchMedia;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		anunciarPoliteMock.mockClear();
		anunciarAssertiveMock.mockClear();
		sonarMock.mockClear();
		precargarMock.mockClear();
		vi.spyOn(Math, 'random').mockReturnValue(0);
		vi.useFakeTimers();
		cuadrosEspaciados();
		vi.stubGlobal('matchMedia', vi.fn((consulta: string) => respuestaMedia(false, consulta)));
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		vi.useRealTimers();
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
		window.matchMedia = matchMediaOriginal;
	});

	function datos(estado: 'lista' | 'en_curso' | 'descansando', overrides: Partial<DatosRespuestasKin> = {}): DatosRespuestasKin {
		return {
			nombre: 'Ana',
			estado,
			ejercicio: 'flexión de rodillas',
			sesiones: 4,
			fechaPrimera: '3 de diciembre',
			entrenoHoy: estado === 'descansando',
			...overrides,
		};
	}

	function montar(
		estado: 'lista' | 'en_curso' | 'descansando',
		id: string,
		overrides: Partial<DatosRespuestasKin> = {},
	): void {
		const d = datos(estado, overrides);
		instancia = mount(EscenarioKin, {
			target: document.body,
			props: { escena: escenaDeInicio(estado, id, d), texto: TEXTO },
		});
		flushSync();
	}

	function sobreLaTarima(): Element {
		const tarima = document.querySelector('[style*="--figura-fondo"]')!;
		expect(tarima).not.toBeNull();
		return tarima;
	}

	function boton(): HTMLButtonElement {
		return sobreLaTarima().querySelector('button')!;
	}

	function fraseGlobo(): string {
		return sobreLaTarima().querySelector('.globo span:not(.sr-only):not(.cola)')?.textContent?.trim()
			?? sobreLaTarima().querySelector('.globo')?.textContent?.trim()
			?? '';
	}

	it('precarga los dos sonidos del doble toque y la risa propia de la escena al montar', () => {
		montar('lista', EJERCICIO);
		expect(precargarMock).toHaveBeenCalledWith('kin-doble-toque-1');
		expect(precargarMock).toHaveBeenCalledWith('kin-doble-toque-2');
		expect(precargarMock).toHaveBeenCalledWith('kin-feliz');
	});

	it('al tocar Kin pide el primer sonido en el toque y el segundo a los 2200 ms de la demostración', async () => {
		montar('lista', EJERCICIO);
		const b = boton();
		b.click();
		flushSync();
		expect(sonarMock).toHaveBeenCalledWith('kin-doble-toque-1');
		expect(sonarMock).not.toHaveBeenCalledWith('kin-doble-toque-2');
		await vi.advanceTimersByTimeAsync(2199);
		expect(sonarMock).not.toHaveBeenCalledWith('kin-doble-toque-2');
		await vi.advanceTimersByTimeAsync(1);
		expect(sonarMock.mock.calls.filter((c) => c[0] === 'kin-doble-toque-2')).toHaveLength(1);
	});

	it('en lista muestra Kin de pie esperando y el globo dice el saludo', () => {
		const esperado = dibujoReferencia(KIN_BASTON_ID);
		montar('lista', EJERCICIO);
		const tarima = sobreLaTarima();
		const svg = tarima.querySelector('svg')!;
		expect(svg.innerHTML).toBe(esperado);
		expect(fraseGlobo()).toBe(TEXTO);
		expect(boton().getAttribute('aria-label')).toBe(`Kin: ${TEXTO}`);
		expect(tarima.querySelector('.cola')?.getAttribute('aria-hidden')).toBe('true');
	});

	it('en curso muestra Kin de pie esperando y no se anima', async () => {
		const esperado = dibujoReferencia(KIN_BASTON_ID);
		montar('en_curso', EJERCICIO);
		expect(document.querySelector('svg')!.innerHTML).toBe(esperado);
		const alMontar = document.querySelector('svg')!.outerHTML;
		await vi.advanceTimersByTimeAsync(2000);
		flushSync();
		expect(document.querySelector('svg')!.outerHTML).toBe(alMontar);
	});

	it('descansando muestra la pose de reposo y no se anima', async () => {
		const esperado = dibujoReferencia(KIN_REPOSO_ID);
		montar('descansando', KIN_REPOSO_ID);
		expect(document.querySelector('svg')!.innerHTML).toBe(esperado);
		const alMontar = document.querySelector('svg')!.outerHTML;
		await vi.advanceTimersByTimeAsync(2000);
		flushSync();
		expect(document.querySelector('svg')!.outerHTML).toBe(alMontar);
	});

	it('en lista muestra el ejercicio al activar y vuelve a esperar al terminar', async () => {
		montar('lista', EJERCICIO);
		const espera = document.querySelector('svg')!.outerHTML;
		boton().click();
		flushSync();
		expect(document.querySelector('svg')!.outerHTML).not.toBe(espera);
		expect(document.querySelector('[data-figura]')).toBeNull();
		await vi.advanceTimersByTimeAsync(4400);
		flushSync();
		expect(document.querySelector('[data-figura]')?.getAttribute('data-figura'))
			.toBe(KIN_BASTON_ID);
	});

	it('con quitar animaciones activado, en lista no se mueve', async () => {
		localStorage.setItem('animaciones', 'desactivadas');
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

	it('en lista la escena entera es un solo botón con «Kin: » y el saludo', () => {
		montar('lista', EJERCICIO);
		const tarima = sobreLaTarima();
		const b = boton();
		expect(tarima.querySelectorAll('button')).toHaveLength(1);
		expect(b.getAttribute('aria-label')).toBe(`Kin: ${TEXTO}`);
		expect(b.getAttribute('type')).toBe('button');
		expect(b.className).toContain('hundirse');
		expect(b.querySelector('svg')).not.toBeNull();
		expect(b.querySelector('.globo')).not.toBeNull();
		expect(b.querySelectorAll('p, h1, h2, h3')).toHaveLength(0);
		expect(b.querySelector('[aria-hidden="true"]')).not.toBeNull();
		expect(document.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
	});

	it('en descanso el control también se llama «Kin: » y el saludo', () => {
		montar('descansando', KIN_REPOSO_ID);
		expect(boton().getAttribute('aria-label')).toBe(`Kin: ${TEXTO}`);
	});

	it('ocho toques dan las siete respuestas y el saludo, en el globo, el nombre y el anuncio', async () => {
		montar('lista', EJERCICIO);
		const b = boton();
		b.focus();
		const respuestas = respuestasDeKin(datos('lista'));
		const frases = [...respuestas.map((r) => r.texto), TEXTO];
		for (const [i, frase] of frases.entries()) {
			b.click();
			flushSync();
			expect(fraseGlobo(), `globo en el toque ${i + 1}`).toBe(frase);
			expect(b.getAttribute('aria-label'), `nombre en el toque ${i + 1}`).toBe(`Kin: ${frase}`);
			expect(anunciarPoliteMock, `anuncio en el toque ${i + 1}`).toHaveBeenLastCalledWith(frase);
			expect(document.activeElement).toBe(b);
			expect(sobreLaTarima().querySelector('button')).toBe(b);
			await vi.advanceTimersByTimeAsync(5000);
			flushSync();
		}
		expect(anunciarPoliteMock).toHaveBeenCalledTimes(8);
	});

	it('las cosquillas suenan con la risa de Kin en lugar del doble toque', async () => {
		montar('lista', EJERCICIO);
		const b = boton();
		for (let i = 0; i < 5; i += 1) {
			b.click();
			flushSync();
			await vi.advanceTimersByTimeAsync(5000);
			flushSync();
		}
		sonarMock.mockClear();
		b.click();
		flushSync();
		expect(fraseGlobo()).toBe('¡Ja! ¡Me haces cosquillas, Ana!');
		expect(sonarMock).toHaveBeenCalledExactlyOnceWith('kin-feliz');
		expect(sonarMock).not.toHaveBeenCalledWith('kin-doble-toque-1');
	});

	it('un toque a los 1000 ms de la demostración cambia la frase sin desmontar su figura', async () => {
		montar('lista', EJERCICIO);
		const b = boton();
		b.click();
		flushSync();
		const dibujo = document.querySelector('svg')!;
		await vi.advanceTimersByTimeAsync(1000);
		b.click();
		flushSync();
		expect(document.querySelector('svg')).toBe(dibujo);
		expect(b.getAttribute('aria-label')).toBe(`Kin: ${respuestasDeKin(datos('lista'))[1]!.texto}`);
		await vi.advanceTimersByTimeAsync(3400);
		flushSync();
		expect(document.querySelector('[data-figura]')?.getAttribute('data-figura')).toBe(KIN_BASTON_ID);
	});

	it('el segundo sonido no suena cuando el movimiento no es la demostración', async () => {
		montar('lista', EJERCICIO);
		boton().click();
		flushSync();
		await vi.advanceTimersByTimeAsync(4500);
		flushSync();
		sonarMock.mockClear();
		boton().click();
		flushSync();
		await vi.advanceTimersByTimeAsync(3000);
		expect(sonarMock).toHaveBeenCalledWith('kin-doble-toque-1');
		expect(sonarMock).not.toHaveBeenCalledWith('kin-doble-toque-2');
	});

	it('el viewBox es el mismo antes, durante y después de la demostración', async () => {
		for (const id of [
			'ej-070-core-plancha',
			'ej-051-hinge-puente-gluteos',
			'ej-032-pull-v-dominada-negativa',
		]) {
			if (instancia) unmount(instancia);
			document.body.innerHTML = '';
			montar('lista', id, FIGURAS[id] ? {} : { ejercicio: '' });
			const esperado = cuadroEsperado(id, false);
			const durante = id === 'ej-032-pull-v-dominada-negativa'
				? cuadroEsperado(id, false, 110)
				: esperado;
			expect(document.querySelector('svg')!.getAttribute('viewBox'), `${id} antes`).toBe(esperado);
			boton().click();
			flushSync();
			expect(document.querySelector('svg')!.getAttribute('viewBox'), `${id} durante`).toBe(durante);
			await vi.advanceTimersByTimeAsync(4400);
			flushSync();
			expect(document.querySelector('svg')!.getAttribute('viewBox'), `${id} después`).toBe(esperado);
		}
	});

	it('cada turno pide el gesto que acompaña a su frase, de pie', async () => {
		montar('lista', EJERCICIO);
		boton().click();
		flushSync();
		expect(document.querySelector('[data-figura]')).toBeNull();
		expect(document.querySelector('svg')?.getAttribute('viewBox')).toBe(cuadroEsperado(EJERCICIO, false));
		await vi.advanceTimersByTimeAsync(4500);
		flushSync();
		const gestosPie = [
			idDeGesto('baston', 'vincha'), idDeGesto('baston', 'anteojos'),
			idDeGesto('baston', 'cintura'), idDeGesto('baston', 'mirar'),
			idDeGesto('baston', 'saltitos'), idDeGesto('baston', 'toques'),
			idDeGesto('baston', 'saludar'),
		];
		for (const gesto of gestosPie) {
			boton().click();
			flushSync();
			expect(document.querySelector('[data-figura]')?.getAttribute('data-figura')).toBe(gesto);
			await vi.advanceTimersByTimeAsync(4500);
			flushSync();
		}
	});

	it('cada turno pide el gesto que acompaña a su frase, sentado', async () => {
		montar('descansando', KIN_REPOSO_ID);
		const gestosSentado = [
			idDeGesto('sentado', 'respirar'), idDeGesto('sentado', 'vincha'),
			idDeGesto('sentado', 'anteojos'), idDeGesto('sentado', 'mover-pies'),
			idDeGesto('sentado', 'mirar'), idDeGesto('sentado', 'atras'),
			idDeGesto('sentado', 'saludar'),
		];
		for (const gesto of gestosSentado) {
			boton().click();
			flushSync();
			expect(document.querySelector('[data-figura]')?.getAttribute('data-figura')).toBe(gesto);
			await vi.advanceTimersByTimeAsync(4500);
			flushSync();
		}
	});

	it('un gesto pedido con un toque no se anuncia y cuenta para la espera de treinta segundos', async () => {
		montar('lista', EJERCICIO);
		boton().click();
		flushSync();
		await vi.advanceTimersByTimeAsync(4500);
		flushSync();
		boton().click();
		flushSync();
		expect(document.querySelector('[data-figura]')?.getAttribute('data-figura')).toBe(idDeGesto('baston', 'vincha'));
		expect(anunciarPoliteMock).toHaveBeenCalledTimes(2);
		await vi.advanceTimersByTimeAsync(11_000);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledTimes(2);
		expect(anunciarAssertiveMock).not.toHaveBeenCalled();
	});

	it('con quitar animaciones la frase cambia y Kin no se mueve', async () => {
		localStorage.setItem('animaciones', 'desactivadas');
		montar('lista', EJERCICIO);
		const figurita = document.querySelector('[data-figura]');
		expect(figurita?.getAttribute('data-figura')).toBe(KIN_BASTON_ID);
		boton().click();
		flushSync();
		expect(boton().getAttribute('aria-label')).toBe(
			`Kin: ${respuestasDeKin(datos('lista'))[0]!.texto}`,
		);
		expect(document.querySelector('[data-figura]')).toBe(figurita);
		await vi.advanceTimersByTimeAsync(20_000);
		flushSync();
		expect(document.querySelector('[data-figura]')).toBe(figurita);
	});

	it('la reserva contiene el saludo y las siete respuestas, invisible al lector y sin cambiar el botón', () => {
		montar('lista', EJERCICIO);
		const b = boton();
		const frases = [TEXTO, ...respuestasDeKin(datos('lista')).map((r) => r.texto)];
		const reservas = [...sobreLaTarima().querySelectorAll('.reserva')];
		expect(reservas.map((r) => r.textContent?.trim())).toEqual(frases);
		for (const r of reservas) {
			expect(r.getAttribute('aria-hidden')).toBe('true');
			expect(r.getAttribute('style')).toContain('visibility: hidden');
		}
		expect(b.getAttribute('aria-label')).toBe(`Kin: ${TEXTO}`);
		expect(fraseGlobo()).toBe(TEXTO);
		b.click();
		flushSync();
		expect(b.getAttribute('aria-label')).toBe(`Kin: ${frases[1]}`);
		expect(fraseGlobo()).toBe(frases[1]);
		expect(sobreLaTarima().querySelectorAll('.reserva')).toHaveLength(8);
	});

	it('la figura del ejercicio y Kin al volver entran con fundido, no el primer dibujo', async () => {
		montar('lista', EJERCICIO);
		expect(document.querySelector('svg')?.classList.contains('figura-entra')).toBe(false);
		boton().click();
		flushSync();
		expect(document.querySelector('svg')?.classList.contains('figura-entra')).toBe(true);
		await vi.advanceTimersByTimeAsync(4400);
		flushSync();
		expect(document.querySelector('svg')?.classList.contains('figura-entra')).toBe(true);
	});

	it('un toque durante un gesto de espera cambia la frase sin cortarlo ni pedir otro', async () => {
		montar('lista', EJERCICIO);
		await vi.advanceTimersByTimeAsync(8000);
		flushSync();
		const gestoEspera = idDeGesto('baston', 'toques');
		expect(document.querySelector('[data-figura]')?.getAttribute('data-figura')).toBe(gestoEspera);
		const dibujoEspera = document.querySelector('svg')!;
		anunciarPoliteMock.mockClear();
		sonarMock.mockClear();

		const b = boton();
		b.click();
		flushSync();
		const frase = respuestasDeKin(datos('lista'))[0]!.texto;
		expect(b.getAttribute('aria-label')).toBe(`Kin: ${frase}`);
		expect(fraseGlobo()).toBe(frase);
		expect(anunciarPoliteMock).toHaveBeenCalledExactlyOnceWith(frase);
		expect(sonarMock).toHaveBeenCalledWith('kin-doble-toque-1');
		expect(sonarMock).not.toHaveBeenCalledWith('kin-doble-toque-2');
		expect(document.querySelector('[data-figura]')?.getAttribute('data-figura')).toBe(gestoEspera);
		expect(document.querySelector('svg')).toBe(dibujoEspera);

		const duracion = 1400 * (POSICIONES_KIN[gestoEspera]!.gesto ?? 1);
		await vi.advanceTimersByTimeAsync(duracion);
		flushSync();
		expect(document.querySelector('[data-figura]')?.getAttribute('data-figura')).toBe(KIN_BASTON_ID);

		b.click();
		flushSync();
		expect(document.querySelector('[data-figura]')?.getAttribute('data-figura')).toBe(idDeGesto('baston', 'vincha'));
		expect(anunciarPoliteMock).toHaveBeenLastCalledWith(respuestasDeKin(datos('lista'))[1]!.texto);
	});

	it('anuncia cortésmente el primer gesto de espera', async () => {
		montar('lista', EJERCICIO);
		await vi.advanceTimersByTimeAsync(8000);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledWith('Kin da dos toques con el bastón');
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

	it('representa una escena ajena a Inicio con su reposo, sus dos gestos y sus dos frases', async () => {
		const gestos = [idDeGesto('pie', 'anteojos'), idDeGesto('pie', 'vincha')];
		const saludo = idDeGesto('pie', 'musculos');
		const fraseUno = 'Primera frase de otra pantalla';
		const fraseDos = 'Segunda frase de otra pantalla';
		const escena: EscenaKin = {
			clave: 'otra-pantalla',
			texto: TEXTO,
			espera: KIN_FESTEJO_ID,
			gestos,
			saludo: { tipo: 'gesto', id: saludo },
			respuestas: [
				{ texto: fraseUno, movimiento: { tipo: 'gesto', id: idDeGesto('pie', 'estirar') } },
				{ texto: fraseDos, movimiento: { tipo: 'gesto', id: idDeGesto('pie', 'saludar') } },
			],
			voz: 'kin-inicio',
			pila: 0,
		};
		instancia = mount(EscenarioKin, {
			target: document.body,
			props: { escena, texto: TEXTO },
		});
		flushSync();

		expect(document.querySelector('[data-figura]')?.getAttribute('data-figura')).toBe(KIN_FESTEJO_ID);
		expect(document.querySelector('svg')?.getAttribute('viewBox')).toBe(cuadroRecortadoDe([
			POSICIONES_KIN[KIN_FESTEJO_ID]!,
			...gestos.map((g) => POSICIONES_KIN[g]!),
		]));
		expect(fraseGlobo()).toBe(TEXTO);

		const b = boton();
		const turnos: [string, string][] = [
			[fraseUno, idDeGesto('pie', 'estirar')],
			[fraseDos, idDeGesto('pie', 'saludar')],
			[TEXTO, saludo],
		];
		for (const [frase, gesto] of turnos) {
			b.click();
			flushSync();
			expect(fraseGlobo()).toBe(frase);
			expect(b.getAttribute('aria-label')).toBe(`Kin: ${frase}`);
			expect(document.querySelector('[data-figura]')?.getAttribute('data-figura')).toBe(gesto);
			await vi.advanceTimersByTimeAsync(4500);
			flushSync();
		}
		expect(document.querySelector('[data-figura]')?.getAttribute('data-figura')).toBe(KIN_FESTEJO_ID);

		const vistos = new Set<string>();
		for (let i = 0; i < 4; i += 1) {
			let id = KIN_FESTEJO_ID;
			for (let paso = 0; paso < 40 && id === KIN_FESTEJO_ID; paso += 1) {
				await vi.advanceTimersByTimeAsync(500);
				flushSync();
				id = document.querySelector('[data-figura]')?.getAttribute('data-figura') ?? KIN_FESTEJO_ID;
			}
			expect(gestos).toContain(id);
			vistos.add(id);
			const vueltas = POSICIONES_KIN[id]!.gesto ?? 1;
			await vi.advanceTimersByTimeAsync(1400 * vueltas);
			flushSync();
		}
		expect(vistos).toEqual(new Set(gestos));
	});

	it('vuelve al saludo cuando cambia la clave de la escena sin cambiar el texto', async () => {
		const propiedades = new SvelteMap<string, { escena: EscenaKin; texto: string }>([
			['actual', { escena: escenaDeInicio('lista', EJERCICIO, datos('lista')), texto: TEXTO }],
		]);
		instancia = mount(EscenarioKin, {
			target: document.body,
			props: {
				get escena() { return propiedades.get('actual')!.escena; },
				get texto() { return propiedades.get('actual')!.texto; },
			},
		});
		flushSync();
		boton().click();
		flushSync();
		expect(fraseGlobo()).toBe(respuestasDeKin(datos('lista'))[0]!.texto);

		propiedades.set('actual', {
			escena: escenaDeInicio('en_curso', EJERCICIO, datos('en_curso')),
			texto: TEXTO,
		});
		flushSync();
		expect(fraseGlobo()).toBe(TEXTO);
		expect(boton().getAttribute('aria-label')).toBe(`Kin: ${TEXTO}`);
	});
});

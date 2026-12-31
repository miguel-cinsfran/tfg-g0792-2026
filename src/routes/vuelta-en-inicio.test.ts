// @vitest-environment jsdom
// Inicio explica la vuelta tras la pausa, permite elegir la cantidad
// completa y muestra la duración de la sesión reducida.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaInicio from './+page.svelte';
import { M } from '$lib/mensajes/ui';
import { VUELTA } from '$lib/mensajes/vuelta';
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { sesionBase } from '$lib/../../tests/fixtures/sesion-base';
import { popularCatalogo } from '$lib/catalogo/cargar';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import { obtenerVistaPrevia, redondearMinutos } from '$lib/motor/vista-previa';
import { obtenerCatalogo } from '$lib/catalogo/estado';
import { segundosParaEstimar } from '$lib/sesion/ajustes-sesion';

const estadoMock = vi.hoisted(() => ({
	historial: [] as ReturnType<typeof sesionBase>[],
	sesionEnCurso: null as unknown,
	anunciarPoliteMock: vi.fn(),
	gotoMock: vi.fn(),
}));

vi.mock('$app/navigation', () => ({ goto: (...a: unknown[]) => estadoMock.gotoMock(...a) }));
vi.mock('$app/paths', () => ({ resolve: (r: string) => r }));
vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...a: unknown[]) => estadoMock.anunciarPoliteMock(...a),
}));
vi.mock('$lib/errores/anunciar', () => ({ anunciarError: vi.fn() }));
vi.mock('$lib/sonido/reproducir', () => ({ sonar: vi.fn(), precargar: vi.fn() }));
vi.mock('$lib/db/consultas', () => ({
	suscribirPerfil: (cb: (v: unknown) => void) => { cb(perfilBase()); return () => {}; },
	suscribirEstados: (cb: (v: unknown) => void) => { cb([]); return () => {}; },
	suscribirHistorial: (cb: (v: unknown) => void) => { cb([...estadoMock.historial]); return () => {}; },
}));
vi.mock('$lib/db/sesion-en-curso', () => ({
	obtenerSesionEnCurso: () => Promise.resolve(estadoMock.sesionEnCurso),
}));

function dia(diasDesdeHoy: number, hora = 12): number {
	const hoy = new Date();
	return new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + diasDesdeHoy, hora, 0).getTime();
}

function seccionProxima(): HTMLElement {
	const h2 = Array.from(document.body.querySelectorAll('h2'))
		.find((n) => n.textContent?.trim() === M.inicio.proximaSesionTitulo);
	expect(h2, 'sección Próxima sesión').not.toBeUndefined();
	return h2!.parentElement as HTMLElement;
}

function resumen(): string {
	const parrafos = [...seccionProxima().querySelectorAll('p')];
	return parrafos.find((p) => p.closest('[aria-hidden="true"]') === null)?.textContent ?? '';
}

function parrafoVuelta(): HTMLParagraphElement | undefined {
	return Array.from(seccionProxima().querySelectorAll('p'))
		.find((p) => p.textContent?.includes('sin entrenar') || p.textContent === VUELTA.completaElegida);
}

function boton(texto: string): HTMLButtonElement | undefined {
	return Array.from(seccionProxima().querySelectorAll('button'))
		.find((b) => b.textContent?.trim() === texto);
}

describe('Inicio: vuelta tras una pausa', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		estadoMock.anunciarPoliteMock.mockReset();
		estadoMock.sesionEnCurso = null;
		popularCatalogo(catalogoRaw);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('dice cuánto tiempo pasó y qué cantidad toca, con la duración reducida antes de la lista', async () => {
		const ultima = dia(-20, 23);
		estadoMock.historial = [sesionBase({ fecha: ultima })];
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(parrafoVuelta()).toBeDefined());

		const seccion = seccionProxima();
		const primerParrafo = seccion.querySelector('p');
		const bloqueCifras = primerParrafo?.nextElementSibling;
		const lista = seccion.querySelector('ol');
		const aviso = parrafoVuelta()!;
		const control = boton(VUELTA.botonCompleta);
		const contenedor = aviso.parentElement;
		expect(bloqueCifras?.getAttribute('aria-hidden')).toBe('true');
		expect(bloqueCifras?.nextElementSibling).toBe(contenedor);
		expect(aviso.nextElementSibling).toBe(control);
		expect(lista?.previousElementSibling).toBe(contenedor);
		expect(contenedor?.className).toBe('mt-2 mb-3 flex flex-col gap-3');
		expect(aviso.className).toBe('m-0');
		expect(aviso.textContent).toBe(VUELTA.antesDeVolver(20));
		expect(resumen()).toMatch(/^Cuerpo completo, \d+ ejercicios, unos \d+ minutos$/);
	});

	it('sin la vuelta de a poco la próxima sesión no agrega separación', async () => {
		estadoMock.historial = [sesionBase({ fecha: dia(-2) })];
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(seccionProxima().querySelector('ol')).not.toBeNull());

		const seccion = seccionProxima();
		expect(parrafoVuelta()).toBeUndefined();
		expect(boton(VUELTA.botonCompleta)).toBeUndefined();
		expect(seccion.querySelector('div.mt-2.mb-3')).toBeNull();
	});

	it('elegir la completa avisa una vez, deja el foco en el botón y permite volver a la reducida', async () => {
		const ultima = sesionBase({ fecha: dia(-20) });
		estadoMock.historial = [ultima];
		const catalogo = [...obtenerCatalogo()];
		const minutos = (porcentaje: number | null) => redondearMinutos(
			obtenerVistaPrevia(perfilBase(), [], ultima, catalogo, segundosParaEstimar(),
				porcentaje === null ? null : { porcentaje }).duracionEstimadaSeg,
		);
		const reducidos = minutos(50);
		const completos = minutos(null);
		expect(reducidos).toBeLessThan(completos);
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(boton(VUELTA.botonCompleta)).toBeDefined());

		const duracionReducida = resumen();
		expect(duracionReducida).toContain(`unos ${reducidos} minutos`);
		const control = boton(VUELTA.botonCompleta)!;
		control.focus();
		control.click();
		flushSync();
		expect(estadoMock.anunciarPoliteMock.mock.calls.map((c) => c[0])).toEqual([VUELTA.avisoCompleta]);
		expect(document.activeElement).toBe(control);
		expect(parrafoVuelta()?.textContent).toBe(VUELTA.completaElegida);
		expect(boton(VUELTA.botonReducir)).toBe(control);
		expect(resumen()).toContain(`unos ${completos} minutos`);

		control.click();
		flushSync();
		expect(estadoMock.anunciarPoliteMock.mock.calls.map((c) => c[0])).toEqual([
			VUELTA.avisoCompleta, VUELTA.avisoReducida,
		]);
		expect(document.activeElement).toBe(control);
		expect(parrafoVuelta()?.textContent).toBe(VUELTA.antesDeVolver(20));
		expect(boton(VUELTA.botonCompleta)).toBe(control);
		expect(resumen()).toBe(duracionReducida);
	});

	it('la primera y la segunda semana después de volver dicen el porcentaje que toca', async () => {
		const antes = dia(-20);
		const volvio = dia(-6);
		estadoMock.historial = [sesionBase({ id: 'b', fecha: volvio }), sesionBase({ id: 'a', fecha: antes })];
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(parrafoVuelta()).toBeDefined());
		expect(parrafoVuelta()?.textContent).toBe(VUELTA.primeraSemana(14));

		unmount(instancia);
		estadoMock.historial = [
			sesionBase({ id: 'c', fecha: dia(-2) }),
			sesionBase({ id: 'b', fecha: dia(-8) }),
			sesionBase({ id: 'a', fecha: dia(-22) }),
		];
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(parrafoVuelta()?.textContent).toBe(VUELTA.segundaSemana(14)));
	});

	it('en la primera semana elegir la completa mantiene el botón y el foco, y permite volver', async () => {
		const antes = dia(-20);
		const volvio = dia(-6);
		estadoMock.historial = [
			sesionBase({ id: 'b', fecha: volvio }),
			sesionBase({ id: 'a', fecha: antes }),
		];
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(parrafoVuelta()?.textContent).toBe(VUELTA.primeraSemana(14)));

		const control = boton(VUELTA.botonCompleta)!;
		control.focus();
		control.click();
		flushSync();
		expect(boton(VUELTA.botonReducir)).toBe(control);
		expect(document.activeElement).toBe(control);
		expect(parrafoVuelta()?.textContent).toBe(VUELTA.completaElegida);
		expect(estadoMock.anunciarPoliteMock.mock.calls.map((c) => c[0])).toEqual([VUELTA.avisoCompleta]);

		control.click();
		flushSync();
		expect(boton(VUELTA.botonCompleta)).toBe(control);
		expect(document.activeElement).toBe(control);
		expect(parrafoVuelta()?.textContent).toBe(VUELTA.primeraSemana(14));
		expect(estadoMock.anunciarPoliteMock.mock.calls.map((c) => c[0])).toEqual([
			VUELTA.avisoCompleta, VUELTA.avisoReducida,
		]);
	});

	it('en la segunda semana elegir la completa mantiene el botón y el foco, y permite volver', async () => {
		estadoMock.historial = [
			sesionBase({ id: 'c', fecha: dia(-2) }),
			sesionBase({ id: 'b', fecha: dia(-8) }),
			sesionBase({ id: 'a', fecha: dia(-22) }),
		];
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(parrafoVuelta()?.textContent).toBe(VUELTA.segundaSemana(14)));

		const control = boton(VUELTA.botonCompleta)!;
		control.focus();
		control.click();
		flushSync();
		expect(boton(VUELTA.botonReducir)).toBe(control);
		expect(document.activeElement).toBe(control);
		expect(parrafoVuelta()?.textContent).toBe(VUELTA.completaElegida);

		control.click();
		flushSync();
		expect(boton(VUELTA.botonCompleta)).toBe(control);
		expect(document.activeElement).toBe(control);
		expect(parrafoVuelta()?.textContent).toBe(VUELTA.segundaSemana(14));
	});

	it('con la completa elegida, pasadas las dos semanas desde que volvió no muestra nada', async () => {
		const antes = dia(-50);
		const volvio = dia(-36);
		estadoMock.historial = [
			sesionBase({ id: 'b', fecha: volvio }),
			sesionBase({ id: 'a', fecha: antes }),
		];
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(boton(VUELTA.botonCompleta)).toBeDefined());
		boton(VUELTA.botonCompleta)!.click();
		flushSync();
		expect(parrafoVuelta()?.textContent).toBe(VUELTA.completaElegida);
		unmount(instancia);

		estadoMock.historial = [
			sesionBase({ id: 'f', fecha: dia(-2) }),
			sesionBase({ id: 'e', fecha: dia(-10) }),
			sesionBase({ id: 'd', fecha: dia(-20) }),
			sesionBase({ id: 'c', fecha: dia(-32) }),
			sesionBase({ id: 'b', fecha: volvio }),
			sesionBase({ id: 'a', fecha: antes }),
		];
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(document.body.textContent).toContain(M.inicio.proximaSesionTitulo));
		expect(parrafoVuelta()).toBeUndefined();
		expect(boton(VUELTA.botonCompleta)).toBeUndefined();
		expect(boton(VUELTA.botonReducir)).toBeUndefined();
	});

	it('con una sesión a medias no se muestran ni el texto ni el botón', async () => {
		estadoMock.historial = [sesionBase({ fecha: dia(-20) })];
		estadoMock.sesionEnCurso = { sesion: { plan: [], indice_ejercicio: 0 } };
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(document.body.textContent).toContain(M.inicio.botonEmpezarEntrenamientoSesion));
		expect(parrafoVuelta()).toBeUndefined();
		expect(boton(VUELTA.botonCompleta)).toBeUndefined();
		expect(boton(VUELTA.botonReducir)).toBeUndefined();
	});
});

// @vitest-environment jsdom
//
// Pantalla de una prueba de Evaluación sobre la base real de fake-indexeddb.

import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import { db } from '$lib/db/db';
import { guardarPerfil } from '$lib/db/perfil';
import PaginaPrueba from './+page.svelte';
import { M } from '$lib/mensajes/ui';
import { popularCatalogo } from '$lib/catalogo/cargar';
import { establecerCatalogo } from '$lib/catalogo/estado';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { AHORA } from '$lib/../../tests/fixtures/ahora';
import { textoDeError } from '$lib/errores/texto';

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

const estado = vi.hoisted(() => ({
	prueba: 'plancha' as string,
	gotoMock: vi.fn(),
	avisarMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
	anunciarAssertiveMock: vi.fn(),
	sonarMock: vi.fn(),
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estado.gotoMock(...args),
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta,
}));

vi.mock('$app/state', () => ({
	page: {
		get params() {
			return { prueba: estado.prueba };
		},
	},
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...args: unknown[]) => estado.anunciarPoliteMock(...args),
	anunciarAssertive: (...args: unknown[]) => estado.anunciarAssertiveMock(...args),
}));

vi.mock('$lib/a11y/avisar.svelte', () => ({
	avisar: (...args: unknown[]) => estado.avisarMock(...args),
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => estado.sonarMock(...args),
	precargar: () => {},
}));

const CORE = 'ej-071-core-plancha-rodillas';

async function sembrar(overrides: Parameters<typeof perfilBase>[0] = {}) {
	await Promise.all(db.tables.map((t) => t.clear()));
	await guardarPerfil(perfilBase({
		nombre: 'Ada',
		movimientos_fuera: ['ej-001-push-h-flexion-pared'],
		fecha_primera_sesion: 1000,
		evaluacion_por_patron: {
			PUSH: 'intermedio', PULL: 'avanzado', LEGS: 'avanzado', CORE: 'intermedio',
		},
		resultados_prueba: { PUSH: 12, PULL: 12, LEGS: 50, CORE: 20 },
		variantes_actuales: { [CORE]: 'ej-070-core-plancha' },
		...overrides,
	}));
	await db.sesion_en_curso.put({
		id: 1,
		sesion: {
			tipo: 'FULL_BODY',
			fecha_inicio: AHORA,
			plan: [],
			indice_ejercicio: 0,
			indice_serie: 0,
			ejecutados: [],
			cancelada_por_dolor: false,
		},
		guardada_en: AHORA,
	});
}

function botonCon(texto: string): HTMLButtonElement {
	const b = [...document.querySelectorAll('button')].find(
		(n) => (n.textContent ?? '').trim() === texto,
	);
	if (!b) throw new Error(`No hay botón «${texto}»`);
	return b as HTMLButtonElement;
}

async function asentar(): Promise<void> {
	for (let i = 0; i < 4; i += 1) await new Promise((r) => setTimeout(r, 0));
	flushSync();
}

describe('Pantalla de una prueba de Evaluación', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(async () => {
		document.body.innerHTML = '';
		popularCatalogo(catalogoRaw);
		estado.prueba = 'plancha';
		estado.gotoMock.mockReset();
		estado.avisarMock.mockReset();
		estado.anunciarPoliteMock.mockReset();
		estado.anunciarAssertiveMock.mockReset();
		await sembrar();
	});

	afterEach(async () => {
		if (instancia) unmount(instancia);
		establecerCatalogo([]);
		await Promise.all(db.tables.map((t) => t.clear()));
		vi.restoreAllMocks();
	});

	it('muestra el último número, la instrucción, la figura, la descripción y la medición', async () => {
		await sembrar({ resultados_prueba: { PUSH: 12, PULL: 12, LEGS: 50, CORE: 45 } });
		instancia = mount(PaginaPrueba, { target: document.body });
		flushSync();
		await asentar();

		expect(document.activeElement).toBe(document.querySelector('h1'));
		expect(document.querySelector('h1')?.textContent).toBe('Plancha');
		expect(document.body.textContent).toContain(M.onboarding.evaluacion.core.instruccion);
		expect(document.body.textContent).toContain(M.configuracion.evaluacion.efecto);
		expect(document.body.textContent).toContain(M.onboarding.evaluacion.core.medicion);
		expect(document.body.querySelector('svg[height="9rem"]')).not.toBeNull();
		expect(document.body.querySelector('ol')?.querySelectorAll('li').length).toBeGreaterThan(0);
		expect((document.getElementById('segundos-input') as HTMLInputElement).value).toBe('45');
	});

	it('guardar un resultado distinto cambia nivel, variantes y resultados sin tocar nada más', async () => {
		instancia = mount(PaginaPrueba, { target: document.body });
		flushSync();
		await asentar();
		expect((document.getElementById('segundos-input') as HTMLInputElement).value).toBe('20');

		const input = document.getElementById('segundos-input') as HTMLInputElement;
		input.value = '70';
		input.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		botonCon(M.configuracion.guardar).click();
		await vi.waitFor(async () => {
			expect((await db.perfil.get(1))?.resultados_prueba?.CORE).toBe(70);
		});

		const guardado = await db.perfil.get(1);
		expect(guardado?.evaluacion_por_patron.CORE).toBe('avanzado');
		expect(guardado?.nivel_experiencia).toBe('avanzado');
		expect(guardado?.variantes_actuales?.[CORE]).toBe('ej-072-core-hollow-hold');
		expect(guardado?.resultados_prueba).toEqual({ PUSH: 12, PULL: 12, LEGS: 50, CORE: 70 });
		expect(guardado?.nombre).toBe('Ada');
		expect(guardado?.movimientos_fuera).toEqual(['ej-001-push-h-flexion-pared']);
		expect(guardado?.fecha_primera_sesion).toBe(1000);
		expect(await db.sesion_en_curso.get(1)).toBeDefined();
		expect(await db.sesiones.count()).toBe(0);
		expect(estado.avisarMock).toHaveBeenCalledOnce();
		expect(estado.avisarMock).toHaveBeenCalledWith('Plancha: 70 segundos, nivel avanzado', 'exito');
		expect(estado.gotoMock).toHaveBeenCalledWith('/config/evaluacion');
	});

	it('guardar el mismo número avisa y vuelve sin escribir', async () => {
		instancia = mount(PaginaPrueba, { target: document.body });
		flushSync();
		await asentar();
		const antes = await db.perfil.get(1);

		botonCon(M.configuracion.guardar).click();
		flushSync();

		expect(await db.perfil.get(1)).toEqual(antes);
		expect(estado.avisarMock).toHaveBeenCalledOnce();
		expect(estado.gotoMock).toHaveBeenCalledWith('/config/evaluacion');
	});

	it('Cancelar y Volver no escriben y vuelven a Evaluación', async () => {
		instancia = mount(PaginaPrueba, { target: document.body });
		flushSync();
		await asentar();
		const antes = await db.perfil.get(1);

		botonCon(M.configuracion.cancelar).click();
		flushSync();
		expect(estado.gotoMock).toHaveBeenCalledWith('/config/evaluacion');
		expect(await db.perfil.get(1)).toEqual(antes);

		estado.gotoMock.mockClear();
		document.querySelector('button[aria-label="Atrás"]')?.dispatchEvent(
			new MouseEvent('click', { bubbles: true }),
		);
		flushSync();
		expect(estado.gotoMock).toHaveBeenCalledWith('/config/evaluacion');
		expect(await db.perfil.get(1)).toEqual(antes);
	});

	it('«No puedo» anota 0, anuncia y enfoca Guardar', async () => {
		instancia = mount(PaginaPrueba, { target: document.body });
		flushSync();
		await asentar();

		botonCon(M.onboarding.evaluacion.core.noPuedoSostenerla).click();
		flushSync();

		expect((document.getElementById('segundos-input') as HTMLInputElement).value).toBe('0');
		expect(estado.anunciarPoliteMock).toHaveBeenCalledWith(M.configuracion.evaluacion.anotadoNinguna);
		expect(document.activeElement).toBe(document.getElementById('guardar-prueba'));
	});

	it('con un número inválido dice el error y enfoca el campo sin escribir', async () => {
		instancia = mount(PaginaPrueba, { target: document.body });
		flushSync();
		await asentar();
		const antes = await db.perfil.get(1);

		const input = document.getElementById('segundos-input') as HTMLInputElement;
		input.value = 'abc';
		input.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		botonCon(M.configuracion.guardar).click();
		flushSync();

		expect(estado.anunciarAssertiveMock).toHaveBeenCalledWith(
			M.onboarding.evaluacion.core.mensajeInvalidoSegundos,
		);
		expect(input.getAttribute('aria-invalid')).toBe('true');
		expect(input.getAttribute('aria-describedby')).toBe('error-segundos');
		expect(document.activeElement).toBe(input);
		expect(await db.perfil.get(1)).toEqual(antes);
		expect(estado.gotoMock).not.toHaveBeenCalled();
	});

	it('una prueba que no existe o no corresponde vuelve reemplazando la entrada', async () => {
		await sembrar({ tiene_anclaje: false, resultados_prueba: { PUSH: 12, LEGS: 50, CORE: 20 } });
		estado.prueba = 'remo';
		instancia = mount(PaginaPrueba, { target: document.body });
		flushSync();
		await asentar();

		expect(estado.gotoMock).toHaveBeenCalledWith('/config/evaluacion', { replaceState: true });
		expect(document.getElementById('reps-input')).toBeNull();

		estado.gotoMock.mockClear();
		estado.prueba = 'inexistente';
		unmount(instancia);
		document.body.innerHTML = '';
		instancia = mount(PaginaPrueba, { target: document.body });
		flushSync();
		await asentar();
		expect(estado.gotoMock).toHaveBeenCalledWith('/config/evaluacion', { replaceState: true });
	});

	it.each([
		{
			clave: 'flexiones',
			grupo: 'PUSH' as const,
			campo: 'reps-input',
			nuevo: '20',
			nivel: 'avanzado' as const,
		},
		{
			clave: 'remo',
			grupo: 'PULL' as const,
			campo: 'reps-input',
			nuevo: '2',
			nivel: 'principiante' as const,
		},
		{
			clave: 'sentadillas',
			grupo: 'LEGS' as const,
			campo: 'reps-input',
			nuevo: '0',
			nivel: 'principiante' as const,
		},
		{
			clave: 'plancha',
			grupo: 'CORE' as const,
			campo: 'segundos-input',
			nuevo: '70',
			nivel: 'avanzado' as const,
		},
	])('guardar $clave escribe solo en $grupo', async ({ clave, grupo, campo, nuevo, nivel }) => {
		estado.prueba = clave;
		instancia = mount(PaginaPrueba, { target: document.body });
		flushSync();
		await asentar();

		expect(document.querySelector('h1')?.textContent).toBe(
			M.configuracion.evaluacion.nombres[grupo],
		);
		const input = document.getElementById(campo) as HTMLInputElement;
		expect(input).not.toBeNull();
		input.value = nuevo;
		input.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		botonCon(M.configuracion.guardar).click();

		const antes = {
			resultados: { PUSH: 12, PULL: 12, LEGS: 50, CORE: 20 },
			niveles: {
				PUSH: 'intermedio', PULL: 'avanzado', LEGS: 'avanzado', CORE: 'intermedio',
			},
		};
		await vi.waitFor(async () => {
			expect((await db.perfil.get(1))?.resultados_prueba?.[grupo]).toBe(Number(nuevo));
		});
		const guardado = await db.perfil.get(1);
		expect(guardado?.resultados_prueba).toEqual({
			...antes.resultados,
			[grupo]: Number(nuevo),
		});
		expect(guardado?.evaluacion_por_patron).toEqual({
			...antes.niveles,
			[grupo]: nivel,
		});
		expect(estado.avisarMock).toHaveBeenCalledOnce();
		expect(estado.gotoMock).toHaveBeenCalledWith('/config/evaluacion');
	});

	it('si falla la escritura dice el error y no navega', async () => {
		instancia = mount(PaginaPrueba, { target: document.body });
		flushSync();
		await asentar();
		const error = new Error('disco lleno');
		vi.spyOn(db.perfil, 'update').mockRejectedValue(error);
		const input = document.getElementById('segundos-input') as HTMLInputElement;
		input.value = '70';
		input.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();

		botonCon(M.configuracion.guardar).click();
		await vi.waitFor(() => {
			expect(estado.anunciarAssertiveMock).toHaveBeenCalledOnce();
		});

		const mensaje = textoDeError(error, 'ERR-DB-WRITE');
		expect(document.body.textContent).toContain(mensaje);
		expect(estado.gotoMock).not.toHaveBeenCalled();
		expect(estado.avisarMock).not.toHaveBeenCalled();
	});
});

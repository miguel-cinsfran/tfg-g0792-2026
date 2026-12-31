// @vitest-environment jsdom
//
// Página /config/datos: conserva Guardar y Cancelar porque se escribe.
// Cancelar no guarda lo escrito; Cancelar va a la izquierda de Guardar.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaDatos from './+page.svelte';
import type { Perfil } from '$lib/motor/schema';
import { M } from '$lib/mensajes/ui';

// jsdom no trae ResizeObserver; la barra de acción lo usa para medirse.
class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

const estadoMock = vi.hoisted(() => ({
	gotoMock: vi.fn(),
	actualizarPerfilMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
	anunciarAssertiveMock: vi.fn(),
	perfil: null as Perfil | null
}));

const perfilBase: Perfil = {
	id: 1,
	nombre: 'Ada',
	anio_nacimiento: 1985,
	peso_kg: 60,
	altura_cm: 175,
	disclaimer_aceptado: true,
	fecha_aceptacion_disclaimer: 0,
	objetivo: 'fuerza',
	nivel_experiencia: 'principiante',
	evaluacion_por_patron: {
		PUSH: 'principiante',
		PULL: 'principiante',
		LEGS: 'principiante',
		CORE: 'principiante'
	},
	ajuste_desbalance_activo: null,
	fecha_evaluacion: 0,
	dias_semana: 3,
	duracion_sesion_min: 30,
	split: 'FULL_BODY',
	zonas_dolor_preexistente: [],
	tiene_anclaje: false,
	fecha_primera_sesion: null
};

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estadoMock.gotoMock(...args)
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta
}));

vi.mock('$lib/db/consultas', () => ({
	suscribirPerfil: (alRecibir: (perfil: Perfil | null) => void) => {
		alRecibir(estadoMock.perfil);
		return () => {};
	}
}));

vi.mock('$lib/db/perfil', () => ({
	actualizarPerfil: (...args: unknown[]) => estadoMock.actualizarPerfilMock(...args)
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...args: unknown[]) => estadoMock.anunciarPoliteMock(...args),
	anunciarAssertive: (...args: unknown[]) => estadoMock.anunciarAssertiveMock(...args)
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: () => {}
}));

function boton(texto: string): HTMLButtonElement {
	const botones = [...document.querySelectorAll('button')].filter((b) =>
		(b.textContent ?? '').trim() === texto
	);
	expect(botones, `existe el botón ${texto}`).toHaveLength(1);
	return botones[0] as HTMLButtonElement;
}

function escribir(id: string, valor: string): void {
	const input = document.getElementById(id) as HTMLInputElement;
	input.value = valor;
	input.dispatchEvent(new Event('input', { bubbles: true }));
	flushSync();
}

function enviarFormulario(): void {
	const form = document.querySelector('form');
	expect(form, 'existe el formulario').not.toBeNull();
	form?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
	flushSync();
}

describe('Pagina de configuracion de datos personales', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.gotoMock.mockReset();
		estadoMock.actualizarPerfilMock.mockReset().mockResolvedValue(1);
		estadoMock.anunciarPoliteMock.mockReset();
		estadoMock.anunciarAssertiveMock.mockReset();
		estadoMock.perfil = { ...perfilBase };
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('Cancelar no guarda lo escrito y vuelve a Tu plan', () => {
		instancia = mount(PaginaDatos, { target: document.body });
		flushSync();

		escribir('datos-nombre', 'Nombre cambiado');
		boton(M.configuracion.cancelar).click();
		flushSync();

		expect(estadoMock.actualizarPerfilMock).not.toHaveBeenCalled();
		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/perfil');
	});

	it('Guardar persiste los datos y vuelve a Tu plan', async () => {
		instancia = mount(PaginaDatos, { target: document.body });
		flushSync();

		enviarFormulario();

		await vi.waitFor(() => {
			expect(estadoMock.actualizarPerfilMock).toHaveBeenCalledOnce();
		});
		await vi.waitFor(() => {
			expect(estadoMock.gotoMock).toHaveBeenCalledWith('/perfil');
		});
	});

	it('los rótulos son de bloque y dejan 6 px hasta el campo', () => {
		instancia = mount(PaginaDatos, { target: document.body });
		flushSync();

		const etiquetas = [...document.body.querySelectorAll('label')];
		expect(etiquetas).toHaveLength(4);
		for (const etiqueta of etiquetas) {
			expect(etiqueta.classList.contains('block')).toBe(true);
			expect(etiqueta.classList.contains('mb-1.5')).toBe(true);
		}
	});

	// SandFly omite el nombre de un campo que ya tiene texto, y aquí todos
	// vienen llenos: si la etiqueta se oculta, se oye «70, cuadro de edición».
	it('el lector llega al nombre visible de cada campo', () => {
		instancia = mount(PaginaDatos, { target: document.body });
		flushSync();
		const leidas = [...document.body.querySelectorAll('label')]
			.filter((etiqueta) => etiqueta.closest('[aria-hidden="true"]') === null)
			.map((etiqueta) => etiqueta.textContent?.trim());
		const { nombre, edad, peso, altura } = M.configuracion.datos.campos;
		expect(leidas).toEqual([nombre, edad, peso, altura]);
	});

	it('la altura se pide en centímetros enteros con su unidad', () => {
		instancia = mount(PaginaDatos, { target: document.body });
		flushSync();

		expect((document.getElementById('datos-altura') as HTMLInputElement).value).toBe('175');
		expect(document.getElementById('unidad-datos-altura')?.textContent).toBe('cm');
	});

	it('guardar con 175 deja altura_cm en 175', async () => {
		instancia = mount(PaginaDatos, { target: document.body });
		flushSync();

		enviarFormulario();

		await vi.waitFor(() => {
			expect(estadoMock.actualizarPerfilMock).toHaveBeenCalledOnce();
		});
		const parche = estadoMock.actualizarPerfilMock.mock.calls[0][0] as { altura_cm?: number };
		expect(parche.altura_cm).toBe(175);
	});

	it('la altura en metros ya no vale: muestra el error de cm y no guarda', async () => {
		instancia = mount(PaginaDatos, { target: document.body });
		flushSync();

		escribir('datos-altura', '1,75');
		enviarFormulario();

		await vi.waitFor(() => {
			expect(document.getElementById('error-datos-altura')?.textContent).toBe(
				M.onboarding.datos.errorAlturaCm
			);
		});
		expect(estadoMock.actualizarPerfilMock).not.toHaveBeenCalled();
		expect(estadoMock.gotoMock).not.toHaveBeenCalled();
	});
	it('el peso no es obligatorio: sin required; nombre y edad sí', () => {
		instancia = mount(PaginaDatos, { target: document.body });
		flushSync();

		expect((document.getElementById('datos-peso') as HTMLInputElement).hasAttribute('required')).toBe(false);
		expect((document.getElementById('datos-nombre') as HTMLInputElement).hasAttribute('required')).toBe(true);
		expect((document.getElementById('datos-edad') as HTMLInputElement).hasAttribute('required')).toBe(true);
	});

	it('guardar con el peso vacío borra el peso y al volver el campo está vacío', async () => {
		estadoMock.perfil = { ...perfilBase, peso_kg: 70 };
		instancia = mount(PaginaDatos, { target: document.body });
		flushSync();

		expect((document.getElementById('datos-peso') as HTMLInputElement).value).toBe('70');
		escribir('datos-peso', '');
		enviarFormulario();

		await vi.waitFor(() => {
			expect(estadoMock.actualizarPerfilMock).toHaveBeenCalledOnce();
		});
		const parche = estadoMock.actualizarPerfilMock.mock.calls[0][0] as Record<string, unknown>;
		expect('peso_kg' in parche).toBe(true);
		expect(parche.peso_kg).toBeUndefined();
		await vi.waitFor(() => {
			expect(estadoMock.gotoMock).toHaveBeenCalledWith('/perfil');
		});

		// Al volver con el perfil ya sin peso, el campo aparece vacío.
		const sinPeso = { ...perfilBase };
		delete sinPeso.peso_kg;
		estadoMock.perfil = sinPeso;
		unmount(instancia);
		document.body.innerHTML = '';
		instancia = mount(PaginaDatos, { target: document.body });
		flushSync();
		expect((document.getElementById('datos-peso') as HTMLInputElement).value).toBe('');
	});

	it('guardar con la altura vacía borra la altura y conserva el resto', async () => {
		estadoMock.perfil = { ...perfilBase, peso_kg: 80, altura_cm: 175 };
		instancia = mount(PaginaDatos, { target: document.body });
		flushSync();

		escribir('datos-altura', '');
		enviarFormulario();

		await vi.waitFor(() => {
			expect(estadoMock.actualizarPerfilMock).toHaveBeenCalledOnce();
		});
		const parche = estadoMock.actualizarPerfilMock.mock.calls[0][0] as Record<string, unknown>;
		expect('altura_cm' in parche).toBe(true);
		expect(parche.altura_cm).toBeUndefined();
		expect(parche.peso_kg).toBe(80);
		await vi.waitFor(() => {
			expect(estadoMock.gotoMock).toHaveBeenCalledWith('/perfil');
		});
	});

	it('Guardar va antes que Cancelar en el DOM (la barra lleva la acción principal)', () => {
		instancia = mount(PaginaDatos, { target: document.body });
		flushSync();

		expect(document.body.querySelector('h1')?.textContent?.trim()).toBe('Datos personales');
		const guardar = boton(M.configuracion.guardar);
		const cancelar = boton(M.configuracion.cancelar);
		expect(guardar.compareDocumentPosition(cancelar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
	});

	it('Guardar desde la barra envía el formulario y guarda una sola vez', async () => {
		instancia = mount(PaginaDatos, { target: document.body });
		flushSync();

		const guardar = boton(M.configuracion.guardar);
		expect(guardar.type).toBe('submit');
		expect(guardar.form).toBe(document.querySelector('form'));
		guardar.click();

		await vi.waitFor(() => {
			expect(estadoMock.actualizarPerfilMock).toHaveBeenCalledOnce();
		});
		await vi.waitFor(() => {
			expect(estadoMock.gotoMock).toHaveBeenCalledWith('/perfil');
		});
	});

	it('mientras guarda, un segundo envío no vuelve a guardar', async () => {
		let terminar!: () => void;
		estadoMock.actualizarPerfilMock.mockReturnValueOnce(
			new Promise<void>((resolver) => { terminar = resolver; })
		);
		instancia = mount(PaginaDatos, { target: document.body });
		flushSync();

		const guardar = boton(M.configuracion.guardar);
		guardar.click();
		await vi.waitFor(() => {
			expect(guardar.getAttribute('aria-disabled')).toBe('true');
		});
		guardar.click();
		document.querySelector('form')?.dispatchEvent(
			new Event('submit', { bubbles: true, cancelable: true })
		);
		flushSync();

		expect(estadoMock.actualizarPerfilMock).toHaveBeenCalledOnce();
		terminar();
		await vi.waitFor(() => {
			expect(estadoMock.gotoMock).toHaveBeenCalledWith('/perfil');
		});
	});

	it('Guardar desde la barra con un error enfoca el primer campo y anuncia', () => {
		instancia = mount(PaginaDatos, { target: document.body });
		flushSync();

		escribir('datos-nombre', '');
		boton(M.configuracion.guardar).click();
		flushSync();

		expect(document.getElementById('error-datos-nombre')).not.toBeNull();
		expect(document.activeElement?.id).toBe('datos-nombre');
		expect(estadoMock.anunciarAssertiveMock).toHaveBeenCalledWith(
			M.configuracion.datos.avisoValidacion
		);
		expect(estadoMock.actualizarPerfilMock).not.toHaveBeenCalled();
	});
});

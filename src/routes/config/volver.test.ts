// @vitest-environment jsdom
//
// El índice de configuración lleva botón Atrás antes del h1 en sus
// cuatro ramas y ese botón navega a /perfil (con la T1, el atrás del
// teléfono también llega ahí).

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import IndiceConfig from './+page.svelte';
import BorrarConfirmar from './borrar/confirmar/+page.svelte';
import RehacerConfirmar from './rehacer/confirmar/+page.svelte';
import type { Perfil, EstadoEjercicio } from '$lib/motor/schema';
import { M } from '$lib/mensajes/ui';

const estado = vi.hoisted(() => ({
	modo: 'perfil' as 'error' | 'cargando' | 'sin-perfil' | 'perfil',
	gotoMock: vi.fn(),
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estado.gotoMock(...args),
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta,
}));

// El clic en Atrás suena; en jsdom no hay audio ni base real.
vi.mock('$lib/sonido/reproducir', () => ({
	sonar: () => {},
}));

vi.mock('$lib/db/perfil', () => ({
	restablecerBase: vi.fn(),
	borrarPerfil: vi.fn(),
}));

const perfilBase: Perfil = {
	id: 1,
	nombre: 'Ada',
	anio_nacimiento: 1985,
	peso_kg: 60,
	disclaimer_aceptado: true,
	fecha_aceptacion_disclaimer: 0,
	objetivo: 'fuerza',
	nivel_experiencia: 'principiante',
	evaluacion_por_patron: {
		PUSH: 'principiante',
		PULL: 'principiante',
		LEGS: 'principiante',
		CORE: 'principiante',
	},
	ajuste_desbalance_activo: null,
	fecha_evaluacion: 0,
	dias_semana: 3,
	duracion_sesion_min: 30,
	split: 'FULL_BODY',
	zonas_dolor_preexistente: [],
	tiene_anclaje: false,
	fecha_primera_sesion: null,
};

vi.mock('$lib/db/consultas', () => ({
	suscribirPerfil: (
		alRecibir: (perfil: Perfil | null) => void,
		alFallar: (mensaje: string) => void,
	) => {
		if (estado.modo === 'error') alFallar('Fallo de lectura');
		else if (estado.modo === 'sin-perfil') alRecibir(null);
		else if (estado.modo === 'perfil') alRecibir(perfilBase);
		return () => {};
	},
	suscribirBloqueados: (alRecibir: (bloqueados: EstadoEjercicio[]) => void) => {
		alRecibir([]);
		return () => {};
	},
}));

const MODOS = ['error', 'cargando', 'sin-perfil', 'perfil'] as const;

describe('Atras del indice de configuracion', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		estado.gotoMock.mockReset();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	for (const modo of MODOS) {
		it(`en rama ${modo}: el primer control es el boton Atras, antes del h1`, () => {
			estado.modo = modo;
			instancia = mount(IndiceConfig, { target: document.body });
			flushSync();

			const controles = [...document.body.querySelectorAll('button, h1')];
			expect(controles.length).toBeGreaterThan(1);
			const primero = controles[0] as HTMLButtonElement;
			expect(primero.tagName).toBe('BUTTON');
			expect(primero.getAttribute('aria-label')).toBe('Atrás');
			expect(controles[1].tagName).toBe('H1');
			expect(controles[1].textContent).toBe(M.configuracion.indice.titulo);
		});

		it(`en rama ${modo}: tocar Atras navega a /perfil`, () => {
			estado.modo = modo;
			instancia = mount(IndiceConfig, { target: document.body });
			flushSync();

			const boton = document.body.querySelector('button') as HTMLButtonElement;
			boton.click();
			expect(estado.gotoMock).toHaveBeenCalledWith('/perfil');
		});
	}
});

describe('titulos de los dos pasos de borrar', () => {
	it('el segundo paso se distingue del primero al llegar', () => {
		expect(M.configuracion.borrar.titulo).toBe('Borrar todo');
		expect(M.configuracion.borrarConfirmar.titulo).toBe('¿Borrar todo?');
		expect(M.configuracion.rehacer.titulo).toBe('Volver a hacer la evaluación');
		expect(M.configuracion.rehacerConfirmar.titulo).toBe('¿Borrar tu perfil?');
	});
});

describe('variantes de los botones de confirmación de borrado', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		estado.gotoMock.mockReset();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('borrar todo: conservar es primario, borrar es secundario, sin cambiar orden ni foco', () => {
		instancia = mount(BorrarConfirmar, { target: document.body });
		flushSync();

		const botones = [...document.querySelectorAll('button')];
		const conservar = botones.find((b) => (b.textContent ?? '').includes(M.configuracion.borrarConfirmar.botonConservar));
		const confirmar = botones.find((b) => (b.textContent ?? '').includes(M.configuracion.borrarConfirmar.botonConfirmar));
		expect(conservar, 'existe el botón que conserva').not.toBeUndefined();
		expect(confirmar, 'existe el botón que borra').not.toBeUndefined();

		expect(conservar!.className).toContain('bg-accion');
		expect(confirmar!.className).toContain('bg-surface-alt');
		expect(conservar!.compareDocumentPosition(confirmar!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(document.activeElement).toBe(document.querySelector('h1'));
	});

	it('rehacer la evaluación: conservar es primario, borrar es secundario, sin cambiar orden ni foco', () => {
		instancia = mount(RehacerConfirmar, { target: document.body });
		flushSync();

		const botones = [...document.querySelectorAll('button')];
		const conservar = botones.find((b) => (b.textContent ?? '').includes(M.configuracion.rehacerConfirmar.botonConservar));
		const confirmar = botones.find((b) => (b.textContent ?? '').includes(M.configuracion.rehacerConfirmar.botonConfirmar));
		expect(conservar, 'existe el botón que conserva').not.toBeUndefined();
		expect(confirmar, 'existe el botón que borra').not.toBeUndefined();

		expect(conservar!.className).toContain('bg-accion');
		expect(confirmar!.className).toContain('bg-surface-alt');
		expect(conservar!.compareDocumentPosition(confirmar!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(document.activeElement).toBe(document.querySelector('h1'));
	});
});

// @vitest-environment jsdom
//
// Pantalla /config/evaluacion: filas por prueba, nivel y líneas de las
// pruebas que no corresponden.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaEvaluacion from './+page.svelte';
import type { Perfil } from '$lib/motor/schema';
import { M } from '$lib/mensajes/ui';
import { popularCatalogo } from '$lib/catalogo/cargar';
import { establecerCatalogo } from '$lib/catalogo/estado';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';

const estado = vi.hoisted(() => ({
	perfil: null as Perfil | null,
	gotoMock: vi.fn(),
	anunciarAssertiveMock: vi.fn(),
	sonarMock: vi.fn(),
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estado.gotoMock(...args),
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta,
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => estado.sonarMock(...args),
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: () => {},
	anunciarAssertive: (...args: unknown[]) => estado.anunciarAssertiveMock(...args),
}));

vi.mock('$lib/db/consultas', () => ({
	suscribirPerfil: (alRecibir: (perfil: Perfil | null) => void) => {
		alRecibir(estado.perfil);
		return () => {};
	},
}));

function filas(): HTMLButtonElement[] {
	return [...document.querySelectorAll<HTMLButtonElement>('button.fila-configuracion')];
}

describe('Pantalla Evaluación', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		popularCatalogo(catalogoRaw);
		estado.gotoMock.mockReset();
		estado.perfil = perfilBase({
			nivel_experiencia: 'intermedio',
			evaluacion_por_patron: {
				PUSH: 'intermedio',
				PULL: 'intermedio',
				LEGS: 'intermedio',
				CORE: 'avanzado',
			},
			resultados_prueba: { PUSH: 12, PULL: 7, LEGS: 22, CORE: 45 },
		});
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		establecerCatalogo([]);
	});

	it('muestra el nivel, la frase con las pruebas que corresponden y una fila por prueba en orden', () => {
		instancia = mount(PaginaEvaluacion, { target: document.body });
		flushSync();

		expect(document.activeElement).toBe(document.querySelector('h1'));
		expect(document.querySelector('h1')?.textContent).toBe(M.configuracion.evaluacion.titulo);
		expect(document.body.textContent).toContain(M.configuracion.evaluacion.introduccion);
		expect(document.body.textContent).toContain(M.onboarding.resumen.tituloNivel);
		expect(document.body.textContent).toContain(M.onboarding.resumen.nivel.intermedio);
		expect(document.body.textContent).toContain(M.onboarding.resumen.fraseNivel(4));

		const botones = filas();
		const visibles = [
			['Flexiones', '12 repeticiones, nivel intermedio'],
			['Remo en suspensión', '7 repeticiones, nivel intermedio'],
			['Sentadillas', '22 repeticiones, nivel intermedio'],
			['Plancha', '45 segundos, nivel avanzado'],
		];
		expect(botones.map((b) => b.textContent?.replace(/\s+/g, ' ').trim())).toEqual(
			visibles.map(([nombre, detalle]) => `${nombre}${detalle}`),
		);
		for (const [i, boton] of botones.entries()) {
			const contenido = boton.querySelector<HTMLElement>('span.flex-1');
			expect(contenido?.firstElementChild?.textContent?.trim(), 'el nombre').toBe(visibles[i][0]);
			expect(
				contenido?.querySelector('span.text-sm')?.textContent?.trim(),
				'el resultado va debajo del nombre',
			).toBe(visibles[i][1]);
			expect(boton.querySelectorAll(':scope > span').length, 'sin columna de valor aparte').toBe(1);
			expect(contenido?.nextElementSibling?.tagName.toLowerCase(), 'la flecha va al costado').toBe('svg');
		}
		expect(botones.map((b) => b.getAttribute('aria-label'))).toEqual([
			'Flexiones: 12 repeticiones, nivel intermedio',
			'Remo en suspensión: 7 repeticiones, nivel intermedio',
			'Sentadillas: 22 repeticiones, nivel intermedio',
			'Plancha: 45 segundos, nivel avanzado',
		]);

		const rutas = [
			'/config/evaluacion/flexiones',
			'/config/evaluacion/remo',
			'/config/evaluacion/sentadillas',
			'/config/evaluacion/plancha',
		];
		for (const [i, ruta] of rutas.entries()) {
			estado.gotoMock.mockClear();
			botones[i].click();
			expect(estado.gotoMock).toHaveBeenCalledWith(ruta);
		}
	});

	it('sin barra ni anclaje: no hay fila de remo y se dice por qué', () => {
		estado.perfil = perfilBase({
			tiene_anclaje: false,
			evaluacion_por_patron: {
				PUSH: 'intermedio', PULL: 'principiante', LEGS: 'intermedio', CORE: 'intermedio',
			},
			resultados_prueba: { PUSH: 12, LEGS: 22, CORE: 45 },
		});
		instancia = mount(PaginaEvaluacion, { target: document.body });
		flushSync();

		expect(filas().map((b) => b.getAttribute('aria-label'))).toEqual([
			'Flexiones: 12 repeticiones, nivel intermedio',
			'Sentadillas: 22 repeticiones, nivel intermedio',
			'Plancha: 45 segundos, nivel intermedio',
		]);
		expect(document.body.textContent).toContain(M.onboarding.resumen.pruebaSinAnclaje);
		expect(document.body.textContent).toContain(M.onboarding.resumen.fraseNivel(3));
	});

	it('una zona con dolor que omite un grupo: se dice con la frase del resumen', () => {
		estado.perfil = perfilBase({
			zonas_dolor_preexistente: ['muñecas'],
			resultados_prueba: { PULL: 7, LEGS: 22, CORE: 45 },
		});
		instancia = mount(PaginaEvaluacion, { target: document.body });
		flushSync();

		expect(filas().length).toBe(3);
		expect(filas().some((b) => b.textContent?.includes('Flexiones'))).toBe(false);
		expect(document.body.textContent).toContain(
			M.onboarding.resumen.pruebaSalteadaDolor('PUSH', 'muñecas'),
		);
		expect(document.body.textContent).toContain(M.onboarding.resumen.fraseNivel(3));
	});

	it('perfil sin resultados: un grupo desde la base vale 0 y los demás no inventan número', () => {
		estado.perfil = perfilBase({
			grupos_desde_base: ['PUSH'],
			evaluacion_por_patron: {
				PUSH: 'principiante', PULL: 'intermedio', LEGS: 'principiante', CORE: 'intermedio',
			},
		});
		instancia = mount(PaginaEvaluacion, { target: document.body });
		flushSync();

		expect(filas()[0].getAttribute('aria-label')).toBe(
			'Flexiones: 0 repeticiones, nivel principiante',
		);
		expect(filas()[1].getAttribute('aria-label')).toBe(
			'Remo en suspensión: Sin resultado guardado, nivel intermedio',
		);
	});
});

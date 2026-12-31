// @vitest-environment jsdom
//
// Detalle de ejercicio: lo que la pantalla ofrece sobre el plan (cambiar de
// variante, dejar fuera e incluir), sus diálogos, foco y anuncios.
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaDetalle from './+page.svelte';
import { popularCatalogo } from '$lib/catalogo/cargar';
import { db } from '$lib/db/db';
import { guardarPerfil, actualizarPerfil } from '$lib/db/perfil';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { AHORA } from '$lib/../../tests/fixtures/ahora';
import {
	registrarOrigenDetalle,
	leerOrigenDetalle,
	limpiarOrigenDetalle,
} from '$lib/a11y/origen-detalle.svelte';
import type { EstadoEjercicio } from '$lib/motor/schema';
import { M } from '$lib/mensajes/ui';

const estadoMock = vi.hoisted(() => ({
	id: 'ej-003-push-h-flexion-rodillas',
	bloqueos: [] as EstadoEjercicio[],
	gotoMock: vi.fn(),
	sonarMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
	anunciarAssertiveMock: vi.fn(),
	marcarResueltoMock: vi.fn(),
	cambiarVarianteActualMock: vi.fn(),
}));

vi.mock('$app/navigation', () => ({ goto: (...args: unknown[]) => estadoMock.gotoMock(...args) }));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string, params?: Record<string, string>) =>
		params ? ruta.replace('[id]', params.id ?? '') : ruta,
}));

vi.mock('$app/state', () => ({
	page: { get params() { return { id: estadoMock.id }; } },
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...args: unknown[]) => estadoMock.anunciarPoliteMock(...args),
	anunciarAssertive: (...args: unknown[]) => estadoMock.anunciarAssertiveMock(...args),
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => estadoMock.sonarMock(...args),
}));

vi.mock('$lib/db/estado', () => ({
	PREFIJO_RAZON_DOLOR: 'Dolor en ',
	obtenerEstadosBloqueados: () => Promise.resolve(estadoMock.bloqueos),
	marcarResuelto: (...args: unknown[]) => estadoMock.marcarResueltoMock(...args),
	guardarEstado: () => Promise.resolve(),
	cambiarVarianteActual: (...args: unknown[]) => estadoMock.cambiarVarianteActualMock(...args),
}));

const PUSH_H = 'ej-001-push-h-flexion-pared';
const INCLINADA = 'ej-002-push-h-flexion-inclinada';
const RODILLAS = 'ej-003-push-h-flexion-rodillas';
const ESTANDAR = 'ej-004-push-h-flexion-estandar';
const SQUAT = 'ej-041-squat-sentadilla-silla';
const PUSH_V = 'ej-010-push-v-pike-inclinado';
const PLANCHA_RODILLAS = 'ej-071-core-plancha-rodillas';

const ACTUAL_RODILLAS = { [PUSH_H]: RODILLAS };

describe('Detalle: plan del movimiento', () => {
	let instancia: ReturnType<typeof mount>;

	function boton(texto: string): HTMLButtonElement | undefined {
		return Array.from(document.body.querySelectorAll<HTMLButtonElement>('button')).find(
			(b) => b.textContent?.trim() === texto,
		);
	}

	function parrafo(texto: string): HTMLParagraphElement | undefined {
		return Array.from(document.body.querySelectorAll('p')).find((p) =>
			(p.textContent ?? '').replace(/\s+/g, ' ').trim().includes(texto),
		);
	}

	function relacion(): string {
		const p = document.body.querySelector<HTMLParagraphElement>('p[tabindex="-1"]');
		return (p?.textContent ?? '').replace(/\s+/g, ' ').trim();
	}

	beforeEach(async () => {
		document.body.innerHTML = '';
		popularCatalogo(catalogoRaw);
		limpiarOrigenDetalle();
		await Promise.all(db.tables.map((t) => t.clear()));
		estadoMock.gotoMock.mockReset();
		estadoMock.anunciarPoliteMock.mockReset();
		estadoMock.anunciarAssertiveMock.mockReset();
		estadoMock.marcarResueltoMock.mockReset();
		estadoMock.marcarResueltoMock.mockResolvedValue(undefined);
		estadoMock.cambiarVarianteActualMock.mockReset();
		estadoMock.cambiarVarianteActualMock.mockResolvedValue(undefined);
		estadoMock.id = RODILLAS;
		estadoMock.bloqueos = [];
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('bajar de variante no navega ni borra el origen', async () => {
		await guardarPerfil(perfilBase({ variantes_actuales: ACTUAL_RODILLAS }));
		registrarOrigenDetalle(RODILLAS);
		instancia = mount(PaginaDetalle, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(boton('Bajar a Flexión inclinada en superficie firme')).toBeDefined();
		});
		boton('Bajar a Flexión inclinada en superficie firme')?.click();
		flushSync();
		boton('Bajar')?.click();
		flushSync();

		await vi.waitFor(() => {
			expect(estadoMock.cambiarVarianteActualMock).toHaveBeenCalled();
		});
		expect(estadoMock.gotoMock).not.toHaveBeenCalled();
		expect(leerOrigenDetalle()).toBe(RODILLAS);
	});

	it('variante actual: párrafo con la siguiente, botón Bajar y anuncio al confirmar', async () => {
		await guardarPerfil(perfilBase({ variantes_actuales: ACTUAL_RODILLAS }));
		instancia = mount(PaginaDetalle, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(
				parrafo('Es tu variante actual de este movimiento. La app propone pasar a Flexión estándar'),
			).toBeDefined();
		});
		expect(parrafo('Es tu variante actual de este movimiento.')?.className).toContain('mt-4');
		const bajar = boton('Bajar a Flexión inclinada en superficie firme');
		expect(bajar, 'botón de bajar presente').toBeDefined();
		expect(boton(M.biblioteca.botonDejarFuera)).toBeDefined();
		bajar?.click();
		flushSync();

		expect(document.body.textContent).toContain('Bajar de variante');
		expect(document.body.textContent).toContain(
			'Desde la próxima sesión, Flexión inclinada en superficie firme reemplaza a Flexión de rodillas.',
		);
		boton('Bajar')?.click();
		flushSync();

		await vi.waitFor(() => {
			expect(estadoMock.cambiarVarianteActualMock).toHaveBeenCalledWith(
				expect.objectContaining({ ejercicio_id: INCLINADA }),
			);
		});
		await vi.waitFor(() => {
			expect(estadoMock.anunciarPoliteMock).toHaveBeenCalledWith(
				'Variante actual: Flexión inclinada en superficie firme.',
			);
		});
		await vi.waitFor(() => {
			expect(
				parrafo('Es la siguiente después de tu variante actual, Flexión inclinada en superficie firme.'),
			).toBeDefined();
		});
		expect(document.activeElement).toBe(
			parrafo('Es la siguiente después de tu variante actual'),
		);
		expect(boton('Bajar a Flexión inclinada en superficie firme')).toBeUndefined();
	});

	it('variante anterior: usar en mi plan, diálogo más fácil, confirmar y foco', async () => {
		estadoMock.id = INCLINADA;
		await guardarPerfil(perfilBase({ variantes_actuales: ACTUAL_RODILLAS }));
		instancia = mount(PaginaDetalle, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(boton('Usar en mi plan')).toBeDefined();
		});
		expect(boton('Bajar a Flexión en pared')).toBeUndefined();
		expect(boton(M.biblioteca.botonDejarFuera)).toBeDefined();
		boton('Usar en mi plan')?.click();
		flushSync();

		expect(document.body.textContent).toContain('Cambiar de variante');
		expect(document.body.textContent).toContain(
			'Desde la próxima sesión, Flexión inclinada en superficie firme reemplaza a Flexión de rodillas.',
		);
		expect(document.body.textContent).not.toContain('Es más exigente.');
		boton('Cambiar')?.click();
		flushSync();

		await vi.waitFor(() => {
			expect(estadoMock.cambiarVarianteActualMock).toHaveBeenCalledWith(
				expect.objectContaining({ ejercicio_id: INCLINADA }),
			);
		});
		await vi.waitFor(() => {
			expect(estadoMock.anunciarPoliteMock).toHaveBeenCalledWith(
				'Variante actual: Flexión inclinada en superficie firme.',
			);
		});
		await vi.waitFor(() => {
			expect(relacion()).toContain('La app propone pasar a Flexión de rodillas');
		});
		expect(document.activeElement).toBe(document.body.querySelector('p[tabindex="-1"]'));
	});

	it('siguiente variante: usar en mi plan avisa que es más exigente', async () => {
		estadoMock.id = ESTANDAR;
		await guardarPerfil(perfilBase({ variantes_actuales: ACTUAL_RODILLAS }));
		instancia = mount(PaginaDetalle, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(boton('Usar en mi plan')).toBeDefined();
		});
		boton('Usar en mi plan')?.click();
		flushSync();

		expect(document.body.textContent).toContain(
			'Desde la próxima sesión, Flexión estándar reemplaza a Flexión de rodillas. Es más exigente. Si no completas las series, puedes volver a Flexión de rodillas.',
		);
		boton('Cambiar')?.click();
		flushSync();

		await vi.waitFor(() => {
			expect(estadoMock.cambiarVarianteActualMock).toHaveBeenCalledWith(
				expect.objectContaining({ ejercicio_id: ESTANDAR }),
			);
		});
		await vi.waitFor(() => {
			expect(estadoMock.anunciarPoliteMock).toHaveBeenCalledWith('Variante actual: Flexión estándar.');
		});
	});

	it('más adelante: solo dejar fuera, sin botón de variante', async () => {
		estadoMock.id = ESTANDAR;
		await guardarPerfil(perfilBase({ variantes_actuales: { [PUSH_H]: PUSH_H } }));
		instancia = mount(PaginaDetalle, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(boton(M.biblioteca.botonDejarFuera)).toBeDefined();
		});
		expect(boton('Usar en mi plan')).toBeUndefined();
		expect(boton('Bajar a Flexión de rodillas')).toBeUndefined();
	});

	it('dejar fuera pide confirmación, anuncia una vez y lleva el foco a la relación', async () => {
		await guardarPerfil(perfilBase({ variantes_actuales: ACTUAL_RODILLAS }));
		instancia = mount(PaginaDetalle, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(boton(M.biblioteca.botonDejarFuera)).toBeDefined();
		});
		boton(M.biblioteca.botonDejarFuera)?.click();
		flushSync();

		expect(document.body.textContent).toContain('No incluir este movimiento');
		expect(document.body.textContent).toContain(
			'Desde la próxima sesión, tu plan no incluye Flexión de rodillas ni sus variantes. Con menos movimientos, alguna parte del cuerpo se trabaja menos.',
		);
		boton('No incluir')?.click();
		flushSync();

		await vi.waitFor(async () => {
			const guardado = await db.perfil.get(1);
			expect(guardado?.movimientos_fuera).toEqual([PUSH_H]);
		});
		expect(estadoMock.anunciarPoliteMock).toHaveBeenCalledOnce();
		expect(estadoMock.anunciarPoliteMock).toHaveBeenCalledWith('Movimiento fuera de tu plan.');
		await vi.waitFor(() => {
			expect(relacion()).toBe(M.biblioteca.relacionFueraEleccion);
		});
		expect(document.activeElement).toBe(document.body.querySelector('p[tabindex="-1"]'));
		expect(boton(M.biblioteca.botonDejarFuera)).toBeUndefined();
	});

	it('fuera por elección: solo volver a incluir, sin diálogo, y devuelve la variante y cantidades', async () => {
		const perfil = perfilBase({ variantes_actuales: ACTUAL_RODILLAS, movimientos_fuera: [PUSH_H] });
		await guardarPerfil(perfil);
		instancia = mount(PaginaDetalle, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(relacion()).toBe('No está en tu plan porque dejaste fuera este movimiento.');
		});
		expect(boton('Volver a incluir este movimiento')).toBeDefined();
		expect(boton(M.biblioteca.botonDejarFuera)).toBeUndefined();
		expect(boton('Usar en mi plan')).toBeUndefined();
		boton('Volver a incluir este movimiento')?.click();
		flushSync();

		await vi.waitFor(async () => {
			const guardado = await db.perfil.get(1);
			expect(guardado?.movimientos_fuera).toEqual([]);
		});
		expect(document.body.querySelector('[role="dialog"]')).toBeNull();
		expect(estadoMock.anunciarPoliteMock).toHaveBeenCalledOnce();
		expect(estadoMock.anunciarPoliteMock).toHaveBeenCalledWith('Movimiento incluido en tu plan.');
		await vi.waitFor(() => {
			expect(relacion()).toContain('Es tu variante actual de este movimiento');
		});
		expect(document.activeElement).toBe(document.body.querySelector('p[tabindex="-1"]'));
		const guardado = await db.perfil.get(1);
		expect(guardado?.variantes_actuales).toEqual(ACTUAL_RODILLAS);
	});

	it('con dos movimientos fuera abre un diálogo que explica el máximo sin confirmar', async () => {
		await guardarPerfil(perfilBase({
			variantes_actuales: ACTUAL_RODILLAS,
			movimientos_fuera: [SQUAT, PUSH_V],
		}));
		instancia = mount(PaginaDetalle, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(boton(M.biblioteca.botonDejarFuera)).toBeDefined();
		});
		boton(M.biblioteca.botonDejarFuera)?.click();
		flushSync();

		expect(document.body.textContent).toContain('Ya hay dos movimientos fuera');
		expect(document.body.textContent).toContain(
			'Sentadilla con peso corporal y Flexión en pica con manos elevadas no están en tu plan. Para dejar fuera este, vuelve a incluir uno de ellos.',
		);
		expect(boton('No incluir')).toBeUndefined();
		expect(boton('Volver')).toBeDefined();
		const guardado = await db.perfil.get(1);
		expect(guardado?.movimientos_fuera).toEqual([SQUAT, PUSH_V]);
	});

	it('si una sesión quedaría sin ejercicios abre un diálogo que lo explica sin confirmar', async () => {
		estadoMock.id = PLANCHA_RODILLAS;
		await guardarPerfil(perfilBase({
			dias_semana: 4,
			nivel_experiencia: 'intermedio',
			tiene_anclaje: false,
			zonas_dolor_preexistente: ['muñecas', 'rodillas', 'tobillos'],
		}));
		instancia = mount(PaginaDetalle, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(boton(M.biblioteca.botonDejarFuera)).toBeDefined();
		});
		boton(M.biblioteca.botonDejarFuera)?.click();
		flushSync();

		expect(document.body.textContent).toContain('No se puede dejar fuera');
		expect(document.body.textContent).toContain(
			'Sin este movimiento, una de tus sesiones no tendría ejercicios.',
		);
		expect(boton('No incluir')).toBeUndefined();
		expect(boton('Volver')).toBeDefined();
	});

	it('en pausa por dolor ofrece dejar fuera cuando otra variante sí puede salir', async () => {
		estadoMock.bloqueos = [{
			ejercicio_id: RODILLAS,
			series_objetivo: 3,
			reps_objetivo: 8,
			bloqueado: true,
			razon_bloqueo: 'Dolor en rodillas',
			fecha_bloqueo: AHORA,
			fecha_revision: Date.UTC(2026, 0, 14, 12, 0, 0),
			fecha_ultimo_uso: null,
		}];
		await guardarPerfil(perfilBase({ variantes_actuales: ACTUAL_RODILLAS }));
		instancia = mount(PaginaDetalle, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(parrafo('En pausa por dolor en rodillas.')).toBeDefined();
		});
		expect(boton('Bajar a Flexión inclinada en superficie firme')).toBeUndefined();
		expect(boton('Usar en mi plan')).toBeUndefined();
		expect(boton(M.biblioteca.botonDejarFuera)).toBeDefined();
	});

	it('por equipo, sin otra variante posible, no ofrece dejar fuera', async () => {
		estadoMock.id = 'ej-020-pull-h-remo-suspension';
		await guardarPerfil(perfilBase({ tiene_anclaje: false }));
		instancia = mount(PaginaDetalle, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(parrafo('No está en tu plan porque requiere barra o anclaje.')).toBeDefined();
		});
		expect(boton(M.biblioteca.botonDejarFuera)).toBeUndefined();
		expect(boton('Usar en mi plan')).toBeUndefined();
	});

	it('por dolor, con otra variante posible, ofrece dejar fuera', async () => {
		await guardarPerfil(perfilBase({
			variantes_actuales: ACTUAL_RODILLAS,
			zonas_dolor_preexistente: ['rodillas'],
		}));
		instancia = mount(PaginaDetalle, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(relacion()).toContain('No está en tu plan porque involucra rodillas');
		});
		expect(boton('Usar en mi plan')).toBeUndefined();
		expect(boton(M.biblioteca.botonDejarFuera)).toBeDefined();
	});

	it('los cambios de días, objetivo, duración, equipo y dolor conservan la elección', async () => {
		await guardarPerfil(perfilBase({
			variantes_actuales: ACTUAL_RODILLAS,
			movimientos_fuera: [PUSH_H, SQUAT],
		}));
		await actualizarPerfil({ dias_semana: 4 });
		await actualizarPerfil({ objetivo: 'fuerza' });
		await actualizarPerfil({ duracion_sesion_min: 45 });
		await actualizarPerfil({ tiene_anclaje: false });
		await actualizarPerfil({ zonas_dolor_preexistente: ['muñecas'] });

		const guardado = await db.perfil.get(1);
		expect(guardado?.movimientos_fuera).toEqual([PUSH_H, SQUAT]);
	});
});

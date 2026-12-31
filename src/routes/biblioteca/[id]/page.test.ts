// @vitest-environment jsdom
//
// Detalle de ejercicio: volver() usa history.back() cuando hay un origen
// registrado (SvelteKit y el navegador restauran scroll y foco) y el
// origen sobrevive al push de cambio de variante; sin origen, hace
// goto a la lista y limpia.

import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaDetalle from './+page.svelte';
import { popularCatalogo } from '$lib/catalogo/cargar';
import { db } from '$lib/db/db';
import { guardarPerfil } from '$lib/db/perfil';
import { M } from '$lib/mensajes/ui';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { AHORA } from '$lib/../../tests/fixtures/ahora';
import {
	registrarOrigenDetalle,
	leerOrigenDetalle,
	limpiarOrigenDetalle,
} from '$lib/a11y/origen-detalle.svelte';
import type { EstadoEjercicio } from '$lib/motor/schema';

const estadoMock = vi.hoisted(() => ({
	// id del ejercicio bajo prueba; getter para poder cambiarlo entre tests.
	id: 'ej-001-push-h-flexion-pared',
	bloqueos: [] as EstadoEjercicio[],
	gotoMock: vi.fn(),
	sonarMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
	anunciarAssertiveMock: vi.fn(),
	marcarResueltoMock: vi.fn(),
	cambiarVarianteActualMock: vi.fn(),
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estadoMock.gotoMock(...args),
}));

vi.mock('$app/paths', () => ({
	// Resuelve el placeholder [id] con params, como el SvelteKit real:
	// así el test puede afirmar el destino concreto de la variante.
	resolve: (ruta: string, params?: Record<string, string>) => {
		if (!params) return ruta;
		return ruta.replace('[id]', params.id ?? '');
	},
}));

vi.mock('$app/state', () => ({
	page: {
		get params() {
			return { id: estadoMock.id };
		},
	},
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...args: unknown[]) => estadoMock.anunciarPoliteMock(...args),
	anunciarAssertive: (...args: unknown[]) => estadoMock.anunciarAssertiveMock(...args),
}));

// BotonVolver suena al interactuar; silenciar en tests.
vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => estadoMock.sonarMock(...args),
}));

// Escribir en estado_ejercicios con el liveQuery de la página activo
// cuelga a fake-indexeddb (transacción de escritura que nunca cierra).
// El mock mantiene el foco del test en la navegación, no en Dexie.
vi.mock('$lib/db/estado', () => ({
	PREFIJO_RAZON_DOLOR: 'Dolor en ',
	obtenerEstadosBloqueados: () => Promise.resolve(estadoMock.bloqueos),
	marcarResuelto: (...args: unknown[]) => estadoMock.marcarResueltoMock(...args),
	guardarEstado: () => Promise.resolve(),
	cambiarVarianteActual: (...args: unknown[]) => estadoMock.cambiarVarianteActualMock(...args),
}));

describe('Detalle de ejercicio', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		popularCatalogo(catalogoRaw);
		limpiarOrigenDetalle();
		estadoMock.gotoMock.mockReset();
		estadoMock.anunciarPoliteMock.mockReset();
		estadoMock.anunciarAssertiveMock.mockReset();
		estadoMock.marcarResueltoMock.mockReset();
		estadoMock.marcarResueltoMock.mockResolvedValue(undefined);
		estadoMock.cambiarVarianteActualMock.mockReset();
		estadoMock.cambiarVarianteActualMock.mockResolvedValue(undefined);
		estadoMock.id = 'ej-001-push-h-flexion-pared';
		estadoMock.bloqueos = [];
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	function clickVolver(): void {
		const volver = document.body.querySelector<HTMLButtonElement>('button[aria-label="Atrás"]');
		expect(volver, 'BotonVolver presente').not.toBeNull();
		volver?.click();
		flushSync();
	}

	function boton(texto: string): HTMLButtonElement | undefined {
		return Array.from(document.body.querySelectorAll<HTMLButtonElement>('button')).find(
			(b) => b.textContent?.trim() === texto,
		);
	}

	it('con origen registrado usa history.back y conserva el origen', () => {
		const backSpy = vi.spyOn(history, 'back').mockImplementation(() => {});
		registrarOrigenDetalle('ej-001-push-h-flexion-pared');
		instancia = mount(PaginaDetalle, { target: document.body });
		flushSync();

		clickVolver();

		expect(backSpy).toHaveBeenCalledTimes(1);
		expect(estadoMock.gotoMock).not.toHaveBeenCalled();
		// El origen sobrevive: un segundo volver (o el push de variante
		// en el medio) sigue encontrandolo.
		expect(leerOrigenDetalle()).toBe('ej-001-push-h-flexion-pared');
		backSpy.mockRestore();
	});

	it('sin origen hace goto a la lista y limpia', () => {
		instancia = mount(PaginaDetalle, { target: document.body });
		flushSync();

		clickVolver();

		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/biblioteca');
		expect(leerOrigenDetalle()).toBeNull();
	});

	it('bajar de variante no navega ni borra el origen', async () => {
		// Bajar ocurre acá mismo: el origen de la lista sigue listo para
		// el volver, y el foco queda en la relación ya actualizada.
		await guardarPerfil(
			perfilBase({
				variantes_actuales: { 'ej-001-push-h-flexion-pared': 'ej-003-push-h-flexion-rodillas' },
			}),
		);
		registrarOrigenDetalle('ej-003-push-h-flexion-rodillas');
		estadoMock.id = 'ej-003-push-h-flexion-rodillas';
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
		expect(leerOrigenDetalle()).toBe('ej-003-push-h-flexion-rodillas');
	});

	it('dos confirmaciones seguidas reactivan, anotan y anuncian una sola vez', async () => {
		estadoMock.bloqueos = [
			{
				ejercicio_id: 'ej-001-push-h-flexion-pared',
				series_objetivo: 3,
				reps_objetivo: 10,
				bloqueado: true,
				razon_bloqueo: 'Dolor en hombros',
				fecha_bloqueo: AHORA,
				fecha_revision: AHORA,
				fecha_ultimo_uso: null,
			},
		];
		let terminar: () => void = () => {};
		estadoMock.marcarResueltoMock.mockImplementation(
			() => new Promise<void>((res) => { terminar = res; })
		);
		instancia = mount(PaginaDetalle, { target: document.body });

		await vi.waitFor(() => {
			expect(boton(M.biblioteca.botonReactivar)).toBeDefined();
		});
		boton(M.biblioteca.botonReactivar)?.click();
		flushSync();
		const confirmar = boton(M.biblioteca.botonRehabilitar);
		expect(confirmar, 'modal de reactivación abierto').toBeDefined();
		confirmar?.click();
		confirmar?.click();
		flushSync();

		expect(estadoMock.marcarResueltoMock).toHaveBeenCalledOnce();
		expect(estadoMock.marcarResueltoMock).toHaveBeenCalledWith(
			'ej-001-push-h-flexion-pared',
			expect.any(Number)
		);
		expect(estadoMock.anunciarPoliteMock).not.toHaveBeenCalled();

		terminar();
		await vi.waitFor(() => {
			expect(estadoMock.anunciarPoliteMock).toHaveBeenCalledOnce();
		});
		expect(estadoMock.anunciarPoliteMock).toHaveBeenCalledWith(
			expect.stringContaining('reactivado')
		);
		expect(estadoMock.marcarResueltoMock).toHaveBeenCalledOnce();
	});
});

describe('Detalle de ejercicio: texto renderizado', () => {
	let instancia: ReturnType<typeof mount>;

	// Mediodía UTC: el día no cambia con el huso horario local.
	const FECHA_REVISION = Date.UTC(2026, 5, 10, 12, 0, 0);

	function normalizar(texto: string | null | undefined): string {
		return (texto ?? '').replace(/\s+/g, ' ').trim();
	}

	function lineaNivel(): string {
		const parrafo = Array.from(document.body.querySelectorAll('p')).find((p) =>
			normalizar(p.textContent).includes('nivel')
		);
		expect(parrafo, 'línea de patrón y nivel presente').toBeDefined();
		return normalizar(parrafo?.textContent);
	}

	function parrafoBloqueo(): string {
		const parrafo = Array.from(document.body.querySelectorAll('p')).find((p) =>
			normalizar(p.textContent).includes('En pausa por dolor')
		);
		expect(parrafo, 'párrafo de bloqueo presente').toBeDefined();
		return normalizar(parrafo?.textContent);
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		popularCatalogo(catalogoRaw);
		limpiarOrigenDetalle();
		estadoMock.id = 'ej-001-push-h-flexion-pared';
		estadoMock.bloqueos = [];
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('muestra la línea de patrón y nivel entera', () => {
		instancia = mount(PaginaDetalle, { target: document.body });
		flushSync();

		expect(lineaNivel()).toBe('Empujar hacia delante, nivel principiante');
	});

	it('el botón de la demostración va después de la línea de nivel y antes de la relación', () => {
		instancia = mount(PaginaDetalle, { target: document.body });
		flushSync();

		const nivel = Array.from(document.body.querySelectorAll('p')).find((p) =>
			normalizar(p.textContent).includes('nivel'),
		);
		const relacionParrafo = document.body.querySelector('p[tabindex="-1"]');
		const verMovimiento = Array.from(document.body.querySelectorAll<HTMLButtonElement>('button')).find(
			(b) => b.textContent?.trim() === M.sesion.verMovimiento,
		);
		expect(nivel).toBeDefined();
		expect(relacionParrafo).not.toBeNull();
		expect(verMovimiento).toBeDefined();
		expect(nivel!.compareDocumentPosition(verMovimiento!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(verMovimiento!.compareDocumentPosition(relacionParrafo!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
	});

	it('bloqueo con razón y fecha muestra las dos oraciones con un espacio', async () => {
		estadoMock.bloqueos = [
			{
				ejercicio_id: 'ej-001-push-h-flexion-pared',
				series_objetivo: 3,
				reps_objetivo: 10,
				bloqueado: true,
				razon_bloqueo: 'Dolor en hombros',
				fecha_bloqueo: FECHA_REVISION,
				fecha_revision: FECHA_REVISION,
				fecha_ultimo_uso: null,
			},
		];
		instancia = mount(PaginaDetalle, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(parrafoBloqueo()).toContain('En pausa por dolor');
		});
		expect(parrafoBloqueo()).toBe(
			'En pausa por dolor en hombros. El 10 de junio la app pregunta si la zona mejoró.'
		);
	});

	it('bloqueo con razón y sin fecha muestra solo la primera oración', async () => {
		estadoMock.bloqueos = [
			{
				ejercicio_id: 'ej-001-push-h-flexion-pared',
				series_objetivo: 3,
				reps_objetivo: 10,
				bloqueado: true,
				razon_bloqueo: 'Dolor en hombros',
				fecha_bloqueo: FECHA_REVISION,
				fecha_revision: null,
				fecha_ultimo_uso: null,
			},
		];
		instancia = mount(PaginaDetalle, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(parrafoBloqueo()).toContain('En pausa por dolor');
		});
		expect(parrafoBloqueo()).toBe('En pausa por dolor en hombros.');
	});

	it('bloqueo sin razón muestra la frase genérica', async () => {
		estadoMock.bloqueos = [
			{
				ejercicio_id: 'ej-001-push-h-flexion-pared',
				series_objetivo: 3,
				reps_objetivo: 10,
				bloqueado: true,
				razon_bloqueo: null,
				fecha_bloqueo: FECHA_REVISION,
				fecha_revision: null,
				fecha_ultimo_uso: null,
			},
		];
		instancia = mount(PaginaDetalle, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(parrafoBloqueo()).toContain('En pausa por dolor');
		});
		expect(parrafoBloqueo()).toBe('En pausa por dolor.');
	});
});

describe('Detalle: relación, bajar de variante y cadena', () => {
	let instancia: ReturnType<typeof mount>;

	const ACTUAL_RODILLAS = {
		'ej-001-push-h-flexion-pared': 'ej-003-push-h-flexion-rodillas',
	};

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

	beforeEach(async () => {
		document.body.innerHTML = '';
		popularCatalogo(catalogoRaw);
		limpiarOrigenDetalle();
		await Promise.all(db.tables.map((t) => t.clear()));
		estadoMock.gotoMock.mockReset();
		estadoMock.anunciarPoliteMock.mockReset();
		estadoMock.anunciarAssertiveMock.mockReset();
		estadoMock.cambiarVarianteActualMock.mockReset();
		estadoMock.cambiarVarianteActualMock.mockResolvedValue(undefined);
		estadoMock.id = 'ej-003-push-h-flexion-rodillas';
		estadoMock.bloqueos = [];
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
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
		expect(document.body.textContent).toContain(
			'La app propone pasar a Flexión estándar cuando completas todas las series con margen en dos chequeos semanales seguidos.',
		);
		expect(parrafo('Es tu variante actual de este movimiento.')?.className).toContain('mt-4');
		const bajar = boton('Bajar a Flexión inclinada en superficie firme');
		expect(bajar, 'botón de bajar presente').toBeDefined();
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
				expect.objectContaining({ ejercicio_id: 'ej-002-push-h-flexion-inclinada' }),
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

	it('en pausa por dolor: sin bajar, con reactivar y el texto nuevo', async () => {
		estadoMock.bloqueos = [
			{
				ejercicio_id: 'ej-003-push-h-flexion-rodillas',
				series_objetivo: 3,
				reps_objetivo: 8,
				bloqueado: true,
				razon_bloqueo: 'Dolor en rodillas',
				fecha_bloqueo: AHORA,
				fecha_revision: Date.UTC(2026, 0, 14, 12, 0, 0),
				fecha_ultimo_uso: null,
			},
		];
		await guardarPerfil(perfilBase({ variantes_actuales: ACTUAL_RODILLAS }));
		instancia = mount(PaginaDetalle, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(parrafo('En pausa por dolor en rodillas.')).toBeDefined();
		});
		expect(document.body.textContent).toContain('El 14 de enero la app pregunta si la zona mejoró.');
		expect(boton('Bajar a Flexión inclinada en superficie firme')).toBeUndefined();
		expect(boton('Reactivar ahora')).toBeDefined();
	});

	it('fuera del plan: el párrafo dice la causa y no hay botones de cambio', async () => {
		estadoMock.id = 'ej-020-pull-h-remo-suspension';
		await guardarPerfil(perfilBase({ tiene_anclaje: false }));
		instancia = mount(PaginaDetalle, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(parrafo('No está en tu plan porque requiere barra o anclaje.')).toBeDefined();
		});
		expect(document.body.textContent).not.toContain('Bajar a ');
		expect(document.body.textContent).not.toContain('Cambiar de variante');
	});

	it('la cadena usa la fila de la lista: nombre arriba y relación y nivel abajo', async () => {
		await guardarPerfil(perfilBase({ variantes_actuales: ACTUAL_RODILLAS }));
		instancia = mount(PaginaDetalle, { target: document.body });
		flushSync();

		const seccion = Array.from(document.body.querySelectorAll('section')).find((s) =>
			s.querySelector('h2')?.textContent?.trim() === 'Variantes de este movimiento',
		);
		expect(seccion, 'sección de la cadena presente').toBeDefined();
		const esperado = [
			{
				nombre: 'Flexión en pared',
				linea: 'Superada, nivel principiante',
				accesible: 'Flexión en pared, superada, nivel principiante',
			},
			{
				nombre: 'Flexión inclinada en superficie firme',
				linea: 'Superada, nivel principiante',
				accesible: 'Flexión inclinada en superficie firme, superada, nivel principiante',
			},
			{
				nombre: 'Flexión de rodillas',
				linea: 'Este ejercicio',
				accesible: 'Flexión de rodillas, este ejercicio',
			},
			{
				nombre: 'Flexión estándar',
				linea: 'Siguiente variante, nivel intermedio',
				accesible: 'Flexión estándar, siguiente variante, nivel intermedio',
			},
		];
		await vi.waitFor(() => {
			const filas = Array.from(seccion?.querySelectorAll('li') ?? []).map((li) => {
				const span = li.querySelectorAll('span');
				return {
					nombre: (span[0]?.textContent ?? '').trim(),
					linea: (span[1]?.textContent ?? '').trim(),
					accesible: li.querySelector('button')?.getAttribute('aria-label')
						?? li.querySelector('span.sr-only')?.textContent?.trim()
						?? null,
				};
			});
			expect(filas).toEqual(esperado);
		});
		const filasBoton = Array.from(seccion?.querySelectorAll('li') ?? []);
		expect(filasBoton[2]?.querySelector('button')).toBeNull();
		expect(filasBoton[0]?.querySelector('button')).not.toBeNull();
		// La fila del ejercicio abierto se lee en una sola parada: el texto
		// completo va en el sr-only y los dos visibles quedan fuera del árbol.
		expect(filasBoton[2]?.querySelectorAll('span[aria-hidden="true"]')).toHaveLength(2);
	});

	it('los nombres de la cadena no se parten con guion y conservan break-words', async () => {
		await guardarPerfil(perfilBase({ variantes_actuales: ACTUAL_RODILLAS }));
		instancia = mount(PaginaDetalle, { target: document.body });
		flushSync();

		const seccion = Array.from(document.body.querySelectorAll('section')).find((s) =>
			s.querySelector('h2')?.textContent?.trim() === 'Variantes de este movimiento',
		);
		expect(seccion, 'sección de la cadena presente').toBeDefined();
		await vi.waitFor(() => {
			const nombres = Array.from(seccion?.querySelectorAll('li') ?? []).map(
				(li) => li.querySelector('span') as HTMLElement,
			);
			expect(nombres.length).toBe(4);
			for (const nombre of nombres) {
				expect(nombre.className).not.toMatch(/hyphens-auto/);
				expect(nombre.className).toMatch(/break-words/);
			}
		});
	});
});

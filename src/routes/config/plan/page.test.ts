// @vitest-environment jsdom
//
// Página /config/plan: recibe las filas del plan y la evaluación.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { mount, unmount, flushSync } from 'svelte';
import PaginaPlan from './+page.svelte';
import type { Perfil, SesionCompletada } from '$lib/motor/schema';
import { sesionBase } from '$lib/../../tests/fixtures/sesion-base';
import { M } from '$lib/mensajes/ui';
import { popularCatalogo } from '$lib/catalogo/cargar';
import { obtenerCatalogo } from '$lib/catalogo/estado';
import { obtenerVistaPrevia, redondearMinutos } from '$lib/motor/vista-previa';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };

const estadoMock = vi.hoisted(() => ({
	gotoMock: vi.fn(),
	actualizarPerfilMock: vi.fn(),
	alRecibirPerfil: null as null | ((p: Perfil | null) => void),
	historial: [] as SesionCompletada[],
	argumentosVistaPrevia: [] as Parameters<typeof import('$lib/motor/vista-previa').obtenerVistaPrevia>[],
	perfil: {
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
	} as Perfil
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estadoMock.gotoMock(...args)
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta
}));

vi.mock('$lib/motor/vista-previa', async (importOriginal) => {
	const mod = await importOriginal<typeof import('$lib/motor/vista-previa')>();
	return {
		...mod,
		obtenerVistaPrevia: (...args: Parameters<typeof mod.obtenerVistaPrevia>) => {
			estadoMock.argumentosVistaPrevia.push(args);
			return mod.obtenerVistaPrevia(...args);
		},
	};
});

vi.mock('$lib/db/consultas', () => ({
	suscribirPerfil: (alRecibir: (perfil: Perfil | null) => void) => {
		estadoMock.alRecibirPerfil = alRecibir;
		alRecibir({ ...estadoMock.perfil });
		return () => {};
	},
	suscribirEstados: (alRecibir: (estados: unknown) => void) => {
		alRecibir([]);
		return () => {};
	},
	suscribirHistorial: (alRecibir: (historial: unknown) => void) => {
		alRecibir([...estadoMock.historial]);
		return () => {};
	}
}));

vi.mock('$lib/db/perfil', () => ({
	actualizarPerfil: async (parche: Partial<Perfil>) => {
		estadoMock.actualizarPerfilMock(parche);
		Object.assign(estadoMock.perfil, parche);
		estadoMock.alRecibirPerfil?.({ ...estadoMock.perfil });
		return 1;
	}
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: () => {}
}));

function textos(): string[] {
	return [...document.querySelectorAll('button.fila-configuracion')].map((b) =>
		(b.textContent ?? '').replace(/\s+/g, ' ').trim()
	);
}

describe('Pagina Tu plan', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		popularCatalogo(catalogoRaw);
		estadoMock.gotoMock.mockReset();
		estadoMock.actualizarPerfilMock.mockReset();
		estadoMock.historial = [];
		estadoMock.argumentosVistaPrevia = [];
		estadoMock.perfil.dias_semana = 3;
		estadoMock.perfil.duracion_sesion_min = 30;
		estadoMock.perfil.nivel_experiencia = 'principiante';
		estadoMock.perfil.tiene_anclaje = true;
		estadoMock.perfil.evaluacion_por_patron = {
			PUSH: 'principiante', PULL: 'principiante',
			LEGS: 'principiante', CORE: 'principiante',
		};
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	function filaDias(): HTMLButtonElement {
		const fila = [...document.querySelectorAll('button.fila-configuracion')].find((b) =>
			(b.getAttribute('aria-label') ?? '').startsWith(M.configuracion.indice.plan.diasPorSemana)
		);
		expect(fila, 'existe la fila de días').not.toBeUndefined();
		return fila as HTMLButtonElement;
	}

	function filaDuracion(): HTMLButtonElement {
		const fila = [...document.querySelectorAll('button.fila-configuracion')].find((b) =>
			(b.getAttribute('aria-label') ?? '').startsWith(M.configuracion.indice.plan.duracion)
		);
		expect(fila, 'existe la fila de duración').not.toBeUndefined();
		return fila as HTMLButtonElement;
	}

	function descripcionDe(valor: string): string {
		const input = document.querySelector(`input[value="${valor}"]`) as HTMLInputElement | null;
		const etiqueta = input?.closest('label');
		return (etiqueta?.querySelector('div.text-sm')?.textContent ?? '').trim();
	}

	it('tiene h1 Tu plan y las seis filas', () => {
		instancia = mount(PaginaPlan, { target: document.body });
		flushSync();

		expect(document.querySelector('h1')?.textContent).toBe(M.configuracion.indice.plan.titulo);
		const filas = textos();
		expect(filas.length).toBe(6);
		expect(filas.join(' ')).toContain(M.configuracion.indice.plan.objetivo);
		expect(filas.join(' ')).toContain(M.configuracion.indice.plan.diasPorSemana);
		expect(filas.join(' ')).toContain(M.configuracion.indice.plan.duracion);
		expect(filas.join(' ')).toContain(M.configuracion.indice.plan.tusDatos);
		expect(filas.join(' ')).toContain(M.configuracion.indice.plan.equipo);
		expect(filas.join(' ')).toContain(M.configuracion.evaluacion.titulo);
		const evaluacion = [...document.querySelectorAll('button.fila-configuracion')].at(-1);
		expect(evaluacion?.getAttribute('aria-label')).toBe(
			M.configuracion.evaluacion.filaPlan('principiante')
		);
		expect(filas.at(-1)).toContain(M.configuracion.evaluacion.valorPlan('principiante'));
	});

	it('la fila de objetivo abre la pagina y su atras vuelve a Tu plan', () => {
		instancia = mount(PaginaPlan, { target: document.body });
		flushSync();

		const fila = [...document.querySelectorAll('button.fila-configuracion')].find((b) =>
			(b.textContent ?? '').includes(M.configuracion.indice.plan.objetivo)
		) as HTMLButtonElement;
		fila.click();
		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/config/objetivo');
	});

	it('la fila de objetivo se oye en una sola parada con dos puntos', () => {
		instancia = mount(PaginaPlan, { target: document.body });
		flushSync();

		const fila = [...document.querySelectorAll('button.fila-configuracion')].find((b) =>
			(b.textContent ?? '').includes(M.configuracion.indice.plan.objetivo)
		) as HTMLButtonElement;
		expect(fila.getAttribute('aria-label')).toBe('Objetivo: Fuerza');
	});

	it.each([
		['días', filaDias, M.configuracion.disponibilidad.eligeLosDias],
		['duración', filaDuracion, M.configuracion.disponibilidad.duracionSesion]
	])('la ventana de %s dice su título una sola vez y el grupo toma ese nombre', (_nombre, abrir, frase) => {
		instancia = mount(PaginaPlan, { target: document.body });
		flushSync();
		abrir().click();
		flushSync();

		const dialogo = document.querySelector('[role="dialog"]') as HTMLElement;
		const titulos = [...dialogo.querySelectorAll('h1, h2, legend, p')].filter(
			(n) => (n.textContent ?? '').trim() === frase
		);
		expect(titulos).toHaveLength(1);
		expect(titulos[0].tagName).toBe('H2');
		expect(dialogo.querySelector('legend')).toBeNull();
		const grupo = dialogo.querySelector('fieldset') as HTMLElement;
		expect(grupo.getAttribute('aria-labelledby')).toBe(titulos[0].id);
		expect(document.activeElement).toBe(titulos[0]);
	});

	it('elegir 4 dias aplica, cierra, actualiza la fila y devuelve el foco', async () => {
		const polite = document.createElement('div');
		polite.id = 'live-polite';
		document.body.append(polite);
		instancia = mount(PaginaPlan, { target: document.body });
		flushSync();

		const fila = filaDias();
		fila.click();
		flushSync();
		expect(document.querySelector('[role="dialog"]')).not.toBeNull();

		(document.querySelector('input[value="4"]') as HTMLInputElement).click();
		flushSync();

		await vi.waitFor(() => {
			expect(estadoMock.actualizarPerfilMock).toHaveBeenCalledWith({ dias_semana: 4 });
		});
		await vi.waitFor(() => {
			expect(document.querySelector('[role="dialog"]')).toBeNull();
		});
		expect(fila.getAttribute('aria-label')).toBe(M.configuracion.indice.plan.diasFila(4));
		await vi.waitFor(() => {
			expect(document.activeElement).toBe(fila);
		});
	});

	it('la fila de duración se lee con la palabra hasta y sigue siendo una sola parada', () => {
		estadoMock.perfil.duracion_sesion_min = 45;
		instancia = mount(PaginaPlan, { target: document.body });
		flushSync();

		const fila = filaDuracion();
		expect(fila.getAttribute('aria-label')).toBe('Duración: hasta 45 minutos');
		expect(fila.textContent).toContain('Hasta 45 minutos');
		expect(document.querySelectorAll('button.fila-configuracion').length).toBe(6);
	});

	it('cada duración anuncia cuánto duraría la próxima sesión con esa opción', async () => {
		Object.assign(estadoMock.perfil, {
			dias_semana: 5,
			duracion_sesion_min: 45,
			nivel_experiencia: 'intermedio',
			tiene_anclaje: true,
			evaluacion_por_patron: {
				PUSH: 'intermedio', PULL: 'intermedio',
				LEGS: 'intermedio', CORE: 'intermedio',
			},
		});
		instancia = mount(PaginaPlan, { target: document.body });
		flushSync();
		filaDuracion().click();
		flushSync();

		await vi.waitFor(() => {
			expect(descripcionDe('20'), 'la descripción cargó').not.toBe('');
			for (const minutos of [20, 30, 45]) {
				const vista = obtenerVistaPrevia(
					{ ...estadoMock.perfil, duracion_sesion_min: minutos },
					[], null, [...obtenerCatalogo()],
				);
				const esperado = M.configuracion.disponibilidad.descripcionDuracion(
					redondearMinutos(vista.duracionEstimadaSeg),
				);
				expect(descripcionDe(String(minutos)), `opción de ${minutos} minutos`).toBe(esperado);
			}
		});
		for (const minutos of [20, 30, 45]) {
			expect(descripcionDe(String(minutos)), `frase de ${minutos}`).toMatch(
				/^Tu próxima sesión duraría unos \d+ minutos\.$/,
			);
		}

		const input = document.querySelector('input[value="45"]') as HTMLInputElement;
		const ids = (input.getAttribute('aria-labelledby') ?? '').split(' ');
		expect(ids).toHaveLength(2);
		expect(document.getElementById(ids[0])?.textContent).toContain('45 minutos por sesión');
		expect(document.getElementById(ids[1])?.textContent?.trim()).toBe(descripcionDe('45'));
	});

	it('las repeticiones lentas cambian la descripción en automático, no en manual', async () => {
		Object.assign(estadoMock.perfil, {
			dias_semana: 5,
			duracion_sesion_min: 45,
			nivel_experiencia: 'principiante',
			tiene_anclaje: true,
			evaluacion_por_patron: {
				PUSH: 'principiante', PULL: 'principiante',
				LEGS: 'principiante', CORE: 'principiante',
			},
		});

		async function descripcionesCon(segundos: string, modo: string): Promise<string[]> {
			localStorage.setItem('sesion-seg-por-rep', segundos);
			localStorage.setItem('modo-sesion', modo);
			const montada = mount(PaginaPlan, { target: document.body });
			flushSync();
			filaDuracion().click();
			flushSync();
			await vi.waitFor(() => {
				expect(descripcionDe('20'), 'la descripción cargó').not.toBe('');
			});
			const resultado = [20, 30, 45].map((m) => descripcionDe(String(m)));
			unmount(montada);
			document.body.innerHTML = '';
			return resultado;
		}

		const normal = await descripcionesCon('3', 'automatico');
		const lenta = await descripcionesCon('4', 'automatico');
		const manual = await descripcionesCon('4', 'manual');

		expect(lenta, 'en automático la velocidad cambia la duración anunciada').not.toEqual(normal);
		expect(manual, 'en manual manda la regla, no la velocidad guardada').toEqual(normal);
	});

	it('la vista previa recibe la sesión más reciente del historial', async () => {
		Object.assign(estadoMock.perfil, {
			dias_semana: 4,
			nivel_experiencia: 'intermedio',
			tiene_anclaje: false,
			evaluacion_por_patron: {
				PUSH: 'intermedio', PULL: 'intermedio',
				LEGS: 'intermedio', CORE: 'intermedio',
			},
		});
		estadoMock.historial = [
			sesionBase({ id: 'reciente', fecha: 3000, tipo: 'UPPER' }),
			sesionBase({ id: 'antigua', fecha: 1000, tipo: 'LOWER' }),
		];
		instancia = mount(PaginaPlan, { target: document.body });
		flushSync();
		filaDuracion().click();
		flushSync();

		await vi.waitFor(() => {
			expect(estadoMock.argumentosVistaPrevia.length).toBeGreaterThan(0);
		});
		expect(estadoMock.argumentosVistaPrevia.every(
			(args) => args[2]?.id === estadoMock.historial[0].id,
		)).toBe(true);

		const esperada = obtenerVistaPrevia(
			{ ...estadoMock.perfil, duracion_sesion_min: 20 },
			[], estadoMock.historial[0], [...obtenerCatalogo()],
			undefined, { porcentaje: 50 },
		);
		expect(descripcionDe('20')).toBe(
			M.configuracion.disponibilidad.descripcionDuracion(
				redondearMinutos(esperada.duracionEstimadaSeg),
			),
		);
	});
});

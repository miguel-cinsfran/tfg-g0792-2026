// @vitest-environment jsdom
//
// Pantalla de perfil: "Tu plan" en formato Etiqueta: valor sin punto
// final, más las frases de fuera del plan del resumen cuando aplican.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { mount, unmount, flushSync } from 'svelte';
import PaginaPerfil from './+page.svelte';
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { popularCatalogo } from '$lib/catalogo/cargar';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import type { Perfil, SesionCompletada } from '$lib/motor/schema';
import { sesionBase } from '$lib/../../tests/fixtures/sesion-base';
import { M } from '$lib/mensajes/ui';

// jsdom no trae ResizeObserver; stub inerte por si un hijo lo usa.
class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

const estadoMock = vi.hoisted(() => ({
	perfil: null as Perfil | null,
	historial: [] as SesionCompletada[],
	gotoMock: vi.fn(),
	sonarMock: vi.fn(),
	anunciarPoliteMock: vi.fn()
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estadoMock.gotoMock(...args)
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta
}));

vi.mock('$lib/db/consultas', () => ({
	suscribirPerfil: (alRecibir: (p: Perfil | null) => void) => {
		alRecibir(estadoMock.perfil);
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

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => estadoMock.sonarMock(...args),
	precargar: vi.fn()
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarAssertive: vi.fn(),
	anunciarPolite: (...args: unknown[]) => estadoMock.anunciarPoliteMock(...args)
}));

describe('Perfil - Tu plan', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		popularCatalogo(catalogoRaw);
		estadoMock.historial = [];
		estadoMock.gotoMock.mockReset();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	function texto(): string {
		return document.body.textContent ?? '';
	}

	// TalkBack para en cada nodo de texto con contenido que no esté dentro
	// de un aria-hidden: el textContent del párrafo no distingue paradas.
	function nodosDelLector(raiz: Element): string[] {
		const nodos: string[] = [];
		function visitar(nodo: Node): void {
			if (
				nodo.nodeType === Node.ELEMENT_NODE &&
				(nodo as Element).getAttribute('aria-hidden') === 'true'
			) return;
			if (nodo.nodeType === Node.TEXT_NODE) {
				const textoNodo = nodo.textContent ?? '';
				if (textoNodo.trim() !== '') nodos.push(textoNodo);
			}
			for (const hijo of Array.from(nodo.childNodes)) visitar(hijo);
		}
		visitar(raiz);
		return nodos;
	}

	it('lineas en formato Etiqueta: valor sin punto final', async () => {
		estadoMock.perfil = perfilBase();
		instancia = mount(PaginaPerfil, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(texto()).toContain('Zonas con dolor: ninguna');
		});
		// Las frases de fuera del plan llegan por liveQuery: una espera
		// corta deja que se calculen antes de afirmar su ausencia.
		await new Promise((r) => setTimeout(r, 50));
		flushSync();

		expect(texto()).toContain('Nombre: Persona de prueba');
		expect(texto()).toContain('Objetivo: Hipertrofia');
		expect(texto()).toContain('Días por semana: 3');
		expect(texto()).toContain('Duración: hasta 30 minutos');
		expect(texto()).toContain('Nivel: Principiante');
		expect(texto()).toContain('Equipo: con barra o anclaje');
		expect(texto()).not.toContain('barra o un anclaje');
		expect(texto()).not.toContain('deja fuera');
	});

	it('cada dato del plan es una sola parada del lector con la frase de hoy', async () => {
		estadoMock.perfil = perfilBase();
		instancia = mount(PaginaPerfil, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(texto()).toContain('Zonas con dolor: ninguna');
		});
		await new Promise((r) => setTimeout(r, 50));
		flushSync();

		expect(nodosDelLector(document.body)).toEqual([
			'Perfil',
			'Tu plan',
			'Nombre: Persona de prueba',
			'Objetivo: Hipertrofia',
			'Días por semana: 3',
			'Duración: hasta 30 minutos',
			'Nivel: Principiante',
			'Equipo: con barra o anclaje',
			'Zonas con dolor: ninguna',
			'Índice de masa corporal',
			M.perfil.resumen.imcFaltaAltura,
		]);
		const plan = [...document.body.querySelectorAll('section')].find((s) =>
			s.querySelector('h2')?.textContent === M.perfil.resumen.tuPlan
		);
		expect(plan?.querySelectorAll('svg[aria-hidden="true"]')).toHaveLength(7);
	});

	it('con peso y altura muestra el valor del IMC', async () => {
		estadoMock.perfil = perfilBase({ peso_kg: 70, altura_cm: 175 });
		instancia = mount(PaginaPerfil, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(texto()).toContain(M.perfil.resumen.imcTitulo);
		});
		expect(texto()).toContain(M.perfil.resumen.imcValor(22.9));
	});

	it('el IMC y la categoría llegan en un solo nodo al lector', async () => {
		estadoMock.perfil = perfilBase({ peso_kg: 70, altura_cm: 175 });
		instancia = mount(PaginaPerfil, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(texto()).toContain('22,9, normal');
		});
		const parrafo = [...document.body.querySelectorAll('p')].find((p) =>
			p.textContent?.includes('22,9')
		);
		expect(parrafo).toBeDefined();
		expect(nodosDelLector(parrafo as HTMLElement)).toEqual(['22,9, normal']);
		expect(texto()).toContain('Es un indicador general y no mide la grasa corporal.');
	});

	it('con dolor que deja ejercicios afuera no vuelve a nombrar las zonas', async () => {
		estadoMock.perfil = perfilBase({ tiene_anclaje: true, zonas_dolor_preexistente: ['muñecas'] });
		instancia = mount(PaginaPerfil, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(texto()).toContain('Tu plan no incluye los ejercicios que involucran esas zonas.');
		});
		expect(texto()).not.toContain('zonas con dolor que marcaste');
	});

	it('dice un movimiento dejado fuera con su variante actual', async () => {
		estadoMock.perfil = perfilBase({
			variantes_actuales: { 'ej-001-push-h-flexion-pared': 'ej-003-push-h-flexion-rodillas' },
			movimientos_fuera: ['ej-001-push-h-flexion-pared'],
		});
		instancia = mount(PaginaPerfil, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(texto()).toContain('Dejaste fuera de tu plan: Flexión de rodillas.');
		});
		expect(nodosDelLector(document.body)).toContain('Dejaste fuera de tu plan: Flexión de rodillas.');
	});

	it('enumera dos movimientos dejados fuera con sus variantes actuales', async () => {
		estadoMock.perfil = perfilBase({
			variantes_actuales: {
				'ej-001-push-h-flexion-pared': 'ej-003-push-h-flexion-rodillas',
				'ej-041-squat-sentadilla-silla': 'ej-041-squat-sentadilla-silla',
			},
			movimientos_fuera: ['ej-001-push-h-flexion-pared', 'ej-041-squat-sentadilla-silla'],
		});
		instancia = mount(PaginaPerfil, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(texto()).toContain('Dejaste fuera de tu plan: Flexión de rodillas y Sentadilla a silla.');
		});
	});

	it('sin peso dice que falta el peso sin nombrar la altura', async () => {
		const sinPeso = { ...perfilBase({ altura_cm: 175 }) };
		delete sinPeso.peso_kg;
		estadoMock.perfil = sinPeso;
		instancia = mount(PaginaPerfil, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(texto()).toContain(M.perfil.resumen.imcFaltaPeso);
		});
		expect(texto().toLowerCase()).not.toContain('altura');
	});

	it('sin altura dice que falta la altura sin nombrar el peso', async () => {
		estadoMock.perfil = perfilBase();
		instancia = mount(PaginaPerfil, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(texto()).toContain(M.perfil.resumen.imcFaltaAltura);
		});
		expect(texto().toLowerCase()).not.toContain('peso');
	});

	it('sin peso ni altura dice que faltan los dos', async () => {
		const sinAmbos = { ...perfilBase() };
		delete sinAmbos.peso_kg;
		estadoMock.perfil = sinAmbos;
		instancia = mount(PaginaPerfil, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(texto()).toContain(M.perfil.resumen.imcFaltaAmbos);
		});
	});

	it('sin anclaje: equipo y frase de fuera del plan', async () => {
		estadoMock.perfil = perfilBase({ tiene_anclaje: false });
		instancia = mount(PaginaPerfil, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(texto()).toContain('Equipo: sin barra ni anclaje');
		});
		await vi.waitFor(() => {
			expect(texto()).toContain(
				'Tu plan no incluye ejercicios de tirar porque requieren una barra o un anclaje.'
			);
		});
	});

	it('la frase de anclaje sigue a la sesión más reciente del historial', async () => {
		estadoMock.perfil = perfilBase({
			nivel_experiencia: 'intermedio',
			dias_semana: 4,
			tiene_anclaje: false,
		});
		estadoMock.historial = [
			sesionBase({ id: 'reciente', fecha: 3000, tipo: 'UPPER' }),
			sesionBase({ id: 'antigua', fecha: 1000, tipo: 'LOWER' }),
		];
		instancia = mount(PaginaPerfil, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(texto()).toContain('Nombre: Persona de prueba');
		});
		expect(texto()).not.toContain(
			'Tu plan no incluye ejercicios de tirar porque requieren una barra o un anclaje.'
		);
	});
});

describe('Perfil: Kin repasa la ficha', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		popularCatalogo(catalogoRaw);
		estadoMock.perfil = perfilBase({ nombre: 'Ana' });
		estadoMock.anunciarPoliteMock.mockClear();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	function kin(): HTMLButtonElement {
		return document.querySelector<HTMLButtonElement>('[aria-label^="Kin: "]')!;
	}

	it('el orden es título, Configuración, Kin y el plan', () => {
		instancia = mount(PaginaPerfil, { target: document.body });
		flushSync();
		const paradas = [...document.body.querySelectorAll('h1, button')];
		expect(paradas[0]?.tagName).toBe('H1');
		expect(paradas[1]?.getAttribute('aria-label')).toBe('Configuración');
		expect(paradas[2]).toBe(kin());
		expect(kin().getAttribute('aria-label')).toContain('Ana');
		expect(document.querySelector('.globo')?.textContent).toContain('Ana');
		expect(document.body.querySelector('h2')?.textContent?.trim()).toBe('Tu plan');
	});

	it('cada toque dice otra frase hasta volver al saludo', () => {
		instancia = mount(PaginaPerfil, { target: document.body });
		flushSync();
		const frases = [
			'Hmmm… Elegiste ganar masa muscular, Ana. Yo ya estoy practicando la pose para la selfie frente al espejo.',
			'Conque 3 días por semana, Ana. ¡Bueno, espero verte por aquí con frecuencia, entonces!',
			'Uy, hasta 30 minutos por sesión. A mí se me pasan volando.',
			'Tienes dónde colgarte, así que también te pongo ejercicios de tirar.',
			'¿Cambió algo, Ana? Corrígelo en Configuración y lo uso desde la próxima sesión.',
		];
		const saludo = kin().getAttribute('aria-label')!;
		expect(saludo).toContain('Ana');
		for (const [i, frase] of frases.entries()) {
			kin().click();
			flushSync();
			expect(kin().getAttribute('aria-label'), `toque ${i + 1}`).toBe(`Kin: ${frase}`);
			expect(estadoMock.anunciarPoliteMock).toHaveBeenLastCalledWith(`${frase}${i === 0 ? ' Kin se queda pensando.' : ''}`);
		}
		kin().click();
		flushSync();
		expect(kin().getAttribute('aria-label')).toBe(saludo);
	});

	it('sin perfil no hay escenario de Kin', () => {
		estadoMock.perfil = null;
		instancia = mount(PaginaPerfil, { target: document.body });
		flushSync();
		expect(document.querySelector('[aria-label^="Kin: "]')).toBeNull();
	});
});

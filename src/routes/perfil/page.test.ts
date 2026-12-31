// @vitest-environment jsdom
//
// Perfil: siete filas que se tocan para cambiar cada dato, más las frases
// de fuera del plan y el índice de masa corporal.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { mount, unmount, flushSync } from 'svelte';
import PaginaPerfil from './+page.svelte';
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { popularCatalogo } from '$lib/catalogo/cargar';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import type { Perfil, EstadoEjercicio, SesionCompletada } from '$lib/motor/schema';
import { sesionBase } from '$lib/../../tests/fixtures/sesion-base';
import { M } from '$lib/mensajes/ui';

// jsdom no trae ResizeObserver; stub inerte por si un hijo lo usa.
class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

const anioActual = new Date().getFullYear();

const estadoMock = vi.hoisted(() => ({
	perfil: null as Perfil | null,
	historial: [] as SesionCompletada[],
	bloqueados: [] as EstadoEjercicio[],
	gotoMock: vi.fn(),
	sonarMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
	anunciarAssertiveMock: vi.fn(),
	alRecibirPerfil: null as null | ((p: Perfil | null) => void),
	actualizarPerfilMock: vi.fn(),
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estadoMock.gotoMock(...args)
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta
}));

vi.mock('$lib/db/consultas', () => ({
	suscribirPerfil: (alRecibir: (p: Perfil | null) => void) => {
		estadoMock.alRecibirPerfil = alRecibir;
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
	},
	suscribirBloqueados: (alRecibir: (bloqueados: EstadoEjercicio[]) => void) => {
		alRecibir([...estadoMock.bloqueados]);
		return () => {};
	}
}));

vi.mock('$lib/db/perfil', () => ({
	actualizarPerfil: async (parche: Partial<Perfil>) => {
		estadoMock.actualizarPerfilMock(parche);
		if (estadoMock.perfil !== null) {
			Object.assign(estadoMock.perfil, parche);
			estadoMock.alRecibirPerfil?.({ ...estadoMock.perfil });
		}
		return 1;
	}
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => estadoMock.sonarMock(...args),
	precargar: vi.fn()
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarAssertive: (...args: unknown[]) => estadoMock.anunciarAssertiveMock(...args),
	anunciarPolite: (...args: unknown[]) => estadoMock.anunciarPoliteMock(...args)
}));

function filas(): HTMLButtonElement[] {
	return [...document.body.querySelectorAll<HTMLButtonElement>('.grupo-filas > button.fila-configuracion')];
}

function bloqueado(id: string): EstadoEjercicio {
	return {
		ejercicio_id: id,
		series_objetivo: 3,
		reps_objetivo: 8,
		bloqueado: true,
		razon_bloqueo: 'Dolor en muñecas',
		fecha_bloqueo: 1,
		fecha_revision: null,
		fecha_ultimo_uso: null,
	} as EstadoEjercicio;
}

describe('Perfil - filas de los datos de la persona', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		popularCatalogo(catalogoRaw);
		estadoMock.historial = [];
		estadoMock.bloqueados = [];
		estadoMock.gotoMock.mockReset();
		estadoMock.actualizarPerfilMock.mockReset();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	function texto(): string {
		return document.body.textContent ?? '';
	}

	it('siete filas en orden con su nombre accesible, su valor y su destino', async () => {
		estadoMock.perfil = perfilBase({
			nombre: 'Miguel',
			anio_nacimiento: anioActual - 24,
			objetivo: 'fuerza',
			nivel_experiencia: 'intermedio',
			tiene_anclaje: false,
		});
		instancia = mount(PaginaPerfil, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(filas()).toHaveLength(7);
		});
		await new Promise((r) => setTimeout(r, 50));
		flushSync();

		expect(document.activeElement).toBe(document.querySelector('h1'));
		expect(filas().map((f) => f.getAttribute('aria-label'))).toEqual([
			'Datos personales: Miguel, 24 años',
			'Evaluación: nivel intermedio',
			'Objetivo: Fuerza',
			'Días por semana: 3',
			'Duración: hasta 30 minutos',
			'Equipo: sin barra ni anclaje',
			'Dolor: Ninguna zona marcada',
		]);
		const detalles = filas().map((f) => [...f.querySelectorAll('span.block')].map((s) => s.textContent?.trim()));
		expect(detalles).toEqual([
			['Datos personales', 'Miguel, 24 años'],
			['Evaluación'],
			['Objetivo'],
			['Días por semana'],
			['Duración'],
			['Equipo', 'Sin barra ni anclaje'],
			['Dolor', 'Ninguna zona marcada'],
		]);
		const valores = filas().map((f) => f.querySelector('span.text-right')?.textContent?.trim());
		expect(valores[1]).toBe('Nivel intermedio');
		expect(valores[2]).toBe('Fuerza');
		expect(valores[3]).toBe('3');
		expect(valores[4]).toBe('Hasta 30 minutos');
		const destinos = ['/config/datos', '/config/evaluacion', '/config/objetivo'];
		for (const [i, destino] of destinos.entries()) {
			estadoMock.gotoMock.mockClear();
			filas()[i].click();
			expect(estadoMock.gotoMock).toHaveBeenCalledWith(destino);
		}
		for (const i of [5, 6]) {
			estadoMock.gotoMock.mockClear();
			filas()[i].click();
			expect(estadoMock.gotoMock).toHaveBeenCalledWith(i === 5 ? '/config/equipamiento' : '/config/dolor');
		}
	});

	it('cada fila lleva su dibujo antes del texto y es una sola parada', () => {
		estadoMock.perfil = perfilBase();
		instancia = mount(PaginaPerfil, { target: document.body });
		flushSync();

		const iconos = ['CirculoUsuario', 'GraficoBarras', 'Bandera', 'Calendario', 'Cronometro', 'BarraDominadas', 'Botiquin'];
		expect(filas()).toHaveLength(7);
		for (const fila of filas()) {
			const icono = fila.querySelector('svg');
			const textoFila = fila.querySelector('span.block');
			expect(icono?.getAttribute('aria-hidden')).toBe('true');
			expect(textoFila, 'la fila conserva su texto').not.toBeNull();
			expect(icono!.compareDocumentPosition(textoFila as Node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
			expect(fila.getAttribute('aria-label')).toContain(':');
		}
		expect(filas().map((f) => f.querySelectorAll('svg').length)).toEqual(iconos.map(() => 2));
	});

	it('sin peso ni barra muestra la tarjeta Fuera de tu plan y el IMC sin valor', async () => {
		const sinPeso = { ...perfilBase({ tiene_anclaje: false }) };
		delete sinPeso.peso_kg;
		estadoMock.perfil = sinPeso;
		instancia = mount(PaginaPerfil, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(texto()).toContain(M.onboarding.resumen.fraseFueraPorAnclaje);
		});
		const tarjeta = [...document.body.querySelectorAll('section')].find((s) =>
			s.querySelector('h2')?.textContent === 'Fuera de tu plan'
		);
		// El texto se ve y se lee del mismo sitio: sin copia para el lector.
		expect(tarjeta!.querySelector('[aria-hidden], .sr-only')).toBeNull();
		expect(texto()).toContain(M.perfil.resumen.imcFaltaAmbos);
	});

	it('con peso y altura muestra el valor del IMC en un solo nodo', async () => {
		estadoMock.perfil = perfilBase({ peso_kg: 70, altura_cm: 175 });
		instancia = mount(PaginaPerfil, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(texto()).toContain('22,9, normal');
		});
		const parrafo = [...document.body.querySelectorAll('p')].find((p) => p.textContent?.includes('22,9'));
		expect(parrafo?.textContent?.trim()).toBe('22,9, normal');
		expect(texto()).toContain('Es un indicador general y no mide la grasa corporal.');
	});

	it('con zonas y un ejercicio en pausa la fila Dolor dice las dos cosas', () => {
		estadoMock.perfil = perfilBase({ zonas_dolor_preexistente: ['muñecas', 'hombros'] });
		estadoMock.bloqueados = [bloqueado('ej-001')];
		instancia = mount(PaginaPerfil, { target: document.body });
		flushSync();

		const dolor = filas()[6];
		expect(dolor.getAttribute('aria-label')).toBe('Dolor: muñecas, hombros. 1 ejercicio en pausa');
		expect([...dolor.querySelectorAll('span.block')].map((s) => s.textContent?.trim())).toEqual([
			'Dolor', 'Muñecas, hombros. 1 ejercicio en pausa'
		]);
	});

	it('sin zonas y con dos ejercicios en pausa el detalle empieza en mayúscula y el plural es correcto', () => {
		estadoMock.perfil = perfilBase();
		estadoMock.bloqueados = [bloqueado('ej-001'), bloqueado('ej-002')];
		instancia = mount(PaginaPerfil, { target: document.body });
		flushSync();

		const dolor = filas()[6];
		expect(dolor.getAttribute('aria-label')).toBe('Dolor: Ninguna zona marcada. 2 ejercicios en pausa');
		expect([...dolor.querySelectorAll('span.block')].map((s) => s.textContent?.trim())).toEqual([
			'Dolor', 'Ninguna zona marcada. 2 ejercicios en pausa'
		]);
	});

	it('dice un movimiento dejado fuera con su variante actual en la tarjeta Fuera de tu plan', async () => {
		estadoMock.perfil = perfilBase({
			variantes_actuales: { 'ej-001-push-h-flexion-pared': 'ej-003-push-h-flexion-rodillas' },
			movimientos_fuera: ['ej-001-push-h-flexion-pared'],
		});
		instancia = mount(PaginaPerfil, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(texto()).toContain('Dejaste fuera de tu plan: Flexión de rodillas.');
		});
		const tarjeta = [...document.body.querySelectorAll('section')].find((s) =>
			s.querySelector('h2')?.textContent === 'Fuera de tu plan'
		);
		expect(tarjeta?.textContent).toContain('Dejaste fuera de tu plan: Flexión de rodillas.');
	});

	it('con dolor que deja ejercicios afuera no vuelve a nombrar las zonas', async () => {
		estadoMock.perfil = perfilBase({ tiene_anclaje: true, zonas_dolor_preexistente: ['muñecas'] });
		instancia = mount(PaginaPerfil, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(texto()).toContain('Tu plan no incluye los ejercicios que involucran tus zonas con dolor.');
		});
		expect(texto()).not.toContain('zonas con dolor que marcaste');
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
			expect(texto()).toContain('Días por semana');
		});
		expect(texto()).not.toContain(
			'Tu plan no incluye ejercicios de tirar porque requieren una barra o un anclaje.'
		);
	});
});

describe('Perfil: Kin repasa la ficha', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		vi.useFakeTimers({ toFake: ['performance'] });
		document.body.innerHTML = '';
		popularCatalogo(catalogoRaw);
		estadoMock.perfil = perfilBase({ nombre: 'Ana' });
		estadoMock.bloqueados = [];
		estadoMock.anunciarPoliteMock.mockClear();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		vi.useRealTimers();
	});

	function kin(): HTMLButtonElement {
		return document.querySelector<HTMLButtonElement>('[aria-label^="Kin: "]')!;
	}

	it('el orden es título, Configuración, Kin y las siete filas', () => {
		instancia = mount(PaginaPerfil, { target: document.body });
		flushSync();
		const paradas = [...document.body.querySelectorAll('h1, button')];
		expect(paradas[0]?.tagName).toBe('H1');
		expect(paradas[1]?.getAttribute('aria-label')).toBeNull();
		expect(paradas[1]?.textContent?.trim()).toBe('Configuración');
		expect(paradas[2]).toBe(kin());
		expect(kin().getAttribute('aria-label')).toContain('Ana');
		expect(document.querySelector('.globo')?.textContent).toContain('Ana');
		expect(filas()).toHaveLength(7);
	});

	it('cada toque dice otra frase hasta volver al saludo', () => {
		instancia = mount(PaginaPerfil, { target: document.body });
		flushSync();
		const frases = [
			'Hmmm… Elegiste ganar masa muscular, Ana. Yo ya estoy practicando la pose para la selfie frente al espejo.',
			'Conque 3 días por semana, Ana. ¡Bueno, espero verte por aquí con frecuencia, entonces!',
			'Uy, hasta 30 minutos por sesión. A mí se me pasan volando.',
			'Tienes dónde colgarte, así que también te pongo ejercicios de tirar.',
			'¿Cambió algo, Ana? Corrígelo aquí mismo y lo uso desde la próxima sesión.',
		];
		const saludo = kin().getAttribute('aria-label')!;
		expect(saludo).toContain('Ana');
		for (const [i, frase] of frases.entries()) {
			kin().click();
			flushSync();
			expect(kin().getAttribute('aria-label'), `toque ${i + 1}`).toBe(`Kin: ${frase}`);
			expect(estadoMock.anunciarPoliteMock).toHaveBeenLastCalledWith(`${frase}${i === 0 ? ' Kin piensa con la mano en el mentón.' : ''}`);
			vi.advanceTimersByTime(500);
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

// @vitest-environment jsdom
//
// Estado de carga y error de lectura compartido por las pantallas: una sola
// pieza decide cómo se ve y se dice que los datos del teléfono no se pudieron
// leer. Recorre las rutas del alcance con una tabla de lecturas que fallan.

import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync, type Component } from 'svelte';
import EstadoLectura from './EstadoLectura.svelte';
import PaginaInicio from '../../routes/+page.svelte';
import PaginaPerfil from '../../routes/perfil/+page.svelte';
import PaginaProgreso from '../../routes/progreso/+page.svelte';
import PaginaSesion from '../../routes/progreso/[id]/+page.svelte';
import PaginaBiblioteca from '../../routes/biblioteca/+page.svelte';
import PaginaEjercicio from '../../routes/biblioteca/[id]/+page.svelte';
import PaginaMovimiento from '../../routes/biblioteca/movimiento/[patron]/+page.svelte';
import PaginaConfig from '../../routes/config/+page.svelte';
import PaginaDatos from '../../routes/config/datos/+page.svelte';
import PaginaDolor from '../../routes/config/dolor/+page.svelte';
import PaginaObjetivo from '../../routes/config/objetivo/+page.svelte';
import PaginaEquipamiento from '../../routes/config/equipamiento/+page.svelte';
import PaginaPlan from '../../routes/config/plan/+page.svelte';
import PaginaEvaluacion from '../../routes/config/evaluacion/+page.svelte';
import PaginaPrueba from '../../routes/config/evaluacion/[prueba]/+page.svelte';
import { db } from '$lib/db/db';
import { mensajePara } from '$lib/errores/mensajes';
import { M } from '$lib/mensajes/ui';
import { popularCatalogo } from '$lib/catalogo/cargar';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { estadoBase } from '$lib/../../tests/fixtures/estado-base';
import { sesionDelHistorial } from '$lib/../../tests/fixtures/sesion-del-historial';

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

const estado = vi.hoisted(() => ({
	fallos: new Set<string>(),
	diferir: false,
	id: 'ej-001-push-h-flexion-pared',
	patron: 'PUSH_H',
	datos: {
		perfil: null as unknown,
		estados: [] as unknown[],
		historial: [] as unknown[],
		dolor: [] as unknown[],
		bloqueos: [] as unknown[],
		sesion: null as unknown,
		sesionEnCurso: null as unknown,
	},
	gotoMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
	anunciarAssertiveMock: vi.fn(),
	anunciarErrorMock: vi.fn(),
	sonarMock: vi.fn(),
	avisarMock: vi.fn(),
	escribirMock: vi.fn(),
}));

function respuesta(clave: string, valor: () => unknown): Promise<unknown> {
	if (estado.diferir) return new Promise(() => {});
	// Observar una tabla real permite que un cambio en Dexie vuelva a
	// disparar liveQuery y simule un fallo después de una lectura buena.
	return db.estado_ejercicios.count().then(() => {
		if (estado.fallos.has(clave)) {
			return Promise.reject(Object.assign(new Error('fallo de lectura'), { code: 'ERR-DB-READ' }));
		}
		return valor();
	});
}

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estado.gotoMock(...args),
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string, params?: Record<string, string>) =>
		params
			? ruta.replace('[id]', params.id ?? '').replace('[patron]', params.patron ?? '')
			: ruta,
	base: '',
}));

vi.mock('$app/state', () => ({
	page: {
		get params() {
			return { id: estado.id, patron: estado.patron };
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

vi.mock('$lib/errores/anunciar', () => ({
	anunciarError: (...args: unknown[]) => estado.anunciarErrorMock(...args),
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => estado.sonarMock(...args),
	precargar: () => {},
	sonidosActivados: () => true,
	establecerSonidos: () => {},
	volumenEfectos: () => 1,
	establecerVolumenEfectos: () => {},
	temaSonidos: () => 'efectos',
	establecerTemaSonidos: () => {},
}));

vi.mock('$lib/db/perfil', () => ({
	obtenerPerfil: () => respuesta('perfil', () => estado.datos.perfil),
	actualizarPerfil: (...args: unknown[]) => {
		estado.escribirMock(...args);
		return Promise.resolve(1);
	},
}));

vi.mock('$lib/db/estado', () => ({
	PREFIJO_RAZON_DOLOR: 'Dolor en ',
	obtenerEstadosTodos: () => respuesta('estados', () => estado.datos.estados),
	obtenerEstadosBloqueados: () => respuesta('bloqueados', () => estado.datos.bloqueos),
	marcarResuelto: () => Promise.resolve(),
	reprogramarRevision: () => Promise.resolve(),
	cambiarVarianteActual: () => Promise.resolve(),
}));

vi.mock('$lib/db/sesiones', () => ({
	obtenerHistorial: () => respuesta('historial', () => estado.datos.historial),
	obtenerSesionPorId: () => respuesta('sesion', () => estado.datos.sesion),
}));

vi.mock('$lib/db/dolor', () => ({
	obtenerHistorialDolor: () => respuesta('dolor', () => estado.datos.dolor),
}));

vi.mock('$lib/db/sesion-en-curso', () => ({
	obtenerSesionEnCurso: () => respuesta('sesionEnCurso', () => estado.datos.sesionEnCurso),
}));

type Pantalla = {
	ruta: string;
	componente: Component;
	cargando?: string;
	lecturas: string[];
	id?: string;
};

const PANTALLAS: Pantalla[] = [
	{
		ruta: '/',
		componente: PaginaInicio,
		cargando: M.inicio.cargando,
		lecturas: ['perfil', 'estados', 'historial', 'sesionEnCurso'],
	},
	{
		ruta: '/perfil',
		componente: PaginaPerfil,
		cargando: M.perfil.cargando,
		lecturas: ['perfil', 'estados', 'historial'],
	},
	{
		ruta: '/progreso',
		componente: PaginaProgreso,
		cargando: M.progreso.cargando,
		lecturas: ['perfil', 'historial', 'dolor'],
	},
	{
		ruta: '/progreso/[id]',
		componente: PaginaSesion,
		cargando: M.progreso.cargando,
		lecturas: ['sesion'],
	},
	{
		ruta: '/biblioteca',
		componente: PaginaBiblioteca,
		lecturas: ['perfil', 'bloqueados'],
	},
	{
		ruta: '/biblioteca/[id]',
		componente: PaginaEjercicio,
		lecturas: ['perfil', 'bloqueados'],
	},
	{
		ruta: '/biblioteca/movimiento/[patron]',
		componente: PaginaMovimiento,
		lecturas: ['perfil', 'bloqueados'],
	},
	{
		ruta: '/config',
		componente: PaginaConfig,
		cargando: M.configuracion.indice.cargando,
		lecturas: ['perfil', 'bloqueados'],
	},
	{
		ruta: '/config/datos',
		componente: PaginaDatos,
		cargando: M.configuracion.datos.cargando,
		lecturas: ['perfil'],
	},
	{
		ruta: '/config/dolor',
		componente: PaginaDolor,
		cargando: M.configuracion.dolor.cargando,
		lecturas: ['perfil', 'bloqueados'],
	},
	{
		ruta: '/config/objetivo',
		componente: PaginaObjetivo,
		cargando: M.configuracion.objetivo.cargando,
		lecturas: ['perfil'],
	},
	{
		ruta: '/config/equipamiento',
		componente: PaginaEquipamiento,
		cargando: M.configuracion.equipamiento.cargando,
		lecturas: ['perfil'],
	},
	{
		ruta: '/config/plan',
		componente: PaginaPlan,
		cargando: M.configuracion.indice.cargando,
		lecturas: ['perfil', 'estados', 'historial'],
	},
	{
		ruta: '/config/evaluacion',
		componente: PaginaEvaluacion,
		cargando: M.configuracion.indice.cargando,
		lecturas: ['perfil'],
	},
	{
		ruta: '/config/evaluacion/[prueba]',
		componente: PaginaPrueba,
		cargando: M.configuracion.indice.cargando,
		lecturas: ['perfil'],
	},
];

const MENSAJE_ERROR = mensajePara('ERR-DB-READ');

function texto(): string {
	return document.body.textContent ?? '';
}

function parrafosConError(): number {
	return [...document.body.querySelectorAll('p')].filter((p) => p.textContent === MENSAJE_ERROR).length;
}

function anunciosDeError(): number {
	return estado.anunciarAssertiveMock.mock.calls.filter(([m]) => m === MENSAJE_ERROR).length;
}

function sonidosDeError(): number {
	return estado.sonarMock.mock.calls.filter(([e]) => e === 'error').length;
}

async function asentar(): Promise<void> {
	for (let i = 0; i < 4; i += 1) await new Promise((r) => setTimeout(r, 0));
	flushSync();
}

describe('EstadoLectura', () => {
	beforeEach(() => {
		document.body.innerHTML = '';
		estado.anunciarAssertiveMock.mockReset();
		estado.sonarMock.mockReset();
		estado.gotoMock.mockReset();
	});

	it('con error lo muestra en un párrafo y lo dice una sola vez con sonido de error', () => {
		mount(EstadoLectura, { target: document.body, props: { error: MENSAJE_ERROR, cargando: 'Cargando…' } });
		flushSync();

		expect([...document.body.querySelectorAll('p')].map((p) => p.textContent)).toEqual([MENSAJE_ERROR]);
		expect(estado.anunciarAssertiveMock.mock.calls).toEqual([[MENSAJE_ERROR]]);
		expect(estado.sonarMock.mock.calls).toEqual([['error']]);
	});

	it('sin error muestra el texto de carga sin anunciar ni sonar', () => {
		mount(EstadoLectura, { target: document.body, props: { error: null, cargando: 'Cargando…' } });
		flushSync();

		expect([...document.body.querySelectorAll('p')].map((p) => p.textContent)).toEqual(['Cargando…']);
		expect(estado.anunciarAssertiveMock).not.toHaveBeenCalled();
		expect(estado.sonarMock).not.toHaveBeenCalled();
	});
});

describe('fallo de lectura en cada pantalla', () => {
	let instancia: ReturnType<typeof mount> | null = null;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		popularCatalogo(catalogoRaw);
		estado.fallos = new Set<string>();
		estado.diferir = false;
		estado.id = 'ej-001-push-h-flexion-pared';
		estado.datos.perfil = perfilBase({
			variantes_actuales: { 'ej-001-push-h-flexion-pared': 'ej-002-push-h-flexion-inclinada' },
		});
		estado.datos.estados = [];
		estado.datos.historial = [sesionDelHistorial()];
		estado.datos.dolor = [];
		estado.datos.bloqueos = [];
		estado.datos.sesion = sesionDelHistorial();
		estado.datos.sesionEnCurso = null;
		estado.anunciarPoliteMock.mockReset();
		estado.anunciarAssertiveMock.mockReset();
		estado.anunciarErrorMock.mockReset();
		estado.sonarMock.mockReset();
		estado.avisarMock.mockReset();
		estado.escribirMock.mockReset();
		Element.prototype.scrollIntoView = () => {};
	});

	afterEach(async () => {
		if (instancia) unmount(instancia);
		instancia = null;
		document.body.innerHTML = '';
		await Promise.all(db.tables.map((t) => t.clear()));
	});

	for (const pantalla of PANTALLAS) {
		for (const lectura of pantalla.lecturas) {
			it(`${pantalla.ruta}: fallo al leer ${lectura} muestra el error, no el texto de carga, y lo dice una vez`, async () => {
				estado.id = pantalla.id ?? 'ej-001-push-h-flexion-pared';
				estado.fallos.add(lectura);
				instancia = mount(pantalla.componente, { target: document.body });
				flushSync();
				await vi.waitFor(() => {
					expect(texto()).toContain(MENSAJE_ERROR);
				});
				await asentar();

				expect(parrafosConError()).toBe(1);
				if (pantalla.cargando !== undefined) expect(texto()).not.toContain(pantalla.cargando);
				expect(anunciosDeError()).toBe(1);
				expect(sonidosDeError()).toBe(1);
				expect(estado.anunciarErrorMock).not.toHaveBeenCalled();
				expect(document.activeElement).toBe(document.body.querySelector('h1'));
			});
		}
	}

	it('con tres lecturas fallidas a la vez Inicio y Perfil dicen el error una sola vez', async () => {
		for (const pantalla of [PANTALLAS[0], PANTALLAS[1]]) {
			document.body.innerHTML = '';
			estado.anunciarAssertiveMock.mockReset();
			estado.sonarMock.mockReset();
			estado.fallos = new Set(['perfil', 'estados', 'historial']);
			instancia = mount(pantalla.componente, { target: document.body });
			flushSync();
			await vi.waitFor(() => {
				expect(texto()).toContain(MENSAJE_ERROR);
			});
			await asentar();

			expect(parrafosConError()).toBe(1);
			expect(anunciosDeError()).toBe(1);
			expect(sonidosDeError()).toBe(1);
			unmount(instancia);
			instancia = null;
		}
	});

	it('mientras lee muestra el texto de carga sin anunciar ni sonar error', async () => {
		estado.diferir = true;
		for (const pantalla of [PANTALLAS[0], PANTALLAS[1]]) {
			document.body.innerHTML = '';
			instancia = mount(pantalla.componente, { target: document.body });
			flushSync();
			await asentar();

			expect(texto()).toContain(pantalla.cargando);
			expect(texto()).not.toContain(MENSAJE_ERROR);
			expect(estado.anunciarAssertiveMock).not.toHaveBeenCalled();
			expect(estado.sonarMock).not.toHaveBeenCalled();
			unmount(instancia);
			instancia = null;
		}
	});

	it('cuando lee bien no muestra ni dice error', async () => {
		for (const pantalla of [PANTALLAS[0], PANTALLAS[1], PANTALLAS[2], PANTALLAS[4]]) {
			document.body.innerHTML = '';
			instancia = mount(pantalla.componente, { target: document.body });
			flushSync();
			await vi.waitFor(() => {
				expect(document.body.querySelector('h1')).not.toBeNull();
			});
			await asentar();

			expect(texto()).not.toContain(MENSAJE_ERROR);
			expect(estado.anunciarAssertiveMock).not.toHaveBeenCalled();
			expect(estado.sonarMock).not.toHaveBeenCalled();
			unmount(instancia);
			instancia = null;
		}
	});

	it('Ejercicios sin perfil por un fallo muestra el error en lugar del catálogo', async () => {
		estado.fallos.add('perfil');
		instancia = mount(PaginaBiblioteca, { target: document.body });
		flushSync();
		await vi.waitFor(() => {
			expect(texto()).toContain(MENSAJE_ERROR);
		});
		await asentar();

		expect(parrafosConError()).toBe(1);
		expect(document.body.querySelector('button[id^="ej-"]')).toBeNull();
		expect(texto()).not.toContain(M.biblioteca.tituloCadena);
		expect(anunciosDeError()).toBe(1);
	});

	it('detalle de ejercicio con un fallo no ofrece botones que cambien el plan y muestra solo el nivel en la cadena', async () => {
		estado.datos.bloqueos = [
			estadoBase({
				ejercicio_id: 'ej-001-push-h-flexion-pared',
				bloqueado: true,
				razon_bloqueo: 'Dolor en hombros',
			}),
		];
		estado.fallos.add('bloqueados');
		instancia = mount(PaginaEjercicio, { target: document.body });
		flushSync();
		await vi.waitFor(() => {
			expect(texto()).toContain(MENSAJE_ERROR);
		});
		await asentar();

		expect(parrafosConError()).toBe(1);
		expect(texto()).toContain('Flexión en pared');
		expect(texto()).toContain(M.biblioteca.tituloCadena);
		const botones = [...document.body.querySelectorAll('button')].map((b) => b.textContent ?? '');
		expect(botones.some((t) => t.includes(M.biblioteca.botonReactivar))).toBe(false);
		expect(botones.some((t) => t.includes(M.biblioteca.botonBajar('Flexión inclinada')))).toBe(false);
		expect(texto()).not.toContain(M.biblioteca.bloqueadoPorDolor(null));
		expect(texto()).toContain(M.biblioteca.nivelDeEjercicio('principiante', false));
		expect(anunciosDeError()).toBe(1);
	});

	it('detalle de ejercicio con un fallo deja el espacio de la frase que reemplaza sobre el aviso', async () => {
		estado.fallos.add('perfil');
		instancia = mount(PaginaEjercicio, { target: document.body });
		flushSync();
		await vi.waitFor(() => {
			expect(texto()).toContain(MENSAJE_ERROR);
		});
		await asentar();

		const parrafo = [...document.body.querySelectorAll('p')].find((p) => p.textContent === MENSAJE_ERROR);
		expect(parrafo?.parentElement?.classList.contains('mt-4')).toBe(true);
	});

	it('detalle bloqueado: si falla solo el perfil no ofrece reactivar', async () => {
		estado.datos.bloqueos = [
			estadoBase({
				ejercicio_id: 'ej-001-push-h-flexion-pared',
				bloqueado: true,
				razon_bloqueo: 'Dolor en hombros',
			}),
		];
		estado.fallos.add('perfil');
		instancia = mount(PaginaEjercicio, { target: document.body });
		flushSync();
		await vi.waitFor(() => {
			expect(texto()).toContain(MENSAJE_ERROR);
		});
		await asentar();

		expect(parrafosConError()).toBe(1);
		const botones = [...document.body.querySelectorAll('button')].map((b) => b.textContent ?? '');
		expect(botones.some((t) => t.includes(M.biblioteca.botonReactivar))).toBe(false);
		expect(texto()).not.toContain(M.biblioteca.tituloReactivar);
		expect(anunciosDeError()).toBe(1);
	});

	it('detalle de la variante actual: con un fallo posterior de los bloqueos no ofrece bajar ni deja abierto el modal', async () => {
		estado.id = 'ej-002-push-h-flexion-inclinada';
		estado.datos.bloqueos = [
			estadoBase({ ejercicio_id: 'ej-002-push-h-flexion-inclinada', bloqueado: false }),
		];
		instancia = mount(PaginaEjercicio, { target: document.body });
		flushSync();
		const etiquetaBajar = M.biblioteca.botonBajar('Flexión en pared');
		await vi.waitFor(() => {
			const botones = [...document.body.querySelectorAll('button')].map((b) => b.textContent ?? '');
			expect(botones.some((t) => t.includes(etiquetaBajar))).toBe(true);
		});
		await asentar();

		const botonBajar = [...document.body.querySelectorAll('button')].find((b) =>
			(b.textContent ?? '').includes(etiquetaBajar),
		) as HTMLButtonElement;
		botonBajar.click();
		flushSync();
		expect(texto()).toContain(M.biblioteca.tituloBajar);

		estado.fallos.add('bloqueados');
		await db.estado_ejercicios.put(estadoBase({ ejercicio_id: 'disparador' }));
		await vi.waitFor(() => {
			expect(texto()).toContain(MENSAJE_ERROR);
		});
		await asentar();

		const botonesDespues = [...document.body.querySelectorAll('button')].map((b) => b.textContent ?? '');
		expect(botonesDespues.some((t) => t.includes(etiquetaBajar))).toBe(false);
		expect(texto()).not.toContain(M.biblioteca.tituloBajar);
		expect(anunciosDeError()).toBe(1);
	});

	it('volver a asignar el mismo mensaje de error no lo dice otra vez', async () => {
		estado.fallos.add('estados');
		instancia = mount(PaginaPerfil, { target: document.body });
		flushSync();
		await vi.waitFor(() => {
			expect(texto()).toContain(MENSAJE_ERROR);
		});
		await asentar();
		expect(anunciosDeError()).toBe(1);
		expect(sonidosDeError()).toBe(1);

		estado.fallos.add('historial');
		await db.estado_ejercicios.put(estadoBase({ ejercicio_id: 'disparador' }));
		await asentar();

		expect(parrafosConError()).toBe(1);
		expect(anunciosDeError()).toBe(1);
		expect(sonidosDeError()).toBe(1);
	});
});

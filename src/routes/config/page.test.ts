// @vitest-environment jsdom
//
// Índice de configuración por categorías: ocho filas en orden con su
// resumen, y la fila de completar registro arriba cuando falta el perfil.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { mount, unmount, flushSync } from 'svelte';
import IndiceConfig from './+page.svelte';
import type { Perfil, EstadoEjercicio } from '$lib/motor/schema';
import { M } from '$lib/mensajes/ui';
import paquete from '../../../package.json' with { type: 'json' };

const css = readFileSync('src/app.css', 'utf-8');

// jsdom no aplica CSS: el peso de la letra se comprueba leyendo la hoja.
function selectoresConNegrita(): string[] {
	return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
		.filter((m) => /font-weight:\s*700/.test(m[2]))
		.map((m) => m[1].replace(/\s+/g, ' ').trim());
}

const estadoMock = vi.hoisted(() => ({
	modo: 'perfil' as 'perfil' | 'sin-perfil',
	gotoMock: vi.fn(),
	zonas: [] as string[],
	bloqueados: [] as EstadoEjercicio[],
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

vi.mock('$lib/db/consultas', () => ({
	suscribirPerfil: (alRecibir: (perfil: Perfil | null) => void) => {
		if (estadoMock.modo === 'sin-perfil') alRecibir(null);
		else alRecibir({ ...estadoMock.perfil, zonas_dolor_preexistente: [...estadoMock.zonas] } as Perfil);
		return () => {};
	},
	suscribirBloqueados: (alRecibir: (bloqueados: EstadoEjercicio[]) => void) => {
		alRecibir([...estadoMock.bloqueados]);
		return () => {};
	}
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: () => {}
}));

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

function filas(): HTMLElement[] {
	return [...document.querySelectorAll('button.fila-configuracion, a.fila-configuracion')] as HTMLElement[];
}

function filaDolor(): HTMLButtonElement {
	const fila = filas().find((b) =>
		(b.getAttribute('aria-label') ?? '').startsWith(M.configuracion.indice.dolor.titulo)
	);
	expect(fila, 'existe la fila de dolor').not.toBeUndefined();
	return fila as HTMLButtonElement;
}

describe('Indice de configuracion', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		estadoMock.modo = 'perfil';
		estadoMock.zonas = [];
		estadoMock.bloqueados = [];
		estadoMock.gotoMock.mockReset();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('muestra las seis categorías y las tres filas de servicio en orden', () => {
		instancia = mount(IndiceConfig, { target: document.body });
		flushSync();

		const lista = filas().map((b) => (b.getAttribute('aria-label') ?? '').replace(/\s+/g, ' ').trim());
		expect(lista.length).toBe(10);
		expect(lista[0]).toContain(M.configuracion.indice.plan.titulo);
		expect(lista[1]).toContain(M.configuracion.indice.recordatorios.titulo);
		expect(lista[2]).toContain(M.configuracion.indice.sesion.titulo);
		expect(lista[3]).toContain(M.configuracion.indice.dolor.titulo);
		expect(lista[4]).toContain(M.configuracion.indice.sonidoYMusica.titulo);
		expect(lista[5]).toContain(M.configuracion.indice.pantalla.titulo);
		expect(lista[6]).toContain(M.configuracion.indice.tusDatos.titulo);
		expect(lista[7]).toBe('Reportar un problema: Incluye los últimos errores de la app');
		expect(lista[8]).toBe(`Buscar actualizaciones, versión ${paquete.version}, abre el navegador`);
		expect(lista[9]).toBe('Ayuda: Cómo usar la app');
		expect(lista.join(' ')).not.toContain('Acerca de');
	});

	it('las nueve filas llevan su dibujo antes del texto y fuera del árbol accesible', () => {
		instancia = mount(IndiceConfig, { target: document.body });
		flushSync();

		const lista = filas();
		expect(lista.length).toBe(10);
		for (const fila of lista) {
			const svg = fila.querySelector('svg');
			expect(svg, 'cada fila lleva un dibujo').not.toBeNull();
			expect(svg?.getAttribute('aria-hidden')).toBe('true');
			expect(svg?.getAttribute('width')).toBe('1.5em');
			const texto = fila.querySelector('span.block');
			expect(texto, 'la fila conserva su texto').not.toBeNull();
			expect(svg!.compareDocumentPosition(texto as Node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
			expect((fila.getAttribute('aria-label') ?? '').length).toBeGreaterThan(0);
		}
	});

	it('las filas de reporte y ayuda son botones y la de actualizaciones es un enlace con la versión', () => {
		instancia = mount(IndiceConfig, { target: document.body });
		flushSync();

		const botones = filas().filter((f) => f.tagName === 'BUTTON');
		expect(botones.map((b) => b.getAttribute('aria-label'))).toContain(
			'Reportar un problema: Incluye los últimos errores de la app'
		);
		const enlace = filas()[8] as HTMLAnchorElement;
		expect(enlace.tagName).toBe('A');
		expect(enlace.getAttribute('href')).toBe(
			`https://miguel-cinsfran.github.io/tfg-g0792-2026/#${paquete.version}`
		);
		const lineas = [...enlace.querySelectorAll('span.block')].map((s) => s.textContent?.trim());
		expect(lineas).toContain('Buscar actualizaciones');
		expect(lineas).toContain(`Versión ${paquete.version}`);
	});

	it('la fila de reportar abre su pantalla y la de ayuda mantiene su origen', () => {
		instancia = mount(IndiceConfig, { target: document.body });
		flushSync();

		(filas()[7] as HTMLButtonElement).click();
		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/config/reportar');
		estadoMock.gotoMock.mockClear();
		(filas()[9] as HTMLButtonElement).click();
		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/ayuda?de=config');
	});

	it('cada categoria muestra su resumen en la segunda linea', () => {
		instancia = mount(IndiceConfig, { target: document.body });
		flushSync();

		const texto = document.body.textContent ?? '';
		expect(texto).toContain(M.configuracion.indice.categorias.tuPlan);
		expect(texto).toContain(M.configuracion.indice.categorias.recordatorios);
		expect(texto).toContain(M.configuracion.indice.categorias.sesion);
		expect(texto).toContain(M.configuracion.indice.categorias.sonido);
		expect(texto).toContain(M.configuracion.indice.categorias.pantalla);
		expect(texto).toContain(M.configuracion.indice.categorias.tusDatos);
		expect(texto).toContain(M.configuracion.indice.categorias.ayuda);
	});

	it('con muñecas declaradas y un ejercicio en pausa la fila dice las dos cosas', () => {
		estadoMock.zonas = ['muñecas'];
		estadoMock.bloqueados = [bloqueado('ej-001')];
		instancia = mount(IndiceConfig, { target: document.body });
		flushSync();

		const fila = filaDolor();
		expect(fila.getAttribute('aria-label')).toContain('muñecas');
		expect(fila.textContent).toContain('muñecas');
		expect(fila.textContent).toContain('1 ejercicio en pausa');
	});

	it('sin zonas ni bloqueados la fila dice Ninguna zona marcada y sin segunda línea', () => {
		instancia = mount(IndiceConfig, { target: document.body });
		flushSync();

		const fila = filaDolor();
		expect(fila.getAttribute('aria-label')).toContain('Ninguna zona marcada');
		expect(fila.textContent).toContain('Ninguna zona marcada');
		expect(fila.textContent).not.toContain('en pausa');
	});

	it('con dos ejercicios en pausa el plural es correcto', () => {
		estadoMock.bloqueados = [bloqueado('ej-001'), bloqueado('ej-002')];
		instancia = mount(IndiceConfig, { target: document.body });
		flushSync();

		expect(filaDolor().textContent).toContain('2 ejercicios en pausa');
	});

	it('sin perfil la fila de completar registro sigue arriba de la lista', () => {
		estadoMock.modo = 'sin-perfil';
		instancia = mount(IndiceConfig, { target: document.body });
		flushSync();

		const completar = [...document.querySelectorAll('button')].find((b) =>
			(b.textContent ?? '').includes(M.configuracion.indice.completarRegistro)
		);
		expect(completar, 'existe completar registro').not.toBeUndefined();
		const primeraFila = document.querySelector('button.fila-configuracion');
		expect(completar!.compareDocumentPosition(primeraFila as Node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(filas().length).toBe(10);
	});
});

describe('peso de la fila de actualizaciones en alto contraste', () => {
	it('la fila con clase entra en negrita como el botón', () => {
		const reglas = selectoresConNegrita();
		const reglaBoton = reglas.find((s) => s.includes('button'));
		expect(reglaBoton, 'existe la regla de negrita para botones').not.toBeUndefined();
		const reglaFila = reglas.find((s) => s.includes('.fila-configuracion'));
		expect(reglaFila, 'la negrita alcanza a .fila-configuracion').not.toBeUndefined();
		expect(reglaFila).toContain(':root[data-tema="contraste"]');
		expect(reglaFila).not.toMatch(/\ba\b/);
	});

	it('la negrita de la fila solo aparece bajo alto contraste', () => {
		const reglasFila = selectoresConNegrita().filter((s) => s.includes('.fila-configuracion'));
		expect(reglasFila.length).toBeGreaterThan(0);
		for (const regla of reglasFila) {
			expect(regla).toContain(':root[data-tema="contraste"]');
		}
	});
});

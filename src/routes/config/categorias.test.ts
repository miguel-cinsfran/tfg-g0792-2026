// @vitest-environment jsdom
//
// Índice de configuración: ocho filas de ajustes de la app en orden,
// cada una con su nombre y su resumen, y la fila de completar registro
// arriba cuando falta el perfil.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import IndiceConfig from './+page.svelte';
import type { Perfil } from '$lib/motor/schema';
import { M } from '$lib/mensajes/ui';
import paquete from '../../../package.json' with { type: 'json' };

const estadoMock = vi.hoisted(() => ({
	modo: 'perfil' as 'perfil' | 'sin-perfil',
	gotoMock: vi.fn(),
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
		else alRecibir({ ...estadoMock.perfil });
		return () => {};
	},
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: () => {}
}));

function filas(): HTMLElement[] {
	return [...document.querySelectorAll('button.fila-configuracion, a.fila-configuracion')] as HTMLElement[];
}

function nombres(): string[] {
	return filas().map((b) => (b.getAttribute('aria-label') ?? b.textContent ?? '').replace(/\s+/g, ' ').trim());
}

describe('Indice de configuracion por categorias', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		estadoMock.modo = 'perfil';
		estadoMock.gotoMock.mockReset();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('muestra las ocho filas en orden con su resumen', () => {
		instancia = mount(IndiceConfig, { target: document.body });
		flushSync();

		const lista = nombres();
		expect(lista.length).toBe(8);
		expect(lista[0]).toContain(M.configuracion.indice.recordatorios.titulo);
		expect(lista[0]).toContain(M.configuracion.indice.categorias.recordatorios);
		expect(lista[1]).toContain(M.configuracion.indice.sesion.titulo);
		expect(lista[1]).toContain(M.configuracion.indice.categorias.sesion);
		expect(lista[2]).toContain(M.configuracion.indice.sonidoYMusica.titulo);
		expect(lista[2]).toContain(M.configuracion.indice.categorias.sonido);
		expect(lista[2]).toContain('Música, efectos y voces');
		expect(lista[3]).toContain(M.configuracion.indice.pantalla.titulo);
		expect(lista[3]).toContain(M.configuracion.indice.categorias.pantalla);
		expect(lista[4]).toContain(M.configuracion.indice.tusDatos.titulo);
		expect(lista[4]).toContain('Exportar, importar y borrar todo');
		expect(lista[5]).toBe('Reportar un problema: Incluye los últimos errores de la app');
		expect(lista[6]).toBe(`Buscar actualizaciones, versión ${paquete.version}, abre el navegador`);
		expect(lista[7]).toBe('Ayuda: Cómo usar la app');
		expect(lista.join(' ')).not.toContain('Tu plan');
		expect(lista.join(' ')).not.toContain('Dolor');
	});

	it('cada botón abre su categoría y el enlace de actualizaciones lleva la versión', () => {
		instancia = mount(IndiceConfig, { target: document.body });
		flushSync();

		const destinos = ['/config/recordatorios', '/config/sesion', '/config/audio', '/config/pantalla', '/config/tus-datos', '/config/reportar', '/ayuda?de=config'];
		const botones = filas().filter((f) => f.tagName === 'BUTTON') as HTMLButtonElement[];
		expect(botones.length).toBe(7);
		for (const [i, boton] of botones.entries()) {
			estadoMock.gotoMock.mockClear();
			boton.click();
			expect(estadoMock.gotoMock).toHaveBeenCalledWith(destinos[i]);
		}
		const enlace = filas()[6] as HTMLAnchorElement;
		expect(enlace.getAttribute('href')).toBe(`https://miguel-cinsfran.github.io/tfg-g0792-2026/#${paquete.version}`);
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
	});
});

// @vitest-environment jsdom

import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import 'fake-indexeddb/auto';
import CierreSesion from './CierreSesion.svelte';
import EnvolturaCierreTest from './EnvolturaCierreTest.svelte';
import { M } from '$lib/mensajes/ui';
import { esqueleto } from '$lib/figuras/esqueleto';
import { personaje } from '$lib/figuras/personaje';
import { ESTILO_PERSONAJE } from '$lib/figuras/estilo-personaje';
import { KIN_FESTEJO_ID, POSICIONES_KIN, CUADRO_FESTEJO } from '$lib/figuras/poses-kin';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { ejercicioBase } from '../../../tests/fixtures/ejercicio-base';
import { sesionBase } from '../../../tests/fixtures/sesion-base';
import type { SesionCompletada } from '$lib/motor/schema';
import type { EstadoSerie } from '$lib/sesion/recorrido';
import type { SugerenciaProgresion } from '$lib/motor/progresion-sugerida';

const señales = vi.hoisted(() => ({
	avisar: vi.fn(),
	anunciarPolite: vi.fn(),
	sonar: vi.fn(),
	llamadasSonido: [] as { evento: unknown; toma: unknown; ms: number }[],
}));

vi.mock('$app/navigation', () => ({ goto: vi.fn() }));
vi.mock('$app/paths', () => ({ resolve: (ruta: string) => ruta }));
vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...args: unknown[]) => señales.anunciarPolite(...args),
	anunciarAssertive: vi.fn(),
}));
vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => {
		señales.sonar(...args);
		señales.llamadasSonido.push({ evento: args[0], toma: args[1], ms: Date.now() });
	},
}));
vi.mock('$lib/sesion/aviso-de-sesion', () => ({
	avisarSesion: (...args: unknown[]) => señales.avisar(...args),
	limpiarAvisoSesion: vi.fn(),
}));

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

function completada(cancelada = false): SesionCompletada {
	return sesionBase({
		cancelada_por_dolor: cancelada,
		ejercicios: [{
			ejercicio_id: 'ej-uno',
			series_planificadas: 2,
			series_completadas: 2,
			reps_planificadas: 10,
			reps_reales: [10, 10],
			rir_declarado: [2, 2],
			zonas_dolor_reportadas: [],
		}],
	});
}

function montar(
	recorrido: EstadoSerie[][],
	datos = completada(),
	sugerencias: SugerenciaProgresion[] | null = [],
) {
	return mount(CierreSesion, {
		target: document.body,
		props: {
			cerrando: false,
			errorCerrar: null,
			completada: datos,
			rachaCierre: null,
			progresoCierre: null,
			vistaPreviaCierre: null,
			sugerencias,
			objetivo: undefined,
			recorrido,
			sonido: 'sesion-completada',
			onReintentar: () => Promise.resolve(),
		},
	});
}

describe('la celebración al cerrar la sesión', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		establecerCatalogo([ejercicioBase({ id: 'ej-uno', nombre: 'Flexiones' })]);
		señales.avisar.mockReset();
		señales.anunciarPolite.mockReset();
		señales.sonar.mockReset();
		señales.llamadasSonido.length = 0;
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		establecerCatalogo([]);
		localStorage.clear();
		vi.useRealTimers();
		vi.clearAllTimers();
	});

	it('la voz termina al llegar y el acorde suena en ese instante', async () => {
		vi.useFakeTimers();
		vi.setSystemTime(0);
		instancia = montar([['hecha', 'hecha']]);
		flushSync();
		await vi.advanceTimersByTimeAsync(1400);
		flushSync();
		const voz = señales.llamadasSonido.find((c) => c.evento === 'kin-celebra-sesion');
		const acorde = señales.llamadasSonido.find((c) => c.evento === 'sesion-completada');
		expect(voz).toBeDefined();
		expect(voz!.ms).toBe(1400 - (voz!.toma as { duracion: number }).duracion * 1000);
		expect(acorde?.ms).toBe(1400);
	});

	it('sale al completar todas las series', () => {
		instancia = montar([['hecha', 'hecha']]);
		flushSync();
		expect(document.querySelector('[data-celebracion="kin"]')).not.toBeNull();
		expect(document.querySelector('h1')?.textContent?.trim()).toBe(M.sesion.anuncioSesionCompletada);
	});

	it('no sale si la sesión se interrumpió por dolor', () => {
		instancia = montar([['hecha', 'hecha']], completada(true));
		flushSync();
		expect(document.querySelector('[data-celebracion="kin"]')).toBeNull();
		expect(document.querySelector('h1')?.textContent?.trim()).toBe(M.sesion.anuncioSesionCancelada);
	});

	it('no sale si falta la última serie', () => {
		instancia = montar([['hecha', 'falta']]);
		flushSync();
		expect(document.querySelector('[data-celebracion="kin"]')).toBeNull();
	});

	it('con series sin hacer el título dice Sesión terminada y recibe el foco', () => {
		instancia = montar([['hecha', 'falta']]);
		flushSync();
		const titulo = document.querySelector('h1');
		expect(titulo?.textContent?.trim()).toBe(M.sesion.anuncioSesionTerminada);
		expect(document.activeElement).toBe(titulo);
	});

	it('con la capa puesta, el foco sigue en el título y el resumen ya está', () => {
		instancia = montar([['hecha', 'hecha']]);
		flushSync();
		expect(document.activeElement?.tagName).toBe('H1');
		const resumen = document.querySelector('ul li');
		expect(resumen?.textContent?.trim()).toBe('Flexiones');
	});

	it('avisa el festejo después del resumen sin sugerencias en pantalla', () => {
		instancia = montar([['hecha', 'hecha']]);
		flushSync();
		expect(señales.avisar).toHaveBeenCalledWith(M.kin.festeja, { turno: 'espera' });
	});

	it('espera a que lleguen los datos: con sugerencias nulas calla y con la lista vacía avisa una vez', () => {
		instancia = mount(EnvolturaCierreTest, {
			target: document.body,
			props: {
				cerrando: false,
				errorCerrar: null,
				completada: completada(),
				rachaCierre: null,
				progresoCierre: null,
				vistaPreviaCierre: null,
				objetivo: undefined,
				recorrido: [['hecha', 'hecha']] as EstadoSerie[][],
				sonido: 'sesion-completada',
				onReintentar: () => Promise.resolve(),
			},
		});
		flushSync();
		expect(señales.avisar).not.toHaveBeenCalled();

		instancia.cambiarSugerencias([]);
		flushSync();
		expect(señales.avisar).toHaveBeenCalledTimes(1);
		expect(señales.avisar).toHaveBeenCalledWith(M.kin.festeja, { turno: 'espera' });

		instancia.cambiarSugerencias([]);
		flushSync();
		expect(señales.avisar).toHaveBeenCalledTimes(1);
	});

	it('con sugerencias al llegar los datos no avisa, ni al resolverlas después', () => {
		const conSugerencia = [{
			ejercicio: ejercicioBase({ id: 'ej-uno', nombre: 'Flexiones' }),
			sentido: 'subir' as const,
			valor_actual: 10,
			nuevo_valor: 12,
			unidad: 'repeticiones' as const,
		}];
		instancia = mount(EnvolturaCierreTest, {
			target: document.body,
			props: {
				cerrando: false,
				errorCerrar: null,
				completada: completada(),
				rachaCierre: null,
				progresoCierre: null,
				vistaPreviaCierre: null,
				objetivo: undefined,
				recorrido: [['hecha', 'hecha']] as EstadoSerie[][],
				sonido: 'sesion-completada',
				onReintentar: () => Promise.resolve(),
			},
		});
		flushSync();
		instancia.cambiarSugerencias(conSugerencia);
		flushSync();
		expect(señales.avisar).not.toHaveBeenCalled();

		instancia.cambiarSugerencias([]);
		flushSync();
		expect(señales.avisar).not.toHaveBeenCalled();
	});

	it('la sugerencia va antes del resumen, junto a la vista de sus botones', () => {
		instancia = montar([['hecha', 'hecha']], completada(), [{
			ejercicio: ejercicioBase({ id: 'ej-uno', nombre: 'Flexiones' }),
			sentido: 'bajar',
			valor_actual: 10,
			nuevo_valor: 8,
			unidad: 'repeticiones',
		}]);
		flushSync();
		const titulos = [...document.body.querySelectorAll('h1, h2')].map((t) => t.textContent?.trim());
		expect(titulos.slice(0, 3)).toEqual([
			M.sesion.anuncioSesionCompletada,
			M.sesion.sugerenciaRepsBajarTitulo,
			M.sesion.ejerciciosHechosTitulo,
		]);
	});

	it('el cuadro del cierre contiene la cabeza entera, las manos y las zapatillas', () => {
		const figura = POSICIONES_KIN[KIN_FESTEJO_ID]!;
		const z = esqueleto(figura, 1);
		const centro = personaje(z, figura).centro;
		const radio = ESTILO_PERSONAJE.radioCabeza;
		const arriba = Math.min(
			...z.brazos.map((b) => b[2]![1] - ESTILO_PERSONAJE.miembro.mano),
			centro[1] - radio,
		) - 1;
		const abajo = Math.max(
			...z.piernas.map((p) => p[3]![1] + ESTILO_PERSONAJE.miembro.zapatilla[1]),
			centro[1] + radio,
		) + 1;
		const [x, y, ancho, alto] = CUADRO_FESTEJO.split(' ').map(Number);

		expect(y).toBeCloseTo(arriba, 1);
		expect(y + alto).toBeCloseTo(abajo, 1);
		expect(ancho).toBe(alto);
		expect(x + ancho / 2).toBeCloseTo(50, 1);

		instancia = montar([['hecha', 'hecha']]);
		flushSync();
		const svg = document.querySelector('[data-kin-cierre="festejo"] svg')!;
		expect(svg.getAttribute('viewBox')).toBe(CUADRO_FESTEJO);
		expect(svg.getAttribute('height')).toBe('9rem');
	});

	it('sin animaciones no hay capa, pero la figura del cierre sigue', () => {
		localStorage.setItem('animaciones', 'desactivadas');
		instancia = montar([['hecha', 'hecha']]);
		flushSync();
		expect(document.querySelector('[data-celebracion="kin"]')).toBeNull();
		const figura = document.querySelector('[data-kin-cierre="festejo"]');
		expect(figura?.getAttribute('role')).toBe('img');
		expect(figura?.getAttribute('aria-label')).toBe('Kin, con los brazos en alto');
	});

	it('sin Kin no hay festejo ni anuncio y el sonido de cierre sale al instante', async () => {
		vi.useFakeTimers();
		vi.setSystemTime(0);
		localStorage.setItem('mostrar-kin', '0');
		instancia = montar([['hecha', 'hecha']]);
		flushSync();
		await vi.advanceTimersByTimeAsync(0);
		flushSync();

		expect(document.querySelector('[data-kin-cierre="festejo"]')).toBeNull();
		expect(document.querySelector('[data-celebracion="kin"]')).toBeNull();
		expect(document.querySelector('.tarima')).not.toBeNull();
		expect(document.querySelectorAll('[data-baldosa="hecha"]').length).toBeGreaterThan(0);
		expect(document.querySelector('h1')?.textContent?.trim()).toBe(M.sesion.anuncioSesionCompletada);
		expect(document.activeElement?.tagName).toBe('H1');
		expect(señales.avisar).not.toHaveBeenCalled();
		expect(señales.llamadasSonido.map((c) => [c.evento, c.ms])).toEqual([
			['sesion-completada', 0],
		]);
	});

});

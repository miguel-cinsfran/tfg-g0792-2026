// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import {
	CATALOGO_SONIDOS,
	entradaDe,
	sonidoEncendido,
	fijarSonido,
	restablecerSonidos,
	muestraDe,
	type EventoSonido
} from './catalogo';
import { configuracion } from '$lib/mensajes/configuracion';

const EVENTOS: EventoSonido[] = [
	'inicio-serie',
	'serie-completada',
	'inicio-descanso',
	'aviso-descanso',
	'fin-descanso',
	'tic',
	'tac',
	'mitad-tiempo',
	'sesion-completada',
	'racha',
	'logro',
	'ejercicio-desbloqueado',
	'error',
	'dolor-registrado',
	'listo',
	'papelera',
	'inicio-app',
	'cambio-pestania',
	'navegacion-atras',
	'seleccion'
];

beforeEach(() => {
	localStorage.clear();
});

describe('catálogo de sonidos', () => {
	it('cada EventoSonido tiene su entrada (tic y tac en reloj)', () => {
		expect(EVENTOS).toHaveLength(20);
		for (const evento of EVENTOS) {
			expect(entradaDe(evento), `entrada de ${evento}`).toBeDefined();
		}
		expect(entradaDe('tic')).toBe(entradaDe('tac'));
		expect(entradaDe('tic')?.clave).toBe('reloj');
	});

	it('cada entrada tiene nombre, familia y motivo no vacíos', () => {
		expect(CATALOGO_SONIDOS.length).toBeGreaterThan(0);
		for (const entrada of CATALOGO_SONIDOS) {
			expect(entrada.nombre.trim().length, `nombre de ${entrada.clave}`).toBeGreaterThan(0);
			expect(entrada.motivo.trim().length, `motivo de ${entrada.clave}`).toBeGreaterThan(0);
			const familia = configuracion.audio.familias[entrada.familia];
			expect(familia?.trim().length, `familia de ${entrada.clave}`).toBeGreaterThan(0);
		}
	});

	it('el catálogo sigue el orden de familias: entrenamiento, logros, avisos, confirmaciones, navegación', () => {
		expect(CATALOGO_SONIDOS.map((e) => e.familia)).toEqual([
			'entrenamiento',
			'entrenamiento',
			'entrenamiento',
			'entrenamiento',
			'entrenamiento',
			'entrenamiento',
			'entrenamiento',
			'logros',
			'logros',
			'logros',
			'logros',
			'avisos',
			'avisos',
			'confirmaciones',
			'confirmaciones',
			'navegacion',
			'navegacion',
			'navegacion',
			'navegacion'
		]);
	});

	it('la única apagada de fábrica es seleccion', () => {
		expect(CATALOGO_SONIDOS.filter((e) => !e.encendidaPorDefecto).map((e) => e.clave)).toEqual([
			'seleccion'
		]);
		expect(sonidoEncendido('seleccion')).toBe(false);
		expect(sonidoEncendido('inicio-serie')).toBe(true);
	});

	it('los nombres del catálogo viven en mensajes', () => {
		expect(configuracion.audio.nombres.serieCompletada).toBe('Serie registrada');
		expect(configuracion.audio.nombres.reloj).toBe('Reloj que marca los segundos');
		expect(configuracion.audio.nombres.seleccion).toBe('Tocar un botón u opción');
		expect(configuracion.audio.nombres.racha).toBe('Semana completa');
		expect(configuracion.audio.nombres.logro).toBe('Subes de nivel');
	});

	it('fijarSonido guarda solo lo que difiere de fábrica', () => {
		fijarSonido('seleccion', true);
		expect(sonidoEncendido('seleccion')).toBe(true);
		expect(localStorage.getItem('sonidos-elegidos')).toContain('seleccion');
		fijarSonido('seleccion', false);
		expect(sonidoEncendido('seleccion')).toBe(false);
		expect(localStorage.getItem('sonidos-elegidos')).toBeNull();
	});

	it('fijarSonido apaga una encendida de fábrica y restablecerSonidos la devuelve', () => {
		fijarSonido('inicio-serie', false);
		expect(sonidoEncendido('inicio-serie')).toBe(false);
		restablecerSonidos();
		expect(sonidoEncendido('inicio-serie')).toBe(true);
		expect(localStorage.getItem('sonidos-elegidos')).toBeNull();
	});

	it('tic y tac comparten el interruptor de reloj', () => {
		expect(sonidoEncendido('tic')).toBe(sonidoEncendido('tac'));
		fijarSonido('tac', false);
		expect(sonidoEncendido('tic')).toBe(false);
	});

	it('la muestra de reloj es tic', () => {
		expect(muestraDe(entradaDe('tic')!)).toBe('tic');
		expect(muestraDe(entradaDe('listo')!)).toBe('listo');
	});
});

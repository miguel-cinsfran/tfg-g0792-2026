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
import { kin } from '$lib/mensajes/kin';

const EVENTOS: EventoSonido[] = [
	'inicio-serie',
	'serie-completada',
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
	'seleccion',
	'repeticion',
	'inicio-preparacion',
	'cuenta-largada',
	'largada',
	'kin-inicio',
	'kin-doble-toque-1',
	'kin-doble-toque-2',
	'kin-descanso',
	'kin-celebra-serie',
	'kin-celebra-sesion',
	'kin-feliz',
	'kin-perfil',
	'kin-ejercicios',
	'kin-progreso',
	'kin-triste'
];

beforeEach(() => {
	localStorage.clear();
});

describe('catálogo de sonidos', () => {
	it('cada EventoSonido tiene su entrada (tic y tac en reloj)', () => {
		expect(EVENTOS).toHaveLength(34);
		for (const evento of EVENTOS) {
			expect(entradaDe(evento), `entrada de ${evento}`).toBeDefined();
		}
		expect(entradaDe('tic')).toBe(entradaDe('tac'));
		expect(entradaDe('tic')?.clave).toBe('reloj');
		expect(entradaDe('kin-doble-toque-1')).toBe(entradaDe('kin-doble-toque-2'));
		expect(entradaDe('kin-doble-toque-1')?.clave).toBe('kin-doble-toque');
	});

	it('cada entrada tiene nombre, familia y motivo no vacíos', () => {
		expect(CATALOGO_SONIDOS.length).toBeGreaterThan(0);
		for (const entrada of CATALOGO_SONIDOS) {
			expect(entrada.nombre.trim().length, `nombre de ${entrada.clave}`).toBeGreaterThan(0);
			expect(entrada.motivo.trim().length, `motivo de ${entrada.clave}`).toBeGreaterThan(0);
			const familia = entrada.familia === 'kin'
				? kin.sonidos.cuandoSeOye
				: configuracion.audio.familias[entrada.familia];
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
			'entrenamiento',
			'entrenamiento',
			'entrenamiento',
			'kin',
			'kin',
			'kin',
			'kin',
			'kin',
			'kin',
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
		expect(configuracion.audio.nombres.reloj).toBe('Segundos del reloj');
		expect(configuracion.audio.nombres.seleccion).toBe('Toque en un botón u opción');
		expect(configuracion.audio.nombres.racha).toBe('Semana completa');
		expect(configuracion.audio.nombres.logro).toBe('Subida de nivel');
		expect(configuracion.audio.nombres.repeticion).toBe('Cada repetición');
		expect(configuracion.audio.nombres.inicioPreparacion).toBe('Inicio de la preparación');
		expect(configuracion.audio.nombres.cuentaLargada).toBe('Cuenta regresiva');
		expect(configuracion.audio.nombres.largada).toBe('Inicio del ejercicio');
	});

	it('los cuatro nuevos suenan de fábrica en la familia entrenamiento', () => {
		for (const evento of [
			'repeticion',
			'inicio-preparacion',
			'cuenta-largada',
			'largada'
		] as const) {
			const entrada = entradaDe(evento);
			expect(entrada?.familia).toBe('entrenamiento');
			expect(entrada?.encendidaPorDefecto).toBe(true);
			expect(sonidoEncendido(evento)).toBe(true);
		}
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
		restablecerSonidos(['entrenamiento', 'logros', 'avisos', 'confirmaciones', 'navegacion']);
		expect(sonidoEncendido('inicio-serie')).toBe(true);
		expect(localStorage.getItem('sonidos-elegidos')).toBeNull();
	});

	it('restablecerSonidos borra solo las familias dadas y conserva lo elegido de Kin', () => {
		fijarSonido('serie-completada', false);
		fijarSonido('kin-inicio', false);
		restablecerSonidos(['entrenamiento', 'logros', 'avisos', 'confirmaciones', 'navegacion']);

		expect(sonidoEncendido('serie-completada')).toBe(true);
		expect(sonidoEncendido('kin-inicio')).toBe(false);
		expect(localStorage.getItem('sonidos-elegidos')).toBe('{"kin-inicio":false}');
	});

	it('tic y tac comparten el interruptor de reloj', () => {
		expect(sonidoEncendido('tic')).toBe(sonidoEncendido('tac'));
		fijarSonido('tac', false);
		expect(sonidoEncendido('tic')).toBe(false);
	});

	it('el grupo Kin tiene sus seis nombres y suena de fábrica', () => {
		expect(kin.sonidos.cuandoSeOye).toBe('Cuándo se oye');
		expect(CATALOGO_SONIDOS.filter((e) => e.familia === 'kin').map((e) => e.clave)).toEqual([
			'kin-inicio',
			'kin-doble-toque',
			'kin-descanso',
			'kin-celebra-serie',
			'kin-celebra-sesion',
			'kin-feliz',
		]);
		for (const entrada of CATALOGO_SONIDOS.filter((e) => e.familia === 'kin')) {
			expect(entrada.encendidaPorDefecto).toBe(true);
			expect(entrada.nombre.trim().length).toBeGreaterThan(0);
		}
		fijarSonido('kin-inicio', false);
		expect(sonidoEncendido('kin-inicio')).toBe(false);
		restablecerSonidos(['kin']);
		expect(sonidoEncendido('kin-inicio')).toBe(true);
	});

	it('los cuatro eventos de pestaña y sin rumbo miran la entrada de mientras se mueve', () => {
		for (const evento of ['kin-perfil', 'kin-ejercicios', 'kin-progreso', 'kin-triste'] as const) {
			expect(entradaDe(evento), evento).toBe(entradaDe('kin-inicio'));
			expect(sonidoEncendido(evento), evento).toBe(true);
		}
		fijarSonido('kin-inicio', false);
		for (const evento of ['kin-perfil', 'kin-ejercicios', 'kin-progreso', 'kin-triste'] as const) {
			expect(sonidoEncendido(evento), evento).toBe(false);
		}
		expect(CATALOGO_SONIDOS.filter((e) => e.familia === 'kin')).toHaveLength(6);
	});

	it('la muestra de reloj es tic y la del doble toque es el primero', () => {
		expect(muestraDe(entradaDe('tic')!)).toBe('tic');
		expect(muestraDe(entradaDe('listo')!)).toBe('listo');
		expect(muestraDe(entradaDe('kin-doble-toque-1')!)).toBe('kin-doble-toque-1');
	});
});

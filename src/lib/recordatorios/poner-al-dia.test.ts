// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { db } from '$lib/db/db';
import { guardarPerfil } from '$lib/db/perfil';
import { sesionBase } from '../../../tests/fixtures/sesion-base';
import { perfilBase } from '../../../tests/fixtures/perfil-base';
import { AHORA } from '../../../tests/fixtures/ahora';

const doble = vi.hoisted(() => ({
	permiso: true,
	programadas: [] as { id: number; clase?: string; titulo?: string; cuerpo?: string }[],
	ultimoCanal: '',
	guardarErrorMock: vi.fn(),
	quitarEntregadasMock: vi.fn(),
	escucharToqueMock: vi.fn(),
	programarMock: vi.fn(),
	cerrar: [] as (() => void)[],
	alTocar: null as null | (() => void),
	gotoMock: vi.fn(),
}));

vi.mock('$lib/recordatorios/avisos-android', async () => {
	const { kinSeMuestra } = await import('$lib/kin/presencia');
	const { vozKinActivada } = await import('$lib/sonido/ajustes-kin');
	const canal = () => kinSeMuestra() && vozKinActivada()
		? 'recordatorios-kin'
		: 'recordatorios-golpes';
	return {
		permisoConcedido: async () => doble.permiso,
		pedirPermiso: async () => doble.permiso,
		programar: async (avisos: { id: number; clase?: string; titulo?: string; cuerpo?: string }[]) => {
			doble.programarMock(avisos);
			doble.ultimoCanal = canal();
			doble.programadas = [...avisos];
		},
		canalActivo: canal,
		enviarPrueba: async () => {},
		quitarEntregadas: async () => { doble.quitarEntregadasMock(); },
		abrirAjuste: async () => {},
		escucharToque: async (fn: () => void) => {
			doble.escucharToqueMock();
			doble.alTocar = fn;
			return () => {};
		},
	};
});

vi.mock('$lib/errores/registro', async (importOriginal) => {
	const real = await importOriginal<typeof import('$lib/errores/registro')>();
	return { ...real, guardarError: (...args: unknown[]) => doble.guardarErrorMock(...args) };
});

vi.mock('$app/navigation', () => ({ goto: (...args: unknown[]) => doble.gotoMock(...args) }));
vi.mock('$app/paths', () => ({ resolve: (ruta: string) => ruta }));

import { ponerAlDia, iniciarRecordatorios } from './poner-al-dia';
import { AJUSTES } from '$lib/preferencias/ajustes';
import { guardarActivados } from '$lib/recordatorios/ajustes-recordatorios';
import { establecerKinSeMuestra } from '$lib/kin/presencia';

function limpiar() {
	localStorage.clear();
	doble.permiso = true;
	doble.programadas = [];
	doble.ultimoCanal = '';
	doble.alTocar = null;
	doble.guardarErrorMock.mockClear();
	doble.quitarEntregadasMock.mockClear();
	doble.escucharToqueMock.mockClear();
	doble.programarMock.mockClear();
	doble.gotoMock.mockClear();
	vi.restoreAllMocks();
	Object.defineProperty(window, 'location', {
		value: { pathname: '/' },
		configurable: true,
	});
}

describe('ponerAlDia con la base de datos real', () => {
	beforeEach(async () => {
		limpiar();
		if (!db.isOpen()) await db.open();
		await Promise.all(db.tables.map((t) => t.clear()));
		vi.spyOn(Date, 'now').mockReturnValue(AHORA);
		guardarActivados(true);
		await guardarPerfil(perfilBase());
	});

	afterEach(async () => {
		await Promise.all(db.tables.map((t) => t.clear()));
		vi.restoreAllMocks();
	});

	it('con perfil y permiso programa los avisos del plan', async () => {
		await ponerAlDia();
		expect(doble.programadas.length).toBeGreaterThan(0);
		expect(doble.programadas.every((a) => a.id >= 100)).toBe(true);
	});

	it('sin perfil no deja ninguno pendiente', async () => {
		await db.perfil.clear();
		await ponerAlDia();
		expect(doble.programadas).toEqual([]);
		expect(doble.programarMock).toHaveBeenCalledWith([]);
	});

	it('desactivados o sin permiso dejan cero pendientes', async () => {
		guardarActivados(false);
		await ponerAlDia();
		expect(doble.programadas).toEqual([]);

		guardarActivados(true);
		doble.permiso = false;
		await ponerAlDia();
		expect(doble.programadas).toEqual([]);
	});

	it('dos llamadas seguidas: gana la última y no quedan pendientes de la primera', async () => {
		AJUSTES.recordatorios.hora.guardar('18:00');
		AJUSTES.recordatorios.dias.guardar('3');
		const primera = ponerAlDia();
		AJUSTES.recordatorios.hora.guardar('20:15');
		AJUSTES.recordatorios.dias.guardar('5');
		const segunda = ponerAlDia();
		await Promise.all([primera, segunda]);

		const pendientes = doble.programadas;
		expect(pendientes.length).toBeGreaterThan(0);
		const porId = new Map(pendientes.map((a) => [a.id, a]));
		expect([...porId.values()].filter((a) => a.clase === 'dia').every((a) => a.id === 102 || a.id >= 107)).toBe(true);
		expect(doble.programarMock).toHaveBeenLastCalledWith(pendientes);
		const primeraLlamada = doble.programarMock.mock.calls[0][0] as { id: number; clase?: string }[];
		expect(primeraLlamada.every((a) => porId.has(a.id))).toBe(true);
		expect(primeraLlamada.find((a) => a.id === 100)?.clase).not.toBe('dia');
	});

	it('una sesión en curso guardada o la ruta /sesion impiden el aviso de hoy', async () => {
		await db.sesion_en_curso.put({
			id: 1,
			guardada_en: AHORA,
			sesion: {
				tipo: 'FULL_BODY',
				fecha_inicio: AHORA,
				plan: [],
				indice_ejercicio: 0,
				indice_serie: 0,
				ejecutados: [],
				cancelada_por_dolor: false,
			},
		});
		await ponerAlDia(false);
		expect(doble.programadas.some((a) => a.id === 100)).toBe(false);
		await db.sesion_en_curso.clear();

		await ponerAlDia(true);
		expect(doble.programadas.some((a) => a.id === 100)).toBe(false);
	});

	it('guarda el día del aviso de racha para no repetirlo en la semana', async () => {
		const anterior = new Date(2026, 5, 1, 12, 0).getTime();
		vi.spyOn(Date, 'now').mockReturnValue(anterior);
		await db.sesiones.bulkAdd([
			sesionBase({ id: 'ant-1', fecha: new Date(2026, 5, 1, 10).getTime() }),
			sesionBase({ id: 'ant-2', fecha: new Date(2026, 5, 3, 10).getTime() }),
			sesionBase({ id: 'ant-3', fecha: new Date(2026, 5, 5, 10).getTime() }),
		]);
		AJUSTES.recordatorios.dias.guardar('1');
		AJUSTES.recordatorios.ultimaRacha.borrar();

		vi.spyOn(Date, 'now').mockReturnValue(new Date(2026, 5, 12, 10, 0).getTime());
		await ponerAlDia();
		expect(AJUSTES.recordatorios.ultimaRacha.leer()).toBe(String(new Date(2026, 5, 12, 18, 0).getTime()));
		expect(doble.programadas.some((a) => a.clase === 'racha')).toBe(true);

		vi.spyOn(Date, 'now').mockReturnValue(new Date(2026, 5, 13, 10, 0).getTime());
		await ponerAlDia();
		expect(doble.programadas.some((a) => a.clase === 'racha')).toBe(false);
	});

	it('con Kin quitado programa textos sin Kin y canal de golpes; con Kin a la vista, los de Kin y su canal', async () => {
		AJUSTES.recordatorios.dias.guardar('3');
		AJUSTES.recordatorios.hora.guardar('18:00');
		establecerKinSeMuestra(false);
		await ponerAlDia();

		expect(doble.ultimoCanal).toBe('recordatorios-golpes');
		expect(doble.programadas.find((a) => a.clase === 'dia')?.cuerpo).toBe(
			'Tu sesión está lista. Dura hasta 30 minutos.'
		);
		expect(doble.programadas.find((a) => a.clase === 'ultimo')?.cuerpo).toBe(
			'Hace dos semanas que no abres la app. Cuando vuelvas, la cantidad es menor. No hay más recordatorios hasta que la abras.'
		);

		establecerKinSeMuestra(true);
		await ponerAlDia();

		expect(doble.ultimoCanal).toBe('recordatorios-kin');
		expect(doble.programadas.find((a) => a.clase === 'dia')?.cuerpo).toContain('Te guardé la sesión de hoy');
		expect(doble.programadas.find((a) => a.clase === 'ultimo')?.cuerpo).toContain(
			'Hace dos semanas que no nos vemos'
		);
	});

	it('un fallo se guarda con guardarError y no interrumpe los demás cambios', async () => {
		vi.spyOn(db.sesiones, 'orderBy').mockImplementation(() => { throw new Error('fallo de lectura'); });
		await expect(ponerAlDia()).resolves.toBeUndefined();
		expect(doble.guardarErrorMock).toHaveBeenCalledOnce();
	});
});

describe('iniciarRecordatorios', () => {
	beforeEach(limpiar);

	it('al arrancar quita las entregadas, programa y escucha el toque que lleva a Inicio', async () => {
		await iniciarRecordatorios();
		expect(doble.quitarEntregadasMock).toHaveBeenCalledOnce();
		expect(doble.escucharToqueMock).toHaveBeenCalledOnce();
		doble.alTocar?.();
		await new Promise((r) => setTimeout(r, 0));
		expect(doble.gotoMock).toHaveBeenCalledWith('/');
	});

	it('si la app está en /sesion, tocar la notificación no navega', async () => {
		Object.defineProperty(window, 'location', { value: { pathname: '/sesion' }, configurable: true });
		await iniciarRecordatorios();
		doble.alTocar?.();
		await new Promise((r) => setTimeout(r, 0));
		expect(doble.gotoMock).not.toHaveBeenCalled();
	});
});

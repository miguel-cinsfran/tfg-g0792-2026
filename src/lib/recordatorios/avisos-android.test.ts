// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';

const doble = vi.hoisted(() => ({
	esNativo: true,
	permiso: 'prompt' as 'prompt' | 'granted' | 'denied',
	programadas: [] as unknown[],
	listeners: [] as { evento: string; fn: (...args: unknown[]) => void }[],
	canalCreado: [] as unknown[],
	canalBorrado: [] as unknown[],
	cancelAll: vi.fn(),
	removeAllDelivered: vi.fn(),
	abrirAjuste: vi.fn(),
	kinSeMuestra: true,
	vozKinActivada: true,
}));

vi.mock('@capacitor/core', () => ({
	Capacitor: { isNativePlatform: () => doble.esNativo, isPluginAvailable: () => true },
	registerPlugin: () => ({ abrir: (args: unknown) => doble.abrirAjuste(args) }),
}));

vi.mock('@capacitor/local-notifications', () => ({
	LocalNotifications: {
		checkPermissions: async () => ({ display: doble.permiso }),
		requestPermissions: async () => {
			doble.permiso = 'granted';
			return { display: doble.permiso };
		},
		cancelAll: async () => { doble.cancelAll(); doble.programadas = []; },
		schedule: async ({ notifications }: { notifications: unknown[] }) => {
			doble.programadas.push(...notifications);
			return { notifications: (notifications as { id: number }[]).map((n) => ({ id: n.id })) };
		},
		createChannel: async (canal: unknown) => { doble.canalCreado.push(canal); },
		deleteChannel: async (args: unknown) => { doble.canalBorrado.push(args); },
		removeAllDeliveredNotifications: async () => { doble.removeAllDelivered(); },
		addListener: async (evento: string, fn: (...args: unknown[]) => void) => {
			doble.listeners.push({ evento, fn });
			return { remove: async () => {} };
		},
	},
}));

vi.mock('$lib/kin/presencia', () => ({ kinSeMuestra: () => doble.kinSeMuestra }));
vi.mock('$lib/sonido/ajustes-kin', () => ({ vozKinActivada: () => doble.vozKinActivada }));

import {
	permisoConcedido,
	pedirPermiso,
	programar,
	enviarPrueba,
	quitarEntregadas,
	abrirAjuste,
	escucharToque,
} from './avisos-android';
import { M } from '$lib/mensajes/ui';

const AVISO = {
	id: 102,
	cuando: new Date(2026, 5, 11, 18, 0),
	titulo: 'Hoy toca entrenar',
	cuerpo: 'Ya tengo la vincha puesta. ¿Vamos?',
	clase: 'dia' as const,
};

function limpiar() {
	doble.esNativo = true;
	doble.permiso = 'granted';
	doble.programadas = [];
	doble.listeners = [];
	doble.canalCreado = [];
	doble.canalBorrado = [];
	doble.kinSeMuestra = true;
	doble.vozKinActivada = true;
	doble.cancelAll.mockClear();
	doble.removeAllDelivered.mockClear();
	doble.abrirAjuste.mockClear();
}

describe('avisos-android: permiso (P2)', () => {
	beforeEach(limpiar);

	it('sin permiso no lo da por concedido y al pedirlo se concede', async () => {
		doble.permiso = 'denied';
		expect(await permisoConcedido()).toBe(false);
		expect(await pedirPermiso()).toBe(true);
		expect(await permisoConcedido()).toBe(true);
	});

	it('fuera de Android no hace nada y el permiso se da por concedido', async () => {
		doble.esNativo = false;
		doble.permiso = 'denied';
		expect(await permisoConcedido()).toBe(true);
		expect(await pedirPermiso()).toBe(true);
		await programar([AVISO]);
		await enviarPrueba();
		await quitarEntregadas();
		await abrirAjuste('recordatorios-kin');
		expect(doble.programadas).toEqual([]);
		expect(doble.cancelAll).not.toHaveBeenCalled();
		expect(doble.abrirAjuste).not.toHaveBeenCalled();
	});
});

describe('avisos-android: canal y sonido (P8)', () => {
	beforeEach(limpiar);

	it('con Kin visible y su voz activada usa el canal de Kin y borra el otro', async () => {
		await programar([AVISO]);
		expect(doble.canalCreado).toEqual([{
			id: 'recordatorios-kin',
			name: 'Recordatorios',
			description: 'Los días de entrenamiento y la racha',
			sound: 'recordatorio_kin.ogg',
			importance: 3,
			vibration: true,
		}]);
		expect(doble.canalBorrado).toEqual([{ id: 'recordatorios-golpes' }]);
		expect(doble.programadas[0]).toMatchObject({
			channelId: 'recordatorios-kin',
			sound: 'recordatorio_kin.ogg',
		});
	});

	it('con Kin quitado de la pantalla o su voz apagada usa el de golpes', async () => {
		doble.kinSeMuestra = false;
		await programar([AVISO]);
		expect(doble.canalCreado[0]).toMatchObject({ id: 'recordatorios-golpes', sound: 'recordatorio_golpes.ogg' });
		expect(doble.canalBorrado).toEqual([{ id: 'recordatorios-kin' }]);
		expect(doble.programadas[0]).toMatchObject({ channelId: 'recordatorios-golpes', sound: 'recordatorio_golpes.ogg' });

		doble.canalCreado = [];
		doble.canalBorrado = [];
		doble.kinSeMuestra = true;
		doble.vozKinActivada = false;
		await programar([AVISO]);
		expect(doble.canalCreado[0]).toMatchObject({ id: 'recordatorios-golpes' });
	});
});

describe('avisos-android: programación, prueba, ajuste y toque (P9, P10)', () => {
	beforeEach(limpiar);

	it('programar cancela todo lo pendiente y arma cada notificación sin alarmas exactas', async () => {
		await programar([AVISO]);
		expect(doble.cancelAll).toHaveBeenCalledOnce();
		expect(doble.programadas).toHaveLength(1);
		expect(doble.programadas[0]).toEqual({
			id: 102,
			title: AVISO.titulo,
			body: AVISO.cuerpo,
			largeBody: AVISO.cuerpo,
			channelId: 'recordatorios-kin',
			sound: 'recordatorio_kin.ogg',
			smallIcon: 'ic_stat_kinalan',
			isExactNotification: false,
			schedule: { at: AVISO.cuando, allowWhileIdle: true },
		});
	});

	it('programar una lista vacía deja cero pendientes', async () => {
		doble.programadas = [{ id: 101 }];
		await programar([]);
		expect(doble.cancelAll).toHaveBeenCalledOnce();
		expect(doble.programadas).toEqual([]);
	});

	it('la de prueba usa el id 99 y llega a los 3 segundos sin cancelar lo pendiente', async () => {
		await programar([AVISO]);
		const antes = Date.now();
		doble.programadas = [];
		await enviarPrueba();
		const prueba = doble.programadas[0] as { id: number; title: string; body: string; schedule: { at: Date } };
		expect(prueba.id).toBe(99);
		expect(prueba.title).toBe(M.recordatorios.notificaciones.prueba.titulo);
		expect(prueba.body).toBe(M.recordatorios.notificaciones.prueba.cuerpo);
		expect(prueba.schedule.at.getTime()).toBeGreaterThanOrEqual(antes + 3000);
		expect(prueba.schedule.at.getTime()).toBeLessThanOrEqual(Date.now() + 3000);
		expect(doble.cancelAll).toHaveBeenCalledOnce();
	});

	it('quitar entregadas y abrir el ajuste con y sin canal', async () => {
		await quitarEntregadas();
		expect(doble.removeAllDelivered).toHaveBeenCalledOnce();
		await abrirAjuste('recordatorios-kin');
		await abrirAjuste();
		expect(doble.abrirAjuste.mock.calls).toEqual([[{ canal: 'recordatorios-kin' }], [{}]]);
	});

	it('escucha el toque de la notificación', async () => {
		const alTocar = vi.fn();
		await escucharToque(alTocar);
		expect(doble.listeners.some((l) => l.evento === 'localNotificationActionPerformed')).toBe(true);
		doble.listeners.find((l) => l.evento === 'localNotificationActionPerformed')?.fn({ actionId: 'tap' });
		expect(alTocar).toHaveBeenCalledOnce();
	});
});

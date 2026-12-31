import { Capacitor } from '@capacitor/core';
import type { Channel, LocalNotificationsPlugin } from '@capacitor/local-notifications';
import { guardarError } from '$lib/errores/registro';
import { kinSeMuestra } from '$lib/kin/presencia';
import { vozKinActivada } from '$lib/sonido/ajustes-kin';
import { M } from '$lib/mensajes/ui';
import type { AvisoPlanificado } from './planificar';

const ICONO = 'ic_stat_kinalan';
const CANAL_KIN = 'recordatorios-kin';
const CANAL_GOLPES = 'recordatorios-golpes';
const SONIDO_KIN = 'recordatorio_kin.ogg';
const SONIDO_GOLPES = 'recordatorio_golpes.ogg';
const ID_PRUEBA = 99;
const DEMORA_PRUEBA_MS = 3000;

function usarKin(): boolean {
	return kinSeMuestra() && vozKinActivada();
}

// El complemento es un proxy: devolverlo desde una función async haría
// que Promise lo adoptara como thenable al resolver. Se usa siempre
// adentro del mismo bloque.
async function conPlugin<T>(accion: (local: LocalNotificationsPlugin) => Promise<T>): Promise<T> {
	const modulo = await import('@capacitor/local-notifications');
	return accion(modulo.LocalNotifications);
}

async function sinFallo(accion: () => Promise<void>): Promise<void> {
	try {
		await accion();
	} catch (error) {
		guardarError(error);
	}
}

export function canalActivo(): string {
	return usarKin() ? CANAL_KIN : CANAL_GOLPES;
}

async function prepararCanal(local: LocalNotificationsPlugin): Promise<{ canal: string; sonido: string }> {
	const canal = usarKin() ? CANAL_KIN : CANAL_GOLPES;
	const sonido = usarKin() ? SONIDO_KIN : SONIDO_GOLPES;
	const otro = usarKin() ? CANAL_GOLPES : CANAL_KIN;
	const definicion: Channel = {
		id: canal,
		name: M.recordatorios.notificaciones.canal.nombre,
		description: M.recordatorios.notificaciones.canal.descripcion,
		sound: sonido,
		importance: 3,
		vibration: true,
	};
	await local.createChannel(definicion);
	await local.deleteChannel({ id: otro });
	return { canal, sonido };
}

export async function permisoConcedido(): Promise<boolean> {
	if (!Capacitor.isNativePlatform()) return true;
	try {
		return await conPlugin(async (local) => (await local.checkPermissions()).display === 'granted');
	} catch {
		return false;
	}
}

export async function pedirPermiso(): Promise<boolean> {
	if (!Capacitor.isNativePlatform()) return true;
	try {
		return await conPlugin(async (local) => (await local.requestPermissions()).display === 'granted');
	} catch {
		return false;
	}
}

export function programar(avisos: AvisoPlanificado[]): Promise<void> {
	return sinFallo(async () => {
		if (!Capacitor.isNativePlatform()) return;
		await conPlugin(async (local) => {
			await local.cancelAll();
			if (avisos.length === 0) return;
			const { canal, sonido } = await prepararCanal(local);
			await local.schedule({
				notifications: avisos.map((aviso) => ({
					id: aviso.id,
					title: aviso.titulo,
					body: aviso.cuerpo,
					largeBody: aviso.cuerpo,
					channelId: canal,
					sound: sonido,
					smallIcon: ICONO,
					isExactNotification: false,
					schedule: { at: aviso.cuando, allowWhileIdle: true },
				})),
			});
		});
	});
}

export function enviarPrueba(): Promise<void> {
	return sinFallo(async () => {
		if (!Capacitor.isNativePlatform()) return;
		await conPlugin(async (local) => {
			const { canal, sonido } = await prepararCanal(local);
			await local.schedule({
				notifications: [{
					id: ID_PRUEBA,
					title: M.recordatorios.notificaciones.prueba.titulo,
					body: M.recordatorios.notificaciones.prueba.cuerpo,
					largeBody: M.recordatorios.notificaciones.prueba.cuerpo,
					channelId: canal,
					sound: sonido,
					smallIcon: ICONO,
					isExactNotification: false,
					schedule: { at: new Date(Date.now() + DEMORA_PRUEBA_MS), allowWhileIdle: true },
				}],
			});
		});
	});
}

export function quitarEntregadas(): Promise<void> {
	return sinFallo(async () => {
		if (!Capacitor.isNativePlatform()) return;
		await conPlugin((local) => local.removeAllDeliveredNotifications());
	});
}

export function abrirAjuste(canal?: string): Promise<void> {
	return sinFallo(async () => {
		if (!Capacitor.isNativePlatform()) return;
		const { registerPlugin } = await import('@capacitor/core');
		const ajustes = registerPlugin<{ abrir: (opciones: { canal?: string }) => Promise<void> }>(
			'AjustesDeNotificaciones',
		);
		await ajustes.abrir(canal === undefined ? {} : { canal });
	});
}

export async function escucharToque(alTocar: () => void): Promise<() => void> {
	if (!Capacitor.isNativePlatform()) return () => {};
	try {
		return await conPlugin(async (local) => {
			const manejador = await local.addListener('localNotificationActionPerformed', () => alTocar());
			return () => { void manejador.remove(); };
		});
	} catch (error) {
		guardarError(error);
		return () => {};
	}
}

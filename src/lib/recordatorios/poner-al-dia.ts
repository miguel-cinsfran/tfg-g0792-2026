import { obtenerPerfil } from '$lib/db/perfil';
import { obtenerHistorial } from '$lib/db/sesiones';
import { obtenerSesionEnCurso } from '$lib/db/sesion-en-curso';
import { guardarError } from '$lib/errores/registro';
import { kinSeMuestra } from '$lib/kin/presencia';
import {
	leerActivados,
	leerAvisarRacha,
	leerDias,
	leerHora,
	leerUltimaRacha,
	guardarUltimaRacha,
} from './ajustes-recordatorios';
import { planificar, type AvisoPlanificado } from './planificar';
import {
	permisoConcedido,
	programar,
	quitarEntregadas,
	escucharToque,
} from './avisos-android';

let trabajando = false;
let otraPendiente = false;
let sesionPendiente = false;

export async function armarAvisos(enSesion = false): Promise<AvisoPlanificado[]> {
	if (!leerActivados() || !(await permisoConcedido())) return [];
	const perfil = await obtenerPerfil();
	if (perfil == null) return [];
	const ahora = Date.now();
	const historial = await obtenerHistorial();
	const respaldo = await obtenerSesionEnCurso(ahora);
	return planificar({
		ahora,
		dias: leerDias(perfil.dias_semana),
		hora: leerHora(),
		historial,
		perfil,
		sesionSinTerminar: enSesion || respaldo !== null,
		kinSeMuestra: kinSeMuestra(),
		avisarRacha: leerAvisarRacha(),
		ultimaRacha: leerUltimaRacha(),
	});
}

async function recalcular(enSesion: boolean): Promise<void> {
	const avisos = await armarAvisos(enSesion);
	const deRacha = avisos.find((aviso) => aviso.clase === 'racha');
	if (deRacha !== undefined) guardarUltimaRacha(deRacha.cuando.getTime());
	await programar(avisos);
}

export function ponerAlDia(enSesion = false): Promise<void> {
	sesionPendiente = enSesion;
	if (trabajando) {
		otraPendiente = true;
		return Promise.resolve();
	}
	trabajando = true;
	return (async () => {
		do {
			otraPendiente = false;
			const estadoSesion = sesionPendiente;
			try {
				await recalcular(estadoSesion);
			} catch (error) {
				guardarError(error);
			}
		} while (otraPendiente);
		trabajando = false;
	})();
}

export async function iniciarRecordatorios(): Promise<void> {
	await escucharToque(() => {
		if (window.location.pathname === '/sesion') return;
		void import('$app/navigation').then(({ goto }) =>
			import('$app/paths').then(({ resolve }) => goto(resolve('/'))),
		);
	});
	await quitarEntregadas();
	await ponerAlDia();
}

export { quitarEntregadas };

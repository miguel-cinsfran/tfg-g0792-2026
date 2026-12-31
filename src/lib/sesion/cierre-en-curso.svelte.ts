import { anunciarError } from '$lib/errores/anunciar';
import { textoDeError } from '$lib/errores/texto';
import { guardarError } from '$lib/errores/registro';
import { M, formatearDuracionSesion } from '$lib/mensajes/ui';
import { seriesHechas } from '$lib/motor/serie';
import { rules } from '$lib/motor/reglas';
import type { SugerenciaProgresion } from '$lib/motor/progresion-sugerida';
import type { VistaPrevia } from '$lib/motor/vista-previa';
import type { SesionCompletada } from '$lib/motor/schema';
import type { ProgresoSemanal } from '$lib/ui/progreso-semanal';
import { obtenerCatalogo } from '$lib/catalogo/estado';
import { obtenerPerfil } from '$lib/db/perfil';
import { obtenerEstadosTodos } from '$lib/db/estado';
import { obtenerHistorial } from '$lib/db/sesiones';
import { vibrar } from '$lib/haptica/vibrar';
import { cerrar as cerrarStore, obtenerSesion } from '$lib/stores/sesion.svelte';
import { calcularDatosDeCierre, type SonidoDeCierre } from './datos-de-cierre';
import { segundosParaEstimar } from './ajustes-sesion';
import { avisarSesion, limpiarAvisoSesion } from './aviso-de-sesion';
import { recorrido } from './recorrido';

type EstadoCierre = {
	cerrando: boolean;
	error: string | null;
	completada: SesionCompletada | null;
	recorridoCierre: ReturnType<typeof recorrido> | null;
	racha: number | null;
	progreso: ProgresoSemanal | null;
	vistaPrevia: VistaPrevia | null;
	sugerencias: SugerenciaProgresion[] | null;
	sonido: SonidoDeCierre;
};

type DatosDeSonido = {
	sonido: SonidoDeCierre;
	sugerencias: SugerenciaProgresion[];
};

async function calcularDatosFrescos(
	estado: EstadoCierre,
	resultado: SesionCompletada,
): Promise<DatosDeSonido> {
	let sonido: SonidoDeCierre = resultado.cancelada_por_dolor ? null : 'sesion-completada';
	let sugerencias: SugerenciaProgresion[] = [];
	try {
		// Datos frescos post-cierre: no depender del refresco del
		// liveQuery, que podría llegar tarde y dejar la racha desfasada.
		const [perfilFresco, estadosFrescos, historialFresco] = await Promise.all([
			obtenerPerfil(), obtenerEstadosTodos(), obtenerHistorial(),
		]);
		const datos = calcularDatosDeCierre({
			perfil: perfilFresco ?? null,
			estados: estadosFrescos,
			historial: historialFresco,
			resultado,
			catalogo: [...obtenerCatalogo()],
			reglaProgresion: rules.progresion['RULE-PROG-SESIONES-CONSEC'],
			segPorRepeticion: segundosParaEstimar(),
			ahora: Date.now(),
		});
		estado.racha = datos.racha;
		estado.progreso = datos.progreso;
		estado.vistaPrevia = datos.vistaPrevia;
		sonido = datos.sonido;
		sugerencias = datos.sugerencias;
	} catch (e) {
		guardarError(e);
	}
	return { sonido, sugerencias };
}

async function cerrar(
	estado: EstadoCierre,
	{ decirResultado }: { decirResultado: boolean },
): Promise<void> {
	limpiarAvisoSesion();
	estado.cerrando = true;
	estado.error = null;
	try {
		vibrar('fin');
		const antesDeCerrar = obtenerSesion();
		if (antesDeCerrar) estado.recorridoCierre = recorrido(antesDeCerrar, false);
		const resultado = await cerrarStore(Date.now());
		estado.completada = resultado;
		const datos = await calcularDatosFrescos(estado, resultado);
		estado.sugerencias = datos.sugerencias;
		estado.sonido = datos.sonido;
		if (decirResultado) {
			const hechas = seriesHechas(resultado.ejercicios);
			const total = resultado.ejercicios.reduce((n, e) => n + e.series_planificadas, 0);
			avisarSesion(
				M.sesion.sesionCompletada(
					hechas, total, formatearDuracionSesion(resultado.duracion_minutos),
				),
				{ turno: 'espera' },
			);
		}
	} catch (e) {
		const code = (e as { code?: string }).code ?? 'ERR-DB-WRITE';
		estado.error = textoDeError(e, code);
		anunciarError(code);
	} finally {
		estado.cerrando = false;
	}
}

export function crearCierre() {
	const estado = $state<EstadoCierre>({
		cerrando: false,
		error: null,
		completada: null,
		recorridoCierre: null,
		racha: null,
		progreso: null,
		vistaPrevia: null,
		sugerencias: null,
		sonido: null,
	});
	return {
		get cerrando() { return estado.cerrando; },
		get error() { return estado.error; },
		get completada() { return estado.completada; },
		get recorrido() { return estado.recorridoCierre; },
		get racha() { return estado.racha; },
		get progreso() { return estado.progreso; },
		get vistaPrevia() { return estado.vistaPrevia; },
		get sugerencias() { return estado.sugerencias; },
		get sonido() { return estado.sonido; },
		cerrar: (opciones: { decirResultado: boolean }) => cerrar(estado, opciones),
	};
}

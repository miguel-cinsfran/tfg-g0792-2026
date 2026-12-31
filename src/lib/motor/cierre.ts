// Cierre de sesión y ciclo de vida (crear, cancelar, cerrar). El progreso
// dentro de la sesión vive en serie.ts. Consumidor: store sesion.svelte.ts.

import type {
	DecisionSesion,
	EjercicioPlanificado,
	EstadoEjercicio,
	SesionCompletada,
	SesionEnCurso,
	TipoSesion,
	VueltaAplicada,
} from './schema.js';
import { estadoNuevo } from './progresion.js';

export interface ResultadoCierre {
	sesion: SesionCompletada;
	// Estados con fecha_ultimo_uso = ahora (creados con valores del plan
	// si no existían). La db los persiste con la sesión en una transacción.
	estados: EstadoEjercicio[];
}

const LIMITE_AUSENCIA_MS = 10 * 60_000;

// Un hueco de hasta diez minutos se atribuye al ritmo de la persona y no se
// descuenta; uno mayor se descuenta entero. Un respaldo sin marca viene de
// una versión que no medía huecos, así que no se inventa la interrupción.
export function anotarAvance(sesion: SesionEnCurso, ahora: number): SesionEnCurso {
	if (sesion.ultimo_avance === undefined) return sesion;
	const hueco = ahora - sesion.ultimo_avance;
	const acumulado = sesion.ausencia_ms ?? 0;
	return {
		...sesion,
		ultimo_avance: ahora,
		ausencia_ms: hueco > LIMITE_AUSENCIA_MS ? acumulado + hueco : acumulado,
	};
}

export function crearEstadoInicial(
	plan: EjercicioPlanificado[],
	tipo: TipoSesion,
	ahora: number,
	decisiones?: DecisionSesion[],
	vuelta?: VueltaAplicada | null,
): SesionEnCurso {
	return {
		tipo,
		fecha_inicio: ahora,
		ultimo_avance: ahora,
		plan,
		indice_ejercicio: 0,
		indice_serie: 0,
		ejecutados: [],
		cancelada_por_dolor: false,
		...(decisiones === undefined ? {} : { decisiones: [...decisiones] }),
		...(vuelta == null ? {} : { vuelta }),
	};
}

// Marca la sesión como cancelada por dolor. El registro con datos parciales
// lo produce después cerrarSesionEnCurso, mismo camino que el cierre normal.
export function cancelarSesionEnCurso(sesion: SesionEnCurso, _ahora: number): SesionEnCurso {
	return { ...sesion, cancelada_por_dolor: true };
}

// `estadosPrevios` se lee fresco de la db al cerrar: no se guarda snapshot
// en SesionEnCurso porque quedaría viejo si hubo bloqueos durante la sesión.
export function cerrarSesionEnCurso(
	sesion: SesionEnCurso,
	estadosPrevios: EstadoEjercicio[],
	ahora: number,
): ResultadoCierre {
	const conAvance = anotarAvance(sesion, ahora);
	const completada: SesionCompletada = {
		id: `sesion-${ahora}`,
		fecha: ahora,
		tipo: sesion.tipo,
		ejercicios: sesion.ejecutados,
		// Piso 0: un reloj que retrocedió (ajuste manual o cambio de huso a
		// mitad de sesión) no dice cuánto duró en realidad, y un negativo
		// persistido para siempre en el historial es peor que un cero.
		duracion_minutos: Math.max(0, Math.round(
			(ahora - conAvance.fecha_inicio - (conAvance.ausencia_ms ?? 0)) / 60_000,
		)),
		cancelada_por_dolor: sesion.cancelada_por_dolor,
		...(sesion.decisiones === undefined ? {} : { decisiones: [...sesion.decisiones] }),
	};

	const previoPorId = new Map(estadosPrevios.map((e) => [e.ejercicio_id, e]));
	// Cero series completadas = no se entrenó nada de ese ejercicio (p.ej.
	// dolor reportado antes de la primera serie, dolor.ts registrarZonasDolor).
	// El registro sigue en sesion.ejercicios para no perder el dato, pero
	// el cierre no le toca el estado: ni fecha, ni reintroducción, ni alta.
	const estados: EstadoEjercicio[] = sesion.ejecutados
		.filter((ejecutado) => ejecutado.series_completadas > 0)
		.map((ejecutado) =>
			estadoTrasCierre(
				ejecutado,
				previoPorId.get(ejecutado.ejercicio_id),
				ahora,
				sesion.vuelta?.cantidades,
			),
		);

	return { sesion: completada, estados };
}

function estadoTrasCierre(
	ejecutado: SesionEnCurso['ejecutados'][number],
	previo: EstadoEjercicio | undefined,
	ahora: number,
	cantidades?: Record<string, number>,
): EstadoEjercicio {
	if (previo) {
		// Reintroducción post-dolor: si estaba en reintroducción,
		// decremento. Al llegar a 0 normalizo a null para que la
		// próxima sesión reciba volumen completo.
		const restantesPrevios = previo.reintroduccion_sesiones_restantes ?? null;
		const restantesNormalizado =
			restantesPrevios !== null && restantesPrevios > 0 ? restantesPrevios - 1 : restantesPrevios;
		const siguientesRestantes =
			restantesNormalizado === 0 ? null : restantesNormalizado;
		return {
			...previo,
			fecha_ultimo_uso: ahora,
			reintroduccion_sesiones_restantes: siguientesRestantes,
		};
	}
	// Primer uso: se crea desde lo planificado. No aplica reintroducción.
	return estadoNuevo(
		ejecutado.ejercicio_id,
		ejecutado.series_planificadas,
		cantidades?.[ejecutado.ejercicio_id] ?? ejecutado.reps_planificadas,
		ahora,
	);
}

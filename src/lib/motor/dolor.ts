// Reportar dolor (parte pura: sustituto, zonas, sustitución) y bloqueos
// vencidos. El bloqueo y el historial_dolor viven en lib/db; aquí solo
// los cálculos puros. Consumidores: F-04 (modal de dolor), arranque.

import type {
	Ejercicio,
	EjercicioPlanificado,
	EstadoEjercicio,
	IdRegla,
	Objetivo,
	Perfil,
	SesionEnCurso,
	Zona,
} from './schema.js';
import { motivosDelSustituto } from './motivos.js';
import { ordenarParaSeleccion } from './seleccion.js';
import { grupoDePatron, nivelNumerico } from './evaluacion.js';
import { calcularRepsPlanificadas } from './generador.js';
import { esMovimientoFuera } from './movimientos-fuera.js';
import { crearEjecutado, ejercicioDeUltimaSerie } from './serie.js';
import { rules } from './reglas.js';

export type PerfilParaSustituto = Pick<
	Perfil,
	'evaluacion_por_patron' | 'zonas_dolor_preexistente' | 'tiene_anclaje' | 'movimientos_fuera'
>;

// El sustituto viaja con la regla que lo eligió: R-DOL-02 si vino del
// mapa curado del ejercicio, R-DOL-03 si se buscó en el catálogo.
export type Sustituto = Ejercicio & { regla: IdRegla };

// Primero el mapa `sustituciones` del propio ejercicio, que solo da
// prioridad: un candidato del mapa que no pasa el predicado se salta y la
// búsqueda sigue con la zona siguiente y después con el catálogo. El orden
// del catálogo no cambia y gana el de uso menos reciente. `plan` es opcional
// para no forzar a los llamadores existentes. null = pool agotado: la UI
// ofrece el menú ALG-07.
export function buscarSustituto(
	ejercicio: Ejercicio,
	zonas: Zona[],
	catalogo: Ejercicio[],
	estados: EstadoEjercicio[],
	perfil: PerfilParaSustituto,
	plan: readonly EjercicioPlanificado[] = [],
): Sustituto | null {
	const bloqueados = new Set(estados.filter((e) => e.bloqueado).map((e) => e.ejercicio_id));
	const enPlan = new Set(plan.map((p) => p.ejercicio_id));
	const zonasProhibidas = new Set([...zonas, ...perfil.zonas_dolor_preexistente]);
	const tope = Math.min(
		nivelNumerico(ejercicio.nivel_requerido),
		nivelNumerico(perfil.evaluacion_por_patron[grupoDePatron(ejercicio.patron)]),
	);

	const progresiones = new Set<string>();
	let actual: Ejercicio | undefined = ejercicio;
	while (actual !== undefined) {
		const siguienteId: string | null = actual.progresion_id;
		if (siguienteId === null || progresiones.has(siguienteId)) break;
		progresiones.add(siguienteId);
		actual = catalogo.find((e) => e.id === siguienteId);
	}

	const esSeguro = (candidato: Ejercicio): boolean =>
		candidato.patron === ejercicio.patron &&
		candidato.id !== ejercicio.id &&
		!bloqueados.has(candidato.id) &&
		!enPlan.has(candidato.id) &&
		(!candidato.requiere_anclaje || perfil.tiene_anclaje) &&
		candidato.zonas_involucradas.every((z) => !zonasProhibidas.has(z)) &&
		nivelNumerico(candidato.nivel_requerido) <= tope &&
		!progresiones.has(candidato.id) &&
		!esMovimientoFuera(candidato, perfil, catalogo);

	for (const zona of zonas) {
		const candidatoId = ejercicio.sustituciones[zona];
		if (candidatoId === undefined) continue;
		const candidato = catalogo.find((e) => e.id === candidatoId);
		if (candidato !== undefined && esSeguro(candidato)) {
			return { ...candidato, regla: 'R-DOL-02' };
		}
	}

	const candidatos = catalogo.filter(esSeguro);
	if (candidatos.length === 0) return null;
	const elegido = ordenarParaSeleccion(candidatos, estados)[0];
	return { ...elegido, regla: 'R-DOL-03' };
}

function ejecutadoEnCurso(
	sesion: SesionEnCurso,
	desdeDescanso: boolean,
	llamador: string,
): { ejecutados: SesionEnCurso['ejecutados']; indice: number } {
	if (sesion.indice_ejercicio >= sesion.plan.length) {
		throw new Error(`${llamador}: no hay ejercicio en curso`);
	}
	const slot = desdeDescanso
		? ejercicioDeUltimaSerie(sesion)
		: sesion.plan[sesion.indice_ejercicio];
	if (slot === null) {
		throw new Error(`${llamador}: no hay serie registrada`);
	}
	const id = slot.ejercicio_id;
	const ejecutados = [...sesion.ejecutados];
	let i = ejecutados.findIndex((e) => e.ejercicio_id === id);
	if (i === -1) {
		ejecutados.push(crearEjecutado(sesion));
		i = ejecutados.length - 1;
	}
	return { ejecutados, indice: i };
}

// Deja constancia de las zonas reportadas en el EjercicioEjecutado del
// ejercicio actual (creándolo si el dolor llegó antes de la primera
// serie). Se invoca ANTES de sustituir o de cancelar.
export function registrarZonasDolor(
	sesion: SesionEnCurso,
	zonas: Zona[],
	desdeDescanso = false,
): SesionEnCurso {
	const { ejecutados, indice: i } = ejecutadoEnCurso(sesion, desdeDescanso, 'registrarZonasDolor');
	const actual = ejecutados[i];
	const nuevas = zonas.filter((z) => !actual.zonas_dolor_reportadas.includes(z));
	ejecutados[i] = {
		...actual,
		zonas_dolor_reportadas: [...actual.zonas_dolor_reportadas, ...nuevas],
	};
	return { ...sesion, ejecutados };
}

// Corrige el reporte que se está haciendo (segunda confirmación tras
// "Revisar mis zonas"): quita las zonas que este reporte ya había
// marcado y ya no confirma, y agrega las nuevas. Las zonas de reportes
// anteriores (las que no están en `zonasPreviasDelReporte`) no se tocan.
// No reemplaza registrarZonasDolor: esa acumula porque cada reporte
// cuenta, esta corrige el mismo reporte.
export function corregirZonasDolor(
	sesion: SesionEnCurso,
	zonasPreviasDelReporte: Zona[],
	zonasConfirmadas: Zona[],
	desdeDescanso = false,
): SesionEnCurso {
	const { ejecutados, indice: i } = ejecutadoEnCurso(sesion, desdeDescanso, 'corregirZonasDolor');
	const actual = ejecutados[i];
	const previas = new Set(zonasPreviasDelReporte);
	const confirmadas = new Set(zonasConfirmadas);
	const corregidas = actual.zonas_dolor_reportadas.filter(
		(z) => !previas.has(z) || confirmadas.has(z),
	);
	for (const z of zonasConfirmadas) {
		if (!previas.has(z) && !corregidas.includes(z)) corregidas.push(z);
	}
	ejecutados[i] = { ...actual, zonas_dolor_reportadas: corregidas };
	return { ...sesion, ejecutados };
}

// Reemplaza el ejercicio actual del plan por el sustituto: series, rir
// y descanso se heredan del slot reemplazado; las reps salen de la misma
// cuenta del plan, con el objetivo del perfil. La cuenta de series arranca
// de 0.
export function aplicarSustitucion(
	sesion: SesionEnCurso,
	sustituto: Sustituto,
	estados: EstadoEjercicio[],
	objetivo: Objetivo,
	_ahora: number,
): SesionEnCurso {
	if (sesion.indice_ejercicio >= sesion.plan.length) {
		throw new Error('aplicarSustitucion: no hay ejercicio en curso');
	}
	const slot = sesion.plan[sesion.indice_ejercicio];
	const estado = estados.find((e) => e.ejercicio_id === sustituto.id);
	const completa = calcularRepsPlanificadas(estado, sustituto, objetivo);
	const motivos = motivosDelSustituto(sustituto.regla, estado, sustituto, objetivo);
	const vuelta = sesion.vuelta;
	const reducido = vuelta !== undefined && !motivos.includes('R-CAN-05');
	const plan = [...sesion.plan];
	plan[sesion.indice_ejercicio] = {
		...slot,
		ejercicio_id: sustituto.id,
		reps_objetivo: reducido
			? Math.max(1, Math.floor((completa * vuelta.porcentaje) / 100))
			: completa,
		motivos: reducido ? [...motivos, 'R-CAN-08'] : motivos,
	};
	return {
		...sesion,
		plan,
		indice_serie: 0,
		...(vuelta === undefined ? {} : {
			vuelta: {
				...vuelta,
				cantidades: { ...vuelta.cantidades, [sustituto.id]: completa },
			},
		}),
	};
}

// Bloqueos cuya fecha_revision ya venció, para que la UI pregunte al
// usuario al inicio de la sesión. La resolución es escritura de lib/db.
export function bloqueosVencidos(estados: EstadoEjercicio[], ahora: number): EstadoEjercicio[] {
	return estados.filter(
		(e) => e.bloqueado && e.fecha_revision !== null && ahora >= e.fecha_revision,
	);
}

// Desbloquea el ejercicio y arranca la reintroducción gradual. El flag
// `bloqueado` y los campos de bloqueo los limpia la db en la misma
// transacción; aquí solo se ocupa del campo de reintroducción y limpia
// la bandera para que `generarSesion` lo elija del pool.
export function reactivarEjercicio(estado: EstadoEjercicio): EstadoEjercicio {
	return {
		...estado,
		bloqueado: false,
		razon_bloqueo: null,
		fecha_bloqueo: null,
		fecha_revision: null,
		reintroduccion_sesiones_restantes: rules.dolor['RULE-DOLOR-REINTRO-SESIONES'],
	};
}

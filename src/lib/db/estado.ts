// Consultas y actualizaciones para el almacen estado_ejercicios.
import type { EstadoEjercicio, Zona } from '$lib/motor/schema';
import { db, generarId } from './db';
import { crearError } from '$lib/errores/crear';
import { rules } from '$lib/motor/reglas';
import { reactivarEjercicio } from '$lib/motor/dolor';
import { idBaseDe } from '$lib/motor/variante-actual';
import { obtenerEjercicio } from '$lib/catalogo/consultas';
import { obtenerCatalogo } from '$lib/catalogo/estado';
import { DIA_MS } from '$lib/motor/dias';

// Prefijo técnico de razon_bloqueo; Inicio lo recorta al mostrar
// la zona (la constante es la fuente única del string).
export const PREFIJO_RAZON_DOLOR = 'Dolor en ';

export async function obtenerEstadosTodos(): Promise<EstadoEjercicio[]> {
	try {
		return await db.estado_ejercicios.toArray();
	} catch (error) {
		throw crearError('ERR-DB-READ', 'Error al obtener estados', error);
	}
}

export async function obtenerEstado(ejercicio_id: string): Promise<EstadoEjercicio | undefined> {
	try {
		return await db.estado_ejercicios.get(ejercicio_id);
	} catch (error) {
		throw crearError('ERR-DB-READ', 'Error al obtener estado', error);
	}
}

export async function obtenerEstadosBloqueados(): Promise<EstadoEjercicio[]> {
	try {
		return await db.estado_ejercicios.filter((e) => e.bloqueado).toArray();
	} catch (error) {
		throw crearError('ERR-DB-READ', 'Error al obtener estados bloqueados', error);
	}
}

// Guarda la cantidad de un ejercicio. No decide variantes: un ajuste de
// repeticiones sobre un respaldo no debe mover la variante actual.
export async function guardarEstado(estado: EstadoEjercicio): Promise<void> {
	try {
		await db.estado_ejercicios.put(estado);
	} catch (error) {
		throw crearError('ERR-DB-WRITE', 'Error al guardar estado de ejercicio', error);
	}
}

// Aceptar un cambio de variante escribe el perfil y el estado en una
// transacción. Si el destino ya tenía estado, conserva sus repeticiones,
// series y fechas; si no, guarda el estado nuevo que trae el motor.
export async function cambiarVarianteActual(estado: EstadoEjercicio): Promise<void> {
	try {
		await db.transaction('rw', db.estado_ejercicios, db.perfil, async () => {
			const ejercicio = obtenerEjercicio(estado.ejercicio_id);
			if (!ejercicio) {
				await db.estado_ejercicios.put(estado);
				return;
			}
			const perfil = await db.perfil.get(1);
			if (!perfil) {
				await db.estado_ejercicios.put(estado);
				return;
			}
			const base = idBaseDe(ejercicio, [...obtenerCatalogo()]);
			const previo = await db.estado_ejercicios.get(estado.ejercicio_id);
			await db.estado_ejercicios.put(previo ?? estado);
			await db.perfil.put({
				...perfil,
				variantes_actuales: { ...(perfil.variantes_actuales ?? {}), [base]: estado.ejercicio_id },
			});
		});
	} catch (error) {
		throw crearError('ERR-DB-WRITE', 'Error al cambiar la variante actual', error);
	}
}

// Transacción atómica: bloquea ejercicio y registra dolor. El upsert
// cubre el caso de dolor en un ejercicio sin fila previa (un update()
// de Dexie sería no-op silencioso y el bloqueo se perdería).
export async function bloquearEjercicio(ejercicio_id: string, zonas: Zona[], ahora: number): Promise<void> {
	try {
		await db.transaction('rw', db.estado_ejercicios, db.historial_dolor, async () => {
			const fila = await db.estado_ejercicios.get(ejercicio_id);
			const bloqueo = {
				bloqueado: true,
				razon_bloqueo: PREFIJO_RAZON_DOLOR + zonas.join(', '),
				fecha_bloqueo: ahora,
				fecha_revision: ahora + rules.dolor['RULE-DOLOR-BLOQUEO-DIAS'] * DIA_MS,
			};
			if (fila) {
				await db.estado_ejercicios.put({ ...fila, ...bloqueo });
			} else {
				// Primer contacto: la fila nace bloqueada. Fallback 0 solo
				// ocurre en tests sin catálogo cargado.
				await db.estado_ejercicios.put({
					ejercicio_id,
					series_objetivo: 3,
					reps_objetivo: obtenerEjercicio(ejercicio_id)?.reps_iniciales ?? 0,
					fecha_ultimo_uso: null,
					...bloqueo,
				});
			}
			await db.historial_dolor.add({
				id: generarId(),
				ejercicio_id,
				zonas,
				fecha: ahora,
				estado: 'bloqueado',
			});
		});
	} catch (error) {
		throw crearError('ERR-DB-WRITE', 'Error al bloquear ejercicio', error);
	}
}

// Transacción atómica: amplia el bloqueo ya registrado con el conjunto
// completo de zonas. Reescribe razon_bloqueo y actualiza la última
// entrada del historial del ejercicio en vez de agregar otra: una sola
// entrada por episodio, no una por confirmación. Si no hubiera entrada
// previa, la crea (misma razón que el upsert de bloquearEjercicio: un
// update de Dexie sería no-op silencioso y se perdería el registro).
export async function ampliarBloqueo(ejercicio_id: string, zonas: Zona[], ahora: number): Promise<void> {
	try {
		await db.transaction('rw', db.estado_ejercicios, db.historial_dolor, async () => {
			await db.estado_ejercicios.update(ejercicio_id, {
				razon_bloqueo: PREFIJO_RAZON_DOLOR + zonas.join(', '),
			});
			const historial = await db.historial_dolor
				.where('ejercicio_id')
				.equals(ejercicio_id)
				.reverse()
				.sortBy('fecha');
			const ultima = historial[0];
			if (ultima) {
				await db.historial_dolor.update(ultima.id, { zonas });
			} else {
				await db.historial_dolor.add({
					id: generarId(),
					ejercicio_id,
					zonas,
					fecha: ahora,
					estado: 'bloqueado',
				});
			}
		});
	} catch (error) {
		throw crearError('ERR-DB-WRITE', 'Error al ampliar bloqueo', error);
	}
}

// Reprograma la fecha_revision sin tocar historial_dolor (single-table).
export async function reprogramarRevision(ejercicio_id: string, ahora: number): Promise<void> {
	try {
		await db.estado_ejercicios.update(ejercicio_id, {
			fecha_revision: ahora + rules.dolor['RULE-DOLOR-BLOQUEO-DIAS'] * DIA_MS,
		});
	} catch (error) {
		throw crearError('ERR-DB-WRITE', 'Error al reprogramar revision', error);
	}
}

// Transacción atómica: desbloquea y registra resolución. La pura
// `reactivarEjercicio` del motor calcula los campos de reintroducción;
// la db solo lee, aplica con `ahora` para `fecha_revision` y persiste.
// La fecha se sobreescribe aquí (la pura la pone en null) para que la
// pantalla muestre cuando se resolvió el bloqueo.
export async function marcarResuelto(ejercicio_id: string, ahora: number): Promise<void> {
	try {
		await db.transaction('rw', db.estado_ejercicios, db.historial_dolor, async () => {
			const fila = await db.estado_ejercicios.get(ejercicio_id);
			if (fila) {
				const reactivado = reactivarEjercicio(fila);
				await db.estado_ejercicios.put({
					...reactivado,
					fecha_revision: ahora,
				});
			}
			await db.historial_dolor.add({
				id: generarId(),
				ejercicio_id,
				zonas: [],
				fecha: ahora,
				estado: 'resuelto',
			});
		});
	} catch (error) {
		throw crearError('ERR-DB-WRITE', 'Error al marcar resuelto', error);
	}
}

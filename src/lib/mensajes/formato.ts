// Funciones de formato de tiempo, cantidad, semanas y días.
export type Unidad = 'repeticiones' | 'segundos';

/** Duración en segundos a texto en español. Minutos exactos: sin "0 segundos". */
export function formatearTiempo(segundos: number): string {
	if (segundos < 60) {
		return `${segundos} ${segundos === 1 ? 'segundo' : 'segundos'}`;
	}
	const mins = Math.floor(segundos / 60);
	const secs = segundos % 60;
	const parteMin = `${mins} ${mins === 1 ? 'minuto' : 'minutos'}`;
	if (secs === 0) return parteMin;
	const parteSec = `${secs} ${secs === 1 ? 'segundo' : 'segundos'}`;
	return `${parteMin} ${parteSec}`;
}

/** Duración de una sesión terminada: menos de un minuto no se dice en segundos. */
export function formatearDuracionSesion(minutos: number): string {
	if (minutos < 1) {
		return 'menos de 1 minuto';
	}
	return formatearTiempo(minutos * 60);
}

/** Tiempo total entrenado en horas y minutos. */
export function formatearTiempoTotal(minutos: number): string {
	if (minutos < 1) return 'menos de 1 minuto';
	const horas = Math.floor(minutos / 60);
	const resto = minutos % 60;
	const parteHoras = horas === 1 ? '1 hora' : `${horas} horas`;
	if (horas === 0) return `${resto} ${resto === 1 ? 'minuto' : 'minutos'}`;
	if (resto === 0) return parteHoras;
	return `${parteHoras} y ${resto} ${resto === 1 ? 'minuto' : 'minutos'}`;
}

/** Reloj de cuenta atrás: minutos y segundos con dos cifras, sin bajar de cero. */
export function formatearReloj(segundos: number): string {
	const total = Math.max(0, Math.floor(segundos));
	const minutos = Math.floor(total / 60);
	const segundosParte = total % 60;
	return `${minutos}:${String(segundosParte).padStart(2, '0')}`;
}

/** Cantidad con su unidad en español neutro. 'segundos' delega en formatearTiempo. */
export function formatearCantidad(n: number, unidad: Unidad, porLado = false): string {
	const texto = unidad === 'segundos'
		? formatearTiempo(n)
		: `${n} ${n === 1 ? 'repetición' : 'repeticiones'}`;
	return porLado ? `${texto} por lado` : texto;
}

/** Plural de "semana" en español neutro. */
export function formatearSemanas(n: number): string {
	return `${n} ${n === 1 ? 'semana' : 'semanas'}`;
}

/** Plural de "dia" en español neutro. */
export function formatearDias(n: number): string {
	return `${n} ${n === 1 ? 'día' : 'días'}`;
}

/** Enumeración con "y" al final. Intl.ListFormat da el formato del idioma. */
export function enlistar(valores: string[]): string {
	if (typeof Intl.ListFormat === 'function') {
		return new Intl.ListFormat('es', { type: 'conjunction' }).format(valores);
	}
	if (valores.length < 2) return valores[0] ?? '';
	return `${valores.slice(0, -1).join(', ')} y ${valores[valores.length - 1]}`;
}

/** Día de la semana en minúscula, para «La última vez fue el martes». */
export function formatearDiaSemana(fecha: number): string {
	return new Intl.DateTimeFormat('es', { weekday: 'long' }).format(fecha);
}

/** Fecha corta de la primera sesión: día y mes, y el año si no es el actual. */
export function formatearFechaCorta(fecha: number, ahora: number): string {
	const texto = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long' }).format(fecha);
	const anio = new Date(fecha).getFullYear();
	return anio === new Date(ahora).getFullYear() ? texto : `${texto} de ${anio}`;
}

/** Hora local con dos cifras y reloj de 24 horas, para las filas repetidas. */
export function formatearHora(fecha: number): string {
	const momento = new Date(fecha);
	return `${String(momento.getHours()).padStart(2, '0')}:${String(momento.getMinutes()).padStart(2, '0')}`;
}

/** Fecha del historial en palabras. El año solo aparece si no es el actual. */
export function formatearFechaHistorial(fecha: number, ahora: number): string {
	const partes = new Intl.DateTimeFormat('es', {
		weekday: 'long',
		day: 'numeric',
		month: 'long',
	}).formatToParts(fecha);
	const valor = (tipo: string): string => partes.find((p) => p.type === tipo)?.value ?? '';
	const dia = valor('weekday');
	const texto = `${dia.charAt(0).toUpperCase()}${dia.slice(1)} ${valor('day')} de ${valor('month')}`;
	const anio = new Date(fecha).getFullYear();
	return anio === new Date(ahora).getFullYear() ? texto : `${texto} de ${anio}`;
}

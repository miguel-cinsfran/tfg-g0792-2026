// Funciones de formato de tiempo, cantidad, semanas, días y decimales.
export type Unidad = 'repeticiones' | 'segundos';

/** Decimal con coma para lo visible: 2,5. Sin decimales si es entero. */
const FORMATO_DECIMAL_ES = new Intl.NumberFormat('es', { maximumFractionDigits: 1 });

export function formatearDecimal(valor: number): string {
	return FORMATO_DECIMAL_ES.format(valor);
}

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

/** Reloj de cuenta atrás: minutos y segundos con dos cifras, sin bajar de cero. */
export function formatearReloj(segundos: number): string {
	const total = Math.max(0, Math.floor(segundos));
	const minutos = Math.floor(total / 60);
	const segundosParte = total % 60;
	return `${minutos}:${String(segundosParte).padStart(2, '0')}`;
}

/** Cantidad con su unidad en español neutro. 'segundos' delega en formatearTiempo. */
export function formatearCantidad(n: number, unidad: Unidad): string {
	if (unidad === 'segundos') return formatearTiempo(n);
	return `${n} ${n === 1 ? 'repetición' : 'repeticiones'}`;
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

/** Línea de un ejercicio del historial, con la unidad que corresponda. */
export function formatearLineaHistorial(
	nombre: string,
	planificadas: number,
	completadas: number,
	reps: number[],
	unidad: Unidad | null,
): string {
	if (completadas === 0) return `${nombre}: 0 de ${planificadas} series`;
	const singular = reps.length === 1 && reps[0] === 1;
	const palabra = unidad === null ? '' : unidad === 'segundos'
		? (singular ? ' segundo' : ' segundos')
		: (singular ? ' repetición' : ' repeticiones');
	const iguales = completadas === planificadas && new Set(reps).size === 1;
	const valor = iguales
		? `${completadas} ${completadas === 1 ? 'serie' : 'series'} de ${reps[0]}${palabra}`
		: `${enlistar(reps.map(String))}${palabra}${completadas < planificadas ? `, ${completadas} de ${planificadas} series` : ''}`;
	return `${nombre}: ${valor}`;
}

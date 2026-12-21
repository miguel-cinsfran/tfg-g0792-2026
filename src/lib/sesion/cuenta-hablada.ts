// Qué se dice en cada segundo de una cuenta regresiva. Sin Svelte ni
// sonido: el Temporizador y el piloto llaman a estas funciones y así la
// regla vive en un solo lugar.

import { formatearTiempo, M } from '$lib/mensajes/ui';

// Hitos de voz: múltiplos de 30 menores que el total si pasa de 60, y el
// 10 si pasa de 10. Un hito que cae en los últimos cinco segundos se calla:
// ahí ya habla la cuenta, que no puede competir con otra frase.
function hitosDe(total: number): number[] {
	const hitos: number[] = [];
	if (total > 60) {
		for (let h = Math.floor(total / 30) * 30; h >= 30; h -= 30) {
			if (h < total && total - h >= 5) hitos.push(h);
		}
	}
	if (total - 10 >= 5) hitos.push(10);
	return hitos;
}

// Texto que se anuncia cuando quedan `restantes` segundos de una cuenta
// de `total`, o null si ese segundo no se anuncia. Con `soloFinal` solo
// dice los últimos cinco segundos: la preparación ya dijo su duración.
export function anuncioDeCuenta(
	total: number,
	restantes: number,
	{ soloFinal }: { soloFinal: boolean },
): string | null {
	if (restantes <= 0 || restantes >= total) return null;
	// El número solo, sin «segundos»: TalkBack lo dice antes de que
	// llegue el siguiente segundo. En una preparación de diez segundos
	// se arranca en tres para no cortar el aviso que la presentó.
	const desde = soloFinal && total === 10 ? 3 : 5;
	if (restantes <= desde) return String(restantes);
	if (!soloFinal && hitosDe(total).includes(restantes)) {
		return M.componentes.temporizador.faltan(formatearTiempo(restantes));
	}
	return null;
}

// Cada dígito se cuenta como seis letras: al leer cifras la voz se detiene
// más que en una letra, y contarlas como una deja el carril corto.
export function duracionHablada(texto: string): number {
	let letras = 0;
	for (const caracter of texto) letras += /\d/.test(caracter) ? 6 : 1;
	return Math.max(300, letras * 80);
}

// La primera opción que termina antes del plazo, o la última si ninguna
// cabe. Las opciones van de la más larga a la más corta.
export function fraseQueCabe(opciones: string[], ms: number): string {
	return opciones.find((texto) => duracionHablada(texto) <= ms) ?? opciones[opciones.length - 1] ?? '';
}

// Lo que muestra el texto solo para el lector junto al número visible.
// En cuentas largas baja de diez en diez redondeando hacia arriba, para
// no anunciar menos de lo que falta y que TalkBack no lea cada segundo;
// en pausa dice lo que falta exacto.
export function restantesParaLector(total: number, restantes: number, enPausa: boolean): number {
	if (enPausa) return restantes;
	if (total <= 10) return total;
	if (restantes >= total) return total;
	return Math.min(total, Math.ceil(restantes / 10) * 10);
}

// La línea que acompaña al número visible: el mismo texto estable para
// el descanso y para la cuenta del piloto, con el tiempo en singular.
export function textoParaLector(
	etiqueta: string,
	total: number,
	restantes: number,
	enPausa: boolean,
): string {
	return `${etiqueta}: ${formatearTiempo(restantesParaLector(total, restantes, enPausa))}`;
}

// Segundo restante en que suena la mitad de un ejercicio por tiempo,
// redondeada hacia abajo; null si el ejercicio dura menos de 10 s.
export function segundoDeMitad(total: number): number | null {
	return total >= 10 ? Math.floor(total / 2) : null;
}

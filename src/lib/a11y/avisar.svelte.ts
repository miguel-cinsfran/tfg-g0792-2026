// Canal único para avisar al usuario: anuncia al lector (polite o
// assertive según tipo) Y empuja al store del aviso visible (espejo
// en pantalla con aria-hidden, así no se duplica la voz). El contrato
// de la región aria-live global no cambia; este módulo la USA. Además
// suena: listo en éxito y error en error, salvo que se pase otro
// sonido o null para callar.
import { anunciarPolite, anunciarAssertive } from './live-region';
import { sonar, type EventoSonido } from '$lib/sonido/reproducir';

export type TipoAviso = 'exito' | 'error';

export interface Aviso {
	mensaje: string;
	tipo: TipoAviso;
	// Cambia con cada `avisar` para que el componente reinicie su timer.
	id: number;
}

let aviso = $state<Aviso | null>(null);
let contador = 0;

/** Lee el aviso visible actual. Reactivo via $state. */
export function obtenerAvisoVisible(): Aviso | null {
	return aviso;
}

export function avisar(
	mensaje: string,
	tipo: TipoAviso = 'exito',
	sonido: EventoSonido | null = tipo === 'error' ? 'error' : 'listo'
): void {
	if (mensaje === '') return;
	contador = contador + 1;
	aviso = { mensaje, tipo, id: contador };
	if (tipo === 'error') {
		anunciarAssertive(mensaje);
	} else {
		anunciarPolite(mensaje);
	}
	if (sonido !== null) sonar(sonido);
}

/** Limpia el aviso visible. La región aria-live mantiene su contrato propio. */
export function limpiarAvisoVisible(): void {
	aviso = null;
}

/** Solo para tests: reinicia el módulo. */
export function resetearAvisoVisible(): void {
	aviso = null;
	contador = 0;
}

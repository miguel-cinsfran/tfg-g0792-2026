// Traduce un error al texto que la persona ya oía y lo deja guardado.
// respaldo es el código que sabía quien atrapó el error, por si e no trae
// uno propio. El texto de mensajePara no cambia: el guardado es aparte.
import { codigoDe, guardarError } from './registro';
import { mensajePara } from './mensajes';

export function textoDeError(e: unknown, respaldo: string): string {
	const code = codigoDe(e, respaldo);
	guardarError(e, undefined, code);
	return mensajePara(code);
}

// La voz del teléfono dice lo mismo que el lector cuando no hay lector
// activo. Consulta el lector antes de cada frase: así también calla si se
// enciende a mitad de la sesión.

import { QueueStrategy, TextToSpeech } from '@capacitor-community/text-to-speech';
import { registerPlugin } from '@capacitor/core';
import { leerModoSesion } from '$lib/sesion/ajustes-sesion';
import { velocidadVoz, volumenVoz, vozActivada } from './ajustes-voz';

type LectorDePantalla = {
	activo: () => Promise<{ activo: boolean }>;
};

const lector = registerPlugin<LectorDePantalla>('LectorDePantalla');
const IDIOMAS = ['es-US', 'es-MX', 'es-419', 'es-ES'];

let abierta = false;
let version = 0;
let idioma: Promise<string | null> | null = null;

function invalidar(): void {
	version += 1;
}

function callar(): void {
	invalidar();
	void TextToSpeech.stop().catch(() => {
		// Un motor que no responde no puede frenar la sesión.
	});
}

export function abrirVoz(): void {
	abierta = true;
	invalidar();
	void idiomaDisponible();
}

export function cerrarVoz(): void {
	abierta = false;
	idioma = null;
	callar();
}

export function callarVoz(): void {
	callar();
}

// El motor tarda en arrancar: un idioma nulo no se recuerda, se busca
// otra vez en la frase siguiente.
function idiomaDisponible(): Promise<string | null> {
	if (idioma === null) {
		idioma = TextToSpeech.getSupportedLanguages()
			.then(({ languages }) => IDIOMAS.find((nombre) => languages.includes(nombre)) ?? null)
			.catch(() => null);
	}
	return idioma;
}

async function hablar(texto: string, espera: boolean, orden: number): Promise<void> {
	let conLector: boolean;
	try {
		const respuesta = await lector.activo();
		conLector = respuesta.activo;
	} catch {
		return;
	}
	if (orden !== version || conLector) return;
	const consulta = idiomaDisponible();
	const elegido = await consulta;
	if (elegido === null && idioma === consulta) idioma = null;
	if (orden !== version || elegido === null) return;
	try {
		await TextToSpeech.speak({
			text: texto,
			lang: elegido,
			rate: velocidadVoz(),
			volume: volumenVoz(),
			queueStrategy: espera ? QueueStrategy.Add : QueueStrategy.Flush
		});
	} catch {
		// Un error de la voz nunca llega a la pantalla ni frena el reloj.
	}
}

export async function decirConVoz(texto: string, espera: boolean): Promise<void> {
	if (texto.length === 0) return;
	if (!abierta || leerModoSesion() !== 'automatico' || !vozActivada()) return;
	if (!espera) callar();
	const orden = version;
	await hablar(texto, espera, orden);
}

// La muestra de Configuración suena sin sesión y sin mirar el modo.
export async function decirMuestraVoz(texto: string): Promise<void> {
	if (texto.length === 0) return;
	callar();
	const orden = version;
	await hablar(texto, false, orden);
}

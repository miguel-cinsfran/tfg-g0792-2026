import { rules } from '$lib/motor/reglas';
import { leerTexto, guardarTexto } from '$lib/preferencias/guardadas';

export type ModoSesion = 'manual' | 'automatico';
export type Velocidad = 'rapido' | 'normal' | 'lento';

const CLAVE_MODO = 'modo-sesion';
const CLAVE_SEG_POR_REP = 'sesion-seg-por-rep';
const CLAVE_PREPARACION = 'sesion-preparacion-seg';

const MODO_POR_DEFECTO: ModoSesion = 'automatico';
const VELOCIDAD_POR_DEFECTO: Velocidad = 'normal';

export const SEGUNDOS_POR_VELOCIDAD: Record<Velocidad, number> = {
	rapido: 2,
	normal: 3,
	lento: 4
};

export const PREPARACION_MINIMA = 10;
export const PREPARACION_MAXIMA = 60;
const PREPARACION_PASO = 5;

function esModo(valor: string | null): valor is ModoSesion {
	return valor === 'manual' || valor === 'automatico';
}

export function leerModoSesion(): ModoSesion {
	const crudo = leerTexto(CLAVE_MODO);
	if (esModo(crudo)) return crudo;
	return MODO_POR_DEFECTO;
}

export function guardarModoSesion(modo: ModoSesion): void {
	if (!esModo(modo)) return;
	guardarTexto(CLAVE_MODO, modo);
}

function segundosDePreparacionPorDefecto(): number {
	return rules.sesion['RULE-SESION-PREPARACION-SEG'];
}

function esVelocidad(valor: string | null): valor is Velocidad {
	return valor === 'rapido' || valor === 'normal' || valor === 'lento';
}

// A igual distancia de dos opciones gana la que queda del lado de normal.
function velocidadMasCercana(valor: number): Velocidad {
	if (valor < 2.5) return 'rapido';
	if (valor <= 3.5) return 'normal';
	return 'lento';
}

function esPreparacionValida(valor: number): boolean {
	if (!Number.isFinite(valor)) return false;
	if (!Number.isInteger(valor)) return false;
	if (valor < PREPARACION_MINIMA || valor > PREPARACION_MAXIMA) return false;
	return valor % PREPARACION_PASO === 0;
}

// Los valores guardados con un mínimo más bajo se suben al mínimo actual.
function normalizarPreparacion(valor: number): number {
	if (
		Number.isInteger(valor) &&
		valor >= PREPARACION_PASO &&
		valor < PREPARACION_MINIMA &&
		valor % PREPARACION_PASO === 0
	) {
		return PREPARACION_MINIMA;
	}
	return valor;
}

export function leerVelocidad(): Velocidad {
	const crudo = leerTexto(CLAVE_SEG_POR_REP);
	if (crudo === null) return VELOCIDAD_POR_DEFECTO;
	const valor = Number(crudo);
	if (!Number.isFinite(valor) || valor <= 0) return VELOCIDAD_POR_DEFECTO;
	return velocidadMasCercana(valor);
}

export function guardarVelocidad(velocidad: Velocidad): void {
	if (!esVelocidad(velocidad)) return;
	guardarTexto(CLAVE_SEG_POR_REP, String(SEGUNDOS_POR_VELOCIDAD[velocidad]));
}

export function leerSegundosPorRepeticion(): number {
	return SEGUNDOS_POR_VELOCIDAD[leerVelocidad()];
}

// En manual la persona lleva el ritmo y la estimación usa la cota de la regla.
export function segundosParaEstimar(): number {
	return leerModoSesion() === 'manual'
		? rules.presupuesto['RULE-PRESUPUESTO-SEG-POR-REPETICION']
		: leerSegundosPorRepeticion();
}

export function leerSegundosDePreparacion(): number {
	const defecto = segundosDePreparacionPorDefecto();
	const crudo = leerTexto(CLAVE_PREPARACION);
	if (crudo === null) return defecto;
	const valor = normalizarPreparacion(Number(crudo));
	if (!esPreparacionValida(valor)) return defecto;
	return valor;
}

export function guardarSegundosDePreparacion(valor: number): void {
	if (!esPreparacionValida(valor)) return;
	guardarTexto(CLAVE_PREPARACION, String(valor));
}

export function subirSegundosDePreparacion(): number {
	const siguiente = Math.min(PREPARACION_MAXIMA, leerSegundosDePreparacion() + PREPARACION_PASO);
	guardarSegundosDePreparacion(siguiente);
	return siguiente;
}

export function bajarSegundosDePreparacion(): number {
	const siguiente = Math.max(PREPARACION_MINIMA, leerSegundosDePreparacion() - PREPARACION_PASO);
	guardarSegundosDePreparacion(siguiente);
	return siguiente;
}

import { AJUSTES } from '$lib/preferencias/ajustes';

export const HORA_POR_DEFECTO = '18:00';

export const DIAS_PROPUESTOS: Record<number, readonly number[]> = {
	2: [1, 4],
	3: [1, 3, 5],
	4: [1, 2, 4, 5],
	5: [1, 2, 3, 4, 5],
};

export const HORA_VALIDA = /^([01]\d|2[0-3]):[0-5]\d$/;

export function leerActivados(): boolean {
	return AJUSTES.recordatorios.activados.leer();
}

export function guardarActivados(valor: boolean): void {
	AJUSTES.recordatorios.activados.guardar(valor);
}

export function leerAvisarRacha(): boolean {
	return AJUSTES.recordatorios.avisarRacha.leer();
}

export function guardarAvisarRacha(valor: boolean): void {
	AJUSTES.recordatorios.avisarRacha.guardar(valor);
}

export function leerDias(diasSemana: number): number[] {
	const crudo = AJUSTES.recordatorios.dias.leer();
	if (crudo !== null) {
		const validos = new Set<number>();
		for (const parte of crudo.split(',')) {
			const numero = Number(parte.trim());
			if (Number.isInteger(numero) && numero >= 1 && numero <= 7) validos.add(numero);
		}
		if (validos.size > 0) return [...validos].sort((a, b) => a - b);
		if (crudo.trim() === '') return [];
	}
	return [...(DIAS_PROPUESTOS[diasSemana] ?? DIAS_PROPUESTOS[3])];
}

export function guardarDias(dias: number[]): void {
	AJUSTES.recordatorios.dias.guardar([...dias].sort((a, b) => a - b).join(','));
}

export function leerHora(): string {
	const crudo = AJUSTES.recordatorios.hora.leer();
	return crudo !== null && HORA_VALIDA.test(crudo) ? crudo : HORA_POR_DEFECTO;
}

export function guardarHora(hora: string): void {
	if (HORA_VALIDA.test(hora)) AJUSTES.recordatorios.hora.guardar(hora);
}

export function leerUltimaRacha(): number | null {
	const crudo = AJUSTES.recordatorios.ultimaRacha.leer();
	if (crudo === null) return null;
	const momento = Number(crudo);
	return crudo.trim() !== '' && Number.isFinite(momento) ? momento : null;
}

export function guardarUltimaRacha(momento: number): void {
	AJUSTES.recordatorios.ultimaRacha.guardar(String(momento));
}

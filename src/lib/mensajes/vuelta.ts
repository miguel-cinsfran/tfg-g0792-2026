// Textos de la vuelta tras una pausa larga.

import { formatearDias } from './formato';

function porcion(porcentaje: number): string {
	return porcentaje === 50 ? 'la mitad' : `el ${porcentaje} %`;
}

export interface VueltaParaTexto {
	porcentaje: number;
	dias: number;
	semana: 1 | 2;
}

export const VUELTA = {
	antesDeVolver: (dias: number) =>
		`Llevas ${formatearDias(dias)} sin entrenar. Para volver de a poco, la primera semana haces la mitad de la cantidad, y la segunda, el 70 %.`,
	primeraSemana: (dias: number) =>
		`Es tu primera semana después de ${formatearDias(dias)} sin entrenar. Haces ${porcion(50)} de la cantidad.`,
	segundaSemana: (dias: number) =>
		`Es tu segunda semana después de ${formatearDias(dias)} sin entrenar. Haces ${porcion(70)} de la cantidad.`,
	completaElegida: 'Elegiste hacer la cantidad completa.',
	botonCompleta: 'Hacer la cantidad completa',
	botonReducir: 'Reducir la cantidad',
	avisoCompleta: 'La próxima sesión tiene la cantidad completa',
	avisoReducida: 'La próxima sesión tiene menos cantidad',
	avisoAlEmpezar: (porcentaje: number) =>
		`Hoy haces ${porcion(porcentaje)} de la cantidad, para volver de a poco.`,
} as const;

export function textoEnInicio(
	vuelta: VueltaParaTexto | null,
	antesDeVolver: boolean,
	elegida: boolean,
): string | null {
	if (elegida) return VUELTA.completaElegida;
	if (vuelta === null) return null;
	if (antesDeVolver) return VUELTA.antesDeVolver(vuelta.dias);
	return vuelta.semana === 1
		? VUELTA.primeraSemana(vuelta.dias)
		: VUELTA.segundaSemana(vuelta.dias);
}

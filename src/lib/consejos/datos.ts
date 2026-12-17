export type FamiliaConsejo = 'tecnica' | 'uso_app';

export interface Consejo {
	id: string;
	familia: FamiliaConsejo;
	texto: string;
	// Solo en la familia técnica: id del ejercicio de catalogo.json cuya
	// descripción respalda el texto.
	fuente?: string;
}

// Regla dura: los textos de técnica repiten literalmente una afirmación de
// la descripción del ejercicio citado en fuente; los de uso_app se
// verifican leyendo la app. La salud queda fuera del pool.
export const CONSEJOS: Consejo[] = [
	{
		id: 'uso-01',
		familia: 'uso_app',
		texto: 'Cada pantalla anuncia su nombre al abrirse.'
	},
	{
		id: 'uso-02',
		familia: 'uso_app',
		texto: 'Al cambiar de pantalla, el foco se ubica en el título.'
	},
	{
		id: 'uso-03',
		familia: 'uso_app',
		texto: 'La música y los efectos tienen volúmenes separados.'
	},
	{
		id: 'uso-04',
		familia: 'uso_app',
		texto: 'La app funciona sin conexión y tus datos se guardan solo en el teléfono.'
	},
	{
		id: 'uso-05',
		familia: 'uso_app',
		texto: 'Durante el descanso puedes corregir la cantidad de la última serie.'
	},
	{
		id: 'uso-06',
		familia: 'uso_app',
		texto: 'Si reportas dolor en un ejercicio, la app propone otro.'
	},
	{
		id: 'uso-07',
		familia: 'uso_app',
		texto: 'La racha cuenta semanas completas, no días seguidos.'
	},
	{
		id: 'uso-08',
		familia: 'uso_app',
		texto: 'Puedes exportar una copia de tus datos e importarla desde Configuración.'
	},
	{
		id: 'uso-09',
		familia: 'uso_app',
		texto: 'En Inicio, toca Atrás dos veces para salir de la app.'
	},
	{
		id: 'uso-10',
		familia: 'uso_app',
		texto: 'Los consejos se desactivan en Configuración, Pantalla.'
	}
];

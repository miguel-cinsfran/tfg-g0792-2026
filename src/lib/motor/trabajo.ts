// Lo que cuesta una serie según cómo se mide el ejercicio y cuántos lados pide.

import { rules } from './reglas.js';

export type UnidadEjercicio = 'repeticiones' | 'segundos';
export type MedidaEjercicio = { unidad: UnidadEjercicio; lados?: 'por-serie' | 'por-repeticion' };
export type MedidaDe = (ejercicio_id: string) => MedidaEjercicio;

const porDefecto: MedidaDe = () => ({ unidad: 'repeticiones' });

export function segundosDeCambio(): number {
	return rules.sesion['RULE-SESION-CAMBIO-LADO-SEG'];
}

export function duracionSerie(
	medida: MedidaEjercicio,
	cantidad: number,
	segPorRepeticion: number,
): number {
	const trabajo = medida.unidad === 'segundos' ? cantidad : cantidad * segPorRepeticion;
	if (medida.lados === 'por-repeticion') return trabajo * 2;
	if (medida.lados === 'por-serie') return trabajo * 2 + segundosDeCambio();
	return trabajo;
}

export function medidaDeDe(
	catalogo: readonly {
		id: string;
		medido_en?: UnidadEjercicio;
		lados?: MedidaEjercicio['lados'];
	}[],
): MedidaDe {
	const porId = new Map(catalogo.map((e) => [e.id, e]));
	return (id) => {
		const e = porId.get(id);
		return { unidad: e?.medido_en ?? 'repeticiones', lados: e?.lados };
	};
}

export { porDefecto };

// En qué lado va la serie, qué se publica en pantalla y qué sigue al terminar
// una cuenta.

import { M } from '$lib/mensajes/ui';
import type { Lados } from '$lib/motor/schema';
import { segundosDeCambio } from '$lib/motor/trabajo';
import type { EstadoConductor } from './estado-piloto';
import type { EfectosPiloto } from './conducir-piloto';
import type { RelojPiloto } from './reloj-piloto';
import { decidirPiloto, type AccionPiloto, type EntradaPiloto } from './piloto';

export type Lado = 'primero' | 'segundo';

export type SiguienteTrasLado = { tipo: 'fin' } | { tipo: 'cambio'; segundos: number };

export function publicarEstado(estado: EstadoConductor, efectos: EfectosPiloto): void {
	if (estado.accion === null) {
		efectos.alEstado(null);
		return;
	}
	const lado = estado.accion === 'cambio' ? undefined : estado.lado ?? undefined;
	if (estado.accion === 'ritmo') {
		efectos.alEstado({
			accion: 'ritmo',
			repeticion: estado.repeticion,
			total: estado.total,
			enPausa: estado.enPausa,
			ciclo: estado.ciclo,
			lado,
		});
	} else {
		efectos.alEstado({
			accion: estado.accion,
			restantes: estado.restantes,
			duracion: estado.duracion,
			enPausa: estado.enPausa,
			ciclo: estado.ciclo,
			lado,
		});
	}
}

export function trasTerminarLado(
	lados: Lados | undefined,
	lado: Lado | null,
): SiguienteTrasLado {
	if (lados !== 'por-serie' || lado !== 'primero') return { tipo: 'fin' };
	return { tipo: 'cambio', segundos: segundosDeCambio() };
}

export function trasTerminarConteo(
	accion: 'preparar' | 'arranque' | 'cambio' | 'sostener' | 'ritmo' | null,
	lado: Lado | null,
): Lado {
	return accion === 'cambio' || lado === 'segundo' ? 'segundo' : 'primero';
}

export function decisionDeSegundoLado(
	entrada: EntradaPiloto,
): Extract<AccionPiloto, { tipo: 'sostener' | 'ritmo' }> | null {
	const decision = decidirPiloto({ ...entrada, trasPreparar: true });
	return decision.tipo === 'sostener' || decision.tipo === 'ritmo' ? decision : null;
}

export function comenzarCambio(
	estado: EstadoConductor,
	efectos: EfectosPiloto,
	relojConteo: RelojPiloto,
	segundos: number,
	cantidadPrimero: number,
): void {
	estado.accion = 'cambio';
	estado.lado = 'segundo';
	estado.cantidadPrimero = cantidadPrimero;
	estado.restantes = segundos;
	estado.duracion = segundos;
	estado.enPausa = false;
	efectos.musica.pausar();
	efectos.vibrar('largo');
	efectos.anunciar(M.sesion.cambiaDeLado);
	efectos.alTerminarConteo?.();
	relojConteo.iniciar({ tipo: 'preparar', segundos });
	publicarEstado(estado, efectos);
}

export function cantidadDelLado(
	accion: EstadoConductor['accion'],
	ultimoNumero: number,
	duracion: number,
	restantes: number,
): number {
	if (accion === 'ritmo') return ultimoNumero;
	if (accion === 'sostener') return duracion - restantes;
	return 0;
}

export function esCuenta(
	accion: EstadoConductor['accion'],
): accion is 'preparar' | 'arranque' | 'cambio' {
	return accion === 'preparar' || accion === 'arranque' || accion === 'cambio';
}

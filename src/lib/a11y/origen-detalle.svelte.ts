// Origen del detalle en memoria (ADR-0007): al navegar lista -> detalle
// se guarda el id de origen de esa lista; al volver se consume y se
// limpia. Cada lista tiene el suyo: la biblioteca y el historial pueden
// estar abiertos en la misma sesión SPA sin leerse el origen la una a la
// otra. Sin persistencia: la memoria sobrevive a history.back() dentro
// de la sesión SPA (adapter-static) y nada más.

type Lista = 'biblioteca' | 'movimiento' | 'progreso';

const origenes = $state<Record<Lista, string | null>>({
	biblioteca: null,
	movimiento: null,
	progreso: null,
});

export function registrarOrigenDetalle(id: string, lista: Lista = 'biblioteca'): void {
	origenes[lista] = id;
}

export function leerOrigenDetalle(lista: Lista = 'biblioteca'): string | null {
	return origenes[lista];
}

export function limpiarOrigenDetalle(lista: Lista = 'biblioteca'): void {
	origenes[lista] = null;
}

// La pantalla visible registra aquí su manejador de volver para que el
// atrás del teléfono ejecute lo mismo que el botón visible (mismo
// destino y mismo sonido) en vez de retroceder a ciegas por historial.
// Pila por si dos botones conviven: manda el último montado y al
// desmontarse vuelve el anterior.
export type ManejadorVolver = () => void;

const pila: ManejadorVolver[] = [];

export function registrarVolver(manejador: ManejadorVolver): void {
	pila.push(manejador);
}

export function quitarVolver(manejador: ManejadorVolver): void {
	const indice = pila.lastIndexOf(manejador);
	if (indice >= 0) pila.splice(indice, 1);
}

export function obtenerVolver(): ManejadorVolver | null {
	return pila.length > 0 ? pila[pila.length - 1] : null;
}

/** Solo para tests: vacía la pila entre casos. */
export function reiniciarVolver(): void {
	pila.length = 0;
}

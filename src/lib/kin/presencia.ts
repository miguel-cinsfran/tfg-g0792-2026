import { AJUSTES } from '$lib/preferencias/ajustes';

export function kinSeMuestra(): boolean {
	return AJUSTES.pantalla.mostrarKin.leer();
}

export function establecerKinSeMuestra(valor: boolean): void {
	AJUSTES.pantalla.mostrarKin.guardar(valor);
}

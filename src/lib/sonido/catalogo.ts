// Catálogo único de sonidos: cada sonido sale de aquí con su familia,
// su nombre llano y si viene encendido de fábrica. Los nombres de
// familia y de sonido viven en lib/mensajes/ (textos de
// Configuración): este módulo los cita, no los repite.
//
// tic y tac comparten la entrada reloj: son un solo interruptor en
// Ajustes ("Reloj que marca los segundos").
import { configuracion } from '$lib/mensajes/configuracion';
import { kin } from '$lib/mensajes/kin';
import { AJUSTES } from '$lib/preferencias/ajustes';

export type EventoSonido =
	| 'inicio-serie'
	| 'serie-completada'
	| 'aviso-descanso'
	| 'fin-descanso'
	| 'tic'
	| 'tac'
	| 'mitad-tiempo'
	| 'sesion-completada'
	| 'racha'
	| 'logro'
	| 'ejercicio-desbloqueado'
	| 'error'
	| 'dolor-registrado'
	| 'listo'
	| 'papelera'
	| 'inicio-app'
	| 'cambio-pestania'
	| 'navegacion-atras'
	| 'seleccion'
	| 'repeticion'
	| 'inicio-preparacion'
	| 'cuenta-largada'
	| 'largada'
	| 'kin-inicio'
	| 'kin-doble-toque-1'
	| 'kin-doble-toque-2'
	| 'kin-descanso'
	| 'kin-celebra-serie'
	| 'kin-celebra-sesion'
	| 'kin-feliz'
	| 'kin-baston'
	| 'kin-perfil'
	| 'kin-ejercicios'
	| 'kin-progreso'
	| 'kin-triste';

export type FamiliaSonido =
	| 'entrenamiento'
	| 'kin'
	| 'logros'
	| 'avisos'
	| 'confirmaciones'
	| 'navegacion';

// Clave del catálogo: un evento, o 'reloj' para el par tic/tac.
export type ClaveCatalogo = EventoSonido | 'reloj' | 'kin-doble-toque';

// Claves con entrada propia: todas menos tic y tac, que miran reloj,
// los dos del doble toque, que miran la entrada compartida, y el bastón
// y los cuatro de las pestañas y sin rumbo, que miran la de mientras se mueve.
export type ClaveEntrada = Exclude<
	ClaveCatalogo,
	| 'tic' | 'tac' | 'kin-doble-toque-1' | 'kin-doble-toque-2'
	| 'kin-baston'
	| 'kin-perfil' | 'kin-ejercicios' | 'kin-progreso' | 'kin-triste'
>;

export interface EntradaSonido {
	clave: ClaveEntrada;
	nombre: string;
	familia: FamiliaSonido;
	encendidaPorDefecto: boolean;
}

const NOMBRES = configuracion.audio.nombres;

export const CATALOGO_SONIDOS: readonly EntradaSonido[] = [
	{ clave: 'inicio-serie', nombre: NOMBRES.inicioSerie, familia: 'entrenamiento', encendidaPorDefecto: true },
	{ clave: 'serie-completada', nombre: NOMBRES.serieCompletada, familia: 'entrenamiento', encendidaPorDefecto: true },
	{ clave: 'aviso-descanso', nombre: NOMBRES.avisoDescanso, familia: 'entrenamiento', encendidaPorDefecto: true },
	{ clave: 'fin-descanso', nombre: NOMBRES.finDescanso, familia: 'entrenamiento', encendidaPorDefecto: true },
	{ clave: 'reloj', nombre: NOMBRES.reloj, familia: 'entrenamiento', encendidaPorDefecto: true },
	{ clave: 'mitad-tiempo', nombre: NOMBRES.mitadTiempo, familia: 'entrenamiento', encendidaPorDefecto: true },
	{ clave: 'inicio-preparacion', nombre: NOMBRES.inicioPreparacion, familia: 'entrenamiento', encendidaPorDefecto: true },
	{ clave: 'cuenta-largada', nombre: NOMBRES.cuentaLargada, familia: 'entrenamiento', encendidaPorDefecto: true },
	{ clave: 'largada', nombre: NOMBRES.largada, familia: 'entrenamiento', encendidaPorDefecto: true },
	{ clave: 'repeticion', nombre: NOMBRES.repeticion, familia: 'entrenamiento', encendidaPorDefecto: true },
	{ clave: 'kin-inicio', nombre: kin.sonidos.nombres.inicio, familia: 'kin', encendidaPorDefecto: true },
	{ clave: 'kin-doble-toque', nombre: kin.sonidos.nombres.dobleToque, familia: 'kin', encendidaPorDefecto: true },
	{ clave: 'kin-descanso', nombre: kin.sonidos.nombres.descanso, familia: 'kin', encendidaPorDefecto: true },
	{ clave: 'kin-celebra-serie', nombre: kin.sonidos.nombres.celebraSerie, familia: 'kin', encendidaPorDefecto: true },
	{ clave: 'kin-celebra-sesion', nombre: kin.sonidos.nombres.celebraSesion, familia: 'kin', encendidaPorDefecto: true },
	{ clave: 'kin-feliz', nombre: kin.sonidos.nombres.feliz, familia: 'kin', encendidaPorDefecto: true },
	{ clave: 'sesion-completada', nombre: NOMBRES.sesionCompletada, familia: 'logros', encendidaPorDefecto: true },
	{ clave: 'racha', nombre: NOMBRES.racha, familia: 'logros', encendidaPorDefecto: true },
	{ clave: 'logro', nombre: NOMBRES.logro, familia: 'logros', encendidaPorDefecto: true },
	{ clave: 'ejercicio-desbloqueado', nombre: NOMBRES.ejercicioDesbloqueado, familia: 'logros', encendidaPorDefecto: true },
	{ clave: 'error', nombre: NOMBRES.error, familia: 'avisos', encendidaPorDefecto: true },
	{ clave: 'dolor-registrado', nombre: NOMBRES.dolorRegistrado, familia: 'avisos', encendidaPorDefecto: true },
	{ clave: 'listo', nombre: NOMBRES.listo, familia: 'confirmaciones', encendidaPorDefecto: true },
	{ clave: 'papelera', nombre: NOMBRES.papelera, familia: 'confirmaciones', encendidaPorDefecto: true },
	{ clave: 'inicio-app', nombre: NOMBRES.inicioApp, familia: 'navegacion', encendidaPorDefecto: true },
	{ clave: 'cambio-pestania', nombre: NOMBRES.cambioPestania, familia: 'navegacion', encendidaPorDefecto: true },
	{ clave: 'navegacion-atras', nombre: NOMBRES.navegacionAtras, familia: 'navegacion', encendidaPorDefecto: true },
	// Apagada de fábrica: con lector repite el sonido propio del
	// lector en cada toque.
	{ clave: 'seleccion', nombre: NOMBRES.seleccion, familia: 'navegacion', encendidaPorDefecto: false }
];

const POR_CLAVE = new Map<ClaveEntrada, EntradaSonido>(
	CATALOGO_SONIDOS.map((entrada) => [entrada.clave, entrada])
);

// tic y tac miran la entrada reloj; los dos del doble toque comparten
// la entrada kin-doble-toque; el bastón y los cuatro de las pestañas
// y sin rumbo comparten la entrada kin-inicio.
function normalizar(evento: ClaveCatalogo): ClaveEntrada {
	if (evento === 'tic' || evento === 'tac') return 'reloj';
	if (evento === 'kin-doble-toque-1' || evento === 'kin-doble-toque-2') {
		return 'kin-doble-toque';
	}
	if (
		evento === 'kin-baston' || evento === 'kin-perfil' || evento === 'kin-ejercicios'
		|| evento === 'kin-progreso' || evento === 'kin-triste'
	) return 'kin-inicio';
	return evento;
}

/** La entrada del catálogo de un evento (tic y tac devuelven reloj). */
export function entradaDe(evento: ClaveCatalogo): EntradaSonido | undefined {
	return POR_CLAVE.get(normalizar(evento));
}

/** El evento que suena como muestra de una entrada (reloj suena tic). */
export function muestraDe(entrada: EntradaSonido): EventoSonido {
	if (entrada.clave === 'reloj') return 'tic';
	if (entrada.clave === 'kin-doble-toque') return 'kin-doble-toque-1';
	return entrada.clave;
}

// Lo elegido difiere de fábrica: solo eso se guarda, en una sola clave.
function leerElegidos(): Record<string, boolean> {
	const crudo = AJUSTES.efectos.elegidos.leer();
	if (crudo === null) return {};
	try {
		const parsed: unknown = JSON.parse(crudo);
		if (typeof parsed !== 'object' || parsed === null) return {};
		return parsed as Record<string, boolean>;
	} catch {
		return {};
	}
}

/** Si el sonido suena: su entrada del catálogo está encendida. */
export function sonidoEncendido(evento: ClaveCatalogo): boolean {
	const entrada = entradaDe(evento);
	if (!entrada) return false;
	const valor = leerElegidos()[entrada.clave];
	return typeof valor === 'boolean' ? valor : entrada.encendidaPorDefecto;
}

/** Guarda lo elegido al instante; lo igual a fábrica no se guarda. */
export function fijarSonido(evento: ClaveCatalogo, encendido: boolean): void {
	const entrada = entradaDe(evento);
	if (!entrada) return;
	const elegidos = leerElegidos();
	if (encendido === entrada.encendidaPorDefecto) {
		delete elegidos[entrada.clave];
	} else {
		elegidos[entrada.clave] = encendido;
	}
	if (Object.keys(elegidos).length === 0) {
		AJUSTES.efectos.elegidos.borrar();
	} else {
		AJUSTES.efectos.elegidos.guardar(JSON.stringify(elegidos));
	}
}

/** Borra lo elegido solo en las familias dadas: el resto vuelve a fábrica. */
export function restablecerSonidos(familias: readonly FamiliaSonido[]): void {
	const visibles = new Set(familias);
	const elegidos = leerElegidos();
	for (const clave of Object.keys(elegidos)) {
		const entrada = POR_CLAVE.get(clave as ClaveEntrada);
		if (entrada && visibles.has(entrada.familia)) delete elegidos[clave];
	}
	if (Object.keys(elegidos).length === 0) {
		AJUSTES.efectos.elegidos.borrar();
	} else {
		AJUSTES.efectos.elegidos.guardar(JSON.stringify(elegidos));
	}
}

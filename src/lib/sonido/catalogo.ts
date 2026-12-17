// Catálogo único de sonidos: cada sonido sale de acá con su familia,
// su nombre llano, su motivo y si viene encendido de fábrica. Los
// nombres de familia y de sonido viven en lib/mensajes/ (textos de
// Configuración): este módulo los cita, no los repite.
//
// tic y tac comparten la entrada reloj: son un solo interruptor en
// Ajustes ("Reloj que marca los segundos").
import { configuracion } from '$lib/mensajes/configuracion';

export type EventoSonido =
	| 'inicio-serie'
	| 'serie-completada'
	| 'inicio-descanso'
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
	| 'largada';

export type FamiliaSonido = 'entrenamiento' | 'logros' | 'avisos' | 'confirmaciones' | 'navegacion';

// Clave del catálogo: un evento, o 'reloj' para el par tic/tac.
export type ClaveCatalogo = EventoSonido | 'reloj';

// Claves con entrada propia: todas menos tic y tac, que miran reloj.
export type ClaveEntrada = Exclude<ClaveCatalogo, 'tic' | 'tac'>;

export interface EntradaSonido {
	clave: ClaveEntrada;
	nombre: string;
	familia: FamiliaSonido;
	motivo: string;
	encendidaPorDefecto: boolean;
}

const NOMBRES = configuracion.audio.nombres;

export const CATALOGO_SONIDOS: readonly EntradaSonido[] = [
	{ clave: 'inicio-serie', nombre: NOMBRES.inicioSerie, familia: 'entrenamiento', motivo: 'Avisa que empieza una serie para tomar posición.', encendidaPorDefecto: true },
	{ clave: 'serie-completada', nombre: NOMBRES.serieCompletada, familia: 'entrenamiento', motivo: 'Confirma que la serie quedó registrada.', encendidaPorDefecto: true },
	{ clave: 'inicio-descanso', nombre: NOMBRES.inicioDescanso, familia: 'entrenamiento', motivo: 'Avisa que empieza el descanso.', encendidaPorDefecto: true },
	{ clave: 'aviso-descanso', nombre: NOMBRES.avisoDescanso, familia: 'entrenamiento', motivo: 'Anticipa que el descanso termina para retomar el ejercicio.', encendidaPorDefecto: true },
	{ clave: 'fin-descanso', nombre: NOMBRES.finDescanso, familia: 'entrenamiento', motivo: 'Avisa que el descanso terminó.', encendidaPorDefecto: true },
	{ clave: 'reloj', nombre: NOMBRES.reloj, familia: 'entrenamiento', motivo: 'Marca cada segundo para sostener el ritmo sin mirar.', encendidaPorDefecto: true },
	{ clave: 'mitad-tiempo', nombre: NOMBRES.mitadTiempo, familia: 'entrenamiento', motivo: 'Avisa la mitad del esfuerzo en ejercicios por tiempo.', encendidaPorDefecto: true },
	{ clave: 'inicio-preparacion', nombre: NOMBRES.inicioPreparacion, familia: 'entrenamiento', motivo: 'Avisa el tiempo de preparación antes de un ejercicio.', encendidaPorDefecto: true },
	{ clave: 'cuenta-largada', nombre: NOMBRES.cuentaLargada, familia: 'entrenamiento', motivo: 'Marca cada segundo final antes de que empiece el ejercicio.', encendidaPorDefecto: true },
	{ clave: 'largada', nombre: NOMBRES.largada, familia: 'entrenamiento', motivo: 'Avisa que empieza el ejercicio.', encendidaPorDefecto: true },
	{ clave: 'repeticion', nombre: NOMBRES.repeticion, familia: 'entrenamiento', motivo: 'Marca cada repetición para seguir el ritmo sin mirar.', encendidaPorDefecto: true },
	{ clave: 'sesion-completada', nombre: NOMBRES.sesionCompletada, familia: 'logros', motivo: 'Festeja que la sesión terminó.', encendidaPorDefecto: true },
	{ clave: 'racha', nombre: NOMBRES.racha, familia: 'logros', motivo: 'Marca que la semana de entrenamiento quedó completa.', encendidaPorDefecto: true },
	{ clave: 'logro', nombre: NOMBRES.logro, familia: 'logros', motivo: 'Festeja que el plan subió de nivel.', encendidaPorDefecto: true },
	{ clave: 'ejercicio-desbloqueado', nombre: NOMBRES.ejercicioDesbloqueado, familia: 'logros', motivo: 'Avisa que un ejercicio vuelve al plan tras el dolor.', encendidaPorDefecto: true },
	{ clave: 'error', nombre: NOMBRES.error, familia: 'avisos', motivo: 'Alerta de error.', encendidaPorDefecto: true },
	{ clave: 'dolor-registrado', nombre: NOMBRES.dolorRegistrado, familia: 'avisos', motivo: 'Confirma que el dolor quedó registrado.', encendidaPorDefecto: true },
	{ clave: 'listo', nombre: NOMBRES.listo, familia: 'confirmaciones', motivo: 'Confirma que lo pedido está hecho.', encendidaPorDefecto: true },
	{ clave: 'papelera', nombre: NOMBRES.papelera, familia: 'confirmaciones', motivo: 'Confirma que los datos se borraron.', encendidaPorDefecto: true },
	{ clave: 'inicio-app', nombre: NOMBRES.inicioApp, familia: 'navegacion', motivo: 'Marca que la aplicación abrió.', encendidaPorDefecto: true },
	{ clave: 'cambio-pestania', nombre: NOMBRES.cambioPestania, familia: 'navegacion', motivo: 'Confirma el cambio de pestaña.', encendidaPorDefecto: true },
	{ clave: 'navegacion-atras', nombre: NOMBRES.navegacionAtras, familia: 'navegacion', motivo: 'Confirma que volviste atrás.', encendidaPorDefecto: true },
	// Apagada de fábrica: con lector repite el sonido propio del
	// lector en cada toque.
	{ clave: 'seleccion', nombre: NOMBRES.seleccion, familia: 'navegacion', motivo: 'Confirma cada toque en botones y opciones.', encendidaPorDefecto: false }
];

const POR_CLAVE = new Map<ClaveEntrada, EntradaSonido>(
	CATALOGO_SONIDOS.map((entrada) => [entrada.clave, entrada])
);

// tic y tac miran la entrada reloj.
function normalizar(evento: ClaveCatalogo): ClaveEntrada {
	return evento === 'tic' || evento === 'tac' ? 'reloj' : evento;
}

/** La entrada del catálogo de un evento (tic y tac devuelven reloj). */
export function entradaDe(evento: ClaveCatalogo): EntradaSonido | undefined {
	return POR_CLAVE.get(normalizar(evento));
}

/** El evento que suena como muestra de una entrada (reloj suena tic). */
export function muestraDe(entrada: EntradaSonido): EventoSonido {
	return entrada.clave === 'reloj' ? 'tic' : entrada.clave;
}

const CLAVE_ELEGIDOS = 'sonidos-elegidos';

// Lo elegido difiere de fábrica: solo eso se guarda, en una sola clave.
function leerElegidos(): Record<string, boolean> {
	try {
		const crudo = localStorage.getItem(CLAVE_ELEGIDOS);
		if (crudo === null) return {};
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
	try {
		const crudo = localStorage.getItem(CLAVE_ELEGIDOS);
		if (crudo === null) return entrada.encendidaPorDefecto;
		const valor = leerElegidos()[entrada.clave];
		return typeof valor === 'boolean' ? valor : entrada.encendidaPorDefecto;
	} catch {
		return entrada.encendidaPorDefecto;
	}
}

/** Guarda lo elegido al instante; lo igual a fábrica no se guarda. */
export function fijarSonido(evento: ClaveCatalogo, encendido: boolean): void {
	const entrada = entradaDe(evento);
	if (!entrada) return;
	try {
		const elegidos = leerElegidos();
		if (encendido === entrada.encendidaPorDefecto) {
			delete elegidos[entrada.clave];
		} else {
			elegidos[entrada.clave] = encendido;
		}
		if (Object.keys(elegidos).length === 0) {
			localStorage.removeItem(CLAVE_ELEGIDOS);
		} else {
			localStorage.setItem(CLAVE_ELEGIDOS, JSON.stringify(elegidos));
		}
	} catch {
		// sin storage la preferencia no persiste
	}
}

/** Borra lo elegido: todo vuelve a fábrica. */
export function restablecerSonidos(): void {
	try {
		localStorage.removeItem(CLAVE_ELEGIDOS);
	} catch {
		// sin storage no hay nada que borrar
	}
}

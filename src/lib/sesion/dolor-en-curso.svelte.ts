import { anunciarAssertive } from '$lib/a11y/live-region';
import { anunciarError } from '$lib/errores/anunciar';
import { textoDeError } from '$lib/errores/texto';
import { M } from '$lib/mensajes/ui';
import { obtenerEjercicio } from '$lib/catalogo/consultas';
import { obtenerCatalogo } from '$lib/catalogo/estado';
import { sonar } from '$lib/sonido/reproducir';
import { cancelar, omitirEjercicio, sustituir } from '$lib/stores/sesion.svelte';
import { esDescansoEntreEjercicios, ejercicioDeUltimaSerie } from '$lib/motor/serie';
import type { Sustituto } from '$lib/motor/dolor';
import type {
	Ejercicio,
	EjercicioPlanificado,
	EstadoEjercicio,
	Perfil,
	SesionEnCurso,
	Zona,
} from '$lib/motor/schema';
import { piloto } from './cableado-piloto.svelte';
import { avisarSesion, DEMORA_EN_TURNO } from './aviso-de-sesion';
import { buscarSustitutoDelReporte, registrarReporte } from './reporte-dolor';
import type { ResultadoReporte } from './reporte-dolor';
import type { Evento, OrigenDolor, Subvista } from './fases';

export interface PantallaDolor {
	sesion: () => SesionEnCurso | null;
	perfil: () => Perfil | null | undefined;
	subvista: () => Subvista;
	origen: () => OrigenDolor | null;
	transicionar: (evento: Evento) => void;
	cerrar: () => Promise<void>;
}

type EstadoDolor = {
	zonasDolor: Zona[];
	errorDolor: string | null;
	reportandoDolor: boolean;
	sustitutoPropuesto: Sustituto | null;
};

type DatosDolor = {
	zonasYaBloqueadas: Zona[];
	estadosParaSustituir: EstadoEjercicio[] | null;
};

function abrir(estado: EstadoDolor, datos: DatosDolor, pantalla: PantallaDolor): void {
	estado.zonasDolor = [];
	estado.errorDolor = null;
	datos.zonasYaBloqueadas = [];
	pantalla.transicionar({
		tipo: 'abrirDolor',
		desde: pantalla.subvista() === 'DESCANSO' ? 'DESCANSO' : 'EJERCICIO',
	});
}

// Validación al pulsar, no al deshabilitar: el botón queda pulsable
// aunque no haya zonas marcadas.
function zonasSinMarcar(estado: EstadoDolor): boolean {
	if (estado.zonasDolor.length > 0) return false;
	estado.errorDolor = M.sesion.errorSinZonasDolor;
	anunciarAssertive(estado.errorDolor);
	(document.querySelector('#grupo-zonas-dolor input') as HTMLElement | null)?.focus();
	return true;
}

// Desde el descanso el reporte habla del ejercicio que terminó y vuelve
// al descanso si lo que viene no involucra las zonas marcadas.
function destinoDelReporte(
	estado: EstadoDolor,
	pantalla: PantallaDolor,
	s: SesionEnCurso,
	slot: EjercicioPlanificado,
	ejercicio: Ejercicio,
) {
	const desdeDescanso = pantalla.origen() === 'DESCANSO' && esDescansoEntreEjercicios(s);
	const idTerminado = desdeDescanso
		? ejercicioDeUltimaSerie(s)?.ejercicio_id ?? slot.ejercicio_id
		: slot.ejercicio_id;
	const zonasDelSiguiente = ejercicio.zonas_involucradas;
	const vuelveAlDescanso =
		desdeDescanso && !estado.zonasDolor.some((z) => zonasDelSiguiente.includes(z));
	return { desdeDescanso, idTerminado, vuelveAlDescanso };
}

function anunciarRegistroDeDolor(
	estado: EstadoDolor,
	datos: DatosDolor,
	resultado: ResultadoReporte,
	vuelveAlDescanso: boolean,
): void {
	if (!vuelveAlDescanso && resultado !== 'igual') {
		anunciarAssertive(M.sesion.anuncioEnPausaPorDolor);
	}
	if (resultado === 'nuevo' || (vuelveAlDescanso && resultado !== 'igual')) {
		sonar('dolor-registrado');
	}
	if (resultado !== 'igual') datos.zonasYaBloqueadas = [...estado.zonasDolor];
}

async function confirmar(
	estado: EstadoDolor,
	datos: DatosDolor,
	pantalla: PantallaDolor,
): Promise<void> {
	const s = pantalla.sesion();
	const perfil = pantalla.perfil();
	if (!s || !perfil) return;
	if (zonasSinMarcar(estado)) return;
	const slot = s.plan[s.indice_ejercicio];
	if (!slot) return;
	const ejercicioActual = obtenerEjercicio(slot.ejercicio_id);
	if (!ejercicioActual) return;
	const { desdeDescanso, idTerminado, vuelveAlDescanso } =
		destinoDelReporte(estado, pantalla, s, slot, ejercicioActual);
	estado.reportandoDolor = true;
	estado.errorDolor = null;
	try {
		const resultado = await registrarReporte(
			idTerminado, [...estado.zonasDolor], [...datos.zonasYaBloqueadas], Date.now(), desdeDescanso,
		);
		anunciarRegistroDeDolor(estado, datos, resultado, vuelveAlDescanso);
		if (vuelveAlDescanso) {
			estado.sustitutoPropuesto = null;
			datos.estadosParaSustituir = null;
			pantalla.transicionar({ tipo: 'confirmarZonas', haySustituto: false, volverAlDescanso: true });
			avisarSesion(M.sesion.dolorRegistradoSigueDescanso, {
				demora: DEMORA_EN_TURNO, turno: 'espera',
			});
		} else {
			const { sustituto, estados } = await buscarSustitutoDelReporte(
				ejercicioActual, [...estado.zonasDolor], [...obtenerCatalogo()], perfil, s.plan,
			);
			datos.estadosParaSustituir = estados;
			if (sustituto !== null) estado.sustitutoPropuesto = sustituto;
			pantalla.transicionar({ tipo: 'confirmarZonas', haySustituto: sustituto !== null });
		}
	} catch (e) {
		const code = (e as { code?: string }).code ?? 'ERR-DB-WRITE';
		estado.errorDolor = textoDeError(e, code);
		anunciarError(code);
	} finally {
		estado.reportandoDolor = false;
	}
}

function continuarSustituto(
	estado: EstadoDolor,
	datos: DatosDolor,
	pantalla: PantallaDolor,
): void {
	const perfil = pantalla.perfil();
	if (!estado.sustitutoPropuesto || !datos.estadosParaSustituir || !perfil) return;
	sustituir(estado.sustitutoPropuesto, datos.estadosParaSustituir, perfil.objetivo, Date.now());
	estado.sustitutoPropuesto = null;
	piloto.avisarSustitutoOmitido();
	pantalla.transicionar({ tipo: 'continuarSustituto' });
}

function omitirPatron(pantalla: PantallaDolor): void {
	omitirEjercicio(Date.now());
	const despues = pantalla.sesion();
	const esFinDeSesion = despues !== null && despues.indice_ejercicio >= despues.plan.length;
	pantalla.transicionar({ tipo: 'omitirPatron', esFinDeSesion });
	if (!esFinDeSesion) piloto.avisarSustitutoOmitido();
	if (esFinDeSesion) void pantalla.cerrar();
}

function interrumpir(pantalla: PantallaDolor): void {
	sonar('navegacion-atras');
	cancelar(Date.now());
	pantalla.transicionar({ tipo: 'interrumpirPorDolor' });
	void pantalla.cerrar();
}

export function crearDolorEnCurso(pantalla: PantallaDolor) {
	const estado = $state<EstadoDolor>({
		zonasDolor: [],
		errorDolor: null,
		reportandoDolor: false,
		sustitutoPropuesto: null,
	});
	const datos: DatosDolor = {
		// El bloqueo persistente sale UNA vez por reporte; al revisar las
		// zonas y confirmar de nuevo, se amplía en vez de duplicar.
		zonasYaBloqueadas: [],
		estadosParaSustituir: null,
	};
	return {
		get zonas() { return estado.zonasDolor; },
		set zonas(nuevas: Zona[]) { estado.zonasDolor = nuevas; },
		get error() { return estado.errorDolor; },
		set error(nuevo: string | null) { estado.errorDolor = nuevo; },
		get reportando() { return estado.reportandoDolor; },
		get sustituto() { return estado.sustitutoPropuesto; },
		abrir: () => abrir(estado, datos, pantalla),
		confirmar: () => confirmar(estado, datos, pantalla),
		continuarSustituto: () => continuarSustituto(estado, datos, pantalla),
		omitirPatron: () => omitirPatron(pantalla),
		interrumpir: () => interrumpir(pantalla),
	};
}

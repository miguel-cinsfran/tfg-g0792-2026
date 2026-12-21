export type AccionReloj =
	| { tipo: 'preparar' | 'arranque'; segundos: number }
	| { tipo: 'sostener'; segundos: number }
	| { tipo: 'ritmo'; repeticiones: number; segundosPorRepeticion: number };

export type AvisosReloj = {
	alSegundo?: (restantes: number) => void;
	alRepeticion?: (repeticion: number) => void;
	alUltimosTres?: (segundo: number) => void;
	alTerminar?: () => void;
};

export type TemporizadorPiloto = {
	programar: (latido: () => void, ms: number) => unknown;
	cancelar: (id: unknown) => void;
};

const TEMPORIZADOR_REAL: TemporizadorPiloto = {
	programar: (latido, ms) => setInterval(latido, ms),
	cancelar: (id) => clearInterval(id as ReturnType<typeof setInterval>),
};

export type RelojPiloto = {
	iniciar: (accion: AccionReloj) => void;
	pausar: () => void;
	reanudar: () => void;
	// Reanuda un ritmo desde el principio de la repetición en curso.
	reiniciarRepeticion: () => void;
	detener: () => void;
};

type EstadoReloj = {
	id: unknown | null;
	activa: boolean;
	enPausa: boolean;
	terminada: boolean;
	enRitmo: boolean;
	ms: number;
	restantes: number;
	esPreparar: boolean;
	totalMedias: number;
	hechasMedias: number;
	mediasPorRep: number;
	repActual: number;
	totalRepeticiones: number;
};

function crearEstado(): EstadoReloj {
	return {
		id: null,
		activa: false,
		enPausa: false,
		terminada: false,
		enRitmo: false,
		ms: 1000,
		restantes: 0,
		esPreparar: false,
		totalMedias: 0,
		hechasMedias: 0,
		mediasPorRep: 0,
		repActual: 0,
		totalRepeticiones: 0,
	};
}

function detenerLatido(estado: EstadoReloj, temporizador: TemporizadorPiloto): void {
	if (estado.id !== null) {
		temporizador.cancelar(estado.id);
		estado.id = null;
	}
}

function finalizar(
	estado: EstadoReloj,
	temporizador: TemporizadorPiloto,
	avisos: AvisosReloj,
): void {
	detenerLatido(estado, temporizador);
	estado.terminada = true;
	estado.enPausa = false;
	avisos.alTerminar?.();
}

// La cuenta por segundos avisa cada latido; en preparar suma el aviso
// de los últimos tres. Devuelve si la cuenta llegó a cero.
function avanzarSegundos(estado: EstadoReloj, avisos: AvisosReloj): boolean {
	estado.restantes -= 1;
	avisos.alSegundo?.(estado.restantes);
	if (estado.esPreparar && estado.restantes >= 1 && estado.restantes <= 3) {
		avisos.alUltimosTres?.(estado.restantes);
	}
	return estado.restantes <= 0;
}

// El ritmo avanza de a medio segundo: la repetición se cuenta al
// completarse, cada mediasPorRep latidos, y antes de avisar que terminó.
function avanzarRitmo(estado: EstadoReloj, avisos: AvisosReloj): boolean {
	estado.hechasMedias += 1;
	if (estado.hechasMedias % estado.mediasPorRep === 0) {
		const completadas = estado.hechasMedias / estado.mediasPorRep;
		estado.repActual = Math.min(completadas + 1, estado.totalRepeticiones);
		avisos.alRepeticion?.(completadas);
	}
	if (estado.hechasMedias % 2 === 0) avisos.alSegundo?.((estado.totalMedias - estado.hechasMedias) / 2);
	return estado.hechasMedias >= estado.totalMedias;
}

// Deja el estado listo para correr; programar el latido queda en quien
// inicia. El número del ritmo se dice al completar la repetición.
function arrancar(estado: EstadoReloj, accion: AccionReloj): void {
	estado.activa = true;
	estado.enPausa = false;
	estado.terminada = false;
	if (accion.tipo === 'ritmo') {
		estado.enRitmo = true;
		estado.ms = 500;
		estado.mediasPorRep = Math.round(accion.segundosPorRepeticion * 2);
		estado.totalMedias = accion.repeticiones * estado.mediasPorRep;
		estado.totalRepeticiones = accion.repeticiones;
		estado.hechasMedias = 0;
		estado.repActual = 1;
	} else {
		estado.enRitmo = false;
		estado.ms = 1000;
		estado.restantes = accion.segundos;
		estado.esPreparar = accion.tipo !== 'sostener';
	}
}

function latido(
	estado: EstadoReloj,
	temporizador: TemporizadorPiloto,
	avisos: AvisosReloj,
): void {
	const termino = estado.enRitmo ? avanzarRitmo(estado, avisos) : avanzarSegundos(estado, avisos);
	if (termino) finalizar(estado, temporizador, avisos);
}

// Base de 500 ms: el paso de ritmo llega a 0,5 s y la cuenta por
// segundos avisa cada dos latidos. Pausar cancela el latido y reanudar
// lo reprograma con lo que restaba, sin perder ni sumar.
export function crearRelojPiloto(
	avisos: AvisosReloj = {},
	temporizador: TemporizadorPiloto = TEMPORIZADOR_REAL,
): RelojPiloto {
	const estado = crearEstado();
	const alLatir = (): void => {
		latido(estado, temporizador, avisos);
	};
	return {
		iniciar(accion: AccionReloj): void {
			detenerLatido(estado, temporizador);
			arrancar(estado, accion);
			estado.id = temporizador.programar(alLatir, estado.ms);
		},
		pausar(): void {
			if (!estado.activa || estado.terminada || estado.enPausa || estado.id === null) return;
			detenerLatido(estado, temporizador);
			estado.enPausa = true;
		},
		reanudar(): void {
			if (!estado.activa || estado.terminada || !estado.enPausa) return;
			estado.enPausa = false;
			estado.id = temporizador.programar(alLatir, estado.ms);
		},
		reiniciarRepeticion(): void {
			if (!estado.activa || estado.terminada || !estado.enRitmo) return;
			detenerLatido(estado, temporizador);
			estado.hechasMedias = (estado.repActual - 1) * estado.mediasPorRep;
			estado.enPausa = false;
			estado.id = temporizador.programar(alLatir, estado.ms);
		},
		detener(): void {
			detenerLatido(estado, temporizador);
			estado.activa = false;
			estado.enPausa = false;
		},
	};
}

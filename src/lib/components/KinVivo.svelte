<script module lang="ts">
	import { GESTOS_PIE, GESTOS_SENTADO, type Gesto } from '$lib/figuras/gestos-kin';
	import { KIN_DE_PIE_ID, KIN_REPOSO_ID, KIN_TRISTE_ID, POSICIONES_KIN } from '$lib/figuras/poses-kin';
	import { M } from '$lib/mensajes/ui';
	import { cuadroRecortadoDe } from './FiguraEjercicio.svelte';
	import { msVueltaDe } from '$lib/figuras/reloj-figura';
	import { idDeGesto } from '$lib/figuras/gestos-kin';

	const TOQUES_ID = idDeGesto('baston', 'toques');
	const RETARDO_VOZ = 1050;
	const duracionDe = (id: string): number => {
		const figura = POSICIONES_KIN[id];
		return msVueltaDe(figura) * (figura?.gesto ?? 1);
	};

	const CUADRO_PIE = cuadroRecortadoDe([
		POSICIONES_KIN[KIN_DE_PIE_ID]!, ...GESTOS_PIE.map((id) => POSICIONES_KIN[id]!),
	]);
	const CUADRO_SENTADO = cuadroRecortadoDe([
		POSICIONES_KIN[KIN_REPOSO_ID]!, ...GESTOS_SENTADO.map((id) => POSICIONES_KIN[id]!),
	]);
</script>

<script lang="ts">
	import { hayMovimiento } from '$lib/aspecto/movimiento';
	import { gestoDeId } from '$lib/figuras/gestos-kin';
	import { siguienteGesto } from '$lib/kin/gestos';
	import { tocaVozAmbiente, type EventoVozKin } from '$lib/sonido/voces-kin';
	import { sonar } from '$lib/sonido/reproducir';
	import FiguraEjercicio from './FiguraEjercicio.svelte';

	type Id = ReturnType<typeof setTimeout>;

	let {
		postura,
		gestoInicial,
		azar = Math.random,
		agendar = (fn: () => void, ms: number) => setTimeout(fn, ms),
		cancelar = (id: Id) => clearTimeout(id),
		alGesto,
		conVoz = true,
		decorativo = false,
		cuadro,
		pedido = null,
		fundido = false,
		espera,
		gestos: gestosEscena,
		aLaVista = true,
		voz = 'kin-inicio',
		vocesPropias = {},
		alEntrar,
		pila = 0,
		fundidoEntrada = false,
		semana,
		bastonEnPiso,
	}: {
		postura: 'pie' | 'sentado';
		gestoInicial?: string;
		azar?: () => number;
		agendar?: (fn: () => void, ms: number) => Id;
		cancelar?: (id: Id) => void;
		alGesto?: (gesto: Gesto | null) => void;
		conVoz?: boolean;
		decorativo?: boolean;
		cuadro?: string;
		pedido?: { gesto: string; vez: number; voz?: EventoVozKin } | null;
		fundido?: boolean;
		espera?: string;
		gestos?: readonly string[];
		aLaVista?: boolean;
		voz?: EventoVozKin;
		vocesPropias?: Readonly<Partial<Record<string, EventoVozKin>>>;
		alEntrar?: string;
		pila?: number;
		fundidoEntrada?: boolean;
		semana?: { hechas: number; meta: number };
		bastonEnPiso?: 'detras' | 'delante';
	} = $props();

	let raiz = $state<HTMLDivElement>();
	let gestoId = $state<string | null>(null);
	let pendientes: string[] = [];
	let ultimo: string | null = null;
	let proximo: Id | null = null;
	let finGesto: Id | null = null;
	let vozPendiente: Id | null = null;
	let entrando: Id | null = null;
	let ignorarAviso = false;
	let vezProcesada = 0;
	let yaEmpezoGesto = $state(false);
	let idEspera = $derived(espera ?? (postura === 'pie' ? KIN_DE_PIE_ID : KIN_REPOSO_ID));
	let cuadroComun = $derived(cuadro ?? (postura === 'pie' ? CUADRO_PIE : CUADRO_SENTADO));
	let idFigura = $derived(gestoId ?? idEspera);
	let gestoActual = $derived(gestoId === null ? null : gestoDeId(gestoId));
	let descripcion = $derived(
		gestoActual === null
			? idEspera === KIN_TRISTE_ID ? M.kin.triste
				: postura === 'pie' ? M.kin.dePie : M.kin.sentado
			: M.kin.gestos[gestoActual],
	);

	$effect(() => {
		if (gestoId !== null) yaEmpezoGesto = true;
	});

	$effect(() => {
		const tipo = gestoActual;
		if (ignorarAviso) return;
		if (alGesto) alGesto(tipo);
	});

	function cancelarVoz(): void {
		if (vozPendiente !== null) cancelar(vozPendiente);
		vozPendiente = null;
	}

	function cancelarTodo(): void {
		if (proximo !== null) cancelar(proximo);
		if (finGesto !== null) cancelar(finGesto);
		cancelarVoz();
		if (entrando !== null) cancelar(entrando);
		proximo = null;
		finGesto = null;
		entrando = null;
		ignorarAviso = false;
	}

	function sonarGesto(id: string, vozRespuesta?: EventoVozKin): void {
		if (!conVoz) return;
		const dialogo = document.querySelector('[aria-modal="true"]');
		if (dialogo !== null && (raiz === undefined || !dialogo.contains(raiz))) return;
		if (id === TOQUES_ID) {
			sonar('kin-baston');
			const elegida = vozRespuesta ?? voz;
			vozPendiente = agendar(() => {
				vozPendiente = null;
				sonar(elegida);
			}, RETARDO_VOZ);
			return;
		}
		if (!tocaVozAmbiente(azar)) return;
		sonar(vocesPropias[id] ?? voz);
	}

	function programar(gestos: readonly string[]): void {
		if (!aLaVista || !hayMovimiento() || document.hidden) return;
		proximo = agendar(() => {
			proximo = null;
			const elegido = siguienteGesto(gestos, pendientes, ultimo, azar);
			gestoId = elegido.gesto;
			pendientes = elegido.pendientes;
			ultimo = gestoId;
			sonarGesto(gestoId);
			finGesto = agendar(() => {
				finGesto = null;
				gestoId = null;
				programar(gestos);
			}, duracionDe(gestoId));
		}, 8000 + azar() * 7000);
	}

	$effect(() => {
		const listaGestos = gestosEscena ?? (postura === 'pie' ? GESTOS_PIE : GESTOS_SENTADO);
		const entrada = alEntrar;
		const visible = aLaVista;
		const alCambiar = () => {
			cancelarTodo();
			if (document.hidden || !visible) gestoId = null;
			else programar(listaGestos);
		};
		document.addEventListener('visibilitychange', alCambiar);
		cancelarTodo();
		gestoId = null;
		pendientes = [];
		ultimo = null;
		if (visible && entrada && hayMovimiento() && !document.hidden) {
			entrando = agendar(() => {
				entrando = null;
				ignorarAviso = true;
				gestoId = entrada;
				pendientes = listaGestos.filter((id) => id !== entrada);
				ultimo = entrada;
				finGesto = agendar(() => {
					finGesto = null;
					ignorarAviso = false;
					gestoId = null;
					programar(listaGestos);
				}, duracionDe(entrada));
			}, 1000);
		} else if (gestoInicial && visible && hayMovimiento() && !document.hidden) {
			gestoId = gestoInicial;
			pendientes = listaGestos.filter((id) => id !== gestoInicial);
			ultimo = gestoInicial;
			sonarGesto(gestoInicial);
			finGesto = agendar(() => {
				finGesto = null;
				gestoId = null;
				programar(listaGestos);
			}, duracionDe(gestoInicial));
		} else {
			programar(listaGestos);
		}
		return () => {
			document.removeEventListener('visibilitychange', alCambiar);
			cancelarTodo();
		};
	});

	$effect(() => {
		const pedidoActual = pedido;
		if (pedidoActual === null || pedidoActual.vez === vezProcesada) return;
		vezProcesada = pedidoActual.vez;
		if (!hayMovimiento() || document.hidden) return;
		const listaGestos = gestosEscena ?? (postura === 'pie' ? GESTOS_PIE : GESTOS_SENTADO);
		cancelarTodo();
		gestoId = pedidoActual.gesto;
		pendientes = listaGestos.filter((id) => id !== pedidoActual.gesto);
		ultimo = pedidoActual.gesto;
		if (pedidoActual.gesto === TOQUES_ID) {
			sonarGesto(pedidoActual.gesto, pedidoActual.voz);
		}
		finGesto = agendar(() => {
			finGesto = null;
			gestoId = null;
			programar(listaGestos);
		}, duracionDe(pedidoActual.gesto));
	});
</script>

<div
	data-figura={idFigura}
	aria-hidden={decorativo ? 'true' : undefined}
	role={decorativo ? undefined : 'img'}
	aria-label={decorativo ? undefined : descripcion}
	bind:this={raiz}
>
	<FiguraEjercicio
		id={idFigura}
		panel
		encuadrar
		animada={gestoId !== null}
		cuadroFijo={cuadroComun}
		{pila}
		{semana}
		{bastonEnPiso}
		clase="w-full h-auto{fundido && gestoId === null ? ' figura-entra' : ''}{fundidoEntrada && aLaVista && !yaEmpezoGesto && gestoId === null && hayMovimiento() ? ' figura-entra sin-subida' : ''}"
	/>
</div>

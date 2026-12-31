<script module lang="ts">
	import {
		CALI_DE_PIE_ID, CALI_REPOSO_ID, GESTOS_PIE, GESTOS_SENTADO, POSICIONES_CALI,
	} from '$lib/figuras/poses-cali';
	import type { Gesto } from '$lib/kin/gestos';
	import { M } from '$lib/mensajes/ui';
	import { cuadroRecortadoDe } from './FiguraEjercicio.svelte';

	const CUADRO_PIE = cuadroRecortadoDe([
		POSICIONES_CALI[CALI_DE_PIE_ID]!, ...GESTOS_PIE.map((id) => POSICIONES_CALI[id]!),
	]);
	const CUADRO_SENTADO = cuadroRecortadoDe([
		POSICIONES_CALI[CALI_REPOSO_ID]!, ...GESTOS_SENTADO.map((id) => POSICIONES_CALI[id]!),
	]);

	const DESCRIPCIONES: Record<Gesto, string> = {
		anteojos: M.kin.anteojos,
		mirar: M.kin.mirar,
		estirar: M.kin.estirar,
		respirar: M.kin.respirar,
		peso: M.kin.peso,
		saludar: M.kin.saluda,
		musculos: M.kin.musculos,
		vincha: M.kin.vincha,
		rodilla: M.kin.rodilla,
		puntas: M.kin.puntas,
		sentadilla: M.kin.sentadilla,
		ritmo: M.kin.ritmo,
		cintura: M.kin.cintura,
		golpe: M.kin.golpe,
		saltitos: M.kin.saltitos,
		oreja: M.kin.oreja,
		marcha: M.kin.marcha,
		pies: M.kin.pies,
		rodillas: M.kin.rodillas,
		frente: M.kin.frente,
		dobla: M.kin.dobla,
		moverPies: M.kin.moverPies,
		atras: M.kin.atras,
	};

	export function descripcionGesto(gesto: Gesto): string {
		return DESCRIPCIONES[gesto];
	}
</script>

<script lang="ts">
	import { hayMovimiento } from '$lib/aspecto/movimiento';
	import { gestoDeId, siguienteGesto } from '$lib/kin/gestos';
	import { tocaVozAmbiente } from '$lib/sonido/voces-kin';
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
	}: {
		postura: 'pie' | 'sentado';
		gestoInicial?: string;
		azar?: () => number;
		agendar?: (fn: () => void, ms: number) => Id;
		cancelar?: (id: Id) => void;
		alGesto?: (gesto: Gesto | null) => void;
		conVoz?: boolean;
	} = $props();

	let raiz = $state<HTMLDivElement>();
	let gestoId = $state<string | null>(null);
	let pendientes: string[] = [];
	let ultimo: string | null = null;
	let proximo: Id | null = null;
	let finGesto: Id | null = null;
	let idEspera = $derived(postura === 'pie' ? CALI_DE_PIE_ID : CALI_REPOSO_ID);
	let cuadroComun = $derived(postura === 'pie' ? CUADRO_PIE : CUADRO_SENTADO);
	let idFigura = $derived(gestoId ?? idEspera);
	let gestoActual = $derived(gestoId === null ? null : gestoDeId(gestoId));
	let descripcion = $derived(
		gestoActual === null
			? postura === 'pie' ? M.kin.dePie : M.kin.sentado
			: descripcionGesto(gestoActual),
	);

	$effect(() => {
		const tipo = gestoActual;
		if (alGesto) alGesto(tipo);
	});

	function cancelarTodo(): void {
		if (proximo !== null) cancelar(proximo);
		if (finGesto !== null) cancelar(finGesto);
		proximo = null;
		finGesto = null;
	}

	function sonarGesto(): void {
		if (!conVoz) return;
		const dialogo = document.querySelector('[aria-modal="true"]');
		if (dialogo !== null && (raiz === undefined || !dialogo.contains(raiz))) return;
		if (!tocaVozAmbiente(azar)) return;
		sonar('kin-inicio');
	}

	function programar(gestos: readonly string[]): void {
		if (!hayMovimiento() || document.hidden) return;
		proximo = agendar(() => {
			proximo = null;
			const elegido = siguienteGesto(gestos, pendientes, ultimo, azar);
			gestoId = elegido.gesto;
			pendientes = elegido.pendientes;
			ultimo = gestoId;
			sonarGesto();
			const vueltas = POSICIONES_CALI[gestoId]!.gesto ?? 1;
			finGesto = agendar(() => {
				finGesto = null;
				gestoId = null;
				programar(gestos);
			}, 1400 * vueltas);
		}, 8000 + azar() * 7000);
	}

	$effect(() => {
		const gestos = postura === 'pie' ? GESTOS_PIE : GESTOS_SENTADO;
		const alCambiar = () => {
			cancelarTodo();
			if (document.hidden) gestoId = null;
			else programar(gestos);
		};
		document.addEventListener('visibilitychange', alCambiar);
		cancelarTodo();
		gestoId = null;
		pendientes = [];
		ultimo = null;
		if (gestoInicial && hayMovimiento() && !document.hidden) {
			gestoId = gestoInicial;
			pendientes = gestos.filter((id) => id !== gestoInicial);
			ultimo = gestoInicial;
			sonarGesto();
			const vueltas = POSICIONES_CALI[gestoInicial]?.gesto ?? 1;
			finGesto = agendar(() => {
				finGesto = null;
				gestoId = null;
				programar(gestos);
			}, 1400 * vueltas);
		} else {
			programar(gestos);
		}
		return () => {
			document.removeEventListener('visibilitychange', alCambiar);
			cancelarTodo();
		};
	});
</script>

<div data-figura={idFigura} role="img" aria-label={descripcion} bind:this={raiz}>
	{#key idFigura}
		<FiguraEjercicio
			id={idFigura}
			panel
			encuadrar
			animada={gestoId !== null}
			cuadroFijo={cuadroComun}
			clase="w-full h-auto"
		/>
	{/key}
</div>

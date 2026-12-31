<script lang="ts">
	import { FIGURAS } from '$lib/figuras/figuras';
	import { GESTOS_SENTADO } from '$lib/figuras/gestos-kin';
	import { KIN_REPOSO_ID, POSICIONES_KIN } from '$lib/figuras/poses-kin';
	import { kinSeMuestra } from '$lib/kin/presencia';
	import { cuadroRecortadoDe } from './FiguraEjercicio.svelte';
	import KinVivo from './KinVivo.svelte';
	import FiguraEjercicio from './FiguraEjercicio.svelte';

	let {
		restantes,
		id,
	}: {
		restantes: number;
		id: string;
	} = $props();

	let conKin = $state(kinSeMuestra());
	let anterior: boolean | null = null;
	let fundido = $state<'ejercicio' | 'kin' | null>(null);
	let temporizador: ReturnType<typeof setTimeout> | null = null;
	let cuadro = $derived(cuadroRecortadoDe([
		POSICIONES_KIN[KIN_REPOSO_ID]!,
		...GESTOS_SENTADO.map((g) => POSICIONES_KIN[g]!),
		...(FIGURAS[id] ? [FIGURAS[id]!] : []),
	]));

	$effect(() => {
		if (!conKin) return;
		const ahora = restantes <= 5;
		if (anterior === null) {
			anterior = ahora;
			return;
		}
		if (ahora === anterior) return;
		anterior = ahora;
		fundido = ahora ? 'ejercicio' : 'kin';
		if (temporizador !== null) clearTimeout(temporizador);
		temporizador = setTimeout(() => {
			fundido = null;
			temporizador = null;
		}, 200);
	});

	$effect(() => () => {
		if (temporizador !== null) clearTimeout(temporizador);
	});
</script>

{#if !conKin || restantes <= 5}
	<div data-figura={id}>
		<FiguraEjercicio
			{id}
			panel
			encuadrar
			cuadroFijo={cuadro}
			clase="w-full h-auto{conKin && fundido === 'ejercicio' ? ' figura-entra' : ''}"
		/>
	</div>
{:else}
	<KinVivo
		postura="sentado"
		conVoz={false}
		{cuadro}
		fundido={fundido === 'kin'}
	/>
{/if}

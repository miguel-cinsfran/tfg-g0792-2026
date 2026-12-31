<script lang="ts">
	import KinVivo from './KinVivo.svelte';
	import FiguraEjercicio from './FiguraEjercicio.svelte';

	let {
		restantes,
		id,
	}: {
		restantes: number;
		id: string;
	} = $props();
</script>

{#if restantes <= 5}
	<div data-figura={id}>
		<FiguraEjercicio {id} panel encuadrar clase="w-full h-auto" />
	</div>
{:else}
	<KinVivo postura="sentado" conVoz={false} />
{/if}

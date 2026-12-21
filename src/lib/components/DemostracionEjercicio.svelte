<script lang="ts">
	import Boton from '$lib/components/Boton.svelte';
	import FiguraEjercicio from '$lib/components/FiguraEjercicio.svelte';
	import Tarima from '$lib/components/Tarima.svelte';
	import { hayMovimiento } from '$lib/aspecto/movimiento';
	import { M } from '$lib/mensajes/ui';

	let { id }: { id: string } = $props();

	let vuelta = $state(0);
</script>

<Tarima>
	{#key vuelta}
		<FiguraEjercicio {id} panel animada tamano="11rem" />
	{/key}
</Tarima>

{#if hayMovimiento()}
	<Boton variante="secundario" onclick={() => { vuelta += 1; }}>{M.sesion.verMovimiento}</Boton>
{/if}

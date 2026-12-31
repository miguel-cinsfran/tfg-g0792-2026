<script lang="ts">
	import { M } from '$lib/mensajes/ui';
	import type { Ejercicio } from '$lib/motor/schema';
	import BarraAccion from '$lib/components/BarraAccion.svelte';
	import Boton from '$lib/components/Boton.svelte';
	import Card from '$lib/components/Card.svelte';
	import FlechaDerecha from '$lib/components/iconos/FlechaDerecha.svelte';

	let {
		variante,
		onCambiar,
		onOmitir,
		onVolver,
	}: {
		variante: Ejercicio | null;
		onCambiar: () => void;
		onOmitir: () => void;
		onVolver: () => void;
	} = $props();
</script>

<Card>
	<p class="mt-0 mb-2 text-text-primary">{M.sesion.textoCambio}</p>
	{#if variante === null}
		<p class="text-text-secondary">{M.sesion.sinVarianteHoy}</p>
	{/if}
</Card>
<BarraAccion>
	{#snippet primaria()}
		{#if variante !== null}
			<Boton variante="primario" tamano="grande" onclick={onCambiar} silencioso>
				<span class="inline-flex items-center gap-2">
					<FlechaDerecha tamano="1.25em" />
					{M.sesion.botonCambiarPor(variante.nombre)}
				</span>
			</Boton>
		{:else}
			<Boton variante="primario" tamano="grande" onclick={onOmitir}>{M.sesion.botonOmitirPatron}</Boton>
		{/if}
	{/snippet}
	{#snippet secundaria()}
		<div class="flex flex-col gap-2">
			{#if variante !== null}
				<Boton variante="secundario" onclick={onOmitir}>{M.sesion.botonOmitirPatron}</Boton>
			{/if}
			<Boton variante="secundario" onclick={onVolver}>{M.sesion.botonVolverAlEjercicio}</Boton>
		</div>
	{/snippet}
</BarraAccion>
<p class="mt-4 text-text-secondary">{M.sesion.fraseDolorAlFinal}</p>

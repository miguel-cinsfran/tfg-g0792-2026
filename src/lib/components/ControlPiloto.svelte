<script lang="ts">
	import { M } from '$lib/mensajes/ui';
	import Boton from '$lib/components/Boton.svelte';
	import Pausa from '$lib/components/iconos/Pausa.svelte';
	import Reproducir from '$lib/components/iconos/Reproducir.svelte';
	import { piloto } from '$lib/sesion/cableado-piloto.svelte';

	let { enPausa = false }: { enPausa?: boolean } = $props();
</script>

<div class="mb-4 flex flex-col gap-4">
	<Boton
		id="piloto-pausa"
		variante="secundario"
		tamano="grande"
		onclick={enPausa ? () => piloto.reanudar() : () => piloto.pausar()}
		silencioso
	>
		<span class="inline-flex items-center gap-2">
			{#if enPausa}
				<Reproducir tamano="1.25em" />
			{:else}
				<Pausa tamano="1.25em" />
			{/if}
			{enPausa ? M.sesion.botonReanudarPiloto : M.sesion.botonPausar}
		</span>
	</Boton>
</div>

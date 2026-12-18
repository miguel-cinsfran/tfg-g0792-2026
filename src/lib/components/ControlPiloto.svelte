<script lang="ts">
	import { M } from '$lib/mensajes/ui';
	import { textoParaLector } from '$lib/sesion/cuenta-hablada';
	import Boton from '$lib/components/Boton.svelte';
	import AnilloTiempo from '$lib/components/AnilloTiempo.svelte';
	import { piloto } from '$lib/sesion/cableado-piloto.svelte';

	// La página decide cuándo está montado y el foco; acá solo se muestra la
	// cuenta de la acción en marcha, si la hay (en el descanso no la hay).
	let { enPausa = false }: { enPausa?: boolean } = $props();

	let estado = $derived(piloto.obtenerEstado());
	let esPreparar = $derived(estado?.accion === 'preparar' || estado?.accion === 'arranque');
	let etiqueta = $derived(esPreparar ? M.sesion.preparacionEtiqueta : M.sesion.sostenerEtiqueta);
</script>

<div class="mb-4 flex flex-col gap-2">
	<Boton
		id="piloto-pausa"
		variante="secundario"
		tamano="grande"
		onclick={enPausa ? () => piloto.reanudar() : () => piloto.pausar()}
		silencioso
	>
		{enPausa ? M.sesion.botonReanudarPiloto : M.sesion.botonPausar}
	</Boton>
	{#if estado?.accion === 'ritmo'}
		<p class="m-0 text-center text-3xl font-bold text-text-primary tabular-nums" aria-hidden={!enPausa}>
			{M.sesion.repeticionActual(estado.repeticion, estado.total)}
		</p>
	{:else if estado}
		<div class="flex justify-center">
			<AnilloTiempo duracion={estado.duracion} restantes={estado.restantes} {etiqueta} />
		</div>
		<p class="m-0 text-center text-text-secondary">
			<span class="sr-only">
				{textoParaLector(etiqueta, estado.duracion, estado.restantes, enPausa)}
			</span>
		</p>
	{/if}
</div>

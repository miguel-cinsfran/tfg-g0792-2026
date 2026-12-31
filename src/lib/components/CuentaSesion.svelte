<script lang="ts">
	import { M } from '$lib/mensajes/ui';
	import { textoParaLector } from '$lib/sesion/cuenta-hablada';
	import AnilloTiempo from '$lib/components/AnilloTiempo.svelte';
	import { piloto } from '$lib/sesion/cableado-piloto.svelte';
	import { esCuenta } from '$lib/sesion/cambio-de-lado';

	let { enPausa = false }: { enPausa?: boolean } = $props();

	let estado = $derived(piloto.obtenerEstado());
	let esPreparar = $derived(estado !== null && esCuenta(estado.accion));
	let etiqueta = $derived(
		estado?.accion === 'cambio'
			? M.sesion.cambioEtiqueta
			: esPreparar
				? M.sesion.preparacionEtiqueta
				: `${M.sesion.sostenerEtiqueta}${M.sesion.lado(estado?.lado)}`,
	);
</script>

{#if estado}
	<div class="mb-3">
		{#if estado.accion === 'ritmo'}
			<div class="text-center" aria-hidden="true">
				<p class="m-0 text-lg font-semibold text-text-primary">{M.sesion.rotuloRepeticion}</p>
				<p class="m-0 flex flex-wrap items-baseline justify-center gap-3 leading-none">
					<span class="repeticion-numero text-[min(11rem,45vw)] font-extrabold leading-[0.8] tabular-nums text-text-primary">{estado.repeticion}</span>
					<span class="text-3xl font-semibold text-text-primary">{M.sesion.deTotal(estado.total)}{M.sesion.lado(estado.lado)}</span>
				</p>
			</div>
			<span class="sr-only" aria-hidden={!enPausa}>
				{M.sesion.repeticionActual(estado.repeticion, estado.total, estado.lado)}
			</span>
		{:else}
			<div class="flex justify-center">
				<AnilloTiempo duracion={estado.duracion} restantes={estado.restantes} {etiqueta} />
			</div>
			<p class="sr-only">
				{textoParaLector(etiqueta, estado.duracion, estado.restantes, enPausa)}
			</p>
		{/if}
	</div>
{/if}

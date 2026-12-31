<script lang="ts">
	import { M } from '$lib/mensajes/ui';
	import { textoParaLector } from '$lib/sesion/cuenta-hablada';
	import Boton from '$lib/components/Boton.svelte';
	import AnilloTiempo from '$lib/components/AnilloTiempo.svelte';
	import Pausa from '$lib/components/iconos/Pausa.svelte';
	import Reproducir from '$lib/components/iconos/Reproducir.svelte';
	import { piloto } from '$lib/sesion/cableado-piloto.svelte';
	import { esCuenta } from '$lib/sesion/cambio-de-lado';

	// La página decide cuándo está montado y el foco; aquí solo se muestra la
	// cuenta de la acción en marcha, si la hay (en el descanso no la hay).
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
	{#if estado?.accion === 'ritmo'}
		<div class="text-center" aria-hidden="true">
			<p class="m-0 text-base text-text-secondary">{M.sesion.rotuloRepeticion}</p>
			<p class="m-0 flex items-baseline justify-center gap-2 leading-none">
				<span class="repeticion-numero text-[5.5rem] font-bold tabular-nums text-text-primary">{estado.repeticion}</span>
				<span class="text-2xl text-text-secondary">{M.sesion.deTotal(estado.total)}{M.sesion.lado(estado.lado)}</span>
			</p>
		</div>
		<span class="sr-only" aria-hidden={!enPausa}>
			{M.sesion.repeticionActual(estado.repeticion, estado.total, estado.lado)}
		</span>
	{:else if estado}
		<div class="flex justify-center">
			<AnilloTiempo duracion={estado.duracion} restantes={estado.restantes} {etiqueta} />
		</div>
		<p class="sr-only">
			{textoParaLector(etiqueta, estado.duracion, estado.restantes, enPausa)}
		</p>
	{/if}
</div>

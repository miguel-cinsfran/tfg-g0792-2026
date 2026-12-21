<script lang="ts">
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { obtenerEjercicio } from '$lib/catalogo/consultas';
	import { M } from '$lib/mensajes/ui';
	import type { SesionEnCurso } from '$lib/motor/schema';
	import BarraAccion from '$lib/components/BarraAccion.svelte';
	import Boton from '$lib/components/Boton.svelte';
	import Card from '$lib/components/Card.svelte';
	import ContadorReps from '$lib/components/ContadorReps.svelte';
	import GrupoSeleccion from '$lib/components/GrupoSeleccion.svelte';

	let {
		sesion,
		repsReales = $bindable(0),
		ajustando = $bindable(false),
		rirSeleccionado = $bindable(null),
		mostrarPreguntaEsfuerzo,
		errorEsfuerzo,
		onVolverAlEjercicio,
		onContinuar,
	}: {
		sesion: SesionEnCurso;
		repsReales?: number;
		ajustando?: boolean;
		rirSeleccionado?: string | null;
		mostrarPreguntaEsfuerzo: boolean;
		errorEsfuerzo: string | null;
		onVolverAlEjercicio: () => void;
		onContinuar: () => void;
	} = $props();

	let refPostSerieTitulo = $state<HTMLElement>();

	let slot = $derived(sesion.plan[sesion.indice_ejercicio]);
	let ejercicio = $derived(obtenerEjercicio(slot.ejercicio_id));
	let unidad = $derived(ejercicio?.medido_en ?? 'repeticiones');

	$effect(() => {
		void ajustando;
		enfocarPrincipal(refPostSerieTitulo);
	});
</script>

<Card>
	<h2 tabindex="-1" bind:this={refPostSerieTitulo} class="text-text-primary mb-2">
		{ajustando ? M.sesion.corregirTitulo : M.sesion.tituloPostSerie(sesion.indice_serie + 1, slot.series)}
	</h2>
	<p>{M.sesion.confirmacionPostSerie(repsReales, unidad)}</p>
	{#if ajustando}
		<ContadorReps bind:valor={repsReales} min={0} max={unidad === 'segundos' ? 600 : 99} {unidad} />
	{/if}
	{#if mostrarPreguntaEsfuerzo}
		<GrupoSeleccion
			leyenda={M.sesion.preguntaEsfuerzo(unidad)}
			nombre="esfuerzo"
			id="grupo-esfuerzo"
			opciones={[
				{ valor: '5', etiqueta: M.sesion.esfuerzoMuchas(unidad) },
				{ valor: '3', etiqueta: M.sesion.esfuerzoAlgunas(unidad) },
				{ valor: '1', etiqueta: M.sesion.esfuerzoPocas(unidad) },
				{ valor: '0', etiqueta: M.sesion.esfuerzoNinguna(unidad) },
			]}
			bind:valor={rirSeleccionado}
			error={errorEsfuerzo}
		/>
	{/if}
	<!-- "Corregir cantidad" es herramienta: vive en el contenido, no en la barra. -->
	{#if !ajustando}
		<div class="mt-6">
			<Boton variante="secundario" onclick={() => ajustando = true}>{M.sesion.botonAjustarReps}</Boton>
		</div>
		<div class="mt-4">
			<Boton variante="secundario" onclick={onVolverAlEjercicio}>
				{M.sesion.botonVolverAlEjercicio}
			</Boton>
		</div>
	{/if}
</Card>
<BarraAccion>
	{#snippet primaria()}
		<!-- Boton siempre pulsable: el error se muestra via GrupoSeleccion. -->
		<Boton
			variante="primario"
			tamano="grande"
			onclick={onContinuar}
			silencioso
		>
			{M.sesion.botonContinuar}
		</Boton>
	{/snippet}
</BarraAccion>

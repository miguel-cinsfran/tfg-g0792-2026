<script lang="ts">
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { obtenerEjercicio } from '$lib/catalogo/consultas';
	import { M } from '$lib/mensajes/ui';
	import type { SesionEnCurso } from '$lib/motor/schema';
	import BarraAccion from '$lib/components/BarraAccion.svelte';
	import Boton from '$lib/components/Boton.svelte';
	import Card from '$lib/components/Card.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import DescripcionEjercicio from '$lib/components/DescripcionEjercicio.svelte';
	import Temporizador from '$lib/components/Temporizador.svelte';
	import CirculoCheque from '$lib/components/iconos/CirculoCheque.svelte';
	import Bandera from '$lib/components/iconos/Bandera.svelte';
	import Informacion from '$lib/components/iconos/Informacion.svelte';
	import Alerta from '$lib/components/iconos/Alerta.svelte';
	import Cronometro from '$lib/components/iconos/Cronometro.svelte';

	let {
		sesion,
		sosteniendo = $bindable(false),
		onReportarDolor,
		onTerminarSesion,
		onSerieTerminada,
		onCronometroParado,
	}: {
		sesion: SesionEnCurso;
		sosteniendo?: boolean;
		onReportarDolor: () => void;
		onTerminarSesion: () => void;
		onSerieTerminada: () => void;
		onCronometroParado: (segundos: number) => void;
	} = $props();

	// El sosten es un estado interno de EJERCICIO (no una fase de la
	// máquina): este h2 solo-lector nombra lo que empieza al pulsar
	// "Empezar", sin duplicar el texto visible del Temporizador.
	let refSosten = $state<HTMLElement>();
	let modalAbierto = $state(false);

	let slot = $derived(sesion.plan[sesion.indice_ejercicio]);
	let ejercicio = $derived(obtenerEjercicio(slot.ejercicio_id));
	let unidad = $derived(ejercicio?.medido_en ?? 'repeticiones');

	$effect(() => {
		if (sosteniendo) enfocarPrincipal(refSosten);
	});
</script>

{#key `${sesion.indice_ejercicio}-${sesion.indice_serie}`}
	<!-- El nombre del ejercicio es el h1 de la pantalla; acá queda el
	     progreso con el objetivo. -->
	<Card>
		<p class="m-0 text-xl font-bold">
			{M.sesion.progresoEjercicio(sesion.indice_ejercicio + 1, sesion.plan.length)},
				{M.sesion.progresoSerie(sesion.indice_serie + 1, slot.series)}.
		</p>
		<p class="m-0 mt-1">{M.sesion.objetivo(slot.reps_objetivo, unidad, slot.rir_objetivo)}</p>
	</Card>
	<!-- Herramientas (Como se hace, Reportar dolor) viven en el contenido,
	     no en la barra: la barra es solo para la acción primaria de avance. -->
	<div class="mt-6 flex flex-col gap-2">
		{#if ejercicio}
			<Boton variante="secundario" onclick={() => modalAbierto = true}>
				<span class="inline-flex items-center gap-2">
					<Informacion tamano="1.25em" />
					{M.sesion.botonComoHacer}
				</span>
			</Boton>
		{/if}
		<Boton variante="secundario" onclick={onReportarDolor}>
			<span class="inline-flex items-center gap-2">
				<Alerta tamano="1.25em" />
				{M.sesion.botonReportarDolor}
			</span>
		</Boton>
	</div>
	<!-- Terminar cierra el flujo: al final y separado de las
	     herramientas, con icono propio. -->
	<div class="mt-6">
		<Boton variante="secundario" onclick={onTerminarSesion}>
			<span class="inline-flex items-center gap-2">
				<Bandera tamano="1.25em" />
				{M.sesion.botonTerminarSesion}
			</span>
		</Boton>
	</div>
	{#if ejercicio && modalAbierto}
		<Modal abierto={modalAbierto} titulo={M.sesion.tituloComoHacer(ejercicio.nombre)} alCerrar={() => modalAbierto = false}>
			<DescripcionEjercicio descripcion={ejercicio.descripcion} />
		</Modal>
	{/if}
{/key}
<BarraAccion>
	{#snippet primaria()}
		{#if unidad === 'segundos'}
			<!-- sostener = true -> Temporizador corriendo; false -> botón "Empezar". -->
			{#if sosteniendo}
				<div class="flex items-center justify-center gap-3">
					<!-- Solo-lector: nombra el arranque del sostén sin duplicar
					     el texto visible del Temporizador (que ya lo anuncia). -->
					<h2 tabindex="-1" bind:this={refSosten} class="sr-only">{M.sesion.sostenerEtiqueta}: {slot.reps_objetivo} segundos</h2>
					<Cronometro tamano="1.75em" />
					{#key `${sesion.indice_ejercicio}-${sesion.indice_serie}`}
						<Temporizador
							segundos={slot.reps_objetivo}
							etiqueta={M.sesion.sostenerEtiqueta}
							alTerminar={() => onCronometroParado(slot.reps_objetivo)}
							cadenciaRelojMs={500}
							mitad
						/>
					{/key}
				</div>
			{:else}
				<Boton variante="primario" tamano="grande" onclick={() => (sosteniendo = true)}>
					{M.sesion.sostenerEmpezar}
				</Boton>
			{/if}
		{:else}
			<Boton variante="primario" tamano="grande" onclick={onSerieTerminada} silencioso>
				<span class="inline-flex items-center gap-2">
					<CirculoCheque tamano="1.25em" />
					{M.sesion.botonSerieTerminada}
				</span>
			</Boton>
		{/if}
	{/snippet}
</BarraAccion>

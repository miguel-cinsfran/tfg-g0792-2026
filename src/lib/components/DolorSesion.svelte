<script lang="ts">
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { obtenerEjercicio } from '$lib/catalogo/consultas';
	import { etiquetaZona } from '$lib/catalogo/etiquetas';
	import { M } from '$lib/mensajes/ui';
	import { ZONAS } from '$lib/motor/schema';
	import type { Ejercicio, SesionEnCurso, Zona } from '$lib/motor/schema';
	import type { Subvista } from '$lib/sesion/fases';
	import BarraAccion from '$lib/components/BarraAccion.svelte';
	import Boton from '$lib/components/Boton.svelte';
	import Card from '$lib/components/Card.svelte';
	import GrupoSeleccionMultiple from '$lib/components/GrupoSeleccionMultiple.svelte';
	import CirculoCheque from '$lib/components/iconos/CirculoCheque.svelte';

	let {
		subvista,
		sesion,
		zonasDolor = $bindable([]),
		sustitutoPropuesto,
		errorDolor,
		reportandoDolor,
		onConfirmarZonas,
		onCancelarDolor,
		onContinuarSustituto,
		onRevisarZonas,
		onOmitirPatron,
		onInterrumpirSesion,
	}: {
		subvista: Subvista;
		sesion: SesionEnCurso;
		zonasDolor?: Zona[];
		sustitutoPropuesto: Ejercicio | null;
		errorDolor: string | null;
		reportandoDolor: boolean;
		onConfirmarZonas: () => void;
		onCancelarDolor: () => void;
		onContinuarSustituto: () => void;
		onRevisarZonas: () => void;
		onOmitirPatron: () => void;
		onInterrumpirSesion: () => void;
	} = $props();

	let refDolorSustituto = $state<HTMLElement>();
	let refDolorPool = $state<HTMLElement>();

	$effect(() => {
		if (subvista === 'DOLOR_SUSTITUTO') enfocarPrincipal(refDolorSustituto);
		else if (subvista === 'DOLOR_POOL') enfocarPrincipal(refDolorPool);
	});
</script>

{#if subvista === 'DOLOR_ZONAS'}
	<Card>
		<!-- El título es el h1 de la pantalla ("Reportar dolor"). -->
		<GrupoSeleccionMultiple
			id="grupo-zonas-dolor"
			leyenda={M.sesion.dolorZonasLeyenda}
			nombre="zonas-dolor"
			opciones={ZONAS.map((zona) => ({ valor: zona, etiqueta: etiquetaZona(zona) }))}
			bind:valores={zonasDolor}
			error={errorDolor}
		/>
	</Card>
	<BarraAccion>
		{#snippet primaria()}
			<Boton variante="primario" tamano="grande" onclick={onConfirmarZonas} deshabilitado={reportandoDolor} silencioso>{M.sesion.botonConfirmar}</Boton>
		{/snippet}
		{#snippet secundaria()}
			<Boton variante="secundario" onclick={onCancelarDolor} deshabilitado={reportandoDolor}>{M.sesion.botonCancelar}</Boton>
		{/snippet}
	</BarraAccion>
{:else if subvista === 'DOLOR_SUSTITUTO' && sustitutoPropuesto !== null}
	{@const slot = sesion.plan[sesion.indice_ejercicio]}
	{@const actual = obtenerEjercicio(slot.ejercicio_id)}
	<Card>
		<h2 class="mt-0 mb-2" tabindex="-1" bind:this={refDolorSustituto}>{M.sesion.dolorSustitutoTitulo(actual?.nombre ?? slot.ejercicio_id, sustitutoPropuesto.nombre)}</h2>
		<p class="text-text-secondary">
			{M.sesion.dolorSustitutoCuerpo(zonasDolor.map((z) => etiquetaZona(z).toLowerCase()).join(', '))}
		</p>
	</Card>
	<BarraAccion>
		{#snippet primaria()}
			<Boton variante="primario" tamano="grande" onclick={onContinuarSustituto} silencioso>
				<span class="inline-flex items-center gap-2">
					<CirculoCheque tamano="1.25em" />
					{M.sesion.botonContinuarCambio}
				</span>
			</Boton>
		{/snippet}
		{#snippet secundaria()}
			<div class="flex flex-col gap-2">
				<Boton variante="secundario" onclick={onRevisarZonas}>{M.sesion.botonRevisarZonas}</Boton>
				<Boton variante="secundario" onclick={onInterrumpirSesion} silencioso>{M.sesion.botonInterrumpirSesion}</Boton>
			</div>
		{/snippet}
	</BarraAccion>
{:else if subvista === 'DOLOR_POOL'}
	<Card>
		<h2 class="mt-0 mb-2" tabindex="-1" bind:this={refDolorPool}>{M.sesion.dolorSinReemplazoTitulo}</h2>
	</Card>
	<BarraAccion>
		{#snippet primaria()}
			<Boton variante="primario" tamano="grande" onclick={onOmitirPatron}>{M.sesion.botonOmitirPatron}</Boton>
		{/snippet}
		{#snippet secundaria()}
			<div class="flex flex-col gap-2">
				<Boton variante="secundario" onclick={onRevisarZonas}>{M.sesion.botonRevisarZonas}</Boton>
				<Boton variante="secundario" onclick={onInterrumpirSesion} silencioso>{M.sesion.botonInterrumpirSesion}</Boton>
			</div>
		{/snippet}
	</BarraAccion>
{/if}

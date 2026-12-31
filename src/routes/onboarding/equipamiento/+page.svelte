<script lang="ts">
	import { goto } from '$app/navigation';
	import { anunciarAssertive } from '$lib/a11y/live-region';
	import { M } from '$lib/mensajes/ui';
	import { obtener, actualizar, pasoPendiente } from '$lib/onboarding/estado';
	import GrupoSeleccion from '$lib/components/GrupoSeleccion.svelte';
	import PantallaPaso from '../PantallaPaso.svelte';

	const OPCIONES: Array<{ valor: 'si' | 'no'; etiqueta: string; descripcion?: string }> = [
		{ valor: 'si', etiqueta: 'Sí' },
		{ valor: 'no', etiqueta: 'No' }
	];

	let seleccion = $state<'si' | 'no' | null>(null);
	let errorSeleccion = $state<string | null>(null);

	$effect(() => {
		const e = obtener();
		if (e.tiene_anclaje === true) seleccion = 'si';
		else if (e.tiene_anclaje === false) seleccion = 'no';
	});

	const tieneAnclaje = $derived(seleccion === 'si' ? true : seleccion === 'no' ? false : null);

	function continuar() {
		if (tieneAnclaje === null) {
			errorSeleccion = M.onboarding.equipamiento.errorSeleccion;
			anunciarAssertive(errorSeleccion);
			document.getElementById('grupo-equipamiento')?.querySelector('input')?.focus();
			return;
		}
		actualizar({ tiene_anclaje: tieneAnclaje });
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(pasoPendiente());
	}

</script>

<PantallaPaso
	ruta="/onboarding/equipamiento"
	titulo={M.onboarding.equipamiento.titulo}
	continuar={{ alTocar: continuar }}
>
<p id="explicacion-equipamiento" class="mt-2">
	{M.onboarding.equipamiento.explicacion}
</p>

<GrupoSeleccion
	leyenda={M.onboarding.equipamiento.leyenda}
	nombre="tiene_anclaje"
	opciones={OPCIONES}
	bind:valor={seleccion}
	error={errorSeleccion}
	id="grupo-equipamiento"
	descripcionId="explicacion-equipamiento"
/>

{#if seleccion === 'no'}
	<p class="mt-3">
		{M.onboarding.equipamiento.sinAnclaje}
	</p>
{/if}
</PantallaPaso>

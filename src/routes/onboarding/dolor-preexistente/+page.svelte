<script lang="ts">
	import { goto } from '$app/navigation';
	import { M } from '$lib/mensajes/ui';
	import { obtener, actualizar, pasoPendiente } from '$lib/onboarding/estado';
	import GrupoSeleccionMultiple from '$lib/components/GrupoSeleccionMultiple.svelte';
	import PantallaPaso from '../PantallaPaso.svelte';
	import { ZONAS, type Zona } from '$lib/motor/schema';
	import { etiquetaZona } from '$lib/catalogo/etiquetas';

	const idTitulo = 'titulo-dolor';

	let zonas = $state<Zona[]>([]);
	$effect(() => {
		const e = obtener();
		if (e.zonas_dolor_preexistente !== null) {
			zonas = [...e.zonas_dolor_preexistente];
		}
	});

	function continuar() {
		actualizar({ zonas_dolor_preexistente: [...zonas] });
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(pasoPendiente());
	}
</script>

<PantallaPaso
	ruta="/onboarding/dolor-preexistente"
	titulo={M.onboarding.dolor.titulo}
	{idTitulo}
	continuar={{ alTocar: continuar }}
>
<p id="explicacion-dolor" class="mt-2">
	{M.onboarding.dolor.sinDolor}
</p>

<GrupoSeleccionMultiple
	primero
	etiquetadoPor={idTitulo}
	nombre="zonas_dolor"
	opciones={ZONAS.map((zona) => ({ valor: zona, etiqueta: etiquetaZona(zona) }))}
	bind:valores={zonas}
	id="grupo-zonas-dolor"
	descripcionId="explicacion-dolor"
/>
</PantallaPaso>

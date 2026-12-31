<script lang="ts">
	import { goto } from '$app/navigation';
	import { anunciarAssertive } from '$lib/a11y/live-region';
	import { M } from '$lib/mensajes/ui';
	import { obtener, actualizar, pasoPendiente } from '$lib/onboarding/estado';
	import GrupoSeleccion from '$lib/components/GrupoSeleccion.svelte';
	import PantallaPaso from '../PantallaPaso.svelte';
	import { OBJETIVOS, type Objetivo } from '$lib/motor/schema';
	import { etiquetaObjetivo, descripcionObjetivo } from '$lib/catalogo/etiquetas';

	const idTitulo = 'titulo-objetivo';

	const OPCIONES = OBJETIVOS.map((obj) => ({
		valor: obj,
		etiqueta: etiquetaObjetivo(obj),
		descripcion: descripcionObjetivo(obj)
	}));

	let seleccionado = $state<Objetivo | null>(null);
	let errorSeleccion = $state<string | null>(null);

	$effect(() => {
		const e = obtener();
		if (e.objetivo !== null) seleccionado = e.objetivo;
	});

	function continuar() {
		if (seleccionado === null) {
			errorSeleccion = M.onboarding.objetivo.errorSeleccion;
			anunciarAssertive(errorSeleccion);
			document.getElementById('grupo-objetivo')?.querySelector('input')?.focus();
			return;
		}
		actualizar({ objetivo: seleccionado });
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(pasoPendiente());
	}

</script>

<PantallaPaso
	ruta="/onboarding/objetivo"
	titulo={M.onboarding.objetivo.titulo}
	{idTitulo}
	continuar={{ alTocar: continuar }}
>
<GrupoSeleccion
	primero
	etiquetadoPor={idTitulo}
	nombre="objetivo"
	opciones={OPCIONES}
	bind:valor={seleccionado}
	error={errorSeleccion}
	id="grupo-objetivo"
/>
</PantallaPaso>

<!--
  DescripcionEjercicio: presenta una DescripcionPropioceptiva completa.
  Los pasos (posición inicial, ejecución) van en lista ordenada; las
  claves sueltas (referencias, errores) en lista con viñetas. Listas
  nativas sin clase: el lector anuncia "lista, N elementos" y app.css
  les devuelve números y viñetas. Las cuatro secciones se ven siempre:
  al hacer la evaluación ayudan a corregir la postura.
-->
<script lang="ts">
	import type { DescripcionPropioceptiva } from '$lib/motor/schema';
	import { M } from '$lib/mensajes/ui';

	let {
		descripcion,
		encabezado = 'h3',
	}: {
		descripcion: DescripcionPropioceptiva;
		/** Nivel de título de cada sección, según la jerarquía de la página. */
		encabezado?: 'h2' | 'h3';
	} = $props();
</script>

<div>
	<svelte:element this={encabezado}>{M.componentes.descripcionEjercicio.posicionInicial}</svelte:element>
	<ol>
		{#each descripcion.posicion_inicial as paso, i (i)}
			<li>{paso}</li>
		{/each}
	</ol>

	<svelte:element this={encabezado}>{M.componentes.descripcionEjercicio.ejecucion}</svelte:element>
	<ol>
		{#each descripcion.ejecucion as paso, i (i)}
			<li>{paso}</li>
		{/each}
	</ol>

	<svelte:element this={encabezado}>{M.componentes.descripcionEjercicio.referenciasPropioceptivas}</svelte:element>
	<ul>
		{#each descripcion.referencias_propioceptivas as clave, i (i)}
			<li>{clave}</li>
		{/each}
	</ul>

	<svelte:element this={encabezado}>{M.componentes.descripcionEjercicio.erroresComunes}</svelte:element>
	<ul>
		{#each descripcion.errores_comunes as error, i (i)}
			<li>{error}</li>
		{/each}
	</ul>
</div>

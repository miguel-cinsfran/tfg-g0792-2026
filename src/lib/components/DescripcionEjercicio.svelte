<!--
  DescripcionEjercicio: presenta una DescripcionPropioceptiva completa.
  Los pasos (posición inicial, ejecución) van en lista ordenada; las
   claves sueltas (referencias, errores) en lista con viñetas. Listas
   nativas sin clase: el lector anuncia "lista, N elementos" y app.css
   les devuelve números y viñetas. En la evaluación el usuario necesita
   lo mínimo para ejecutar: con plegarClaves las claves finas quedan en
   un desplegable a un toque; el resto de la app las ve todas de una.
 -->
<script lang="ts">
	import type { DescripcionPropioceptiva } from '$lib/motor/schema';
	import { M } from '$lib/mensajes/ui';

	let {
		descripcion,
		encabezado = 'h3',
		plegarClaves = false
	}: {
		descripcion: DescripcionPropioceptiva;
		/** Nivel de título de cada sección, según la jerarquía de la página. */
		encabezado?: 'h2' | 'h3';
		/** Pliega referencias y errores en un desplegable (evaluación). */
		plegarClaves?: boolean;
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

	{#snippet claves()}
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
	{/snippet}

	{#if plegarClaves}
		<details class="desplegable">
			<summary>{M.componentes.descripcionEjercicio.clavesForma}</summary>
			{@render claves()}
		</details>
	{:else}
		{@render claves()}
	{/if}
</div>

<!--
  GrupoSeleccionMultiple: fieldset de opciones independientes (checkbox)
  renderizadas como tarjetas táctiles con marca de acento en la opción
  elegida.

  Paridad visual exacta con GrupoSeleccion para que el vidente perciba
  una sola familia de selector; el lector sigue recibiendo checkbox
  nativos con estado de marcado.
-->
<script lang="ts" generics="V extends string">
	import TarjetaOpcion from '$lib/components/TarjetaOpcion.svelte';

	type Opcion = { valor: V; etiqueta: string; descripcion?: string };
	type Etiquetado =
		| { leyenda: string; etiquetadoPor?: never }
		| { leyenda?: never; etiquetadoPor: string };

	let {
		leyenda,
		etiquetadoPor,
		nombre,
		opciones,
		valores = $bindable<V[]>([]),
		error = null,
		id,
		primero = false,
		// Id de la explicación que va ANTES del grupo: el lector la oye
		// antes de elegir, no después.
		descripcionId
	}: Etiquetado & {
		nombre: string;
		opciones: Opcion[];
		valores: V[];
		error?: string | null;
		id?: string;
		primero?: boolean;
		descripcionId?: string;
	} = $props();

	const fieldsetId = $derived(id ?? `grupo-${nombre}`);
	const errorId = $derived(`${fieldsetId}-error`);
	const tieneError = $derived(error !== null && error !== undefined);
	// Descripción externa primero, error después: el orden de lectura.
	const describedby = $derived(
		[descripcionId, tieneError ? errorId : undefined].filter((x) => x !== undefined).join(' ') ||
			undefined
	);

	function alternar(v: V): void {
		if (valores.includes(v)) {
			valores = valores.filter((x) => x !== v);
		} else {
			valores = [...valores, v];
		}
	}
</script>

<fieldset
	id={fieldsetId}
	aria-labelledby={etiquetadoPor}
	aria-describedby={describedby}
	class="m-0 border-0 p-0 {primero ? 'mt-0!' : ''}"
>
	{#if leyenda !== undefined}
		<legend class="text-text-primary font-semibold mb-2">{leyenda}</legend>
	{/if}
	<div class="flex flex-col gap-2">
		{#each opciones as opcion (opcion.valor)}
			{@const elegida = valores.includes(opcion.valor)}
			<TarjetaOpcion
				tipo="checkbox"
				nombre={nombre}
				valor={opcion.valor}
				etiqueta={opcion.etiqueta}
				descripcion={opcion.descripcion}
				{elegida}
				alCambiar={() => alternar(opcion.valor)}
			/>
		{/each}
	</div>
	{#if tieneError}
		<p id={errorId} class="mt-2 text-sm text-error">
			{error}
		</p>
	{/if}
</fieldset>

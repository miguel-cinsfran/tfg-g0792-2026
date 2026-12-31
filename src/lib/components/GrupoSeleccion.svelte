<!--
  GrupoSeleccion: fieldset de opciones mutuamente excluyentes como
  tarjetas táctiles. El input radio real es invisible y cubre toda la
  tarjeta para que el recuadro del lector la rodee y anuncie el tipo,
  la etiqueta y el estado de cada opción.
-->
<script lang="ts" generics="V extends string">
	import TarjetaOpcion from '$lib/components/TarjetaOpcion.svelte';
	import { sonar } from '$lib/sonido/reproducir';

	type Opcion = { valor: V; etiqueta: string; descripcion?: string };
	type Etiquetado =
		| { leyenda: string; etiquetadoPor?: never }
		| { leyenda?: never; etiquetadoPor: string };

	let {
		leyenda,
		etiquetadoPor,
		nombre,
		opciones,
		valor = $bindable<V | null>(null),
		error = null,
		id,
		primero = false,
		// Id de la explicación que va ANTES del grupo: el lector la oye
		// antes de elegir, no después.
		descripcionId
	}: Etiquetado & {
		nombre: string;
		opciones: Opcion[];
		valor: V | null;
		error?: string | null;
		id?: string;
		primero?: boolean;
		descripcionId?: string;
	} = $props();

	// El fieldsetId se usa para mover el foco desde la página cuando
	// la validación falla.
	const fieldsetId = $derived(id ?? `grupo-${nombre}`);
	const errorId = $derived(`${fieldsetId}-error`);
	const tieneError = $derived(error !== null && error !== undefined);
	// Descripción externa primero, error después: el orden de lectura.
	const describedby = $derived(
		[descripcionId, tieneError ? errorId : undefined].filter((x) => x !== undefined).join(' ') ||
			undefined
	);
</script>

<!-- El grupo trae su propia separación con important: el space-y del
     padre la pisaria por especificidad. Como primero bajo el título, el
     margen superior se anula para igualar al contenido del resto. -->
<fieldset
	id={fieldsetId}
	aria-labelledby={etiquetadoPor}
	aria-describedby={describedby}
	class="border-0 p-0 {primero ? 'm-0!' : 'mt-8! mb-4'}"
>
	{#if leyenda !== undefined}
		<legend class="text-text-primary font-semibold mb-2">{leyenda}</legend>
	{/if}
	<div class="flex flex-col gap-2">
		{#each opciones as opcion (opcion.valor)}
			{@const elegida = valor === opcion.valor}
			<TarjetaOpcion
				tipo="radio"
				nombre={nombre}
				valor={opcion.valor}
				etiqueta={opcion.etiqueta}
				descripcion={opcion.descripcion}
				{elegida}
				alCambiar={() => {
					valor = opcion.valor;
					// El onchange nativo solo dispara por interacción;
					// los cambios programaticos no llaman a onchange.
					sonar('seleccion');
				}}
			/>
		{/each}
	</div>
	{#if tieneError}
		<p id={errorId} class="mt-2 text-error">
			{error}
		</p>
	{/if}
</fieldset>

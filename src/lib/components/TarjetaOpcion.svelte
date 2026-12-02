<!--
  TarjetaOpcion: tarjeta de una opción elegible dentro de un grupo.
  Rinde el label entero con el input real focuseable (sr-only) para que
  el lector anuncie el tipo, la etiqueta y el estado.
  El bloque visible queda fuera del árbol de accesibilidad y el input
  toma su nombre y descripción por referencia: cada opción es una sola
  parada con nombre, descripción y estado, sin repetir el texto.
-->
<script lang="ts">
	import CirculoCheque from '$lib/components/iconos/CirculoCheque.svelte';

	type TipoEntrada = 'radio' | 'checkbox';

	let {
		tipo,
		nombre,
		valor,
		etiqueta,
		descripcion,
		elegida,
		alCambiar
	}: {
		tipo: TipoEntrada;
		nombre: string;
		valor: string;
		etiqueta: string;
		descripcion?: string;
		elegida: boolean;
		alCambiar: () => void;
	} = $props();

	const baseId = crypto.randomUUID();
	const idEtiqueta = `${baseId}-etiqueta`;
	const idDescripcion = `${baseId}-descripcion`;
</script>

<label
	class="group flex items-start gap-3 rounded-lg border bg-surface-alt p-3 min-h-12 cursor-pointer select-none touch-manipulation transition-colors focus-within:ring-2 focus-within:ring-acento focus-within:ring-offset-2 focus-within:ring-offset-surface {elegida
		? 'border-l-2 border-l-acento border-y border-r border-border-strong text-acento'
		: 'border border-border-strong text-text-primary'}"
>
	<input
		type={tipo}
		class="sr-only"
		name={nombre}
		value={valor}
		checked={elegida}
		aria-labelledby={idEtiqueta}
		aria-describedby={descripcion ? idDescripcion : undefined}
		onchange={alCambiar}
	/>
	<div class="flex-1 min-w-0" aria-hidden="true">
		<div id={idEtiqueta} class="font-bold {elegida ? 'text-acento' : 'text-text-primary'}">
			{etiqueta}
		</div>
		{#if descripcion}
			<div id={idDescripcion} class="text-sm {elegida ? 'text-acento/80' : 'text-text-secondary'}">
				{descripcion}
			</div>
		{/if}
	</div>
	{#if elegida}
		<CirculoCheque tamano="1.25em" clase="shrink-0 text-acento" />
	{/if}
</label>

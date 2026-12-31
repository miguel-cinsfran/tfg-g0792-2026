<!--
  TarjetaOpcion: tarjeta de una opción elegible dentro de un grupo.
  Rinde el label entero con el input real focuseable, invisible y que cubre
  toda la tarjeta para que el recuadro del lector la rodee y anuncie el tipo,
  la etiqueta y el estado.
  El bloque visible queda fuera del árbol de accesibilidad y el input
  toma su nombre por referencia: con descripción, el nombre y un punto
  solo para el lector van antes que la descripción, para que todo lector
  diga primero el nombre. Cada opción es una sola parada, sin repetir
  el texto fuera de los mensajes.
-->
<script lang="ts">
	import CirculoCheque from '$lib/components/iconos/CirculoCheque.svelte';
	import Casilla from '$lib/components/iconos/Casilla.svelte';

	type TipoEntrada = 'radio' | 'checkbox';

	let {
		tipo,
		nombre,
		valor,
		etiqueta,
		descripcion,
		elegida,
		idError,
		entrada = $bindable<HTMLInputElement>(),
		alCambiar
	}: {
		tipo: TipoEntrada;
		nombre: string;
		valor: string;
		etiqueta: string;
		descripcion?: string;
		elegida: boolean;
		idError?: string;
		entrada?: HTMLInputElement;
		alCambiar: () => void;
	} = $props();

	const baseId = crypto.randomUUID();
	const idEtiqueta = `${baseId}-etiqueta`;
	const idDescripcion = `${baseId}-descripcion`;
</script>

<label
	class="group relative flex items-start gap-3 rounded-lg bg-surface-alt min-h-12 cursor-pointer select-none touch-manipulation hundirse focus-within:ring-2 focus-within:ring-acento focus-within:ring-offset-2 focus-within:ring-offset-surface {elegida
		? 'border-2 border-acento px-[15px] py-[calc(0.75rem-1px)] text-acento'
		: 'border border-border-strong px-[16px] py-3 text-text-primary'}"
>
	<!-- Un name distinto por radio evita que el navegador agrupe las
	     opciones y que el lector añada su posición en el grupo; desmarcar
	     las demás lo hace el estado con checked, no el navegador. -->
	<input
		bind:this={entrada}
		type={tipo}
		class="absolute inset-0 m-0 size-full opacity-0 cursor-pointer"
		name={tipo === 'radio' ? `${nombre}-${valor}` : nombre}
		value={valor}
		checked={elegida}
		aria-labelledby={descripcion ? `${idEtiqueta} ${idDescripcion}` : idEtiqueta}
		aria-invalid={idError !== undefined ? 'true' : undefined}
		aria-describedby={idError}
		onchange={alCambiar}
	/>
	<div class="flex-1 min-w-0" aria-hidden="true">
		<div id={idEtiqueta} class="font-bold {elegida ? 'text-acento' : 'text-text-primary'}">
			{etiqueta}{#if descripcion}<span class="sr-only">.</span>{/if}
		</div>
		{#if descripcion}
			<div id={idDescripcion} class="text-sm text-text-secondary">
				{descripcion}
			</div>
		{/if}
	</div>
	{#if tipo === 'checkbox'}
		<Casilla marcada={elegida} tamano="1.25em" clase="shrink-0" />
	{:else if elegida}
		<CirculoCheque tamano="1.25em" clase="shrink-0 text-acento" />
	{/if}
</label>

<script lang="ts" generics="V extends string">
	import { untrack } from 'svelte';
	import type { ResolvedPathname } from '$app/types';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import PantallaConfig from '$lib/components/PantallaConfig.svelte';
	import GrupoSeleccion from '$lib/components/GrupoSeleccion.svelte';

	let {
		titulo,
		volverA,
		idTitulo,
		nombre,
		opciones,
		leer,
		guardar,
		aviso,
	}: {
		titulo: string;
		volverA: ResolvedPathname;
		idTitulo: string;
		nombre: string;
		opciones: Array<{ valor: V; etiqueta: string; descripcion: string }>;
		leer: () => V;
		guardar: (valor: V) => void;
		aviso: (etiqueta: string) => string;
	} = $props();

	let seleccionado = $state<V>(untrack(() => leer()));

	// Como los ajustes de pantalla de Android: elegir una opción la
	// aplica y la guarda al instante, sin botones de confirmación.
	$effect(() => {
		const elegido = seleccionado;
		if (elegido === leer()) return;
		guardar(elegido);
		avisar(aviso(opciones.find((opcion) => opcion.valor === elegido)!.etiqueta), 'exito');
	});
</script>

<PantallaConfig {titulo} {volverA} {idTitulo}>
	<GrupoSeleccion
		primero
		etiquetadoPor={idTitulo}
		{nombre}
		{opciones}
		bind:valor={seleccionado}
		id={`grupo-${nombre}-config`}
	/>
</PantallaConfig>

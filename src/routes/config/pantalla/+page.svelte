<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { leerAspecto, etiquetaAspecto } from '$lib/aspecto/aspecto';
	import { leerAnimaciones, etiquetaAnimaciones } from '$lib/aspecto/movimiento';
	import { M } from '$lib/mensajes/ui';
	import PantallaConfig from '$lib/components/PantallaConfig.svelte';
	import FilaEnlace from '$lib/components/FilaEnlace.svelte';

	// Aspecto y animaciones son preferencias de dispositivo en localStorage:
	// la fila muestra la etiqueta de la opción guardada, como los ajustes de Android.
	let aspecto = $state(leerAspecto());
	let animaciones = $state(leerAnimaciones());
</script>

<PantallaConfig titulo={M.configuracion.indice.pantalla.titulo} volverA="/config">
<div class="mt-4 grupo-filas">
	<FilaEnlace
		titulo={M.configuracion.aspecto.titulo}
		etiqueta={`${M.configuracion.aspecto.titulo}: ${etiquetaAspecto(aspecto)}`}
		valor={etiquetaAspecto(aspecto)}
		onclick={() => goto(resolve('/config/aspecto'))}
	/>
	<FilaEnlace
		titulo={M.configuracion.animaciones.titulo}
		etiqueta={`${M.configuracion.animaciones.titulo}: ${etiquetaAnimaciones(animaciones)}`}
		valor={etiquetaAnimaciones(animaciones)}
		onclick={() => goto(resolve('/config/animaciones'))}
	/>
</div>
</PantallaConfig>

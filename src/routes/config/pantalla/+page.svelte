<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { leerAspecto, etiquetaAspecto } from '$lib/aspecto/aspecto';
	import { leerAnimaciones, etiquetaAnimaciones } from '$lib/aspecto/movimiento';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { kinSeMuestra, establecerKinSeMuestra } from '$lib/kin/presencia';
	import { M } from '$lib/mensajes/ui';
	import PantallaConfig from '$lib/components/PantallaConfig.svelte';
	import FilaEnlace from '$lib/components/FilaEnlace.svelte';
	import FilaInterruptor from '$lib/components/FilaInterruptor.svelte';

	// Aspecto y animaciones son preferencias de dispositivo en localStorage:
	// la fila muestra la etiqueta de la opción guardada, como los ajustes de Android.
	let aspecto = $state(leerAspecto());
	let animaciones = $state(leerAnimaciones());
	let mostrarKin = $state(kinSeMuestra());

	function alternarKin(): void {
		mostrarKin = !mostrarKin;
		establecerKinSeMuestra(mostrarKin);
		avisar(
			mostrarKin
				? M.configuracion.pantalla.avisoMostrarKin.activado
				: M.configuracion.pantalla.avisoMostrarKin.desactivado,
			'exito'
		);
	}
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
	<FilaInterruptor
		nombre={M.configuracion.pantalla.mostrarKin}
		estado={mostrarKin
			? M.configuracion.indice.estado.activado
			: M.configuracion.indice.estado.desactivado}
		activado={mostrarKin}
		onclick={alternarKin}
	/>
</div>
</PantallaConfig>

<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import {
		leerAnimaciones,
		guardarAnimaciones,
		aplicarMovimiento,
		sistemaReduceMovimiento,
		type PreferenciaAnimaciones
	} from '$lib/aspecto/movimiento';
	import { M } from '$lib/mensajes/ui';
	import GrupoSeleccion from '$lib/components/GrupoSeleccion.svelte';
	import Cabecera from '$lib/components/Cabecera.svelte';

	const OPCIONES: PreferenciaAnimaciones[] = ['sistema', 'activadas', 'desactivadas'];
	const idTitulo = 'titulo-animaciones';

	// Etiquetas y descripciones citadas acá: la guarda de huérfanos exige
	// que cada clave de M aparezca en una pantalla o un componente.
	const ETIQUETAS: Record<PreferenciaAnimaciones, string> = {
		sistema: M.configuracion.animaciones.sistemaEtiqueta,
		activadas: M.configuracion.animaciones.activadasEtiqueta,
		desactivadas: M.configuracion.animaciones.desactivadasEtiqueta
	};

	const DESCRIPCIONES: Record<PreferenciaAnimaciones, string> = {
		sistema: M.configuracion.animaciones.sistemaDescripcion(sistemaReduceMovimiento()),
		activadas: M.configuracion.animaciones.activadasDescripcion,
		desactivadas: M.configuracion.animaciones.desactivadasDescripcion
	};

	let heading = $state<HTMLElement>();
	let seleccionado = $state<PreferenciaAnimaciones>(leerAnimaciones());

	$effect(() => {
		enfocarPrincipal(heading);
	});

	// Como los ajustes de pantalla de Android: elegir una opción la
	// aplica y la guarda al instante, sin botones de confirmación.
	$effect(() => {
		const elegido = seleccionado;
		if (elegido === leerAnimaciones()) return;
		guardarAnimaciones(elegido);
		aplicarMovimiento();
		avisar(M.configuracion.animaciones.avisoAplicado(ETIQUETAS[elegido]), 'exito');
	});

	function volver() {
		goto(resolve('/config/pantalla'));
	}
</script>

<svelte:head><title>{M.configuracion.animaciones.titulo}</title></svelte:head>

<Cabecera onclick={volver}>
	<h1 id={idTitulo} tabindex="-1" bind:this={heading}>{M.configuracion.animaciones.titulo}</h1>
</Cabecera>
<GrupoSeleccion
	primero
	etiquetadoPor={idTitulo}
	nombre="animaciones"
	opciones={OPCIONES.map((opcion) => ({
		valor: opcion,
		etiqueta: ETIQUETAS[opcion],
		descripcion: DESCRIPCIONES[opcion]
	}))}
	bind:valor={seleccionado}
	id="grupo-animaciones-config"
/>

<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { pantallaEncendidaActivada, establecerPantallaEncendida } from '$lib/pantalla/despierta';
	import {
		leerModoSesion,
		guardarModoSesion,
		leerVelocidad,
		guardarVelocidad,
		SEGUNDOS_POR_VELOCIDAD,
		leerSegundosDePreparacion,
		subirSegundosDePreparacion,
		bajarSegundosDePreparacion,
		PREPARACION_MINIMA,
		PREPARACION_MAXIMA,
		type ModoSesion,
		type Velocidad
	} from '$lib/sesion/ajustes-sesion';
	import { M } from '$lib/mensajes/ui';
	import Cabecera from '$lib/components/Cabecera.svelte';
	import GrupoSeleccion from '$lib/components/GrupoSeleccion.svelte';
	import Boton from '$lib/components/Boton.svelte';
	import Interruptor from '$lib/components/Interruptor.svelte';

	const MODOS: ModoSesion[] = ['manual', 'automatico'];
	const VELOCIDADES: Velocidad[] = ['rapido', 'normal', 'lento'];

	// Etiquetas y descripciones citadas acá: la guarda de huérfanos exige
	// que cada clave de M aparezca en una pantalla o un componente.
	const ETIQUETAS_MODO: Record<ModoSesion, string> = {
		manual: M.configuracion.sesion.modoManual,
		automatico: M.configuracion.sesion.modoAutomatico
	};

	const DESCRIPCIONES_MODO: Record<ModoSesion, string> = {
		manual: M.configuracion.sesion.descripcionManual,
		automatico: M.configuracion.sesion.descripcionAutomatico
	};

	const ETIQUETAS_VELOCIDAD: Record<Velocidad, string> = {
		rapido: M.configuracion.sesion.velocidadRapido,
		normal: M.configuracion.sesion.velocidadNormal,
		lento: M.configuracion.sesion.velocidadLento
	};

	let heading = $state<HTMLElement>();

	// Cada entrada a la ruta remonta el componente: el estado se relee
	// del almacén, así si otra parte del sistema lo cambió, la UI no se
	// desincroniza.
	let modo = $state<ModoSesion>(leerModoSesion());
	let velocidad = $state<Velocidad>(leerVelocidad());
	let preparacion = $state(leerSegundosDePreparacion());

	// Pantalla encendida (preferencia de dispositivo, localStorage).
	let pantallaEncendida = $state(pantallaEncendidaActivada());

	function volver() {
		goto(resolve('/config'));
	}

	$effect(() => {
		enfocarPrincipal(heading);
	});

	// Como los ajustes de pantalla de Android: elegir una opción la
	// aplica y la guarda al instante, sin botones de confirmación.
	$effect(() => {
		const elegido = modo;
		if (elegido === leerModoSesion()) return;
		guardarModoSesion(elegido);
		avisar(M.configuracion.sesion.avisoModo(ETIQUETAS_MODO[elegido]), 'exito');
	});

	$effect(() => {
		const elegida = velocidad;
		if (elegida === leerVelocidad()) return;
		guardarVelocidad(elegida);
		avisar(M.configuracion.sesion.avisoVelocidad(ETIQUETAS_VELOCIDAD[elegida]), 'exito');
	});

	function darMasTiempo() {
		preparacion = subirSegundosDePreparacion();
		avisar(M.configuracion.sesion.avisoPreparacion(preparacion), 'exito');
	}

	function darMenosTiempo() {
		preparacion = bajarSegundosDePreparacion();
		avisar(M.configuracion.sesion.avisoPreparacion(preparacion), 'exito');
	}

	async function alternarPantalla() {
		pantallaEncendida = !pantallaEncendida;
		establecerPantallaEncendida(pantallaEncendida);
		avisar(pantallaEncendida ? M.configuracion.indice.pantallaEncendidaAviso.activado : M.configuracion.indice.pantallaEncendidaAviso.desactivado, 'exito');
	}
</script>

<svelte:head><title>{M.configuracion.indice.sesion.titulo}</title></svelte:head>

<Cabecera onclick={volver}>
	<h1 tabindex="-1" bind:this={heading}>{M.configuracion.indice.sesion.titulo}</h1>
</Cabecera>

<GrupoSeleccion
	primero
	leyenda={M.configuracion.sesion.leyendaModo}
	nombre="modo-sesion"
	opciones={MODOS.map((opcion) => ({
		valor: opcion,
		etiqueta: ETIQUETAS_MODO[opcion],
		descripcion: DESCRIPCIONES_MODO[opcion]
	}))}
	bind:valor={modo}
	id="grupo-modo-sesion"
/>

{#if modo === 'automatico'}
	<GrupoSeleccion
		leyenda={M.configuracion.sesion.leyendaVelocidad}
		nombre="velocidad-repeticiones"
		opciones={VELOCIDADES.map((opcion) => ({
			valor: opcion,
			etiqueta: ETIQUETAS_VELOCIDAD[opcion],
			descripcion: M.configuracion.sesion.descripcionVelocidad(SEGUNDOS_POR_VELOCIDAD[opcion])
		}))}
		bind:valor={velocidad}
		id="grupo-velocidad"
	/>
{/if}

{#if modo === 'automatico'}
	<section aria-labelledby="sec-sesion-preparacion" class="mt-8">
		<h2 id="sec-sesion-preparacion" class="mt-0 mb-2 text-[1.0625rem] font-semibold text-text-primary">{M.configuracion.sesion.preparacionTitulo}</h2>
		<div class="flex flex-wrap items-center justify-between gap-2">
			<p class="m-0">{M.configuracion.sesion.valorPreparacion(preparacion)}</p>
			<div class="flex items-center gap-3">
				<Boton
					variante="secundario"
					enLinea
					silencioso
					deshabilitado={preparacion <= PREPARACION_MINIMA}
					onclick={darMenosTiempo}
					etiqueta={preparacion <= PREPARACION_MINIMA
						? M.configuracion.sesion.menosTiempoEnTope
						: M.configuracion.sesion.menosTiempo}
				>
					<span class="text-3xl leading-none" aria-hidden="true">−</span>
				</Boton>
				<Boton
					variante="secundario"
					enLinea
					silencioso
					deshabilitado={preparacion >= PREPARACION_MAXIMA}
					onclick={darMasTiempo}
					etiqueta={preparacion >= PREPARACION_MAXIMA
						? M.configuracion.sesion.masTiempoEnTope
						: M.configuracion.sesion.masTiempo}
				>
					<span class="text-3xl leading-none" aria-hidden="true">+</span>
				</Boton>
			</div>
		</div>
	</section>
{/if}

<div class="mt-8 flex flex-col gap-2">
	<button
		type="button"
		onclick={alternarPantalla}
		aria-label={pantallaEncendida ? M.configuracion.indice.pantallaEncendida.activado : M.configuracion.indice.pantallaEncendida.desactivado}
		class="fila-configuracion"
	>
		<span>{M.configuracion.indice.general.mantenerPantallaEncendida}</span>
		<span class="flex flex-wrap items-center justify-end gap-2 min-w-0">
			<span class="text-text-secondary break-normal">{pantallaEncendida ? M.configuracion.indice.estado.activado : M.configuracion.indice.estado.desactivado}</span>
			<Interruptor activado={pantallaEncendida} />
		</span>
	</button>
</div>

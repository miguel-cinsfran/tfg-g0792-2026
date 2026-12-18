<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { pantallaEncendidaActivada, establecerPantallaEncendida } from '$lib/pantalla/despierta';
	import {
		leerModoSesion,
		guardarModoSesion,
		leerSegundosPorRepeticion,
		subirSegundosPorRepeticion,
		bajarSegundosPorRepeticion,
		leerSegundosDePreparacion,
		subirSegundosDePreparacion,
		bajarSegundosDePreparacion,
		SEG_POR_REP_MINIMO,
		SEG_POR_REP_MAXIMO,
		PREPARACION_MINIMA,
		PREPARACION_MAXIMA,
		type ModoSesion
	} from '$lib/sesion/ajustes-sesion';
	import { M } from '$lib/mensajes/ui';
	import Cabecera from '$lib/components/Cabecera.svelte';
	import GrupoSeleccion from '$lib/components/GrupoSeleccion.svelte';
	import Boton from '$lib/components/Boton.svelte';
	import Interruptor from '$lib/components/Interruptor.svelte';

	const MODOS: ModoSesion[] = ['manual', 'automatico'];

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

	let heading = $state<HTMLElement>();

	// Cada entrada a la ruta remonta el componente: el estado se relee
	// del almacén, así si otra parte del sistema lo cambió, la UI no se
	// desincroniza.
	let modo = $state<ModoSesion>(leerModoSesion());
	let ritmo = $state(leerSegundosPorRepeticion());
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

	function hacerMasLento() {
		ritmo = subirSegundosPorRepeticion();
		avisar(M.configuracion.sesion.avisoRitmo(ritmo), 'exito');
	}

	function hacerMasRapido() {
		ritmo = bajarSegundosPorRepeticion();
		avisar(M.configuracion.sesion.avisoRitmo(ritmo), 'exito');
	}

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
	<section aria-labelledby="sec-sesion-ritmo" class="mt-4">
		<h2 id="sec-sesion-ritmo">{M.configuracion.sesion.ritmoTitulo}</h2>
		<p>{M.configuracion.sesion.valorRitmo(ritmo)}</p>
		<p>{M.configuracion.sesion.ejemploRitmo(ritmo)}</p>
		<!-- Los mismos botones del volumen: − y + con su nombre en la
		     etiqueta. En el tope, aria-disabled y el nombre lo dice. -->
		<div class="flex w-full max-w-full items-center justify-center gap-1">
			<Boton
				variante="secundario"
				enLinea
				silencioso
				deshabilitado={ritmo <= SEG_POR_REP_MINIMO}
				onclick={hacerMasRapido}
				etiqueta={ritmo <= SEG_POR_REP_MINIMO
					? M.configuracion.sesion.masRapidoEnTope
					: M.configuracion.sesion.masRapido}
			>
				<span class="text-3xl leading-none" aria-hidden="true">−</span>
			</Boton>
			<Boton
				variante="secundario"
				enLinea
				silencioso
				deshabilitado={ritmo >= SEG_POR_REP_MAXIMO}
				onclick={hacerMasLento}
				etiqueta={ritmo >= SEG_POR_REP_MAXIMO
					? M.configuracion.sesion.masLentoEnTope
					: M.configuracion.sesion.masLento}
			>
				<span class="text-3xl leading-none" aria-hidden="true">+</span>
			</Boton>
		</div>
	</section>
{/if}

{#if modo === 'automatico'}
	<section aria-labelledby="sec-sesion-preparacion" class="mt-4">
		<h2 id="sec-sesion-preparacion">{M.configuracion.sesion.preparacionTitulo}</h2>
		<p>{M.configuracion.sesion.valorPreparacion(preparacion)}</p>
		<div class="flex w-full max-w-full items-center justify-center gap-1">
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
	</section>
{/if}

<div class="mt-4 flex flex-col gap-2">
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

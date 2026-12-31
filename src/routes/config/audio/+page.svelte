<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import {
		sonidosActivados,
		establecerSonidos,
		establecerVolumenEfectos,
		establecerTemaSonidos,
		temaSonidos,
		volumenEfectos,
		sonar,
		sonarMuestra,
		type TemaSonidos
	} from '$lib/sonido/reproducir';
	import {
		pistaFondo,
		establecerPistaFondo,
		establecerVolumenMusica,
		volumenMusica
	} from '$lib/sonido/musica';
	import { volumenAPorcentaje, porcentajeAVolumen } from '$lib/a11y/volumen';
	import { M } from '$lib/mensajes/ui';
	import Cabecera from '$lib/components/Cabecera.svelte';
	import GrupoSeleccion from '$lib/components/GrupoSeleccion.svelte';
	import Interruptor from '$lib/components/Interruptor.svelte';
	import FilaMusica from '$lib/components/FilaMusica.svelte';
	import AjustesVoz from '$lib/components/AjustesVoz.svelte';
	import ChevronDerecha from '$lib/components/iconos/ChevronDerecha.svelte';

	let heading = $state<HTMLElement>();

	// Cada entrada a la ruta remonta el componente: el estado se relee
	// del almacén, así si otra parte del sistema lo cambió, la UI no se
	// desincroniza.
	let sonidos = $state(sonidosActivados());
	let volumenEfectosPct = $state(volumenAPorcentaje(volumenEfectos()));
	let volumenMusicaPct = $state(volumenAPorcentaje(volumenMusica()));
	let tema = $state<TemaSonidos>(temaSonidos());
	let pista = $state(pistaFondo());

	$effect(() => {
		enfocarPrincipal(heading);
	});

	// Como los ajustes de pantalla de Android: elegir un tema lo guarda
	// y suena la muestra de ese tema al instante.
	$effect(() => {
		const elegido = tema;
		if (elegido === temaSonidos()) return;
		establecerTemaSonidos(elegido);
		sonarMuestra('listo', elegido);
	});

	// Elegir la pista la guarda y, si el fondo está sonando, la cambia
	// en el acto. El módulo decide cuándo debe interrumpir.
	$effect(() => {
		const elegida = pista;
		if (elegida === pistaFondo()) return;
		establecerPistaFondo(elegida);
	});

	function alternarSonidos() {
		sonidos = !sonidos;
		establecerSonidos(sonidos);
		avisar(sonidos ? M.configuracion.audio.estadoEfectos.activado : M.configuracion.audio.estadoEfectos.desactivado, 'exito');
	}

	// Soltar el deslizador guarda y suena un `tic` corto como muestra
	// audible del nivel (el módulo no lanza si el .mp3 no está).
	function onCambiarVolumenEfectos() {
		establecerVolumenEfectos(porcentajeAVolumen(volumenEfectosPct));
		sonar('tic');
	}

	function onCambiarVolumenMusica() {
		establecerVolumenMusica(porcentajeAVolumen(volumenMusicaPct));
	}

	function volver() {
		goto(resolve('/config'));
	}

	function irAElegirSonidos() {
		goto(resolve('/config/audio/sonidos'));
	}
</script>

<svelte:head><title>{M.configuracion.audio.titulo}</title></svelte:head>

<Cabecera onclick={volver}>
	<h1 tabindex="-1" bind:this={heading}>{M.configuracion.audio.titulo}</h1>
</Cabecera>

<div class="mt-4">
	<div class="flex flex-col gap-4">
		<button
			type="button"
			onclick={alternarSonidos}
			aria-label={sonidos ? M.configuracion.audio.ariaEstadoEfectos.activado : M.configuracion.audio.ariaEstadoEfectos.desactivado}
			class="fila-configuracion"
		>
			<span>{M.configuracion.audio.efectosDeSonido}</span>
			<span class="flex flex-wrap items-center justify-end gap-2 min-w-0">
				<span class="text-text-secondary break-normal">{sonidos ? M.configuracion.audio.estadoVisibleEfectos.activado : M.configuracion.audio.estadoVisibleEfectos.desactivado}</span>
				<Interruptor activado={sonidos} />
			</span>
		</button>
		<!-- El rótulo y el valor van por encima del deslizador y se ocultan
		     al lector: el control ya dice ambos y su valor en cada paso.
		     Queda operable aun con efectos apagados: el on/off es el
		     interruptor maestro. -->
		<div class="flex flex-col gap-2">
			<div class="flex items-center justify-between gap-3">
				<span class="tabular-nums min-w-0" aria-hidden="true">{M.configuracion.audio.volumenEfectos.grupo}</span>
				<span class="tabular-nums shrink-0 whitespace-nowrap" aria-hidden="true">{M.configuracion.audio.volumenEfectos.valor(volumenEfectosPct)}</span>
			</div>
			<input
				type="range"
				min="0"
				max="100"
				step="5"
				value={volumenEfectosPct}
				aria-label={M.configuracion.audio.volumenEfectos.grupo}
				aria-valuetext={M.configuracion.audio.volumenEfectos.valor(volumenEfectosPct)}
				oninput={(e) => {
					volumenEfectosPct = Number(e.currentTarget.value);
					establecerVolumenEfectos(porcentajeAVolumen(volumenEfectosPct));
				}}
				onchange={onCambiarVolumenEfectos}
			/>
		</div>
		<GrupoSeleccion
			primero
			leyenda={M.configuracion.audio.temaSonidos}
			nombre="tema-sonidos"
			opciones={[
				{ valor: 'efectos', etiqueta: M.configuracion.audio.temaEfectos },
				{ valor: 'tonos', etiqueta: M.configuracion.audio.temaTonos }
			]}
			bind:valor={tema}
		/>
		<button type="button" onclick={irAElegirSonidos} class="fila-configuracion">
			<span>{M.configuracion.audio.elegirSonidos}</span>
			<ChevronDerecha tamano="1.25em" clase="text-text-secondary shrink-0" />
		</button>
	</div>
</div>

<div class="mt-10">
	<div class="flex flex-col gap-4">
		<FilaMusica />
		<GrupoSeleccion
			primero
			leyenda={M.configuracion.audio.musicaDeFondo}
			nombre="pista-fondo"
			opciones={[
				{ valor: 'fondo-guitarra.ogg', etiqueta: M.configuracion.audio.guitarraAcustica },
				{ valor: 'fondo-electronica.ogg', etiqueta: M.configuracion.audio.electronica }
			]}
			bind:valor={pista}
		/>
		<!-- El módulo de música aplica el volumen al Audio sonando en vivo,
		     así que el cambio se oye al mover el deslizador, sin muestra. -->
		<div class="flex flex-col gap-2">
			<div class="flex items-center justify-between gap-3">
				<span class="tabular-nums min-w-0" aria-hidden="true">{M.configuracion.audio.volumenMusica.grupo}</span>
				<span class="tabular-nums shrink-0 whitespace-nowrap" aria-hidden="true">{M.configuracion.audio.volumenMusica.valor(volumenMusicaPct)}</span>
			</div>
			<input
				type="range"
				min="0"
				max="100"
				step="5"
				value={volumenMusicaPct}
				aria-label={M.configuracion.audio.volumenMusica.grupo}
				aria-valuetext={M.configuracion.audio.volumenMusica.valor(volumenMusicaPct)}
				oninput={(e) => {
					volumenMusicaPct = Number(e.currentTarget.value);
					establecerVolumenMusica(porcentajeAVolumen(volumenMusicaPct));
				}}
				onchange={onCambiarVolumenMusica}
			/>
		</div>
		<AjustesVoz />
	</div>
</div>

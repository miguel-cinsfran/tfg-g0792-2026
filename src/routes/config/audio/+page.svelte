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
	import FilaInterruptor from '$lib/components/FilaInterruptor.svelte';
	import FilaEnlace from '$lib/components/FilaEnlace.svelte';
	import FilaMusica from '$lib/components/FilaMusica.svelte';
	import AjustesVoz from '$lib/components/AjustesVoz.svelte';
	import DeslizadorVolumen from '$lib/components/DeslizadorVolumen.svelte';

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

	function alMoverVolumenEfectos(valor: number): void {
		volumenEfectosPct = valor;
		establecerVolumenEfectos(porcentajeAVolumen(volumenEfectosPct));
	}

	// Soltar el deslizador guarda y suena un `tic` corto como muestra
	// audible del nivel (el módulo no lanza si el .mp3 no está).
	function onCambiarVolumenEfectos() {
		establecerVolumenEfectos(porcentajeAVolumen(volumenEfectosPct));
		sonar('tic');
	}

	function alMoverVolumenMusica(valor: number): void {
		volumenMusicaPct = valor;
		establecerVolumenMusica(porcentajeAVolumen(volumenMusicaPct));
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

<div class="mt-6">
	<h2 class="text-text-primary font-semibold">{M.configuracion.audio.sonidosTitulo}</h2>
	<div class="flex flex-col gap-4">
		<FilaInterruptor
			nombre={M.configuracion.audio.efectosDeSonido}
			etiqueta={sonidos ? M.configuracion.audio.ariaEstadoEfectos.activado : M.configuracion.audio.ariaEstadoEfectos.desactivado}
			estado={sonidos ? M.configuracion.audio.estadoVisibleEfectos.activado : M.configuracion.audio.estadoVisibleEfectos.desactivado}
			activado={sonidos}
			onclick={alternarSonidos}
		/>
		<!-- Queda operable aun con efectos apagados: el on/off es el
		     interruptor maestro. -->
		<DeslizadorVolumen
			rotulo={M.configuracion.audio.volumenEfectos.grupo}
			valor={volumenEfectosPct}
			textoValor={M.configuracion.audio.volumenEfectos.valor}
			alMover={alMoverVolumenEfectos}
			alSoltar={onCambiarVolumenEfectos}
		/>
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
		<FilaEnlace titulo={M.configuracion.audio.elegirSonidos} onclick={irAElegirSonidos} />
	</div>
</div>

<div class="mt-10">
	<h2 class="text-text-primary font-semibold">{M.configuracion.audio.musica}</h2>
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
		<DeslizadorVolumen
			rotulo={M.configuracion.audio.volumenMusica.grupo}
			valor={volumenMusicaPct}
			textoValor={M.configuracion.audio.volumenMusica.valor}
			alMover={alMoverVolumenMusica}
			alSoltar={onCambiarVolumenMusica}
		/>
	</div>
</div>

<div class="mt-10">
	<AjustesVoz />
</div>

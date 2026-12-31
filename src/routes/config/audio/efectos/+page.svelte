<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { volumenAPorcentaje, porcentajeAVolumen } from '$lib/a11y/volumen';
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
	import { M } from '$lib/mensajes/ui';
	import PantallaConfig from '$lib/components/PantallaConfig.svelte';
	import FilaInterruptor from '$lib/components/FilaInterruptor.svelte';
	import FilaEnlace from '$lib/components/FilaEnlace.svelte';
	import DeslizadorVolumen from '$lib/components/DeslizadorVolumen.svelte';
	import GrupoSeleccion from '$lib/components/GrupoSeleccion.svelte';

	let sonidos = $state(sonidosActivados());
	let volumenPct = $state(volumenAPorcentaje(volumenEfectos()));
	let tema = $state<TemaSonidos>(temaSonidos());

	// Como los ajustes de pantalla de Android: elegir un tema lo guarda
	// y suena la muestra de ese tema al instante.
	$effect(() => {
		const elegido = tema;
		if (elegido === temaSonidos()) return;
		establecerTemaSonidos(elegido);
		sonarMuestra('listo', elegido);
	});

	function alternarSonidos() {
		sonidos = !sonidos;
		establecerSonidos(sonidos);
		avisar(sonidos ? M.configuracion.audio.estadoEfectos.activado : M.configuracion.audio.estadoEfectos.desactivado, 'exito');
	}

	function alMoverVolumen(valor: number): void {
		volumenPct = valor;
		establecerVolumenEfectos(porcentajeAVolumen(volumenPct));
	}

	// Soltar el deslizador guarda y suena un `tic` corto como muestra
	// audible del nivel (el módulo no lanza si el .mp3 no está).
	function onCambiarVolumen() {
		establecerVolumenEfectos(porcentajeAVolumen(volumenPct));
		sonar('tic');
	}

	function irAElegirSonidos() {
		goto(resolve('/config/audio/sonidos'));
	}

	function irAGuia() {
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- ruta interna resuelta, solo se conserva el origen
		goto(`${resolve('/ayuda/[tema]', { tema: 'sonidos' })}?de=efectos`);
	}
</script>

<PantallaConfig titulo={M.configuracion.audio.efectosDeSonido} volverA="/config/audio">
<div class="flex flex-col gap-4">
	<FilaInterruptor
		nombre={M.configuracion.audio.efectosDeSonido}
		estado={sonidos ? M.configuracion.audio.estadoVisibleEfectos.activado : M.configuracion.audio.estadoVisibleEfectos.desactivado}
		activado={sonidos}
		onclick={alternarSonidos}
	/>
	<!-- Queda operable con los efectos apagados: el interruptor los calla
	     sin borrar el nivel elegido. -->
	<DeslizadorVolumen
		rotulo={M.configuracion.audio.volumenEfectos.grupo}
		valor={volumenPct}
		textoValor={M.configuracion.audio.volumenEfectos.valor}
		alMover={alMoverVolumen}
		alSoltar={onCambiarVolumen}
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
	<FilaEnlace titulo={M.ayuda.temas.sonidos.titulo} onclick={irAGuia} />
</div>
</PantallaConfig>

<script lang="ts">
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { volumenAPorcentaje, porcentajeAVolumen } from '$lib/a11y/volumen';
	import { CATALOGO_SONIDOS, fijarSonido, sonidoEncendido, muestraDe } from '$lib/sonido/catalogo';
	import { vozKinActivada, establecerVozKin, volumenVozKin, establecerVolumenVozKin } from '$lib/sonido/ajustes-kin';
	import { anunciosDeGestosActivados, establecerAnunciosDeGestos } from '$lib/kin/gestos';
	import { sonarMuestra } from '$lib/sonido/reproducir';
	import { M } from '$lib/mensajes/ui';
	import PantallaConfig from '$lib/components/PantallaConfig.svelte';
	import FilaInterruptor from '$lib/components/FilaInterruptor.svelte';
	import DeslizadorVolumen from '$lib/components/DeslizadorVolumen.svelte';
	import GrupoSeleccionMultiple from '$lib/components/GrupoSeleccionMultiple.svelte';

	const ENTRADAS_KIN = CATALOGO_SONIDOS.filter((e) => e.familia === 'kin');

	const NOMBRES: Record<string, string> = {
		'kin-inicio': M.kin.sonidos.nombres.inicio,
		'kin-doble-toque': M.kin.sonidos.nombres.dobleToque,
		'kin-descanso': M.kin.sonidos.nombres.descanso,
		'kin-celebra-serie': M.kin.sonidos.nombres.celebraSerie,
		'kin-celebra-sesion': M.kin.sonidos.nombres.celebraSesion,
		'kin-feliz': M.kin.sonidos.nombres.feliz
	};

	let activada = $state(vozKinActivada());
	let anunciosGestos = $state(anunciosDeGestosActivados());
	let volumenPct = $state(volumenAPorcentaje(volumenVozKin()));

	function cargarElegidos(): string[] {
		return ENTRADAS_KIN.filter((e) => sonidoEncendido(e.clave)).map((e) => e.clave);
	}

	let elegidos = $state<string[]>(cargarElegidos());

	function mapaActual(): Record<string, boolean> {
		const mapa: Record<string, boolean> = {};
		for (const clave of elegidos) mapa[clave] = true;
		return mapa;
	}

	// Lo marcado antes de entrar no dispara: solo guarda lo que cambia
	// con el toque, y al marcar suena la muestra de ese sonido.
	let previos = mapaActual();
	$effect(() => {
		const actual = mapaActual();
		for (const entrada of ENTRADAS_KIN) {
			const ahora = actual[entrada.clave] === true;
			if (ahora === (previos[entrada.clave] === true)) continue;
			fijarSonido(entrada.clave, ahora);
			if (ahora) sonarMuestra(muestraDe(entrada));
		}
		previos = actual;
	});

	function alternar(): void {
		activada = !activada;
		establecerVozKin(activada);
		avisar(
			activada ? M.configuracion.audio.estadoVozKin.activado : M.configuracion.audio.estadoVozKin.desactivado,
			'exito'
		);
	}

	function alternarAnunciosGestos(): void {
		anunciosGestos = !anunciosGestos;
		establecerAnunciosDeGestos(anunciosGestos);
		avisar(
			anunciosGestos
				? M.kin.avisoAnunciosGestos.activado
				: M.kin.avisoAnunciosGestos.desactivado,
			'exito'
		);
	}

	function alMoverVolumen(valor: number): void {
		volumenPct = valor;
		establecerVolumenVozKin(porcentajeAVolumen(volumenPct));
	}

	function onCambiarVolumen(): void {
		establecerVolumenVozKin(porcentajeAVolumen(volumenPct));
		sonarMuestra('kin-feliz');
	}
</script>

<PantallaConfig titulo={M.configuracion.audio.vozKin} volverA="/config/audio">
<div class="flex flex-col gap-4">
	<FilaInterruptor
		nombre={M.configuracion.audio.vozKin}
		estado={activada ? M.configuracion.audio.estadoVisibleMusica.activado : M.configuracion.audio.estadoVisibleMusica.desactivado}
		activado={activada}
		onclick={alternar}
	/>
	<FilaInterruptor
		nombre={M.kin.anunciosGestos}
		estado={anunciosGestos
			? M.kin.estadoVisibleAnunciosGestos.activado
			: M.kin.estadoVisibleAnunciosGestos.desactivado}
		activado={anunciosGestos}
		onclick={alternarAnunciosGestos}
	/>
	<DeslizadorVolumen
		rotulo={M.configuracion.audio.volumenVozKin.grupo}
		valor={volumenPct}
		textoValor={M.configuracion.audio.volumenVozKin.valor}
		alMover={alMoverVolumen}
		alSoltar={onCambiarVolumen}
	/>
	<GrupoSeleccionMultiple
		primero
		leyenda={M.kin.sonidos.cuandoSeOye}
		nombre="sonidos-kin"
		opciones={ENTRADAS_KIN.map((e) => ({ valor: e.clave, etiqueta: NOMBRES[e.clave] }))}
		bind:valores={elegidos}
	/>
</div>
</PantallaConfig>

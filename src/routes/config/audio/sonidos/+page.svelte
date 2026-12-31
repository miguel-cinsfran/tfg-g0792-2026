<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import {
		CATALOGO_SONIDOS,
		fijarSonido,
		restablecerSonidos,
		sonidoEncendido,
		muestraDe,
		type ClaveEntrada,
		type FamiliaSonido
	} from '$lib/sonido/catalogo';
	import { sonarMuestra, sonidosActivados } from '$lib/sonido/reproducir';
	import { M } from '$lib/mensajes/ui';
	import PantallaConfig from '$lib/components/PantallaConfig.svelte';
	import FilaEnlace from '$lib/components/FilaEnlace.svelte';
	import GrupoSeleccionMultiple from '$lib/components/GrupoSeleccionMultiple.svelte';
	import Boton from '$lib/components/Boton.svelte';

	type FamiliaElegir = Exclude<FamiliaSonido, 'kin'>;
	type ClaveElegir = Exclude<ClaveEntrada,
		| 'kin-inicio'
		| 'kin-doble-toque'
		| 'kin-descanso'
		| 'kin-celebra-serie'
		| 'kin-celebra-sesion'
		| 'kin-feliz'>;

	const FAMILIAS: FamiliaElegir[] = [
		'entrenamiento',
		'logros',
		'avisos',
		'confirmaciones',
		'navegacion'
	];

	// La guarda de huérfanos exige que cada clave de M aparezca en una
	// pantalla: los nombres se citan aquí con su ruta con puntos (el
	// acceso real también es con puntos) y el catálogo da el orden.
	const NOMBRES_FAMILIA: Record<FamiliaElegir, string> = {
		entrenamiento: M.configuracion.audio.familias.entrenamiento,
		logros: M.configuracion.audio.familias.logros,
		avisos: M.configuracion.audio.familias.avisos,
		confirmaciones: M.configuracion.audio.familias.confirmaciones,
		navegacion: M.configuracion.audio.familias.navegacion
	};

	const NOMBRES: Record<ClaveElegir, string> = {
		'inicio-serie': M.configuracion.audio.nombres.inicioSerie,
		'serie-completada': M.configuracion.audio.nombres.serieCompletada,
		'aviso-descanso': M.configuracion.audio.nombres.avisoDescanso,
		'fin-descanso': M.configuracion.audio.nombres.finDescanso,
		reloj: M.configuracion.audio.nombres.reloj,
		'mitad-tiempo': M.configuracion.audio.nombres.mitadTiempo,
		'inicio-preparacion': M.configuracion.audio.nombres.inicioPreparacion,
		'cuenta-largada': M.configuracion.audio.nombres.cuentaLargada,
		largada: M.configuracion.audio.nombres.largada,
		repeticion: M.configuracion.audio.nombres.repeticion,
		'sesion-completada': M.configuracion.audio.nombres.sesionCompletada,
		racha: M.configuracion.audio.nombres.racha,
		logro: M.configuracion.audio.nombres.logro,
		'ejercicio-desbloqueado': M.configuracion.audio.nombres.ejercicioDesbloqueado,
		error: M.configuracion.audio.nombres.error,
		'dolor-registrado': M.configuracion.audio.nombres.dolorRegistrado,
		listo: M.configuracion.audio.nombres.listo,
		papelera: M.configuracion.audio.nombres.papelera,
		'inicio-app': M.configuracion.audio.nombres.inicioApp,
		'cambio-pestania': M.configuracion.audio.nombres.cambioPestania,
		'navegacion-atras': M.configuracion.audio.nombres.navegacionAtras,
		seleccion: M.configuracion.audio.nombres.seleccion
	};

	// Cada entrada a la ruta remonta el componente: se relee lo guardado.
	let general = $state(sonidosActivados());

	function cargarElegidos(): Record<FamiliaElegir, string[]> {
		const elegidos: Record<FamiliaElegir, string[]> = {
			entrenamiento: [],
			logros: [],
			avisos: [],
			confirmaciones: [],
			navegacion: []
		};
		for (const entrada of CATALOGO_SONIDOS) {
			if (FAMILIAS.includes(entrada.familia as FamiliaElegir) && sonidoEncendido(entrada.clave)) {
				elegidos[entrada.familia as FamiliaElegir].push(entrada.clave);
			}
		}
		return elegidos;
	}

	let elegidos = $state<Record<FamiliaElegir, string[]>>(cargarElegidos());

	function mapaActual(): Record<string, boolean> {
		const mapa: Record<string, boolean> = {};
		for (const familia of FAMILIAS) {
			for (const clave of elegidos[familia]) mapa[clave] = true;
		}
		return mapa;
	}

	// Lo marcado antes de entrar no dispara: solo guarda lo que cambia
	// con el toque, y al marcar suena la muestra de ese sonido.
	let previos = mapaActual();
	$effect(() => {
		const actual = mapaActual();
		for (const entrada of CATALOGO_SONIDOS) {
			if (!FAMILIAS.includes(entrada.familia as FamiliaElegir)) continue;
			const ahora = actual[entrada.clave] === true;
			if (ahora === (previos[entrada.clave] === true)) continue;
			fijarSonido(entrada.clave, ahora);
			if (ahora) sonarMuestra(muestraDe(entrada));
		}
		previos = actual;
	});

	function volverAFabrica() {
		restablecerSonidos(FAMILIAS);
		elegidos = cargarElegidos();
		// El efecto ve como marcadas de nuevo las que vuelven a
		// fábrica: se adelanta previos al estado nuevo para que no
		// guarde ni suene muestras al restablecer.
		previos = mapaActual();
		avisar(M.configuracion.audio.fabricaRestablecida, 'exito');
	}

	function irAGuia() {
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- ruta interna resuelta, solo se conserva el origen
		goto(`${resolve('/ayuda/[tema]', { tema: 'sonidos' })}?de=sonidos`);
	}
</script>

<PantallaConfig titulo={M.configuracion.audio.elegirSonidos} volverA="/config/audio/efectos">
{#if !general}
	<p>{M.configuracion.audio.sonidosApagados}</p>
{/if}

{#each FAMILIAS as familia (familia)}
	<div class="mt-6">
		<GrupoSeleccionMultiple
			leyenda={NOMBRES_FAMILIA[familia]}
			nombre={`sonidos-${familia}`}
			opciones={CATALOGO_SONIDOS.filter((e) => e.familia === familia).map((e) => ({
				valor: e.clave,
				etiqueta: NOMBRES[e.clave as ClaveElegir]
			}))}
			bind:valores={elegidos[familia]}
		/>
	</div>
{/each}

<div class="mt-6">
	<FilaEnlace titulo={M.ayuda.temas.sonidos.titulo} onclick={irAGuia} />
</div>

<div class="mt-6">
	<Boton variante="secundario" onclick={volverAFabrica}>
		{M.configuracion.audio.volverAFabrica}
	</Boton>
</div>
</PantallaConfig>

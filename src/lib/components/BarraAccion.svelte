<!--
  Barra inferior de acción fija al pie para flujos lineales. La acción
  primaria de avance siempre en el mismo lugar, predecible para el
  lector y cercana al pulgar. Las acciones-herramienta (Cómo se hace,
  Reportar dolor, etc.) NO viven aquí: viven en el contenido.
  Layout: posición fija al pie, full-width exterior, contenido en
  max-w-lg. Reemplaza visualmente a la barra de pestanas en las rutas
  donde se monta.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { M } from '$lib/mensajes/ui';

	let {
		primaria,
		secundaria,
		alFinal = false,
	}: {
		// Acción primaria del flujo: un <Botón> ya construido por la página.
		primaria: Snippet;
		// Acción secundaria opcional: tipicamente "Atras" en onboarding,
		// "Empezar de nuevo" en reanudar, "No" en sugerencias. Si no se
		// provee, no se reserva espacio.
		secundaria?: Snippet;
		// Al final del contenido en vez de fija: para lo que se acepta
		// después de leer y de marcar algo que la barra taparía.
		alFinal?: boolean;
	} = $props();

	// Altura real de la barra, medida en vivo. La barra es fixed y no
	// ocupa lugar en el flujo: sin esto, con dos botones apilados o con
	// la fuente del sistema agrandada tapaba el final del contenido.
	// La altura cruda también se publica: el relleno final de <main> y el
	// aviso visible la usan; al desmontar se quita.
	let altoBarra = $state(0);
	let altoVentana = $state(window.innerHeight);
	// Con la letra agrandada la barra fija tapa el título y el texto. En el
	// flujo se quita el relleno lateral interior, que <main> ya aplica: así
	// el ancho útil y la altura miden igual en las dos formas y no alterna.
	let enFlujo = $derived(alFinal || altoBarra > altoVentana * 0.4);
	// true cuando queda página sin mostrar debajo: el borde superior
	// lleva el color fuerte como indicio de que sigue.
	let conContenidoDebajo = $state(false);

	function actualizarBorde(): void {
		const resto =
			document.documentElement.scrollHeight - (window.scrollY + window.innerHeight);
		// Tolerancia de 4 px: el redondeo de subpixeles no es "contenido".
		conContenidoDebajo = resto > 4;
	}

	function medirVentana(): void {
		altoVentana = window.innerHeight;
		actualizarBorde();
	}

	$effect(() => {
		if (altoBarra > 0 && !enFlujo) {
			document.documentElement.style.setProperty('--alto-barra-accion', `${altoBarra}px`);
		} else {
			document.documentElement.style.removeProperty('--alto-barra-accion');
		}
		return () => document.documentElement.style.removeProperty('--alto-barra-accion');
	});

	$effect(() => {
		medirVentana();
		// El scroll y el resize mueven la ventana; el observador cubre
		// los cambios de altura del contenido (listas, detalles).
		const observador = new ResizeObserver(actualizarBorde);
		observador.observe(document.documentElement);
		window.addEventListener('scroll', actualizarBorde, { passive: true });
		window.addEventListener('resize', medirVentana);
		return () => {
			observador.disconnect();
			window.removeEventListener('scroll', actualizarBorde);
			window.removeEventListener('resize', medirVentana);
		};
	});
</script>

<div
	bind:clientHeight={altoBarra}
	class="{enFlujo ? 'static' : 'fixed bottom-0 left-0 right-0 z-10'} bg-surface border-t {conContenidoDebajo ? 'border-t-border-strong' : 'border-border'} {alFinal ? 'mt-4' : ''} pb-[env(safe-area-inset-bottom)] [@media(max-height:640px)]:static [@media(max-height:640px)]:mt-4"
	role="region"
	aria-label={M.componentes.barraAccion.accionesPantalla}
>
	<div class="mx-auto max-w-lg {enFlujo ? 'px-0' : 'px-4'} py-3 flex flex-col gap-2 sm:flex-row sm:gap-3 [@media(max-height:640px)]:px-0">
	<div class="flex-1">
		{@render primaria()}
	</div>
	{#if secundaria}
		<!-- Sin flex-shrink-0 la secundaria puede comprimirse: la primaria
		     flex-1 crece con el espacio sobrante y nunca queda más angosta.
		     flex-col para que en columna el secundario llene el ancho como
		     la primaria (sus hijos se estiran); en fila el ancho lo sigue
		     dando el contenido. -->
		<div class="flex flex-col">
			{@render secundaria()}
		</div>
	{/if}
	</div>
</div>

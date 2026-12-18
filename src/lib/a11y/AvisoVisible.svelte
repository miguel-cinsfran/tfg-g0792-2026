<!--
  Espejo visual no-modal de la región aria-live. El lector YA recibe
  el mensaje por ahí; este componente es SOLO para videntes y baja
  visión. Va aria-hidden porque si no, TalkBack leería el mensaje dos
  veces (una por la región, otra por el banner).
-->
<script lang="ts">
	import { obtenerAvisoVisible, limpiarAvisoVisible, type Aviso } from './avisar.svelte';
	import { movimientoActivo } from '$lib/aspecto/movimiento';
	import CirculoCheque from '$lib/components/iconos/CirculoCheque.svelte';
	import Alerta from '$lib/components/iconos/Alerta.svelte';

	// 'error' espera un poco más para que un usuario de baja visión
	// alcance a leerlo. Cualquier aviso nuevo reinicia el contador: el
	// `id` del aviso es la clave de reactividad de este $effect.
	const DURACION_EXITO_MS = 4_000;
	const DURACION_ERROR_MS = 8_000;

	$effect(() => {
		const a = obtenerAvisoVisible();
		if (a === null) return;
		const duracion = a.tipo === 'error' ? DURACION_ERROR_MS : DURACION_EXITO_MS;
		const handle = setTimeout(() => {
			limpiarAvisoVisible();
		}, duracion);
		return () => clearTimeout(handle);
	});

	let mensaje = $state<Aviso | null>(null);
	let visible = $state(false);
	let cerrando = $state(false);

	// El aviso se queda durante el fundido de salida. Con el movimiento
	// quitado desaparece en el mismo cuadro.
	$effect(() => {
		const actual = obtenerAvisoVisible();
		if (actual !== null) {
			mensaje = actual;
			visible = true;
			cerrando = false;
			return;
		}
		if (!visible) return;
		if (!movimientoActivo()) {
			visible = false;
			return;
		}
		cerrando = true;
		const handle = setTimeout(() => {
			visible = false;
			cerrando = false;
		}, 150);
		return () => clearTimeout(handle);
	});
</script>

{#if visible && mensaje}
	<!-- role=status NO se usa: aria-hidden=true ya lo aparta del a11y tree,
	     y aria duplicaría el anuncio. -->
	<div
		aria-hidden="true"
		style="bottom: calc(max(var(--alto-barra-pestanas, 0px), var(--alto-barra-accion, 0px), env(safe-area-inset-bottom)) + 0.75rem)"
		class="aviso-visible fixed left-1/2 -translate-x-1/2 z-20 w-[calc(100%-2rem)] max-w-lg rounded-lg border px-4 py-3 shadow-none backdrop-blur-0"
		class:aviso-visible--exito={mensaje.tipo === 'exito'}
		class:aviso-visible--error={mensaje.tipo === 'error'}
		class:aviso-visible--entrada={!cerrando}
		class:aviso-visible--salida={cerrando}
	>
		<div class="flex items-start gap-3">
			<div class="shrink-0 mt-0.5">
				{#if mensaje.tipo === 'exito'}
					<CirculoCheque tamano="1.375em" clase="text-success" />
				{:else}
					<Alerta tamano="1.375em" clase="text-error" />
				{/if}
			</div>
			<p class="m-0 flex-1 text-text-primary">{mensaje.mensaje}</p>
		</div>
	</div>
{/if}

<style>
	/* Mismos tokens que las tarjetas de configuración. El color del
	   borde completo es la única señal semántica: sin fondo lleno. Sin
	   box-shadow: la elevación se gana con el fondo y el borde. */
	.aviso-visible {
		background-color: var(--color-surface-alt);
		border-color: var(--color-border-strong);
		/* El aviso flota sobre la barra fija: que el toque lo atraviese
		   y llegue al control de abajo. */
		pointer-events: none;
	}
	.aviso-visible--exito {
		border-width: 2px;
		border-color: var(--color-success);
	}
	.aviso-visible--error {
		border-width: 2px;
		border-color: var(--color-error);
	}
	.aviso-visible--entrada {
		animation: aviso-entrar var(--duracion-corta) var(--curva-respuesta) both;
	}
	.aviso-visible--salida {
		animation: aviso-salir 150ms linear both;
	}
	@keyframes aviso-entrar {
		from {
			opacity: 0;
			transform: translateX(-50%) translateY(8px);
		}
		to {
			opacity: 1;
			transform: translateX(-50%) translateY(0);
		}
	}
	@keyframes aviso-salir {
		from {
			opacity: 1;
			transform: translateX(-50%);
		}
		to {
			opacity: 0;
			transform: translateX(-50%);
		}
	}
</style>

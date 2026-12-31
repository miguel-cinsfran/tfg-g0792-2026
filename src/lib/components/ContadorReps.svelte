<script lang="ts">
	import { anunciarPolite } from '$lib/a11y/live-region';
	import Boton from './Boton.svelte';
	import { M } from '$lib/mensajes/ui';

	let {
		valor = $bindable(0),
		min = 0,
		max = 99,
		paso = 1,
		unidad = 'repeticiones',
		etiquetaGrupo,
		etiquetaMenos,
		etiquetaMas,
		rotulo,
		onCambiar
	}: {
		valor?: number;
		min?: number;
		max?: number;
		// Incremento entre toques. Default 1. El stepper de volumen lo usa
		// en 5 para no eternizar el barrido.
		paso?: number;
		// 'porcentaje' es el caso del control de volumen: el anuncio y
		// la unidad visible se formatean distinto.
		unidad?: 'repeticiones' | 'segundos' | 'porcentaje';
		// Si el consumidor necesita que el `role="group"` lleve OTRO
		// nombre accesible (ej. el stepper de volumen), puede
		// sobreescribirlos. Si no, se derivan de la unidad.
		etiquetaGrupo?: string;
		etiquetaMenos?: string;
		etiquetaMas?: string;
		// Rótulo visible a la izquierda del control. El grupo ya tiene
		// nombre accesible, así que el rótulo se oculta al lector.
		rotulo?: string;
		// Llamado SOLO cuando el valor efectivamente cambia (los toques
		// contra los límites no disparan). Útil para persistir o sonar.
		onCambiar?: (nuevo: number) => void;
	} = $props();

	const etiquetas = $derived(
		etiquetaMenos !== undefined && etiquetaMas !== undefined
			? {
					grupo: etiquetaGrupo ?? M.componentes.contadorReps.grupoRepeticiones,
					menos: etiquetaMenos,
					mas: etiquetaMas
				}
			: unidad === 'segundos'
				? {
						grupo: M.componentes.contadorReps.grupoSegundos,
						menos: M.componentes.contadorReps.restarSegundo,
						mas: M.componentes.contadorReps.sumarSegundo
					}
				: unidad === 'porcentaje'
					? {
							grupo: etiquetaGrupo ?? M.componentes.contadorReps.grupoPorcentaje,
							menos: M.componentes.contadorReps.restarCincoPorCiento,
							mas: M.componentes.contadorReps.sumarCincoPorCiento
						}
					: {
							grupo: M.componentes.contadorReps.grupoRepeticiones,
							menos: M.componentes.contadorReps.quitarRepeticion,
							mas: M.componentes.contadorReps.agregarRepeticion
						}
	);

	// Anuncio: porcentaje -> "N por ciento"; rep/seg -> "N unidad".
	// Sale por la región global; el consumer no debería duplicarlo.
	function anunciar(): void {
		if (unidad === 'porcentaje') {
			const n = Math.round(Math.min(100, Math.max(0, valor)));
			anunciarPolite(M.componentes.contadorReps.anuncioPorCiento(n));
		} else {
			anunciarPolite(M.componentes.contadorReps.anuncioCantidad(valor, unidad));
		}
	}

	function cambiar(delta: number): void {
		const nuevo = Math.min(max, Math.max(min, valor + delta));
		if (nuevo !== valor) {
			valor = nuevo;
			anunciar();
			onCambiar?.(nuevo);
		}
	}
</script>

<!-- Ambos extremos con el mismo Botón secundario en línea: mismo estilo,
     signos grandes y conjunto centrado. En los límites, aria-disabled en
     vez de disabled para que el lector siga encontrando el control. El
     grupo cede y baja de renglón con la letra agrandada; los botones
     conservan su mínimo táctil (min-w-12). Con rótulo visible, el texto
     crece a la izquierda y el control baja de línea si no caben juntos. -->
<div class="flex w-full max-w-full flex-wrap items-center gap-3 {rotulo === undefined ? 'justify-center' : ''}" role="group" aria-label={etiquetas.grupo} data-toques-seguidos>
	{#if rotulo !== undefined}
		<div class="min-w-0 flex-auto text-text-primary" aria-hidden="true">{rotulo}</div>
	{/if}
	<span class="inline-flex min-w-0 max-w-full items-center gap-[min(0.75rem,2vw)]">
		<Boton
			variante="secundario"
			enLinea
			silencioso
			deshabilitado={valor <= min}
			onclick={() => cambiar(-paso)}
			etiqueta={etiquetas.menos}
		>
			<span class="text-3xl leading-none" aria-hidden="true">−</span>
		</Boton>
		<!-- Sin aria-live aquí: el anuncio sale por la región global via anunciarPolite.
		     El valor mide a lo sumo 1.875rem y cede con la letra agrandada;
		     reserva tres cifras (cuatro con el signo) para que los botones
		     no se muevan al pasar de 9 a 10. El wbr deja partir "100%"
		     solo entre el número y el signo. -->
		<span data-valor class="valor {unidad === 'porcentaje' ? 'valor-porcentaje' : ''} max-w-full min-w-0 shrink font-bold tabular-nums font-mono text-text-primary text-center [overflow-wrap:anywhere]" aria-hidden={unidad === 'porcentaje' ? 'true' : undefined}>{#if unidad === 'porcentaje'}{valor}<wbr />%{:else}{valor}{/if}</span>
		{#if unidad === 'porcentaje'}<span class="sr-only">{valor}%</span>{/if}
		<Boton
			variante="secundario"
			enLinea
			silencioso
			deshabilitado={valor >= max}
			onclick={() => cambiar(paso)}
			etiqueta={etiquetas.mas}
		>
			<span class="text-3xl leading-none" aria-hidden="true">+</span>
		</Boton>
	</span>
</div>

<style>
	.valor {
		font-size: min(1.875rem, 12vw);
		line-height: 2rem;
		min-width: 3ch;
	}

	.valor-porcentaje {
		min-width: 4ch;
	}
</style>

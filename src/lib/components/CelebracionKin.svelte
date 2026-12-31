<script lang="ts">
	import { CALI_FESTEJO_ID, POSICIONES_CALI } from '$lib/figuras/poses-cali';
	import CuerpoPersonaje from './CuerpoPersonaje.svelte';
	import { esqueleto } from '$lib/figuras/esqueleto';
	import { personaje } from '$lib/figuras/personaje';
	import { ESTILO_PERSONAJE } from '$lib/figuras/estilo-personaje';
	import { M } from '$lib/mensajes/ui';
	import { cuadroCelebracion, DURACION_MS, type Chispa } from '$lib/figuras/celebracion';
	import type { Punto } from '$lib/figuras/figuras';

	let { alTerminar }: { alTerminar: () => void } = $props();

	const figura = POSICIONES_CALI[CALI_FESTEJO_ID]!;
	const centroCabeza = personaje(esqueleto(figura, 1), figura).centro;
	const CUADRO_FIJO = '0 0 100 100';

	let capa = $state<HTMLDivElement>();
	let ancho = $state(0);
	let alto = $state(0);
	let ms = $state(0);
	let cuadro = $derived(cuadroCelebracion(ms, ancho, alto));
	let esqueletoActual = $derived(esqueleto(figura, cuadro.k));

	$effect(() => {
		const nodo = capa;
		if (!nodo) return;
		const medir = (): void => {
			ancho = window.innerWidth;
			alto = window.innerHeight;
		};
		medir();
		window.addEventListener('resize', medir);
		const comienzo = performance.now();
		let marco = 0;
		const paso = (ahora: number): void => {
			const transcurrido = ahora - comienzo;
			ms = transcurrido;
			if (transcurrido >= DURACION_MS) {
				alTerminar();
				return;
			}
			marco = requestAnimationFrame(paso);
		};
		marco = requestAnimationFrame(paso);
		return () => {
			cancelAnimationFrame(marco);
			window.removeEventListener('resize', medir);
		};
	});

	function chispas(chispa: Chispa, centro: Punto): string {
		let trazo = '';
		for (let i = 0; i < chispa.cantidad; i += 1) {
			const angulo = (i * 2 * Math.PI) / chispa.cantidad + chispa.giro;
			const cos = Math.cos(angulo);
			const sin = Math.sin(angulo);
			const cerca = [centro[0] + chispa.inicio * cos, centro[1] + chispa.inicio * sin];
			const lejos = [centro[0] + chispa.fin * cos, centro[1] + chispa.fin * sin];
			trazo += `M${cerca[0].toFixed(1)} ${cerca[1].toFixed(1)}L${lejos[0].toFixed(1)} ${lejos[1].toFixed(1)}`;
		}
		return trazo;
	}
</script>

<div
	class="capa"
	data-celebracion="kin"
	aria-hidden="true"
	bind:this={capa}
	style:opacity={cuadro.opacidad}
>
	<button
		type="button"
		class="superficie"
		tabindex="-1"
		aria-label={M.kin.festeja}
		onclick={alTerminar}
	></button>
	<svg
		class="estallidos"
		data-estallido="celebracion"
		viewBox="0 0 {ancho} {alto}"
		aria-hidden="true"
	>
		{#each cuadro.estallidos as estallido (estallido.indice)}
			{#each estallido.aros as aro, indiceAro (indiceAro)}
				<circle
					class="aro"
					data-capa="borde"
					data-indice={estallido.indice + 1}
					cx={estallido.centro[0]}
					cy={estallido.centro[1]}
					r={aro.radio}
					stroke-width={aro.anchoBorde}
					opacity={estallido.opacidad}
				/>
				<circle
					class="aro"
					data-capa="relleno"
					data-indice={estallido.indice + 1}
					cx={estallido.centro[0]}
					cy={estallido.centro[1]}
					r={aro.radio}
					stroke-width={aro.anchoRelleno}
					opacity={estallido.opacidad}
				/>
			{/each}
			<path
				class="chispa"
				data-capa="borde"
				d={chispas(estallido.chispa, estallido.centro)}
				stroke-width={estallido.chispa.anchoBorde}
				opacity={estallido.opacidad}
			/>
			<path
				class="chispa"
				data-capa="relleno"
				d={chispas(estallido.chispa, estallido.centro)}
				stroke-width={estallido.chispa.anchoRelleno}
				opacity={estallido.opacidad}
			/>
		{/each}
	</svg>
	<div
		class="kin"
		data-kin-figura
		style:left="{cuadro.cabeza[0] - centroCabeza[0] * cuadro.escala}px"
		style:top="{cuadro.cabeza[1] - centroCabeza[1] * cuadro.escala}px"
	>
		<svg
			viewBox={CUADRO_FIJO}
			width={100 * cuadro.escala}
			height={100 * cuadro.escala}
			aria-hidden="true"
			style:--personaje-color-fondo={ESTILO_PERSONAJE.colores.fondo}
			style:--personaje-grosor-cinta={ESTILO_PERSONAJE.cintas.grosor}
		>
			<CuerpoPersonaje z={esqueletoActual} {figura} movimiento={false} nivel="grande" transform={undefined} />
		</svg>
	</div>
</div>

<style>
	.capa {
		position: fixed;
		inset: 0;
		z-index: 60;
		background: var(--color-tarima);
		--figura-fondo: var(--color-tarima);
		overflow: hidden;
	}
	.superficie {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		padding: 0;
		border: 0;
		background: none;
		cursor: pointer;
		touch-action: manipulation;
	}
	.estallidos,
	.kin {
		position: absolute;
		pointer-events: none;
	}
	.estallidos {
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: hidden;
	}
	.kin {
		top: 0;
		left: 0;
	}
	.aro,
	.chispa {
		fill: none;
		stroke-linecap: round;
		stroke-linejoin: round;
		stroke: var(--color-logro);
	}
	[data-capa="borde"] {
		stroke: var(--color-logro-borde);
	}
</style>

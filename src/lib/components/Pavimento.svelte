<script lang="ts">
	import { hayMovimiento } from '$lib/aspecto/movimiento';
	import type { EstadoSerie } from '$lib/sesion/recorrido';

	let { grupos }: { grupos: EstadoSerie[][] } = $props();

	type Tipo = 'hecha' | 'omitida' | 'seis-puntos';
	type Pieza = { tipo: Tipo; retraso: number };

	const COPIAS: Record<Tipo, number> = { hecha: 10, omitida: 2, 'seis-puntos': 4 };
	const PASO = 60;
	const TOPE = 950;

	let piezas = $derived.by((): Pieza[] => {
		const tipos: Tipo[] = [];
		for (const [indice, grupo] of grupos.entries()) {
			if (indice > 0) tipos.push('seis-puntos');
			for (const estado of grupo) tipos.push(estado === 'hecha' ? 'hecha' : 'omitida');
		}
		const hechas = tipos.filter((tipo) => tipo === 'hecha').length;
		const intervalo = hechas > 1 ? Math.min(PASO, TOPE / (hechas - 1)) : 0;
		let vistas = 0;
		return tipos.map((tipo): Pieza => {
			if (tipo !== 'hecha') return { tipo, retraso: 0 };
			const retraso = Math.round(vistas * intervalo);
			vistas++;
			return { tipo, retraso };
		});
	});

	const conMovimiento = hayMovimiento();

	function estiloBaldosa(pieza: Pieza): string {
		if (pieza.tipo !== 'hecha' || !conMovimiento) return '';
		return `animation-name: subir-baldosa; animation-duration: var(--duracion-media); animation-timing-function: var(--curva-respuesta); animation-delay: ${pieza.retraso}ms; animation-fill-mode: both`;
	}
</script>

<div class="pavimento" aria-hidden="true" style="perspective: 700px; overflow: hidden">
	<div
		class="piso"
		style="max-width: 330px; margin-inline: auto; display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; transform: rotateX(48deg); transform-style: preserve-3d"
	>
		{#each piezas as pieza, indice (indice)}
			<span class="baldosa" data-baldosa={pieza.tipo} style={estiloBaldosa(pieza)}>
				{#each Array(COPIAS[pieza.tipo]) as _, nivel (nivel)}
					<span
						class="capa"
						class:cara={nivel === COPIAS[pieza.tipo] - 1}
						style="transform: translateZ({nivel}px); background: {nivel === COPIAS[pieza.tipo] - 1 ? 'var(--color-surface-raised)' : 'color-mix(in oklch, var(--color-surface-raised) 72%, black)'}"
					></span>
				{/each}
				{#if pieza.tipo === 'hecha'}
					{#each [10, 21] as arriba (arriba)}
						<span class="barra" style="top: {arriba}px">
							{#each Array(3) as _, nivel (nivel)}
								<span
									class="barra-capa"
									style="transform: translateZ({9 + nivel}px); {nivel === 2 ? 'background: var(--color-logro); border: 1px solid var(--color-logro-borde)' : 'background: color-mix(in oklch, var(--color-logro-borde) 65%, black)'}"
								></span>
							{/each}
						</span>
					{/each}
				{:else if pieza.tipo === 'omitida'}
					{#each [10, 21] as arriba (arriba)}
						<span class="barra" style="top: {arriba}px">
							<span
								class="barra-capa"
								style="transform: translateZ(1px); background: none; border: 2px solid var(--color-border-strong)"
							></span>
						</span>
					{/each}
				{:else}
					{#each Array(6) as _, punto (punto)}
						<span
							class="punto"
							style="left: {punto % 2 === 0 ? 10 : 22}px; top: {8 + Math.floor(punto / 2) * 8}px; transform: translateZ(3px)"
						></span>
					{/each}
				{/if}
			</span>
		{/each}
	</div>
</div>

<style>
	.baldosa {
		position: relative;
		width: 40px;
		height: 40px;
		transform-style: preserve-3d;
	}

	.capa {
		position: absolute;
		inset: 0;
		box-sizing: border-box;
		border-radius: 4px;
	}

	.capa.cara {
		border: 2px solid var(--color-borde-bloque);
	}

	.barra {
		position: absolute;
		left: 7px;
		width: 26px;
		height: 7px;
		transform-style: preserve-3d;
	}

	.barra-capa {
		position: absolute;
		inset: 0;
		box-sizing: border-box;
		border-radius: 4px;
	}

	.punto {
		position: absolute;
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--color-border-strong);
	}

	@keyframes subir-baldosa {
		from {
			transform: translateZ(-9px);
		}
		to {
			transform: translateZ(0);
		}
	}
</style>

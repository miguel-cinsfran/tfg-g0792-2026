<script lang="ts">
	import { FIGURAS } from '$lib/figuras/figuras';
	import type { Entorno, Punto } from '$lib/figuras/figuras';
	import { esqueleto } from '$lib/figuras/esqueleto';
	import { hayMovimiento } from '$lib/aspecto/movimiento';

	type Esqueleto = ReturnType<typeof esqueleto>;

	let {
		id,
		tamano = '3rem',
		clase = '',
		panel = false,
		animada = false,
	}: {
		id: string;
		tamano?: string;
		clase?: string;
		panel?: boolean;
		animada?: boolean;
	} = $props();

	let figura = $derived(FIGURAS[id]);
	let pasoAnimado = $state<number | null>(null);
	let k = $derived(pasoAnimado ?? (figura?.icono === 'a' ? 0 : 1));
	let vista = $derived(figura?.vista ?? [0, 0, 100]);
	let esqueletoActual = $derived(figura ? esqueleto(figura, k) : null);

	function alturasEntorno(e: Entorno, z: Esqueleto): number[] {
		switch (e.tipo) {
			case 'linea': return e.d.map((p) => p[1]);
			case 'caja': return [e.y];
			case 'silla': return [e.y - 26];
			case 'barra': return [e.y];
			case 'tubo': return [e.y - 4];
			case 'correa': return [e.y, z.brazos[0]![2]![1]];
			case 'pausa': return [e.y];
			case 'flecha': return e.d.map((p) => p[1]);
		}
	}

	let cuadro = $derived.by(() => {
		const [vx, vy, lado] = vista;
		if (!figura) return `${vx} ${vy} ${lado} ${lado}`;
		if (!panel) {
			const z = esqueleto(figura, figura.icono === 'a' ? 0 : 1);
			const alturas = [z.cabeza[1] - 6.5, z.cabeza[1] + 6.5];
			alturas.push(z.c[1], z.hombro[1]);
			for (const p of z.s) alturas.push(p[1]);
			for (const brazo of z.brazos) for (const p of brazo) alturas.push(p[1]);
			for (const pierna of z.piernas) for (const p of pierna) alturas.push(p[1]);
			for (const e of figura.e) alturas.push(...alturasEntorno(e, z));
			const centro = (Math.min(...alturas) + Math.max(...alturas)) / 2;
			return `${vx} ${centro - lado / 2} ${lado} ${lado}`;
		}
		const alturas: number[] = [];
		for (const paso of [0, 1]) {
			const z = esqueleto(figura, paso);
			alturas.push(z.c[1], z.hombro[1], z.cabeza[1]);
			for (const p of z.s) alturas.push(p[1]);
			for (const brazo of z.brazos) for (const p of brazo) alturas.push(p[1]);
			for (const pierna of z.piernas) for (const p of pierna) alturas.push(p[1]);
			for (const e of figura.e) alturas.push(...alturasEntorno(e, z));
		}
		const arriba = Math.max(Math.min(...alturas) - 10, vy);
		const abajo = vy + lado;
		return `${vx} ${arriba} ${lado} ${abajo - arriba}`;
	});

	function pts(linea: Punto[]): string {
		return 'M' + linea.map((q) => q.map((v) => +v.toFixed(1)).join(' ')).join('L');
	}

	function trazoEntorno(e: Entorno, z: Esqueleto): string {
		switch (e.tipo) {
			case 'linea': return pts(e.d);
			case 'caja': return '';
			case 'silla': return `M${e.x} ${e.y - 26}V90M${e.x} ${e.y}H${e.x + e.w}V90`;
			case 'barra': return `M16 ${e.y}H84`;
			case 'tubo': return '';
			case 'correa': return `${pts([[e.x, e.y], z.brazos[0]![2]!])}M${e.x - 9} ${e.y}H${e.x + 9}`;
			case 'pausa': return `M${e.x} ${e.y}v14M${e.x + 9} ${e.y}v14`;
			case 'flecha': {
				const [p, q] = e.d;
				const angulo = Math.atan2(q[1] - p[1], q[0] - p[0]);
				const ala = (g: number): Punto => [
					q[0] - 7 * Math.cos(angulo + g),
					q[1] - 7 * Math.sin(angulo + g),
				];
				return `${pts([p, q])}${pts([ala(0.7), q, ala(-0.7)])}`;
			}
		}
	}

	$effect(() => {
		const f = figura;
		if (!f || !animada || !hayMovimiento()) return;
		const duracion = f.quieta ? 1000 : 4400;
		const inicio = performance.now();
		let marco = 0;
		const paso = () => {
			const t = Math.min((performance.now() - inicio) / duracion, 1);
			if (f.quieta) {
				pasoAnimado = 0.5 - 0.5 * Math.cos(Math.PI * t);
			} else {
				const tramo = Math.min(Math.floor(t * 4), 3);
				const u = t * 4 - tramo;
				const suave = 0.5 - 0.5 * Math.cos(Math.PI * u);
				pasoAnimado = tramo % 2 === 0 ? suave : 1 - suave;
			}
			if (t < 1) marco = requestAnimationFrame(paso);
			else pasoAnimado = null;
		};
		marco = requestAnimationFrame(paso);
		return () => cancelAnimationFrame(marco);
	});
</script>

{#if figura && esqueletoActual}
	{@const z = esqueletoActual}
	<svg
		xmlns="http://www.w3.org/2000/svg"
		width={panel ? '100%' : tamano}
		height={tamano}
		viewBox={cuadro}
		preserveAspectRatio={panel ? 'xMidYMid meet' : undefined}
		aria-hidden="true"
		class={clase}
	>
		{#each figura.e as e, i (i)}
			{#if e.tipo === 'caja'}
				<rect class="sol" x={e.x} y={e.y} width={e.w} height={e.h} rx="2" />
			{:else if e.tipo === 'tubo'}
				<circle class="tub" cx={e.x} cy={e.y} r="4" />
			{:else}
				<path
					class={e.tipo === 'silla' || e.tipo === 'barra' || e.tipo === 'pausa' ? 'ent g' : 'ent'}
					d={trazoEntorno(e, z)}
				/>
			{/if}
		{/each}
		<path class={figura.frente || figura.lateral ? 'cer' : 'lej'} d={pts(z.brazos[1]!)} />
		<path class={figura.frente ? 'cer' : 'lej'} d={pts(z.piernas[1]!)} />
		<path class="cer" d={pts(z.piernas[0]!)} />
		{#if figura.frente}
			<path
				class="tor"
				d={`${pts([z.s[0]!, z.s[1]!, [z.c[0] - 3, z.c[1]], [z.c[0] + 3, z.c[1]]])}Z`}
			/>
		{:else}
			<path class="tro" d={pts([z.c, z.hombro])} />
		{/if}
		{#if !figura.frente}
			<path class="sep" d={pts(z.brazos[0]!)} />
		{/if}
		<path class="cer" d={pts(z.brazos[0]!)} />
		<circle class="cab" cx={z.cabeza[0].toFixed(1)} cy={z.cabeza[1].toFixed(1)} r="6.5" />
	</svg>
{/if}

<style>
	path,
	rect,
	circle {
		stroke-linecap: round;
		stroke-linejoin: round;
		fill: none;
	}
	.ent {
		stroke: var(--color-border-strong);
		stroke-width: 2.5;
	}
	.ent.g {
		stroke-width: 4;
	}
	.sol {
		fill: var(--figura-apoyo, var(--color-surface-raised));
		stroke: var(--color-border-strong);
		stroke-width: 2;
	}
	.tub {
		fill: var(--color-border-strong);
	}
	.sep {
		stroke: var(--figura-fondo, var(--color-surface-alt));
		stroke-width: 8.5;
	}
	.lej {
		stroke: var(--color-border-strong);
		stroke-width: 5.5;
	}
	.cer {
		stroke: var(--color-text-primary);
		stroke-width: 5.5;
	}
	.tro {
		stroke: var(--color-text-primary);
		stroke-width: 8;
	}
	.tor {
		stroke: var(--color-text-primary);
		stroke-width: 6;
		fill: var(--color-text-primary);
	}
	.cab {
		fill: var(--color-text-primary);
	}
</style>

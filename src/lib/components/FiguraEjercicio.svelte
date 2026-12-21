<script lang="ts">
	import { FIGURAS } from '$lib/figuras/figuras';
	import type { Entorno, Punto } from '$lib/figuras/figuras';
	import { POSICIONES_CALI } from '$lib/figuras/poses-cali';
	import { esqueleto } from '$lib/figuras/esqueleto';
	import { ESTILO_PERSONAJE } from '$lib/figuras/estilo-personaje';
	import { nivelDetalle, personaje } from '$lib/figuras/personaje';
	import { acompanante } from '$lib/sesion/acompanar';
	import { sinImpacto, type CuadroRitmo, type TipoRitmoFigura } from '$lib/figuras/ritmo-figura';
	import { cuadroDeSerie, nuevaMemoriaReloj, posturaDemostracion } from '$lib/figuras/reloj-figura';
	import { hayMovimiento } from '$lib/aspecto/movimiento';
	import CabezaPersonaje from './CabezaPersonaje.svelte';

	type Esqueleto = ReturnType<typeof esqueleto>;

	let {
		id,
		tamano = '3rem',
		clase = '',
		panel = false,
		animada = false,
		ritmo = null,
		segPorRep = 3,
		encuadrar = false,
	}: {
		id: string;
		tamano?: string;
		clase?: string;
		panel?: boolean;
		animada?: boolean;
		ritmo?: TipoRitmoFigura | null;
		segPorRep?: number;
		encuadrar?: boolean;
	} = $props();

	let figura = $derived(FIGURAS[id] ?? POSICIONES_CALI[id]);
	let pasoAnimado = $state<number | null>(null);
	let pasoRitmo = $state<CuadroRitmo | null>(null);
	let k = $derived(pasoRitmo ? pasoRitmo.k : pasoAnimado ?? (figura?.icono === 'a' ? 0 : 1));
	let vista = $derived(figura?.vista ?? [0, 0, 100]);
	let esqueletoActual = $derived(figura ? esqueleto(figura, k) : null);
	let movimiento = $derived(hayMovimiento()
		&& ((animada && pasoAnimado !== null) || (ritmo !== null && pasoRitmo !== null)));
	let svgElement = $state<SVGSVGElement | null>(null);
	let anchoMedido = $state<number | null>(null);
	let nivel = $derived(nivelDetalle(anchoMedido, panel));

	$effect(() => {
		const svg = svgElement;
		if (!svg || typeof ResizeObserver === 'undefined') return;
		const observador = new ResizeObserver((entradas) => {
			const ancho = entradas[0]?.contentRect.width;
			if (typeof ancho === 'number') anchoMedido = ancho;
		});
		observador.observe(svg);
		return () => observador.disconnect();
	});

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
			const radio = ESTILO_PERSONAJE.radioCabeza;
			const alturas = [z.cabeza[1] - radio, z.cabeza[1] + radio];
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

	// Cuadro justo alrededor del cuerpo: la tarima no regala aire al dibujo.
	let cuadroRecortado = $derived.by(() => {
		if (!figura) return cuadro;
		const xs: number[] = [];
		const ys: number[] = [];
		for (const paso of [0, 1]) {
			const z = esqueleto(figura, paso);
			const p = personaje(z, figura);
			const radio = ESTILO_PERSONAJE.radioCabeza;
			const adornos = [
				[z.cabeza[0] - radio, z.cabeza[1]],
				[z.cabeza[0] + radio, z.cabeza[1]],
				[z.cabeza[0], z.cabeza[1] - radio],
				[z.cabeza[0], z.cabeza[1] + radio],
				...p.vincha,
				...p.cintas.flatMap((c) => [c.inicio, c.control, c.fin]),
				...(p.lente.tipo === 'perfil'
					? [...p.lente.contorno, ...p.lente.reflejo, ...p.lente.patilla]
					: [...p.lente.centros, ...p.lente.reflejos.flat(), ...p.lente.puente]),
			];
			for (const punto of [
				...z.s,
				...z.brazos.flat(),
				...z.piernas.flat(),
				...adornos,
			]) {
				xs.push(punto[0]);
				ys.push(punto[1]);
			}
			for (const e of figura.e) {
				if (e.tipo === 'linea') {
					for (const p of e.d) ys.push(p[1]);
					const [a, b] = e.d;
					if (a && b && Math.abs(b[0] - a[0]) < Math.abs(b[1] - a[1])) {
						xs.push(a[0], b[0]);
					}
				} else if (e.tipo === 'caja' || e.tipo === 'silla') {
					xs.push(e.x, e.x + e.w);
					ys.push(e.y, 91);
				} else if (e.tipo === 'barra') {
					xs.push(16, 84);
					ys.push(e.y);
				} else if (e.tipo === 'tubo' || e.tipo === 'correa' || e.tipo === 'pausa') {
					xs.push(e.x - 9, e.x + 9);
					ys.push(e.y, e.y + 14);
				} else if (e.tipo === 'flecha') {
					for (const p of e.d) {
						xs.push(p[0]);
						ys.push(p[1]);
					}
				}
			}
		}
		const margen = 1;
		const minX = Math.min(...xs) - margen;
		const minY = Math.min(...ys) - margen;
		return `${minX} ${minY} ${Math.max(...xs) - minX + margen} ${Math.max(...ys) - minY + margen}`;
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
		const inicio = performance.now();
		let marco = 0;
		const paso = () => {
			const postura = posturaDemostracion(performance.now() - inicio, f.quieta);
			pasoAnimado = postura;
			if (postura !== null) marco = requestAnimationFrame(paso);
		};
		marco = requestAnimationFrame(paso);
		return () => cancelAnimationFrame(marco);
	});

	// Sin golpes el ciclo nace al entrar; la pausa lo corta al soltar la prop.
	$effect(() => {
		const tipo = ritmo;
		const f = figura;
		if (!tipo || !f || !hayMovimiento()) return;
		const identifica = f.icono === 'a' ? 0 : 1;
		const inicioLibre = performance.now();
		let memoria = nuevaMemoriaReloj();
		let marco = 0;
		const paso = () => {
			const ahora = performance.now();
			const compas = tipo === 'libre' ? null : acompanante.compasVisible();
			const resultado = cuadroDeSerie({
				ahora, tipo, compas, inicioLibre, segPorRep, identifica,
				anterior: pasoRitmo, memoria,
			});
			memoria = resultado.memoria;
			pasoRitmo = resultado.cuadro;
			marco = requestAnimationFrame(paso);
		};
		marco = requestAnimationFrame(paso);
		return () => {
			cancelAnimationFrame(marco);
			pasoRitmo = sinImpacto(pasoRitmo);
		};
	});

	let centroRitmo = $derived.by<Punto>(() => esqueletoActual
		? [
			(esqueletoActual.c[0] + esqueletoActual.hombro[0]) / 2,
			(esqueletoActual.c[1] + esqueletoActual.hombro[1]) / 2,
		]
		: [0, 0]);
	let baseCuerpo = $derived(esqueletoActual
		? Math.max(...esqueletoActual.piernas.flat().map((p) => p[1]))
		: 0);
	let transformCuerpo = $derived.by(() => {
		const aplastado = pasoRitmo?.aplastado ?? 0;
		if (!esqueletoActual || aplastado <= 0) return undefined;
		const x = esqueletoActual.c[0];
		const ancho = (1 + 0.04 * aplastado).toFixed(4);
		const alto = (1 - 0.04 * aplastado).toFixed(4);
		return `translate(${x} ${baseCuerpo}) scale(${ancho} ${alto}) translate(${-x} ${-baseCuerpo})`;
	});
</script>

{#if figura && esqueletoActual}
	{@const z = esqueletoActual}
	<svg
		bind:this={svgElement}
		xmlns="http://www.w3.org/2000/svg"
		width={panel ? '100%' : tamano}
		height={tamano}
		viewBox={encuadrar ? cuadroRecortado : cuadro}
		preserveAspectRatio={panel ? 'xMidYMid meet' : undefined}
		aria-hidden="true"
		class={clase}
		style:overflow={encuadrar ? 'hidden' : 'visible'}
		style:--personaje-grosor-cerca={ESTILO_PERSONAJE.grosorCerca}
		style:--personaje-grosor-lejano={ESTILO_PERSONAJE.grosorLejano}
		style:--personaje-grosor-tronco={ESTILO_PERSONAJE.grosorTronco}
		style:--personaje-grosor-torso-frente={ESTILO_PERSONAJE.grosorTorsoFrente}
		style:--personaje-grosor-separacion={ESTILO_PERSONAJE.grosorSeparacion}
		style:--personaje-grosor-cinta={ESTILO_PERSONAJE.cintas.grosor}
		style:--personaje-grosor-vincha={ESTILO_PERSONAJE.vincha.grosor}
		style:--personaje-grosor-filete={ESTILO_PERSONAJE.vincha.grosorFilete}
		style:--personaje-color-cuerpo={ESTILO_PERSONAJE.colores.cuerpo}
		style:--personaje-color-lejano={ESTILO_PERSONAJE.colores.lejano}
		style:--personaje-color-adorno={ESTILO_PERSONAJE.colores.adorno}
		style:--personaje-color-fondo={ESTILO_PERSONAJE.colores.fondo}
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
		<g transform={transformCuerpo}>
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
			<CabezaPersonaje {z} f={figura} {movimiento} {nivel} />
		</g>
		{#if pasoRitmo}
			{@const marco = pasoRitmo}
			{#if marco.aro !== null}
				<circle
					class="ritmo-aro"
					cx={centroRitmo[0]}
					cy={centroRitmo[1]}
					r={46 - 36 * marco.aro}
					opacity={Math.min(0.9, (marco.aro / 0.25) * 0.9)}
				/>
			{/if}
			{#if marco.onda !== null}
				<circle
					class="ritmo-onda"
					cx={centroRitmo[0]}
					cy={centroRitmo[1]}
					r={10 + (marco.ultimo ? 34 : 24) * marco.onda}
					opacity={1 - marco.onda}
				/>
			{/if}
			{#if marco.chispas !== null}
				{#each Array.from({ length: marco.ultimo ? 12 : 8 }, (_, i) => i) as i (i)}
					{@const total = marco.ultimo ? 12 : 8}
					{@const angulo = (i * 2 * Math.PI) / total}
					{@const radio = 14 + (marco.ultimo ? 32 : 24) * marco.chispas}
					{@const fin = radio + 4}
					<line
						class="ritmo-chispa"
						x1={centroRitmo[0] + radio * Math.cos(angulo)}
						y1={centroRitmo[1] + radio * Math.sin(angulo)}
						x2={centroRitmo[0] + fin * Math.cos(angulo)}
						y2={centroRitmo[1] + fin * Math.sin(angulo)}
						opacity={1 - marco.chispas}
					/>
				{/each}
			{/if}
		{/if}
	</svg>
{/if}

<style>
	path,
	rect,
	circle,
	line {
		stroke-linecap: round;
		stroke-linejoin: round;
		fill: none;
	}
	.ritmo-aro,
	.ritmo-onda,
	.ritmo-chispa {
		stroke: var(--color-logro);
	}
	.ritmo-aro {
		stroke-width: 2.5;
	}
	.ritmo-onda {
		stroke-width: 3;
	}
	.ritmo-chispa {
		stroke-width: 2.5;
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
		stroke: var(--personaje-color-fondo);
		stroke-width: var(--personaje-grosor-separacion);
	}
	.lej {
		stroke: var(--personaje-color-lejano);
		stroke-width: var(--personaje-grosor-lejano);
	}
	.cer {
		stroke: var(--personaje-color-cuerpo);
		stroke-width: var(--personaje-grosor-cerca);
	}
	.tro {
		stroke: var(--personaje-color-cuerpo);
		stroke-width: var(--personaje-grosor-tronco);
	}
	.tor {
		stroke: var(--personaje-color-cuerpo);
		stroke-width: var(--personaje-grosor-torso-frente);
		fill: var(--personaje-color-cuerpo);
	}
</style>

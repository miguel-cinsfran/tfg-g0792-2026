<script module lang="ts">
	import { FIGURAS } from '$lib/figuras/figuras';
	import type { Entorno, Figura, Punto } from '$lib/figuras/figuras';
	import { esqueleto } from '$lib/figuras/esqueleto';
	import { personaje } from '$lib/figuras/personaje';
	import { ESTILO_PERSONAJE } from '$lib/figuras/estilo-personaje';

	type Esqueleto = ReturnType<typeof esqueleto>;

	function puntosEntorno(e: Entorno, z: Esqueleto): Punto[] {
		switch (e.tipo) {
			case 'linea': return e.d;
			case 'caja': return [
				[e.x, e.y], [e.x + e.w, e.y], [e.x, e.y + e.h], [e.x + e.w, e.y + e.h],
			];
			case 'silla': return [[e.x, e.y - 26], [e.x, 90], [e.x + e.w, e.y], [e.x + e.w, 90]];
			case 'barra': return [[16, e.y], [84, e.y]];
			case 'tubo': return [[e.x - 4, e.y - 4], [e.x + 4, e.y + 4]];
			case 'correa': return [
				[e.x, e.y], z.brazos[0]![2]!, [e.x - 9, e.y], [e.x + 9, e.y],
			];
			case 'pausa': return [[e.x, e.y], [e.x + 9, e.y + 14]];
			case 'flecha': return e.d;
		}
	}

	function puntosDe(f: Figura, z: Esqueleto): Punto[] {
		const p = personaje(z, f);
		const radio = ESTILO_PERSONAJE.radioCabeza;
		const lente = p.lente;
		return [
			...z.hombros,
			...z.brazos.flat(),
			...z.piernas.flat(),
			[p.centro[0] - radio, p.centro[1]],
			[p.centro[0] + radio, p.centro[1]],
			[p.centro[0], p.centro[1] - radio],
			[p.centro[0], p.centro[1] + radio],
			...p.vincha,
			...p.cintas.flatMap((c) => [c.inicio, c.fin]),
			...(lente.tipo === 'perfil'
				? [...lente.contorno, ...lente.reflejo, ...lente.patilla]
				: [...lente.contorno.flat(), ...lente.reflejos.flat(), ...lente.puente]),
			...f.entorno.flatMap((e) => puntosEntorno(e, z)),
		];
	}

	function puntosDeTodas(figuras: readonly Figura[]): Punto[] {
		return figuras.flatMap((f) => [0, 0.25, 0.5, 0.75, 1].flatMap((paso) =>
			puntosDe(f, esqueleto(f, paso))));
	}

	export function cuadroDe(figuras: readonly Figura[], panel: boolean): string {
		const [vx, vy, lado] = figuras[0]?.vista ?? [0, 0, 100];
		if (figuras.length === 0) return `${vx} ${vy} ${lado} ${lado}`;
		const puntos = panel
			? puntosDeTodas(figuras)
			: puntosDe(figuras[0]!, esqueleto(
				figuras[0]!, figuras[0]!.icono === 'inicio' ? 0 : 1));
		const xs = puntos.map((p) => p[0]);
		const alturas = puntos.map((p) => p[1]);
		const izquierda = Math.min(vx, ...xs);
		const ancho = Math.max(lado, ...xs) - izquierda;
		if (!panel) {
			const centro = (Math.min(...alturas) + Math.max(...alturas)) / 2;
			return `${izquierda} ${centro - ancho / 2} ${ancho} ${ancho}`;
		}
		const arriba = Math.max(Math.min(...alturas) - 10, vy);
		const abajo = vy + lado;
		return `${izquierda} ${arriba} ${ancho} ${abajo - arriba}`;
	}

	const recortes = new WeakMap<object, string>();

	export function cuadroRecortadoDe(figuras: readonly Figura[]): string {
		if (figuras.length === 0) return cuadroDe(figuras, true);
		const clave: object = figuras.length === 1 ? figuras[0]! : figuras;
		const guardado = recortes.get(clave);
		if (guardado !== undefined) return guardado;
		const puntos = puntosDeTodas(figuras);
		const margen = 3;
		const minX = Math.min(...puntos.map((p) => p[0])) - margen;
		const minY = Math.min(...puntos.map((p) => p[1])) - margen;
		const maxX = Math.max(...puntos.map((p) => p[0]));
		const maxY = Math.max(...puntos.map((p) => p[1]));
		const cuadro = `${minX} ${minY} ${maxX - minX + margen} ${maxY - minY + margen}`;
		recortes.set(clave, cuadro);
		return cuadro;
	}
</script>

<script lang="ts">
	import { POSICIONES_KIN } from '$lib/figuras/poses-kin';
	import { nivelDetalle } from '$lib/figuras/personaje';
	import { acompanante } from '$lib/sesion/acompanar';
	import { sinImpacto, type CuadroRitmo, type TipoRitmoFigura } from '$lib/figuras/ritmo-figura';
	import {
		cuadroDeSerie, ladoDemostracion, nuevaMemoriaReloj, posturaDemostracion,
	} from '$lib/figuras/reloj-figura';
	import { cadaCuadro } from '$lib/figuras/cuadros';
	import { hayMovimiento } from '$lib/aspecto/movimiento';
	import CuerpoPersonaje from './CuerpoPersonaje.svelte';
	import EfectosGolpe from './EfectosGolpe.svelte';

	let {
		id,
		tamano = '3rem',
		clase = '',
		panel = false,
		animada = false,
		ritmo = null,
		segPorRep = 3,
		encuadrar = false,
		cuadroFijo,
	}: {
		id: string;
		tamano?: string;
		clase?: string;
		panel?: boolean;
		animada?: boolean;
		ritmo?: TipoRitmoFigura | null;
		segPorRep?: number;
		encuadrar?: boolean;
		cuadroFijo?: string;
	} = $props();

	let figura = $derived(FIGURAS[id] ?? POSICIONES_KIN[id]);
	let pasoAnimado = $state<number | null>(null);
	let ladoAnimado = $state(false);
	let pasoRitmo = $state<CuadroRitmo | null>(null);
	let k = $derived(pasoRitmo ? pasoRitmo.k : pasoAnimado ?? (figura?.icono === 'inicio' ? 0 : 1));
	let otroLado = $derived(pasoRitmo ? pasoRitmo.otroLado : ladoAnimado);
	let esqueletoActual = $derived(figura ? esqueleto(figura, k, otroLado) : null);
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

	let cuadro = $derived(figura ? cuadroDe([figura], panel) : cuadroDe([], panel));

	// Cuadro justo alrededor del cuerpo: la tarima no regala aire al dibujo.
	let cuadroRecortado = $derived(figura ? cuadroRecortadoDe([figura]) : cuadro);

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
		const cancelar = cadaCuadro((ahora) => {
			const postura = posturaDemostracion(ahora - inicio, f);
			pasoAnimado = postura;
			ladoAnimado = ladoDemostracion(ahora - inicio, f);
			return postura !== null;
		});
		return () => {
			cancelar();
			pasoAnimado = null;
			ladoAnimado = false;
		};
	});

	// Sin golpes el ciclo nace al entrar; la pausa lo corta al soltar la prop.
	$effect(() => {
		const tipo = ritmo;
		const f = figura;
		if (!tipo || !f || !hayMovimiento()) return;
		const identifica = f.icono === 'inicio' ? 0 : 1;
		const inicioLibre = performance.now();
		let memoria = nuevaMemoriaReloj();
		const cancelar = cadaCuadro((ahora) => {
			const compas = tipo === 'libre' ? null : acompanante.compasVisible();
			const resultado = cuadroDeSerie({
				ahora, tipo, compas, inicioLibre, segPorRep, identifica,
				alterna: f.alterna ?? false, anterior: pasoRitmo, memoria,
			});
			memoria = resultado.memoria;
			pasoRitmo = resultado.cuadro;
		});
		return () => {
			cancelar();
			pasoRitmo = sinImpacto(pasoRitmo);
		};
	});

	let centroRitmo = $derived.by<Punto>(() => esqueletoActual
		? [
			(esqueletoActual.cadera[0] + esqueletoActual.hombro[0]) / 2,
			(esqueletoActual.cadera[1] + esqueletoActual.hombro[1]) / 2,
		]
		: [0, 0]);
	let baseCuerpo = $derived(esqueletoActual
		? Math.max(...esqueletoActual.piernas.flat().map((p) => p[1]))
		: 0);
	let transformCuerpo = $derived.by(() => {
		const aplastado = pasoRitmo?.aplastado ?? 0;
		if (!esqueletoActual || aplastado <= 0) return undefined;
		const x = esqueletoActual.cadera[0];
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
		viewBox={encuadrar ? cuadroFijo ?? cuadroRecortado : cuadro}
		preserveAspectRatio={panel ? 'xMidYMid meet' : undefined}
		aria-hidden="true"
		class={clase}
		style:overflow={encuadrar ? 'hidden' : 'visible'}
		style:--personaje-grosor-cinta={ESTILO_PERSONAJE.cintas.grosor}
		style:--personaje-color-fondo={ESTILO_PERSONAJE.colores.fondo}
	>
		{#each figura.entorno as e, i (i)}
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
		<CuerpoPersonaje {z} {figura} {movimiento} {nivel} transform={transformCuerpo} />
		{#if pasoRitmo}
			<EfectosGolpe marco={pasoRitmo} centro={centroRitmo} />
		{/if}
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
</style>

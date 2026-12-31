<script module lang="ts">
	import { FIGURAS } from '$lib/figuras/figuras';
	import type { Entorno, Figura, Punto } from '$lib/figuras/figuras';
	import { esqueleto, mezcla, tramoDe } from '$lib/figuras/esqueleto';
	import { personaje } from '$lib/figuras/personaje';
	import { ESTILO_PERSONAJE } from '$lib/figuras/estilo-personaje';
	import {
		bastonAcostado, bastonDe, esquinasHoja, puntosBraille, RADIO_PUNTA, RADIO_PUNTO, unionesBaston,
	} from '$lib/figuras/objetos-kin';

	type Esqueleto = ReturnType<typeof esqueleto>;

	const par = (p: Punto): string => p.map((v) => +v.toFixed(1)).join(' ');
	const pts = (linea: Punto[]): string => 'M' + linea.map(par).join('L');
	const poligono = (p: Punto[]): string => `${pts(p)}Z`;

	const curvaCuerda = (z: Esqueleto, bajada: number): Punto[] => {
		const p = z.brazos[0]![2]!, q = z.brazos[1]![2]!, control = bajada / 0.75;
		return [p, [p[0] + 9, p[1] + control], [q[0] - 9, q[1] + control], q];
	};
	function puntoEnCurva(p: Punto[], t: number): Punto {
		const u = 1 - t;
		return [0, 1].map((i) => u ** 3 * p[0]![i]! + 3 * u ** 2 * t * p[1]![i]!
			+ 3 * u * t ** 2 * p[2]![i]! + t ** 3 * p[3]![i]!) as Punto;
	}
	function valorDe(f: Figura, k: number, campo: 'cuerda' | 'giro'): number {
		const { inicio, llegada, paso } = tramoDe(f, k);
		return mezcla(inicio[campo] ?? 0, llegada[campo] ?? 0, paso);
	}
	const factorDeGiro = (f: Figura, k: number): number => {
		const cos = Math.cos((valorDe(f, k, 'giro') * Math.PI) / 180);
		return (cos < 0 ? -1 : 1) * (0.45 + 0.55 * Math.abs(cos));
	};

	function puntosEntorno(e: Entorno, z: Esqueleto, cuerda: number): Punto[] {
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
			case 'hoja': return esquinasHoja(z.brazos[1]![2]!);
			case 'baston': { const palo = bastonDe(z.brazos[1]![2]!, z.baston); return [palo[0], palo[1], ...unionesBaston(palo).flat()]; }
			case 'cuerda': return [0, 0.25, 0.5, 0.75, 1]
				.map((t) => puntoEnCurva(curvaCuerda(z, cuerda), t));
		}
	}

	function puntosDe(f: Figura, z: Esqueleto, cuerda: number): Punto[] {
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
			...f.entorno.flatMap((e) => puntosEntorno(e, z, cuerda)),
		];
	}

	function puntosDeTodas(figuras: readonly Figura[]): Punto[] {
		return figuras.flatMap((f) => [0, 0.25, 0.5, 0.75, 1].flatMap((paso) =>
			puntosDe(f, esqueleto(f, paso), valorDe(f, paso, 'cuerda'))));
	}

	function pisoDe(f: Figura): number | null {
		const alturas: number[] = [];
		for (const e of f.entorno) {
			if (e.tipo === 'linea' && e.d.length >= 2 && e.d[0]![1] === e.d[1]![1]) {
				alturas.push(e.d[0]![1]);
			}
		}
		return alturas.length === 0 ? null : Math.max(...alturas);
	}

	function esSuelo(e: Entorno, piso: number | null): boolean {
		return piso !== null
			&& e.tipo === 'linea'
			&& e.d.length >= 2
			&& e.d[0]![1] === piso
			&& e.d[1]![1] === piso;
	}

	export function cuadroDe(
		figuras: readonly Figura[],
		panel: boolean,
		sobreTarima = false,
	): string {
		const [vx, vy, lado] = figuras[0]?.vista ?? [0, 0, 100];
		if (figuras.length === 0) return `${vx} ${vy} ${lado} ${lado}`;
		const k = figuras[0]!.icono === 'inicio' ? 0 : 1;
		const puntos = panel
			? puntosDeTodas(figuras)
			: puntosDe(figuras[0]!, esqueleto(figuras[0]!, k), valorDe(figuras[0]!, k, 'cuerda'));
		const xs = puntos.map((p) => p[0]);
		const alturas = puntos.map((p) => p[1]);
		const izquierda = Math.min(vx, ...xs);
		const ancho = Math.max(lado, ...xs) - izquierda;
		if (!panel) {
			const centro = (Math.min(...alturas) + Math.max(...alturas)) / 2;
			return `${izquierda} ${centro - ancho / 2} ${ancho} ${ancho}`;
		}
		const arriba = Math.max(Math.min(...alturas) - 10, vy);
		const abajo = sobreTarima ? (pisoDe(figuras[0]!) ?? vy + lado) : vy + lado;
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
	import { getContext } from 'svelte';
	import { CONTEXTO_TARIMA } from './Tarima.svelte';
	import { POSICIONES_KIN } from '$lib/figuras/poses-kin';
	import { espejoLateral, intercambiarMiembros } from '$lib/figuras/segundo-lado';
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
	import PilaBaldosas, { recortarAlPiso } from './PilaBaldosas.svelte';
	import BaldosaSemana from './BaldosaSemana.svelte';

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
		segundoLado = false,
		pila = 0,
		bastonEnPiso = false,
		semana,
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
		segundoLado?: boolean;
		pila?: number;
		bastonEnPiso?: boolean;
		semana?: { hechas: number; meta: number };
	} = $props();

	let figura = $derived(FIGURAS[id] ?? POSICIONES_KIN[id]);
	let pasoAnimado = $state<number | null>(null);
	let ladoAnimado = $state(false);
	let pasoRitmo = $state<CuadroRitmo | null>(null);
	let k = $derived(pasoRitmo ? pasoRitmo.k : pasoAnimado ?? (figura?.icono === 'inicio' ? 0 : 1));
	let otroLado = $derived((pasoRitmo ? pasoRitmo.otroLado : ladoAnimado) || intercambiarMiembros(figura, segundoLado));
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

	let sobreTarima = getContext<boolean>(CONTEXTO_TARIMA) === true;
	let pisoFigura = $derived(figura ? pisoDe(figura) : null);
	let cuadro = $derived(figura ? cuadroDe([figura], panel, sobreTarima) : cuadroDe([], panel));
	// Cuadro justo alrededor del cuerpo: la tarima no regala aire al dibujo.
	let cuadroRecortado = $derived(figura ? cuadroRecortadoDe([figura]) : cuadro);
	let cuadroVisto = $derived(encuadrar ? recortarAlPiso(cuadroFijo ?? cuadroRecortado, sobreTarima || pila > 0 ? pisoFigura : null, pila) : cuadro);

	function trazoEntorno(e: Entorno, z: Esqueleto, cuerda: number): string {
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
			case 'hoja': case 'baston': return '';
			case 'cuerda': return `M${par(curvaCuerda(z, cuerda)[0]!)} C${curvaCuerda(z, cuerda).slice(1).map(par).join(' ')}`;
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
	let factorGiro = $derived(figura ? factorDeGiro(figura, k) : 1);
	let cuerdaActual = $derived(figura ? valorDe(figura, k, 'cuerda') : 0);
	let transformCuerpo = $derived.by(() => {
		if (!esqueletoActual) return undefined;
		const aplastado = pasoRitmo?.aplastado ?? 0;
		const espejo = espejoLateral(figura, segundoLado, cuadroVisto);
		if (aplastado <= 0 && factorGiro === 1) return espejo;
		const partes: string[] = [];
		if (espejo) partes.push(espejo);
		if (factorGiro !== 1) {
			const x = esqueletoActual.piernas[0]![2]![0];
			partes.push(`translate(${x.toFixed(2)} 0) scale(${factorGiro.toFixed(4)} 1) translate(${(-x).toFixed(2)} 0)`);
		}
		if (aplastado > 0) {
			const x = esqueletoActual.cadera[0];
			partes.push(`translate(${x} ${baseCuerpo}) scale(${(1 + 0.04 * aplastado).toFixed(4)} ${(1 - 0.04 * aplastado).toFixed(4)}) translate(${-x} ${-baseCuerpo})`);
		}
		return partes.join(' ');
	});
</script>

{#snippet trazoBaston(palo: [Punto, Punto])}
	<g class="baston">
		<line class="contorno" x1={palo[0][0].toFixed(2)} y1={palo[0][1].toFixed(2)} x2={palo[1][0].toFixed(2)} y2={palo[1][1].toFixed(2)} style:stroke-width={3.4} />
		<line class="relleno" x1={palo[0][0].toFixed(2)} y1={palo[0][1].toFixed(2)} x2={palo[1][0].toFixed(2)} y2={palo[1][1].toFixed(2)} style:stroke-width={1.8} />
		{#each unionesBaston(palo) as union, u (u)}<line class="union" x1={union[0][0].toFixed(2)} y1={union[0][1].toFixed(2)} x2={union[1][0].toFixed(2)} y2={union[1][1].toFixed(2)} style:stroke-width={0.7} />{/each}
		<circle class="punta" cx={palo[1][0].toFixed(2)} cy={palo[1][1].toFixed(2)} r={RADIO_PUNTA} style:stroke-width={0.9} />
	</g>
{/snippet}

{#if figura && esqueletoActual}
	{@const z = esqueletoActual}
	{@const entorno = sobreTarima && pisoFigura !== null
		? figura.entorno.filter((e) => !esSuelo(e, pisoFigura))
		: figura.entorno}
	<svg
		bind:this={svgElement} xmlns="http://www.w3.org/2000/svg"
		width={panel ? '100%' : tamano} height={tamano} viewBox={cuadroVisto}
		preserveAspectRatio={panel ? (sobreTarima ? 'xMidYMax meet' : 'xMidYMid meet') : undefined}
		aria-hidden="true" class={clase} style:overflow={encuadrar ? 'hidden' : 'visible'}
		style:--personaje-grosor-cinta={ESTILO_PERSONAJE.cintas.grosor}
		style:--personaje-color-fondo={ESTILO_PERSONAJE.colores.fondo}
	>
		{#if bastonEnPiso}
			{@render trazoBaston(bastonAcostado(pisoFigura ?? 91))}
		{/if}
		{#each entorno as e, i (i)}
			{#if e.tipo === 'caja'}
				<rect class="sol" x={e.x} y={e.y} width={e.w} height={e.h} rx="2" />
			{:else if e.tipo === 'tubo'}
				<circle class="tub" cx={e.x} cy={e.y} r="4" />
			{:else if e.tipo === 'hoja'}
				<g class="hoja">
					<path class="sol" d={poligono(esquinasHoja(z.brazos[1]![2]!))} />
					{#each puntosBraille(z.brazos[1]![2]!) as punto, j (j)}
						<circle class="punto" cx={punto[0].toFixed(2)} cy={punto[1].toFixed(2)} r={RADIO_PUNTO} />
					{/each}
				</g>
			{:else if e.tipo === 'baston'}
				{@render trazoBaston(bastonDe(z.brazos[1]![2]!, z.baston))}
			{:else}
				<path class={e.tipo === 'silla' || e.tipo === 'barra' || e.tipo === 'pausa' ? 'ent g' : 'ent'} d={trazoEntorno(e, z, cuerdaActual)} />
			{/if}
		{/each}
		{#if semana}
			<BaldosaSemana hechas={semana.hechas} meta={semana.meta} suelo={(pisoFigura ?? 91) + 6 * Math.min(Math.max(pila, 0), 6)} />
		{/if}
		{#if pila > 0}
			<PilaBaldosas {pila} piso={pisoFigura ?? 91} />
		{/if}
		<CuerpoPersonaje {z} {figura} {movimiento} {nivel} transform={transformCuerpo} {k} />
		{#if pasoRitmo}
			<EfectosGolpe marco={pasoRitmo} centro={centroRitmo} />
		{/if}
	</svg>
{/if}

<style>
	svg {
		display: block;
	}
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
	.punto { fill: var(--color-text-primary); }
	.baston .contorno, .baston .union { stroke: var(--color-border-strong); }
	.baston .relleno { stroke: var(--color-baston); }
	.baston .punta { fill: var(--color-baston); stroke: var(--color-border-strong); }
	.tub {
		fill: var(--color-border-strong);
	}
</style>

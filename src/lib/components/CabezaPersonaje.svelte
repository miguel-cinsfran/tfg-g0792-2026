<script lang="ts">
	import { untrack } from 'svelte';
	import type { Figura, Punto } from '$lib/figuras/figuras';
	import { esqueleto, mezcla } from '$lib/figuras/esqueleto';
	import { acercar, personaje, type LentePerfil, type NivelDetalle } from '$lib/figuras/personaje';
	import { capsula } from '$lib/figuras/capsula';
	import { cadaCuadro } from '$lib/figuras/cuadros';
	import { ESTILO_PERSONAJE } from '$lib/figuras/estilo-personaje';
	import { hayMovimiento } from '$lib/aspecto/movimiento';

	type Esqueleto = ReturnType<typeof esqueleto>;
	type ColaCinta = { control: Punto; fin: Punto };

	const UMBRAL_REPOSO = 0.05;

	let {
		z,
		f,
		movimiento,
		nivel,
	}: {
		z: Esqueleto;
		f: Figura;
		movimiento: boolean;
		nivel: NivelDetalle;
	} = $props();

	let colas = $state<ColaCinta[]>([]);
	let ultimaCinta: number | null = null;

	function par(p: Punto): string {
		return `${+p[0].toFixed(1)} ${+p[1].toFixed(1)}`;
	}

	function segmento(p: Punto, q: Punto): string {
		return `M${par(p)}L${par(q)}`;
	}

	function cruz(a: Punto, b: Punto): number {
		return a[0] * b[1] - a[1] * b[0];
	}

	let personajeActual = $derived(personaje(z, f));
	let banderas = $derived(ESTILO_PERSONAJE.detalle[nivel]);
	let cintasVisibles = $derived(personajeActual.cintas.slice(0, banderas.cintas));
	let cintasDibujo = $derived(cintasVisibles.map((c, i) =>
		`M${par(c.inicio)}Q${par(colas[i]?.control ?? c.control)} ${par(colas[i]?.fin ?? c.fin)}`));
	let dVincha = $derived.by(() => {
		const p = personajeActual;
		const radio = ESTILO_PERSONAJE.radioCabeza;
		const hv = ESTILO_PERSONAJE.cabeza.alturaVincha;
		const b0 = hv - ESTILO_PERSONAJE.vincha.banda;
		const b1 = hv + ESTILO_PERSONAJE.vincha.banda;
		const m0 = Math.sqrt(1 - b0 ** 2);
		const m1 = Math.sqrt(1 - b1 ** 2);
		const punto = (a: number, b: number): Punto => [
			p.centro[0] + (a * p.adelante[0] + b * p.arriba[0]) * radio,
			p.centro[1] + (a * p.adelante[1] + b * p.arriba[1]) * radio,
		];
		const q = [punto(-m0, b0), punto(m0, b0), punto(m1, b1), punto(-m1, b1)];
		const arco = (a: Punto, b: Punto): number =>
			cruz([a[0] - p.centro[0], a[1] - p.centro[1]],
				[b[0] - p.centro[0], b[1] - p.centro[1]]) > 0 ? 1 : 0;
		return `M${par(q[0]!)}L${par(q[1]!)}A${radio} ${radio} 0 0 ${arco(q[1]!, q[2]!)} ${par(q[2]!)}`
			+ `L${par(q[3]!)}A${radio} ${radio} 0 0 ${arco(q[3]!, q[0]!)} ${par(q[0]!)}Z`;
	});
	let dCuello = $derived(capsula(
		mezcla(z.hombro, personajeActual.centro, 0.2),
		mezcla(z.hombro, personajeActual.centro, 0.6),
		ESTILO_PERSONAJE.miembro.cuello[0], ESTILO_PERSONAJE.miembro.cuello[1],
	));
	let lentePerfil = $derived<LentePerfil | null>(personajeActual.lente.tipo === 'perfil'
		? personajeActual.lente
		: null);
	let lenteFrente = $derived(personajeActual.lente.tipo === 'frente'
		? personajeActual.lente
		: null);
	let dPatilla = $derived(lentePerfil ? segmento(lentePerfil.patilla[0], lentePerfil.patilla[1]) : '');
	let dPuente = $derived(lenteFrente ? segmento(lenteFrente.puente[0], lenteFrente.puente[1]) : '');
	let reflejo = $derived(lentePerfil
		? ESTILO_PERSONAJE.lentePerfil.reflejo
		: ESTILO_PERSONAJE.lenteFrente.reflejo);
	let dSonrisa = $derived.by(() => {
		if (f.animo !== 'contento') return '';
		const s = lenteFrente && banderas.sonrisa
			? ESTILO_PERSONAJE.sonrisa
			: lentePerfil && nivel === 'grande'
				? ESTILO_PERSONAJE.sonrisa.perfil
				: null;
		if (!s) return '';
		const p = personajeActual;
		const radio = ESTILO_PERSONAJE.radioCabeza;
		const punto = (frag: readonly [number, number]): Punto => [
			p.centro[0] + (frag[0] * p.adelante[0] + frag[1] * p.arriba[0]) * radio,
			p.centro[1] + (frag[0] * p.adelante[1] + frag[1] * p.arriba[1]) * radio,
		];
		return `M${par(punto(s.inicio))}Q${par(punto(s.control))} ${par(punto(s.fin))}`;
	});

	function transformacion(centro: Punto, angulo: number, espejo: number): string {
		return `translate(${par(centro)}) rotate(${(angulo * 180 / Math.PI).toFixed(1)}) scale(1 ${espejo})`;
	}

	function moverCintas(ahora: number): void {
		const reposo = cintasVisibles;
		const dt = ultimaCinta === null ? 0 : Math.max(0, ahora - ultimaCinta);
		ultimaCinta = ahora;
		colas = reposo.map((c, i) => {
			const previa = untrack(() => colas[i]);
			if (!previa) return { control: c.control, fin: c.fin };
			const control = acercar(previa.control, c.control, dt, ESTILO_PERSONAJE.atraso.control);
			return {
				control,
				fin: acercar(previa.fin, c.fin, dt, ESTILO_PERSONAJE.atraso.punta),
			};
		});
	}

	function pararCintas(): void {
		ultimaCinta = null;
		colas = [];
	}

	function enReposo(): boolean {
		const reposo = untrack(() => cintasVisibles);
		return reposo.every((c, i) => {
			const cola = untrack(() => colas[i]);
			return !cola
				|| (Math.hypot(cola.control[0] - c.control[0], cola.control[1] - c.control[1]) < UMBRAL_REPOSO
					&& Math.hypot(cola.fin[0] - c.fin[0], cola.fin[1] - c.fin[1]) < UMBRAL_REPOSO);
		});
	}

	function caerCintas(): () => void {
		if (!hayMovimiento() || enReposo()) {
			pararCintas();
			return () => {};
		}
		ultimaCinta = performance.now();
		return cadaCuadro((ahora) => {
			moverCintas(ahora);
			if (enReposo()) {
				pararCintas();
				return false;
			}
		});
	}

	$effect(() => {
		if (!movimiento) return caerCintas();
		moverCintas(performance.now());
	});
</script>

<g class="cabeza">
	<path class="pieza cuello" d={dCuello} />
	{#each cintasDibujo as d, i (i)}
		<path class="cinta" d={d} />
	{/each}
	<circle
		class="cab"
		cx={personajeActual.centro[0].toFixed(1)}
		cy={personajeActual.centro[1].toFixed(1)}
		r={ESTILO_PERSONAJE.radioCabeza}
	/>
	{#if dSonrisa}
		<path class="sonrisa" d={dSonrisa} style:stroke-width={ESTILO_PERSONAJE.sonrisa.grosor} />
	{/if}
	{#if lentePerfil && banderas.patilla}
		<path
			class="patilla"
			d={dPatilla}
			style:stroke-width={ESTILO_PERSONAJE.lentePerfil.grosorPatilla}
		/>
	{/if}
	<path
		class="vincha"
		d={dVincha}
		style:stroke-width={ESTILO_PERSONAJE.vincha.filete}
	/>
	{#if lentePerfil}
		<g transform={transformacion(
			lentePerfil.centro, lentePerfil.angulo, lentePerfil.espejo,
		)}>
			<rect
				class="lente"
				x={-lentePerfil.ancho / 2}
				y={-lentePerfil.alto / 2}
				width={lentePerfil.ancho}
				height={lentePerfil.alto}
				rx="1.4"
				style:stroke-width={ESTILO_PERSONAJE.lentePerfil.borde}
			/>
			{#if banderas.reflejo}
				<path
					class="reflejo"
					d={segmento([...reflejo[0]], [...reflejo[1]])}
					style:stroke-width={ESTILO_PERSONAJE.lentePerfil.grosorReflejo}
					style:opacity={ESTILO_PERSONAJE.lentePerfil.opacidadReflejo}
				/>
			{/if}
		</g>
	{:else if lenteFrente}
		<path
			class="puente"
			d={dPuente}
			style:stroke-width={ESTILO_PERSONAJE.lenteFrente.grosorPuente}
		/>
		{#each lenteFrente.centros as centro, i (i)}
			<g transform={transformacion(centro, lenteFrente.angulo, 1)}>
				<rect
					class="lente"
					x={-lenteFrente.ancho / 2}
					y={-lenteFrente.alto / 2}
					width={lenteFrente.ancho}
					height={lenteFrente.alto}
					rx="1.4"
					style:stroke-width={ESTILO_PERSONAJE.lenteFrente.borde}
				/>
				{#if banderas.reflejo}
					<path
						class="reflejo"
						d={segmento([...reflejo[0]], [...reflejo[1]])}
						style:stroke-width={ESTILO_PERSONAJE.lenteFrente.grosorReflejo}
						style:opacity={ESTILO_PERSONAJE.lenteFrente.opacidadReflejo}
					/>
				{/if}
			</g>
		{/each}
	{/if}
</g>

<style>
	path,
	circle,
	rect {
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.pieza {
		stroke: none;
	}
	.cuello {
		fill: var(--color-text-primary);
	}
	.cab {
		fill: var(--color-text-primary);
	}
	.sonrisa {
		fill: none;
		stroke: var(--personaje-color-fondo);
	}
	.cinta {
		fill: none;
		stroke: var(--color-kin-ropa);
		stroke-width: var(--personaje-grosor-cinta);
	}
	.vincha {
		fill: var(--color-kin-ropa);
		stroke: var(--personaje-color-fondo);
	}
	.patilla {
		fill: none;
		stroke: var(--color-lente);
	}
	.puente {
		fill: none;
		stroke: var(--color-lente);
	}
	.lente {
		fill: var(--color-lente);
		stroke: var(--personaje-color-fondo);
		paint-order: stroke;
	}
	.reflejo {
		fill: none;
		stroke: var(--personaje-color-fondo);
	}
</style>

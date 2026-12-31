<script lang="ts">
	import type { Punto } from '$lib/figuras/figuras';
	import { RADIO_PUNTA, unionesBaston } from '$lib/figuras/objetos-kin';

	let { palo }: { palo: [Punto, Punto] } = $props();
</script>

<g class="baston">
	<line class="contorno" x1={palo[0][0].toFixed(2)} y1={palo[0][1].toFixed(2)} x2={palo[1][0].toFixed(2)} y2={palo[1][1].toFixed(2)} style:stroke-width={3.8} />
	<line class="relleno" x1={palo[0][0].toFixed(2)} y1={palo[0][1].toFixed(2)} x2={palo[1][0].toFixed(2)} y2={palo[1][1].toFixed(2)} style:stroke-width={2.2} />
	<line class="mango" x1={palo[0][0].toFixed(2)} y1={palo[0][1].toFixed(2)} x2={(palo[0][0] + (palo[1][0] - palo[0][0]) * 0.2).toFixed(2)} y2={(palo[0][1] + (palo[1][1] - palo[0][1]) * 0.2).toFixed(2)} style:stroke-width={3.8} />
	{#each unionesBaston(palo) as union, u (u)}<line class="union" x1={union[0][0].toFixed(2)} y1={union[0][1].toFixed(2)} x2={union[1][0].toFixed(2)} y2={union[1][1].toFixed(2)} style:stroke-width={0.7} />{/each}
	<circle class="punta" cx={palo[1][0].toFixed(2)} cy={palo[1][1].toFixed(2)} r={RADIO_PUNTA} style:stroke-width={0.9} />
</g>

<style>
	line,
	circle {
		stroke-linecap: round;
		stroke-linejoin: round;
		fill: none;
	}
	.baston .contorno, .baston .union, .baston .mango { stroke: var(--color-border-strong); }
	.baston .relleno { stroke: var(--color-baston); }
	.baston .punta { fill: var(--color-baston); stroke: var(--color-border-strong); }
</style>

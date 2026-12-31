<script module lang="ts">
	export function recortarAlPiso(cuadro: string, piso: number | null, pila = 0): string {
		if (piso === null) return cuadro;
		const escalones = Math.min(Math.max(pila, 0), 6);
		const [x, y, ancho, alto] = cuadro.split(/\s+/).map(Number);
		const abajo = y! + alto!;
		const suelo = piso + 6 * escalones + (escalones > 0 ? 1 : 0);
		return abajo > suelo || escalones > 0 ? `${x} ${y} ${ancho} ${suelo - y!}` : cuadro;
	}
</script>

<script lang="ts">
	let {
		pila,
		semana,
		piso = 91,
	}: {
		pila: number;
		semana?: { hechas: number; meta: number };
		piso?: number;
	} = $props();

	const redondear = (n: number): number => Number(n.toFixed(2));
	const n = $derived(Math.min(Math.max(pila, 0), 6));
	const derecha = $derived(semana ? 108 : 71);
	const escalones = $derived(Array.from({ length: n }, (_, j) => n - 1 - j));
	const x0Semana = 73;
	const meta = $derived(semana?.meta ?? 0);
	const anchoSemana = $derived(semana ? (108 - x0Semana) / meta : 0);
	const h = $derived(semana ? Math.min(semana.hechas, meta) : 0);
	const ySemana = $derived((n > 0 ? piso + 0.5 : piso - 0.5) - 6);
	const aSemana = $derived(x0Semana + anchoSemana * h);
	const bloques = $derived.by(() => {
		const lista: number[] = [];
		for (let d = 0; d < h; d += 1) lista.push(d);
		return lista;
	});

	function trazoFaltan(a: number, y: number, izq: number, h: number, meta: number, w: number): string {
		const xa = redondear(a);
		const ya = redondear(y);
		const izqFin = redondear(a + izq);
		const arriba = redondear(y - 7);
		const abajo = redondear(y + 6);
		const fin = redondear(108);
		const partes = [
			`M${xa}`, `${ya}`, `L${izqFin}`, `${arriba}`, `H${fin}`, `V${abajo}`,
			`H${xa}`, 'Z', `M${xa}`, `${ya}`, `H${fin}`,
		];
		for (let d = h + 1; d <= meta - 1; d += 1) {
			const xd = redondear(x0Semana + w * d);
			partes.push(`M${xd}`, `${arriba}V${abajo}`);
		}
		return partes.join(' ');
	}
</script>

{#snippet pieza(x0: number, x1: number, y: number, primera: boolean)}
	<polygon
		class="cara"
		points="{redondear(x0 + (primera ? 4 : 0))},{redondear(y - 7)} {redondear(x1)},{redondear(y - 7)} {redondear(x1)},{redondear(y)} {redondear(x0)},{redondear(y)}"
	/>
	<rect class="frente" x={redondear(x0)} y={redondear(y)} width={redondear(x1 - x0)} height="6" />
	<rect class="franja" x={redondear(x0)} y={redondear(y)} width={redondear(x1 - x0)} height="2.6" />
{/snippet}

{#each escalones as i (i)}
	<g class="escalon">
		{@render pieza(33 - 5 * i, derecha, piso + 0.5 + 6 * i, true)}
	</g>
{/each}

{#if semana}
	{#if h < meta}
		<path
			class="faltan"
			d={trazoFaltan(aSemana, ySemana, h === 0 ? 4 : 0, h, meta, anchoSemana)}
		/>
	{/if}
	{#each bloques as d (d)}
		<g class="bloque">
			{@render pieza(x0Semana + anchoSemana * d, x0Semana + anchoSemana * (d + 1), ySemana, d === 0)}
		</g>
	{/each}
{/if}

<style>
	.cara {
		fill: var(--color-surface-raised);
		stroke: var(--color-logro-borde);
		stroke-width: 0.8;
	}
	.frente {
		fill: color-mix(in srgb, var(--color-surface-raised) 72%, black);
		stroke: var(--color-logro-borde);
		stroke-width: 0.8;
	}
	.franja {
		fill: var(--color-logro);
		stroke: var(--color-logro-borde);
		stroke-width: 0.5;
	}
	.faltan {
		fill: color-mix(in srgb, var(--color-surface-raised) 45%, transparent);
		stroke: var(--color-border-strong);
		stroke-width: 0.9;
		stroke-dasharray: 2 1.3;
	}
</style>

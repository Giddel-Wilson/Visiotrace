<script lang="ts">
	import type { AnalysisStats } from '$lib/stores/analysis-pipeline.svelte';

	interface Props {
		stats: AnalysisStats;
	}

	let { stats }: Props = $props();

	const rows = $derived([
		{
			label: 'Avg. processing time / frame',
			traditional: `${stats.opticalFlowAvgMs.toFixed(1)} ms`,
			deep: `${stats.yoloAvgMs.toFixed(1)} ms`
		},
		{
			label: 'Avg. tracked points / objects',
			traditional: `${stats.opticalFlowTrackedPoints} points`,
			deep: `${stats.yoloObjectsDetected} objects total`
		},
		{
			label: 'Semantic understanding',
			traditional: 'None — pixel motion only',
			deep: `${Math.round(stats.yoloAvgConfidence * 100)}% avg. confidence`
		}
	]);
</script>

<div class="rounded-(--radius-xl) border border-(--color-border) bg-(--color-surface) overflow-hidden">
	<div class="grid grid-cols-3 border-b border-(--color-border) bg-(--color-surface-raised)">
		<div class="px-4 py-3 text-xs font-mono text-(--color-text-muted) uppercase tracking-wide">Metric</div>
		<div class="px-4 py-3 text-xs font-mono uppercase tracking-wide text-(--color-traditional) text-center">Traditional</div>
		<div class="px-4 py-3 text-xs font-mono uppercase tracking-wide text-(--color-deep) text-center">Deep Learning</div>
	</div>
	{#each rows as row, i (row.label)}
		<div class={`grid grid-cols-3 ${i !== rows.length - 1 ? 'border-b border-(--color-border)' : ''}`}>
			<div class="px-4 py-3 text-sm text-(--color-text-secondary)">{row.label}</div>
			<div class="px-4 py-3 text-sm font-mono text-center text-(--color-text-primary) tabular-nums">{row.traditional}</div>
			<div class="px-4 py-3 text-sm font-mono text-center text-(--color-text-primary) tabular-nums">{row.deep}</div>
		</div>
	{/each}
</div>

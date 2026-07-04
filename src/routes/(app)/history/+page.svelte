<script lang="ts">
	import { goto } from '$app/navigation';
	import Button from '$lib/components/ui/Button.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	function formatDate(d: string | Date): string {
		return new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
	}
</script>

<svelte:head><title>History — VisioTrace</title></svelte:head>

<div class="mx-auto max-w-5xl w-full px-4 sm:px-6 lg:px-8 py-12 flex-1">
	<div class="flex items-center justify-between mb-8">
		<h1 class="text-2xl font-semibold text-(--color-text-primary)">Your analyses</h1>
		<Button onclick={() => goto('/analyze')}>New analysis</Button>
	</div>

	{#if data.runs.length === 0}
		<div class="text-center py-20 rounded-(--radius-xl) border border-dashed border-(--color-border-strong)">
			<p class="text-(--color-text-secondary)">No saved analyses yet.</p>
			<Button class="mt-4" onclick={() => goto('/analyze')}>Analyze your first video</Button>
		</div>
	{:else}
		<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
			{#each data.runs as run (run.id)}
				<button
					onclick={() => goto(`/session/${run.id}`)}
					class="group text-left rounded-(--radius-xl) border border-(--color-border) bg-(--color-surface) overflow-hidden hover:border-(--color-border-strong) transition-colors duration-150"
				>
					<div class="aspect-video bg-(--color-surface-raised) overflow-hidden">
						{#if run.thumbnailDataUrl}
							<img
								src={run.thumbnailDataUrl}
								alt={run.title}
								class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
								style="transition-timing-function: var(--ease-out-strong);"
							/>
						{:else}
							<div class="h-full w-full flex items-center justify-center text-(--color-text-muted)">
								<svg width="28" height="28" viewBox="0 0 24 24" fill="none"><path d="M7 4l13 8-13 8V4z" stroke="currentColor" stroke-width="1.5" /></svg>
							</div>
						{/if}
					</div>
					<div class="p-4">
						<p class="text-sm font-medium text-(--color-text-primary) truncate">{run.title}</p>
						<p class="mt-1 text-xs text-(--color-text-muted) font-mono">{formatDate(run.createdAt)} · {run.frameCount} frames</p>
						<div class="mt-3 flex items-center gap-3 text-xs font-mono">
							<span class="text-(--color-traditional)">{run.opticalFlowAvgMs.toFixed(1)}ms</span>
							<span class="text-(--color-text-muted)">vs</span>
							<span class="text-(--color-deep)">{run.yoloAvgMs.toFixed(1)}ms</span>
						</div>
					</div>
				</button>
			{/each}
		</div>
	{/if}
</div>

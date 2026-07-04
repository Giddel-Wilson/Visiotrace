<script lang="ts">
	import type { PipelineStage } from '$lib/stores/analysis-pipeline.svelte';

	interface Props {
		stage: PipelineStage;
		current: number;
		total: number;
	}

	let { stage, current, total }: Props = $props();

	const steps: { key: PipelineStage; label: string }[] = [
		{ key: 'sampling', label: 'Extracting frames' },
		{ key: 'loading-model', label: 'Loading YOLOv8n model' },
		{ key: 'optical-flow', label: 'Running Lucas-Kanade' },
		{ key: 'yolo', label: 'Running YOLO detection' }
	];

	const stageOrder: PipelineStage[] = ['sampling', 'loading-model', 'optical-flow', 'yolo', 'done'];

	function statusFor(key: PipelineStage): 'done' | 'active' | 'pending' {
		const curIdx = stageOrder.indexOf(stage);
		const stepIdx = stageOrder.indexOf(key);
		if (curIdx > stepIdx) return 'done';
		if (curIdx === stepIdx) return 'active';
		return 'pending';
	}

	const pct = $derived(total > 0 ? Math.round((current / total) * 100) : 0);
</script>

<div class="w-full max-w-md mx-auto rounded-(--radius-xl) border border-(--color-border) bg-(--color-surface) p-6">
	<div class="space-y-4">
		{#each steps as step (step.key)}
			{@const status = statusFor(step.key)}
			<div class="flex items-center gap-3 transition-opacity duration-300" class:opacity-40={status === 'pending'}>
				<div class="relative h-6 w-6 shrink-0 flex items-center justify-center">
					{#if status === 'done'}
						<div class="h-5 w-5 rounded-full bg-(--color-success) flex items-center justify-center">
							<svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M5 13l4 4L19 7" stroke="black" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" /></svg>
						</div>
					{:else if status === 'active'}
						<div class="h-5 w-5 rounded-full border-2 border-(--color-primary) border-t-transparent animate-spin"></div>
					{:else}
						<div class="h-2 w-2 rounded-full bg-(--color-border-strong)"></div>
					{/if}
				</div>
				<div class="flex-1">
					<p class={`text-sm font-medium ${status === 'pending' ? 'text-(--color-text-muted)' : 'text-(--color-text-primary)'}`}>
						{step.label}
					</p>
					{#if status === 'active' && (step.key === 'optical-flow' || step.key === 'yolo') && total > 0}
						<div class="mt-1.5 h-1 w-full rounded-full bg-(--color-surface-overlay) overflow-hidden">
							<div
								class="h-full rounded-full bg-(--color-primary) transition-all duration-200"
								style:width={`${pct}%`}
							></div>
						</div>
						<p class="mt-1 text-xs font-mono text-(--color-text-muted) tabular-nums">{current} / {total} frames</p>
					{/if}
				</div>
			</div>
		{/each}
	</div>
</div>

<script lang="ts">
	interface Props {
		isPlaying: boolean;
		currentTimeMs: number;
		durationMs: number;
		onPlayPause: () => void;
		onSeek: (timeMs: number) => void;
	}

	let { isPlaying, currentTimeMs, durationMs, onPlayPause, onSeek }: Props = $props();

	function formatTime(ms: number): string {
		const totalSec = ms / 1000;
		const min = Math.floor(totalSec / 60);
		const sec = (totalSec % 60).toFixed(1);
		return `${min}:${sec.padStart(4, '0')}`;
	}

	function handleScrub(e: Event) {
		const target = e.target as HTMLInputElement;
		onSeek(Number(target.value));
	}
</script>

<div class="flex items-center gap-3 rounded-(--radius-lg) border border-(--color-border) bg-(--color-surface) px-4 py-3">
	<button
		onclick={onPlayPause}
		class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-(--color-primary) text-white hover:bg-(--color-primary-hover) transition-colors duration-150 active:scale-95"
	>
		{#if isPlaying}
			<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1" /><rect x="14" y="4" width="4" height="16" rx="1" /></svg>
		{:else}
			<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4l13 8-13 8V4z" /></svg>
		{/if}
	</button>

	<span class="text-xs font-mono text-(--color-text-secondary) tabular-nums w-12 shrink-0">{formatTime(currentTimeMs)}</span>

	<input
		type="range"
		min="0"
		max={durationMs || 0}
		value={currentTimeMs}
		oninput={handleScrub}
		class="flex-1 h-1.5 rounded-full appearance-none bg-(--color-surface-overlay) accent-(--color-primary) cursor-pointer"
	/>

	<span class="text-xs font-mono text-(--color-text-muted) tabular-nums w-12 shrink-0 text-right">{formatTime(durationMs)}</span>
</div>

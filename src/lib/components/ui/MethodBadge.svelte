<script lang="ts">
	interface Props {
		method: 'traditional' | 'deep';
		size?: 'sm' | 'md';
	}

	let { method, size = 'md' }: Props = $props();

	const config = {
		traditional: {
			label: 'Traditional CV',
			sublabel: 'Lucas-Kanade',
			color: 'var(--color-traditional)',
			bg: 'var(--color-traditional-muted)',
			border: 'var(--color-traditional-border)'
		},
		deep: {
			label: 'Deep Learning',
			sublabel: 'YOLOv8n',
			color: 'var(--color-deep)',
			bg: 'var(--color-deep-muted)',
			border: 'var(--color-deep-border)'
		}
	};

	const c = $derived(config[method]);
	const sizeClasses = $derived(size === 'sm' ? 'text-[10px] px-2 py-0.5 gap-1' : 'text-xs px-2.5 py-1 gap-1.5');
</script>

<span
	class={`inline-flex items-center rounded-full border font-mono font-medium uppercase tracking-wide ${sizeClasses}`}
	style:color={c.color}
	style:background-color={c.bg}
	style:border-color={c.border}
>
	<span class="h-1.5 w-1.5 rounded-full" style:background-color={c.color}></span>
	{c.label}
</span>

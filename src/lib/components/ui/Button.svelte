<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
		size?: 'sm' | 'md' | 'lg';
		disabled?: boolean;
		loading?: boolean;
		type?: 'button' | 'submit';
		onclick?: (e: MouseEvent) => void;
		class?: string;
		children: Snippet;
	}

	let {
		variant = 'primary',
		size = 'md',
		disabled = false,
		loading = false,
		type = 'button',
		onclick,
		class: className = '',
		children
	}: Props = $props();

	const variants = {
		primary:
			'bg-(--color-primary) text-white hover:bg-(--color-primary-hover) shadow-[0_0_0_1px_rgba(99,102,241,0.4)]',
		secondary:
			'bg-(--color-surface-raised) text-(--color-text-primary) hover:bg-(--color-surface-overlay) border border-(--color-border-strong)',
		ghost: 'bg-transparent text-(--color-text-secondary) hover:bg-(--color-surface-raised) hover:text-(--color-text-primary)',
		danger: 'bg-(--color-danger-muted) text-(--color-danger) hover:bg-(--color-danger)/20 border border-(--color-danger)/30'
	};

	const sizes = {
		sm: 'text-xs px-2.5 py-1.5 gap-1.5',
		md: 'text-sm px-4 py-2 gap-2',
		lg: 'text-base px-5 py-2.5 gap-2'
	};
</script>

<button
	{type}
	{disabled}
	{onclick}
	class={[
		'inline-flex items-center justify-center font-medium rounded-(--radius-md)',
		'transition-all duration-150 ease-[var(--ease-out-strong)]',
		'active:scale-[0.97] disabled:opacity-40 disabled:pointer-events-none',
		'cursor-pointer select-none',
		variants[variant],
		sizes[size],
		className
	].join(' ')}
>
	{#if loading}
		<svg class="animate-spin h-3.5 w-3.5" viewBox="0 0 24 24" fill="none">
			<circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
			<path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
		</svg>
	{/if}
	{@render children()}
</button>

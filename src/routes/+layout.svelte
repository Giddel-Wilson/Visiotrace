<script lang="ts">
	import '../app.css';
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import { goto, invalidateAll } from '$app/navigation';
	import Button from '$lib/components/ui/Button.svelte';

	interface Props {
		data: { user: { id: string; email: string; displayName: string } | null };
		children: Snippet;
	}

	let { data, children }: Props = $props();

	let loggingOut = $state(false);

	async function handleLogout() {
		loggingOut = true;
		await fetch('/api/auth/logout', { method: 'POST' });
		await invalidateAll();
		loggingOut = false;
		goto('/');
	}
</script>

<div class="min-h-screen flex flex-col bg-(--color-bg)">
	<header
		class="sticky top-0 z-50 border-b border-(--color-border) bg-(--color-bg)/85 backdrop-blur-md"
	>
		<div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between">
			<a href="/" class="flex items-center gap-2.5 group">
				<svg width="22" height="22" viewBox="0 0 24 24" fill="none" class="shrink-0">
					<rect x="3" y="3" width="7" height="7" rx="1.5" stroke="var(--color-traditional)" stroke-width="1.8" />
					<rect x="14" y="3" width="7" height="7" rx="1.5" stroke="var(--color-deep)" stroke-width="1.8" />
					<path d="M6.5 14v7M17.5 14v7M3 17.5h7M14 17.5h7" stroke="var(--color-text-secondary)" stroke-width="1.8" stroke-linecap="round" />
				</svg>
				<span class="font-mono font-semibold text-sm tracking-tight text-(--color-text-primary)">
					Visio<span class="text-(--color-primary)">Trace</span>
				</span>
			</a>

			<nav class="hidden sm:flex items-center gap-1">
				<a
					href="/analyze"
					class={`px-3 py-1.5 rounded-(--radius-md) text-sm font-medium transition-colors duration-150 ${page.url.pathname === '/analyze' ? 'text-(--color-text-primary) bg-(--color-surface-raised)' : 'text-(--color-text-secondary) hover:text-(--color-text-primary)'}`}
				>
					Analyze
				</a>
				{#if data.user}
					<a
						href="/history"
						class={`px-3 py-1.5 rounded-(--radius-md) text-sm font-medium transition-colors duration-150 ${page.url.pathname === '/history' ? 'text-(--color-text-primary) bg-(--color-surface-raised)' : 'text-(--color-text-secondary) hover:text-(--color-text-primary)'}`}
					>
						History
					</a>
				{/if}
			</nav>

			<div class="flex items-center gap-2">
				{#if data.user}
					<span class="hidden md:inline text-xs text-(--color-text-muted) font-mono">{data.user.email}</span>
					<Button variant="ghost" size="sm" onclick={handleLogout} disabled={loggingOut}>Sign out</Button>
				{:else}
					<Button variant="ghost" size="sm" onclick={() => goto('/login')}>Sign in</Button>
					<Button variant="primary" size="sm" onclick={() => goto('/signup')}>Get started</Button>
				{/if}
			</div>
		</div>
	</header>

	<main class="flex-1 flex flex-col">
		{@render children()}
	</main>

	<footer class="border-t border-(--color-border) py-6">
		<div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-(--color-text-muted) font-mono">
			<span>VisioTrace — client-side CV, server-side history</span>
			<span>SvelteKit · ONNX Runtime Web · Neon Postgres</span>
		</div>
	</footer>
</div>

<script lang="ts">
	import { goto, invalidateAll } from '$app/navigation';
	import { page } from '$app/state';
	import Button from '$lib/components/ui/Button.svelte';

	let email = $state('');
	let password = $state('');
	let error = $state('');
	let loading = $state(false);

	const nextUrl = $derived(page.url.searchParams.get('next') ?? '/analyze');

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		error = '';
		loading = true;
		try {
			const res = await fetch('/api/auth/login', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ email, password })
			});
			const body = await res.json();
			if (!res.ok) {
				error = body.error ?? 'Something went wrong';
				return;
			}
			await invalidateAll();
			goto(nextUrl);
		} catch {
			error = 'Could not reach the server. Try again.';
		} finally {
			loading = false;
		}
	}
</script>

<svelte:head><title>Sign in — VisioTrace</title></svelte:head>

<div class="flex-1 flex items-center justify-center px-4 py-16">
	<div class="w-full max-w-sm">
		<h1 class="text-2xl font-semibold text-(--color-text-primary) text-center">Welcome back</h1>
		<p class="mt-2 text-sm text-(--color-text-secondary) text-center">Sign in to access your analysis history</p>

		<form onsubmit={handleSubmit} class="mt-8 space-y-4">
			<div>
				<label for="email" class="block text-xs font-mono text-(--color-text-secondary) mb-1.5">Email</label>
				<input
					id="email"
					type="email"
					required
					bind:value={email}
					autocomplete="email"
					class="w-full rounded-(--radius-md) border border-(--color-border-strong) bg-(--color-surface) px-3 py-2 text-sm text-(--color-text-primary) placeholder:text-(--color-text-muted) focus:border-(--color-primary) focus:outline-none transition-colors"
					placeholder="you@example.com"
				/>
			</div>
			<div>
				<label for="password" class="block text-xs font-mono text-(--color-text-secondary) mb-1.5">Password</label>
				<input
					id="password"
					type="password"
					required
					bind:value={password}
					autocomplete="current-password"
					class="w-full rounded-(--radius-md) border border-(--color-border-strong) bg-(--color-surface) px-3 py-2 text-sm text-(--color-text-primary) placeholder:text-(--color-text-muted) focus:border-(--color-primary) focus:outline-none transition-colors"
					placeholder="••••••••"
				/>
			</div>

			{#if error}
				<p class="text-sm text-(--color-danger) bg-(--color-danger-muted) rounded-(--radius-md) px-3 py-2">{error}</p>
			{/if}

			<Button type="submit" size="lg" class="w-full" {loading} disabled={loading}>Sign in</Button>
		</form>

		<p class="mt-6 text-center text-sm text-(--color-text-secondary)">
			Don't have an account? <a href="/signup" class="text-(--color-primary) hover:underline">Create one</a>
		</p>
	</div>
</div>

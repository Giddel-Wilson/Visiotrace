<script lang="ts">
	import { goto, invalidateAll } from '$app/navigation';
	import { page } from '$app/state';
	import Button from '$lib/components/ui/Button.svelte';

	let displayName = $state('');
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
			const res = await fetch('/api/auth/signup', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ email, password, displayName })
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

<svelte:head><title>Create account — VisioTrace</title></svelte:head>

<div class="flex-1 flex items-center justify-center px-4 py-16">
	<div class="w-full max-w-sm">
		<h1 class="text-2xl font-semibold text-(--color-text-primary) text-center">Create your account</h1>
		<p class="mt-2 text-sm text-(--color-text-secondary) text-center">Save and revisit your video analyses</p>

		<form onsubmit={handleSubmit} class="mt-8 space-y-4">
			<div>
				<label for="displayName" class="block text-xs font-mono text-(--color-text-secondary) mb-1.5">Name</label>
				<input
					id="displayName"
					type="text"
					required
					bind:value={displayName}
					autocomplete="name"
					class="w-full rounded-(--radius-md) border border-(--color-border-strong) bg-(--color-surface) px-3 py-2 text-sm text-(--color-text-primary) placeholder:text-(--color-text-muted) focus:border-(--color-primary) focus:outline-none transition-colors"
					placeholder="Giddel Wilson"
				/>
			</div>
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
					minlength="8"
					bind:value={password}
					autocomplete="new-password"
					class="w-full rounded-(--radius-md) border border-(--color-border-strong) bg-(--color-surface) px-3 py-2 text-sm text-(--color-text-primary) placeholder:text-(--color-text-muted) focus:border-(--color-primary) focus:outline-none transition-colors"
					placeholder="At least 8 characters"
				/>
			</div>

			{#if error}
				<p class="text-sm text-(--color-danger) bg-(--color-danger-muted) rounded-(--radius-md) px-3 py-2">{error}</p>
			{/if}

			<Button type="submit" size="lg" class="w-full" {loading} disabled={loading}>Create account</Button>
		</form>

		<p class="mt-6 text-center text-sm text-(--color-text-secondary)">
			Already have an account? <a href="/login" class="text-(--color-primary) hover:underline">Sign in</a>
		</p>
	</div>
</div>

import { json, error } from '@sveltejs/kit';
import { nanoid } from 'nanoid';
import { and, eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import { analysisRuns } from '$lib/server/db/schema';

export const GET: RequestHandler = async ({ params, locals }) => {
	if (!locals.user) throw error(401, 'Sign in to view this analysis');

	const [run] = await db
		.select()
		.from(analysisRuns)
		.where(and(eq(analysisRuns.id, params.id), eq(analysisRuns.userId, locals.user.id)));

	if (!run) throw error(404, 'Analysis not found');

	return json({ run });
};

export const DELETE: RequestHandler = async ({ params, locals }) => {
	if (!locals.user) throw error(401, 'Sign in required');

	const result = await db
		.delete(analysisRuns)
		.where(and(eq(analysisRuns.id, params.id), eq(analysisRuns.userId, locals.user.id)))
		.returning({ id: analysisRuns.id });

	if (result.length === 0) throw error(404, 'Analysis not found');

	return json({ success: true });
};

/** Generates (or returns existing) share token, making this run publicly viewable. */
export const PATCH: RequestHandler = async ({ params, locals, request }) => {
	if (!locals.user) throw error(401, 'Sign in required');

	const body = await request.json().catch(() => ({}));

	const [existing] = await db
		.select({ shareToken: analysisRuns.shareToken })
		.from(analysisRuns)
		.where(and(eq(analysisRuns.id, params.id), eq(analysisRuns.userId, locals.user.id)));

	if (!existing) throw error(404, 'Analysis not found');

	if (body.isPublic === false) {
		await db
			.update(analysisRuns)
			.set({ isPublic: false })
			.where(and(eq(analysisRuns.id, params.id), eq(analysisRuns.userId, locals.user.id)));
		return json({ shareToken: null });
	}

	const shareToken = existing.shareToken ?? nanoid(12);

	await db
		.update(analysisRuns)
		.set({ isPublic: true, shareToken })
		.where(and(eq(analysisRuns.id, params.id), eq(analysisRuns.userId, locals.user.id)));

	return json({ shareToken });
};

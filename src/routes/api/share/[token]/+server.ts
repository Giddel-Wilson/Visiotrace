import { json, error } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import { analysisRuns } from '$lib/server/db/schema';

export const GET: RequestHandler = async ({ params }) => {
	const [run] = await db
		.select()
		.from(analysisRuns)
		.where(and(eq(analysisRuns.shareToken, params.token), eq(analysisRuns.isPublic, true)));

	if (!run) throw error(404, 'This shared analysis was not found, or sharing has been turned off');

	return json({ run });
};

import { error, redirect } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { db } from '$lib/server/db';
import { analysisRuns } from '$lib/server/db/schema';

export const load: PageServerLoad = async ({ params, locals }) => {
	if (!locals.user) throw redirect(302, '/login');

	const [run] = await db
		.select()
		.from(analysisRuns)
		.where(and(eq(analysisRuns.id, params.id), eq(analysisRuns.userId, locals.user.id)));

	if (!run) throw error(404, 'Analysis not found');

	return { run };
};

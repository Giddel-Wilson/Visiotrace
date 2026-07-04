import { json } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import { users } from '$lib/server/db/schema';
import { verifyPassword } from '$lib/server/auth/password';
import { createSession, generateSessionToken, setSessionTokenCookie } from '$lib/server/auth/session';

export const POST: RequestHandler = async (event) => {
	const body = await event.request.json().catch(() => null);
	const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
	const password = typeof body?.password === 'string' ? body.password : '';

	if (!email || !password) {
		return json({ error: 'Email and password are required' }, { status: 400 });
	}

	const [user] = await db.select().from(users).where(eq(users.email, email));

	// Generic error message regardless of whether the email exists, to avoid
	// leaking which emails are registered.
	if (!user) {
		return json({ error: 'Incorrect email or password' }, { status: 401 });
	}

	const validPassword = await verifyPassword(password, user.passwordHash);
	if (!validPassword) {
		return json({ error: 'Incorrect email or password' }, { status: 401 });
	}

	const token = generateSessionToken();
	const session = await createSession(token, user.id);
	setSessionTokenCookie(event, token, session.expiresAt);

	return json({ user: { id: user.id, email: user.email, displayName: user.displayName } });
};

import { json } from '@sveltejs/kit';
import { nanoid } from 'nanoid';
import { eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import { users } from '$lib/server/db/schema';
import { hashPassword, validateEmail, validatePassword } from '$lib/server/auth/password';
import { createSession, generateSessionToken, setSessionTokenCookie } from '$lib/server/auth/session';

export const POST: RequestHandler = async (event) => {
	const body = await event.request.json().catch(() => null);
	const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
	const password = typeof body?.password === 'string' ? body.password : '';
	const displayName = typeof body?.displayName === 'string' ? body.displayName.trim() : '';

	const emailError = validateEmail(email);
	if (emailError) return json({ error: emailError.message }, { status: 400 });

	const passwordError = validatePassword(password);
	if (passwordError) return json({ error: passwordError.message }, { status: 400 });

	if (displayName.length === 0 || displayName.length > 100) {
		return json({ error: 'Display name must be between 1 and 100 characters' }, { status: 400 });
	}

	const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
	if (existing.length > 0) {
		return json({ error: 'An account with this email already exists' }, { status: 409 });
	}

	const passwordHash = await hashPassword(password);
	const userId = nanoid();

	await db.insert(users).values({ id: userId, email, passwordHash, displayName });

	const token = generateSessionToken();
	const session = await createSession(token, userId);
	setSessionTokenCookie(event, token, session.expiresAt);

	return json({ user: { id: userId, email, displayName } }, { status: 201 });
};

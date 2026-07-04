import { scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { encodeHexLowerCase } from '@oslojs/encoding';

const scryptAsync = promisify(scrypt);

/**
 * Hashes a password with scrypt + a random salt. Format: "salt:hash" (both hex).
 * scrypt is used over bcrypt because it's built into Node's crypto module —
 * no native bindings, which matters for Vercel's serverless bundle size/cold starts.
 */
export async function hashPassword(password: string): Promise<string> {
	const salt = encodeHexLowerCase(crypto.getRandomValues(new Uint8Array(16)));
	const derivedKey = (await scryptAsync(password.normalize('NFKC'), salt, 64)) as Buffer;
	return `${salt}:${derivedKey.toString('hex')}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
	const [salt, hash] = storedHash.split(':');
	if (!salt || !hash) return false;
	const derivedKey = (await scryptAsync(password.normalize('NFKC'), salt, 64)) as Buffer;
	const hashBuffer = Buffer.from(hash, 'hex');
	if (derivedKey.length !== hashBuffer.length) return false;
	return timingSafeEqual(derivedKey, hashBuffer);
}

export interface PasswordValidationError {
	message: string;
}

export function validatePassword(password: string): PasswordValidationError | null {
	if (password.length < 8) return { message: 'Password must be at least 8 characters' };
	if (password.length > 255) return { message: 'Password is too long' };
	return null;
}

export function validateEmail(email: string): PasswordValidationError | null {
	const trimmed = email.trim();
	if (trimmed.length === 0) return { message: 'Email is required' };
	if (trimmed.length > 255) return { message: 'Email is too long' };
	// Simple, deliberately permissive check — full RFC 5322 validation isn't
	// worth the complexity here; the only real verification is "can they log in".
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return { message: 'Enter a valid email address' };
	return null;
}

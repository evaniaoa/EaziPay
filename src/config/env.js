import dotenv from 'dotenv';

dotenv.config();

const normalizeSecretValue = (value) => {
	const raw = String(value || '').trim();
	if (!raw) return '';

	// Ignore template placeholders so misconfigured envs fail fast and clearly.
	const looksLikePlaceholder = /replace-with|your[_-]|change-in-production|example|<|>|dummy|sample|test_key/i.test(raw);
	return looksLikePlaceholder ? '' : raw;
};

export const PORT = Number(process.env.PORT || 3003);
export const JWT_SECRET = process.env.JWT_SECRET || 'change-me-in-production';
export const PAYSTACK_SECRET_KEY = normalizeSecretValue(process.env.PAYSTACK_SECRET_KEY);
export const PAYSTACK_PUBLIC_KEY = normalizeSecretValue(process.env.PAYSTACK_PUBLIC_KEY);

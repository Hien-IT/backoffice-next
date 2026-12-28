// Ported from DR: api/src/utils/get-accountability-for-token.test.ts
import jwt from 'jsonwebtoken';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import getDatabase from '../database/index.js';
import { fetchRolesTree } from '../permissions/lib/fetch-roles-tree.js';
import { fetchGlobalAccess } from '../permissions/modules/fetch-global-access/fetch-global-access.js';
import { findTokenUser } from '../auth/tokens/tokens.js';
import { getAccountabilityForToken } from './get-accountability-for-token.js';

vi.mock('@backoffice/env', () => {
	return {
		useEnv: vi.fn().mockReturnValue({ SECRET: 'super-secure-secret', EXTENSIONS_PATH: './extensions' }),
	};
});

vi.mock('../permissions/modules/fetch-global-access/fetch-global-access.js');
vi.mock('../permissions/lib/fetch-roles-tree.js');
// Backoffice (spec 037, D-221.1): the named token lookup (tested in auth/tokens/tokens.test.ts).
vi.mock('../auth/tokens/tokens.js', () => ({ findTokenUser: vi.fn() }));

vi.mock('../database/index', () => {
	const self: Record<string, any> = {
		select: vi.fn(() => self),
		from: vi.fn(() => self),
		leftJoin: vi.fn(() => self),
		where: vi.fn(() => self),
		first: vi.fn(),
	};

	return { default: vi.fn(() => self) };
});

beforeEach(() => {
	vi.clearAllMocks();
});

describe('getAccountabilityForToken', async () => {
	// Backoffice (D-257)
	test.each([[['a', 'b']], [{ a: 'b' }], [7]])('a token that is no string (%o): 401, no query', async (token: any) => {
		await expect(getAccountabilityForToken(token)).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
		expect(getDatabase().select).not.toHaveBeenCalled();
	});

	test('minimal token payload', async () => {
		const db = getDatabase();

		vi.mocked(fetchRolesTree).mockResolvedValue([]);
		vi.mocked(fetchGlobalAccess).mockResolvedValue({ app: false, admin: false });

		const token = jwt.sign({ role: '123-456-789', app_access: false, admin_access: false }, 'super-secure-secret', {
			issuer: 'directus',
		});

		const expectedAccountability = { admin: false, app: false, role: '123-456-789', roles: [], ip: null, user: null };

		const result = await getAccountabilityForToken(token);
		expect(result).toStrictEqual(expectedAccountability);
		expect(fetchRolesTree).toHaveBeenCalledWith('123-456-789', { knex: db });
		expect(fetchGlobalAccess).toHaveBeenCalledWith(expectedAccountability, { knex: db });
	});

	test('full token payload', async () => {
		const token = jwt.sign(
			{
				share: 'share-id',
				id: 'user-id',
				role: 'role-id',
				admin_access: 1,
				app_access: 1,
			},
			'super-secure-secret',
			{ issuer: 'directus' },
		);

		vi.mocked(fetchRolesTree).mockResolvedValue([]);
		vi.mocked(fetchGlobalAccess).mockResolvedValue({ app: true, admin: true });

		const result = await getAccountabilityForToken(token);

		expect(result).toStrictEqual({
			admin: true,
			app: true,
			user: 'user-id',
			role: 'role-id',
			roles: [],
			ip: null,
			share: 'share-id',
		});
	});

	test('throws token expired error', async () => {
		const token = jwt.sign({ role: '123-456-789' }, 'super-secure-secret', { issuer: 'directus', expiresIn: -1 });
		await expect(() => getAccountabilityForToken(token)).rejects.toThrow('Token expired.');
	});

	test('throws token invalid error', async () => {
		const token = jwt.sign({ role: '123-456-789' }, 'bad-secret', { issuer: 'directus' });
		await expect(() => getAccountabilityForToken(token)).rejects.toThrow('Invalid token.');
	});

	test('find user in database', async () => {
		const db = getDatabase();

		vi.spyOn(db, 'first').mockReturnValue({
			id: 'user-id',
			role: 'role-id',
		} as any);

		vi.mocked(fetchRolesTree).mockResolvedValue([]);
		vi.mocked(fetchGlobalAccess).mockResolvedValue({ app: true, admin: false });

		const token = jwt.sign({ role: '123-456-789' }, 'bad-secret');

		const expectedAccountability = {
			user: 'user-id',
			role: 'role-id',
			roles: [],
			admin: false,
			app: true,
			ip: null,
		};

		const result = await getAccountabilityForToken(token);

		expect(result).toStrictEqual(expectedAccountability);

		expect(fetchRolesTree).toHaveBeenCalledWith('role-id', { knex: db });
		expect(fetchGlobalAccess).toHaveBeenCalledWith(expectedAccountability, { knex: db });
	});

	test('no user found', async () => {
		const db = getDatabase();
		vi.spyOn(db, 'first').mockReturnValue(false as any);
		const token = jwt.sign({ role: '123-456-789' }, 'bad-secret');
		await expect(() => getAccountabilityForToken(token)).rejects.toThrow('Invalid user credentials.');
	});

	// Backoffice (spec 037, D-221.1, T010): named tokens come after the DR paths, which stay as they were.
	describe('named API tokens', () => {
		test('a JWT never reaches the named token lookup', async () => {
			vi.mocked(fetchRolesTree).mockResolvedValue([]);
			vi.mocked(fetchGlobalAccess).mockResolvedValue({ app: false, admin: false });
			const token = jwt.sign({ role: 'role-id', app_access: false, admin_access: false }, 'super-secure-secret', {
				issuer: 'directus',
			});

			await getAccountabilityForToken(token);

			expect(findTokenUser).not.toHaveBeenCalled();
		});

		test('a static token found in directus_users never reaches the named token lookup', async () => {
			const db = getDatabase();
			vi.spyOn(db, 'first').mockReturnValue({ id: 'user-id', role: 'role-id' } as any);
			vi.mocked(fetchRolesTree).mockResolvedValue([]);
			vi.mocked(fetchGlobalAccess).mockResolvedValue({ app: true, admin: false });

			await getAccountabilityForToken('static-token');

			expect(db.first).toHaveBeenCalledTimes(1);
			expect(findTokenUser).not.toHaveBeenCalled();
		});

		test('a named token: the same accountability as the static token of its user', async () => {
			const db = getDatabase();
			vi.spyOn(db, 'first').mockReturnValue(undefined as any);
			vi.mocked(findTokenUser).mockResolvedValue({ id: 'user-id', role: 'role-id' });
			vi.mocked(fetchRolesTree).mockResolvedValue(['role-id']);
			vi.mocked(fetchGlobalAccess).mockResolvedValue({ app: true, admin: true });

			const result = await getAccountabilityForToken('bo_named');

			expect(findTokenUser).toHaveBeenCalledWith(db, 'bo_named');
			expect(result).toStrictEqual({
				user: 'user-id',
				role: 'role-id',
				roles: ['role-id'],
				admin: true,
				app: true,
				ip: null,
			});
			expect(fetchRolesTree).toHaveBeenCalledWith('role-id', { knex: db });
		});

		test('neither a static nor a named token: invalid credentials', async () => {
			const db = getDatabase();
			vi.spyOn(db, 'first').mockReturnValue(undefined as any);
			vi.mocked(findTokenUser).mockResolvedValue(undefined);

			await expect(() => getAccountabilityForToken('bo_unknown')).rejects.toThrow('Invalid user credentials.');
		});
	});
});

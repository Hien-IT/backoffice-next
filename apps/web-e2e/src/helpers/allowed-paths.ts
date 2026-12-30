// The closed list of API calls of the web app (FR-002), copied from specs/012-backoffice-web-shell/contracts/api-calls.md
// (32 routes), specs/013-interfaces-displays/contracts/api-calls.md (#33-#49) and
// specs/014-content-module/contracts/api-calls.md (#50-#96) and specs/015-files-users-modules/contracts/api-calls.md
// (rows 97 to 136) and specs/016-settings-module/contracts/api-calls.md (rows 137 to 177), 017 (rows 178 to 184) and 018
// (rows 185 to 203). Matched on method and path (query ignored, path relative to
// apiUrl). Keep them in step with KNOWN_REQUESTS of apps/web/src/test-utils/fetch.ts.
export interface AllowedCall {
	/** Row number in contracts/api-calls.md. */
	id: number;
	method: 'GET' | 'POST' | 'PATCH' | 'DELETE' | 'SEARCH' | 'HEAD';
	path: RegExp;
}

const ID = '[^/]+';

export const ALLOWED_CALLS: AllowedCall[] = [
	{ id: 1, method: 'GET', path: /^\/server\/info$/ },
	{ id: 2, method: 'GET', path: /^\/auth$/ },
	{ id: 3, method: 'POST', path: /^\/auth\/login$/ },
	{ id: 4, method: 'POST', path: new RegExp(`^/auth/login/${ID}$`) },
	// SSO navigation; the identity provider then sends the browser to the callback of the same provider.
	{ id: 5, method: 'GET', path: new RegExp(`^/auth/login/${ID}(/callback)?$`) },
	{ id: 6, method: 'POST', path: /^\/auth\/refresh$/ },
	{ id: 7, method: 'POST', path: /^\/auth\/logout$/ },
	{ id: 8, method: 'POST', path: /^\/auth\/password\/request$/ },
	{ id: 9, method: 'POST', path: /^\/auth\/password\/reset$/ },
	{ id: 10, method: 'POST', path: /^\/users\/invite\/accept$/ },
	{ id: 11, method: 'POST', path: /^\/server\/setup$/ },
	// 12 (`fields=*,role.id`) and 13 (`fields=id`) differ by query only.
	{ id: 12, method: 'GET', path: /^\/users\/me$/ },
	{ id: 14, method: 'PATCH', path: /^\/users\/me$/ },
	{ id: 15, method: 'POST', path: /^\/users\/me\/tfa\/generate$/ },
	{ id: 16, method: 'POST', path: /^\/users\/me\/tfa\/enable$/ },
	{ id: 17, method: 'GET', path: /^\/policies\/me\/globals$/ },
	{ id: 18, method: 'GET', path: /^\/roles\/me$/ },
	{ id: 19, method: 'GET', path: /^\/permissions\/me$/ },
	{ id: 20, method: 'GET', path: /^\/settings$/ },
	{ id: 21, method: 'GET', path: /^\/collections$/ },
	{ id: 22, method: 'GET', path: /^\/fields$/ },
	{ id: 23, method: 'GET', path: /^\/relations$/ },
	{ id: 24, method: 'GET', path: /^\/presets$/ },
	{ id: 25, method: 'GET', path: /^\/translations$/ },
	{ id: 26, method: 'GET', path: /^\/notifications$/ },
	{ id: 27, method: 'GET', path: new RegExp(`^/assets/${ID}$`) },
	// 28 and 29 (/shares/info, /shares/auth) left with the /shared/:id page (spec 025, D-189.4).
	{ id: 30, method: 'POST', path: /^\/files$/ },
	{ id: 31, method: 'POST', path: /^\/utils\/resolve-redirect$/ },
	{ id: 32, method: 'PATCH', path: /^\/users\/me\/track\/page$/ },
	// Feature 013: the flows store hydrates for users who can read directus_flows, see
	// specs/013-interfaces-displays/contracts/api-calls.md #33.
	{ id: 33, method: 'GET', path: /^\/flows$/ },
	// 013 lists and items through useItems / useRelation* on getEndpoint(collection), the 014 layouts (#50, #51, #63 export)
	// and the item page (#52) on the same routes.
	{ id: 34, method: 'GET', path: new RegExp(`^/items/${ID}$`) },
	{ id: 40, method: 'GET', path: /^\/(files|users|folders)$/ },
	{ id: 38, method: 'GET', path: new RegExp(`^/items/${ID}/${ID}$`) },
	{ id: 49, method: 'GET', path: new RegExp(`^/(users|files)/${ID}$`) },
	{ id: 47, method: 'POST', path: /^\/files\/import$/ },
	{ id: 48, method: 'POST', path: new RegExp(`^/flows/trigger/${ID}$`) },
	// Feature 014.
	{ id: 53, method: 'GET', path: new RegExp(`^/permissions/me/${ID}(/${ID})?$`) },
	{ id: 55, method: 'GET', path: /^\/(revisions|versions|comments|shares)$/ },
	// 56 (revision, version) and the share row read before editing it (DrawerItem on directus_shares).
	{ id: 56, method: 'GET', path: new RegExp(`^/(revisions|versions|shares)/${ID}$`) },
	{ id: 58, method: 'GET', path: new RegExp(`^/versions/${ID}/compare$`) },
	{ id: 70, method: 'POST', path: new RegExp(`^/(items/${ID}|presets|versions|comments|shares)$`) },
	{
		id: 71,
		method: 'PATCH',
		path: new RegExp(`^/(items/${ID}(/${ID})?|presets/${ID}|versions/${ID}|comments/${ID}|shares/${ID})$`),
	},
	{
		id: 73,
		method: 'DELETE',
		path: new RegExp(`^/(items/${ID}(/${ID})?|presets|versions/${ID}|comments/${ID}|shares/${ID})$`),
	},
	{ id: 75, method: 'POST', path: new RegExp(`^/utils/(sort|export|import)/${ID}$`) },
	{ id: 82, method: 'POST', path: new RegExp(`^/versions/${ID}/(save|promote)$`) },
	{ id: 90, method: 'POST', path: /^\/shares\/invite$/ },
	{ id: 93, method: 'POST', path: /^\/graphql(\/system)?$/ },
	{ id: 94, method: 'SEARCH', path: new RegExp(`^/items/${ID}$`) },
	// Feature 015 (Files and Users modules).
	{ id: 97, method: 'GET', path: /^\/folders$/ },
	{ id: 98, method: 'GET', path: new RegExp(`^/folders/${ID}$`) },
	{ id: 103, method: 'GET', path: /^\/roles$/ },
	{ id: 135, method: 'GET', path: new RegExp(`^/roles/${ID}$`) },
	{ id: 136, method: 'GET', path: /^\/access$/ },
	// The popup of a policy in the Policies field of a role or a user reads its junction row (DrawerItem).
	{ id: 136, method: 'GET', path: new RegExp(`^/access/${ID}$`) },
	{ id: 105, method: 'GET', path: /^\/utils\/random\/string$/ },
	{ id: 110, method: 'POST', path: /^\/(folders|users|users\/invite)$/ },
	{ id: 111, method: 'PATCH', path: new RegExp(`^/(folders|files|users)(/${ID})?$`) },
	// Not /users/me: the app deletes the current user by its id (Directus users/routes/item.vue).
	{ id: 113, method: 'DELETE', path: new RegExp(`^/(folders|files|users)(/(?!me$)${ID})?$`) },
	{ id: 120, method: 'POST', path: /^\/files\/tus$/ },
	{ id: 120, method: 'PATCH', path: new RegExp(`^/files/tus/${ID}$`) },
	{ id: 120, method: 'HEAD', path: new RegExp(`^/files/tus/${ID}$`) },
	{ id: 120, method: 'DELETE', path: new RegExp(`^/files/tus/${ID}$`) },
	{ id: 121, method: 'POST', path: new RegExp(`^/assets/(files|folder/${ID})$`) },
	{ id: 130, method: 'POST', path: new RegExp(`^/users/(me|${ID})/tfa/disable$`) },
	// Feature 016 (Settings module): data model rows, roles and policies (wave 3), then settings, presets and
	// translations (wave 4).
	{ id: 138, method: 'GET', path: new RegExp(`^/collections/${ID}$`) },
	{ id: 140, method: 'GET', path: new RegExp(`^/fields/${ID}/${ID}$`) },
	{ id: 142, method: 'GET', path: /^\/schema\/snapshot$/ },
	{ id: 157, method: 'POST', path: /^\/collections$/ },
	{ id: 158, method: 'PATCH', path: new RegExp(`^/collections(/${ID})?$`) },
	{ id: 160, method: 'DELETE', path: new RegExp(`^/collections/${ID}$`) },
	{ id: 161, method: 'POST', path: new RegExp(`^/fields/${ID}$`) },
	{ id: 162, method: 'PATCH', path: new RegExp(`^/fields/${ID}(/${ID})?$`) },
	{ id: 164, method: 'DELETE', path: new RegExp(`^/fields/${ID}/${ID}$`) },
	{ id: 165, method: 'POST', path: /^\/relations$/ },
	{ id: 166, method: 'PATCH', path: new RegExp(`^/relations/${ID}/${ID}$`) },
	{ id: 167, method: 'POST', path: new RegExp(`^/items/${ID}$`) },
	{ id: 168, method: 'POST', path: /^\/utils\/translations\/generate$/ },
	{ id: 145, method: 'GET', path: /^\/policies$/ },
	{ id: 146, method: 'GET', path: new RegExp(`^/policies/${ID}$`) },
	{ id: 147, method: 'GET', path: /^\/permissions$/ },
	{ id: 148, method: 'GET', path: new RegExp(`^/permissions/${ID}$`) },
	{ id: 169, method: 'POST', path: /^\/roles$/ },
	{ id: 169, method: 'PATCH', path: new RegExp(`^/roles/${ID}$`) },
	{ id: 169, method: 'DELETE', path: new RegExp(`^/roles/${ID}$`) },
	{ id: 170, method: 'POST', path: /^\/policies$/ },
	{ id: 170, method: 'PATCH', path: new RegExp(`^/policies/${ID}$`) },
	{ id: 170, method: 'DELETE', path: new RegExp(`^/policies/${ID}$`) },
	{ id: 171, method: 'POST', path: /^\/permissions$/ },
	{ id: 172, method: 'POST', path: /^\/access$/ },
	{ id: 172, method: 'PATCH', path: /^\/access$/ },
	{ id: 172, method: 'DELETE', path: /^\/access$/ },
	{ id: 152, method: 'GET', path: new RegExp(`^/presets/${ID}$`) },
	{ id: 154, method: 'GET', path: new RegExp(`^/translations/${ID}$`) },
	{ id: 173, method: 'PATCH', path: /^\/settings$/ },
	{ id: 174, method: 'POST', path: /^\/settings\/owner$/ },
	{ id: 175, method: 'PATCH', path: /^\/presets$/ },
	{ id: 176, method: 'POST', path: /^\/translations$/ },
	{ id: 176, method: 'PATCH', path: new RegExp(`^/translations(/${ID})?$`) },
	{ id: 176, method: 'DELETE', path: new RegExp(`^/translations(/${ID})?$`) },
	// Feature 017 (specs/017-flows-editor/contracts/api-calls.md rows 178 to 184; GET /revisions is #55).
	{ id: 178, method: 'POST', path: /^\/flows$/ },
	// D-231: Set Flows to Active/Inactive sends one PATCH /flows with keys.
	{ id: 179, method: 'PATCH', path: new RegExp(`^/flows(/${ID})?$`) },
	{ id: 180, method: 'DELETE', path: new RegExp(`^/flows/${ID}$`) },
	{ id: 181, method: 'PATCH', path: /^\/operations$/ },
	{ id: 182, method: 'POST', path: /^\/operations$/ },
	// Feature 018 (specs/018-insights-activity-notifications/contracts/api-calls.md rows 185 to 203; GraphQL is #93,
	// GET /items/<c> #50, GET /notifications #26).
	{ id: 185, method: 'GET', path: /^\/dashboards$/ },
	{ id: 186, method: 'GET', path: /^\/panels$/ },
	{ id: 187, method: 'POST', path: /^\/dashboards$/ },
	{ id: 188, method: 'PATCH', path: new RegExp(`^/dashboards/${ID}$`) },
	{ id: 189, method: 'DELETE', path: new RegExp(`^/dashboards/${ID}$`) },
	{ id: 190, method: 'DELETE', path: /^\/dashboards$/ },
	{ id: 192, method: 'POST', path: /^\/utils\/import\/directus_dashboards$/ },
	{ id: 193, method: 'POST', path: /^\/panels$/ },
	{ id: 194, method: 'PATCH', path: /^\/panels$/ },
	{ id: 195, method: 'DELETE', path: /^\/panels$/ },
	{ id: 199, method: 'GET', path: /^\/activity$/ },
	{ id: 200, method: 'GET', path: new RegExp(`^/activity/${ID}$`) },
	{ id: 202, method: 'PATCH', path: /^\/notifications$/ },
	{ id: 203, method: 'DELETE', path: /^\/notifications$/ },
	// Spec 020 (specs/020-extensions/contracts/web.md §7, rows 204 to 213).
	{ id: 204, method: 'GET', path: /^\/extensions$/ },
	{ id: 205, method: 'PATCH', path: new RegExp(`^/extensions/${ID}$`) },
	{ id: 206, method: 'DELETE', path: new RegExp(`^/extensions/${ID}$`) },
	{ id: 207, method: 'DELETE', path: new RegExp(`^/extensions/registry/uninstall/${ID}$`) },
	{ id: 208, method: 'POST', path: /^\/extensions\/registry\/reinstall$/ },
	{ id: 209, method: 'POST', path: /^\/extensions\/registry\/install$/ },
	{ id: 210, method: 'GET', path: /^\/extensions\/registry$/ },
	{ id: 211, method: 'GET', path: new RegExp(`^/extensions/registry/extension/${ID}$`) },
	{ id: 212, method: 'GET', path: new RegExp(`^/extensions/registry/account/${ID}$`) },
	{ id: 213, method: 'GET', path: /^\/extensions\/sources\/[^/]+\.js$/ },
	// Not an app call: the useApi request of the fixture interface parity-interface-color (extensions-app.spec.ts).
	{ id: 214, method: 'GET', path: /^\/server\/ping$/ },
	// Spec 025 (specs/025-policy-import-export/contracts/api.md, D-189.3): the import and export rows of a policy.
	{ id: 215, method: 'GET', path: /^\/backoffice\/permissions$/ },
	{ id: 216, method: 'POST', path: /^\/backoffice\/permissions$/ },
	{ id: 217, method: 'PATCH', path: /^\/backoffice\/permissions$/ },
	{ id: 218, method: 'DELETE', path: /^\/backoffice\/permissions$/ },
	// Spec 029 (specs/029-passkey-login/contracts/web.md, D-207): the passkey probe, login and the Passkeys card.
	{ id: 219, method: 'GET', path: /^\/backoffice\/auth\/passkey$/ },
	{ id: 220, method: 'POST', path: /^\/backoffice\/auth\/passkey\/login\/options$/ },
	{ id: 221, method: 'POST', path: /^\/backoffice\/auth\/passkey\/login$/ },
	{ id: 222, method: 'GET', path: /^\/backoffice\/users\/me\/passkeys$/ },
	{ id: 223, method: 'POST', path: /^\/backoffice\/users\/me\/passkeys$/ },
	{ id: 224, method: 'POST', path: /^\/backoffice\/users\/me\/passkeys\/options$/ },
	{ id: 225, method: 'PATCH', path: new RegExp(`^/backoffice/users/me/passkeys/${ID}$`) },
	{ id: 226, method: 'DELETE', path: new RegExp(`^/backoffice/users/me/passkeys/${ID}$`) },
	{ id: 227, method: 'GET', path: new RegExp(`^/backoffice/users/${ID}/passkeys$`) },
	{ id: 228, method: 'DELETE', path: new RegExp(`^/backoffice/users/${ID}/passkeys/${ID}$`) },
	// Spec 030 (specs/030-collection-indexes/contracts/web.md, D-210): the Indexes card of the collection page.
	{ id: 229, method: 'GET', path: new RegExp(`^/backoffice/collections/${ID}/indexes$`) },
	{ id: 230, method: 'POST', path: new RegExp(`^/backoffice/collections/${ID}/indexes$`) },
	{ id: 231, method: 'DELETE', path: new RegExp(`^/backoffice/collections/${ID}/indexes/${ID}$`) },
	// Spec 031 (specs/031-extension-upload/contracts/web.md, D-212): the Upload extension button and dialog.
	{ id: 232, method: 'GET', path: /^\/backoffice\/extensions\/upload$/ },
	{ id: 233, method: 'POST', path: /^\/backoffice\/extensions\/upload$/ },
	// Spec 032 (specs/032-environment-sync/contracts/web.md, D-214): the probe of the Settings entry, the comparison and
	// the apply of Environment Sync.
	{ id: 234, method: 'GET', path: /^\/backoffice\/sync$/ },
	{ id: 235, method: 'POST', path: /^\/backoffice\/sync\/diff$/ },
	{ id: 236, method: 'POST', path: /^\/backoffice\/sync\/apply$/ },
	// D-214.2: the export page saves the config state of this environment as a file.
	{ id: 245, method: 'GET', path: /^\/backoffice\/sync\/state$/ },
	// Spec 034 (specs/034-temporary-password/contracts/web.md, D-217): the temporary password flag (every app load) and
	// the change of the password on /change-password.
	{ id: 237, method: 'GET', path: /^\/backoffice\/users\/me\/password$/ },
	{ id: 238, method: 'POST', path: /^\/backoffice\/users\/me\/password$/ },
	// Spec 035 (specs/035-password-policies/contracts/web.md, D-218): the Password Policies pages (the list is also the
	// probe of the Settings entry and of the two selects) and the rules of the checklist under a password input.
	{ id: 239, method: 'GET', path: /^\/backoffice\/password-policies$/ },
	{ id: 240, method: 'POST', path: /^\/backoffice\/password-policies$/ },
	{ id: 241, method: 'GET', path: new RegExp(`^/backoffice/password-policies/${ID}$`) },
	{ id: 242, method: 'PATCH', path: new RegExp(`^/backoffice/password-policies/${ID}$`) },
	{ id: 243, method: 'DELETE', path: new RegExp(`^/backoffice/password-policies/${ID}$`) },
	{ id: 244, method: 'GET', path: new RegExp(`^/backoffice/users/${ID}/password-rules$`) },
	// Spec 036 (contracts/web.md, D-220): the Sessions card of the user page (the first GET is also its probe).
	{ id: 246, method: 'GET', path: /^\/backoffice\/users\/me\/sessions$/ },
	{ id: 247, method: 'DELETE', path: /^\/backoffice\/users\/me\/sessions$/ },
	{ id: 248, method: 'DELETE', path: new RegExp(`^/backoffice/users/me/sessions/${ID}$`) },
	{ id: 249, method: 'GET', path: new RegExp(`^/backoffice/users/${ID}/sessions$`) },
	{ id: 250, method: 'DELETE', path: new RegExp(`^/backoffice/users/${ID}/sessions$`) },
	{ id: 251, method: 'DELETE', path: new RegExp(`^/backoffice/users/${ID}/sessions/${ID}$`) },
	// Spec 037 (contracts/web.md, D-221): the API Tokens card of the user page (the first GET is also its probe).
	{ id: 252, method: 'GET', path: /^\/backoffice\/users\/me\/tokens$/ },
	{ id: 253, method: 'POST', path: /^\/backoffice\/users\/me\/tokens$/ },
	{ id: 254, method: 'PATCH', path: new RegExp(`^/backoffice/users/me/tokens/${ID}$`) },
	{ id: 255, method: 'DELETE', path: new RegExp(`^/backoffice/users/me/tokens/${ID}$`) },
	{ id: 256, method: 'GET', path: new RegExp(`^/backoffice/users/${ID}/tokens$`) },
	{ id: 257, method: 'POST', path: new RegExp(`^/backoffice/users/${ID}/tokens$`) },
	{ id: 258, method: 'DELETE', path: new RegExp(`^/backoffice/users/${ID}/tokens/${ID}$`) },
	// Spec 038 (contracts/web.md, D-222.2): the Unlock button of the lockout notice on the user page.
	{ id: 259, method: 'POST', path: new RegExp(`^/backoffice/users/${ID}/unlock$`) },
	// Spec 040 (contracts/web.md, D-224): the System Status page (never a probe).
	{ id: 260, method: 'GET', path: /^\/backoffice\/status$/ },
	// Spec 042 (contracts/web.md, D-237): the Custom APIs pages (the list is also the probe of the Settings entry) and the
	// test run.
	{ id: 261, method: 'GET', path: /^\/backoffice\/custom-apis$/ },
	{ id: 262, method: 'POST', path: /^\/backoffice\/custom-apis$/ },
	{ id: 263, method: 'POST', path: /^\/backoffice\/custom-apis\/test$/ },
	{ id: 264, method: 'GET', path: new RegExp(`^/backoffice/custom-apis/${ID}$`) },
	{ id: 265, method: 'PATCH', path: new RegExp(`^/backoffice/custom-apis/${ID}$`) },
	{ id: 266, method: 'DELETE', path: new RegExp(`^/backoffice/custom-apis/${ID}$`) },
	// Spec 045 (contracts/duplicate.md, D-251): the flow read again when it is duplicated, with all its operations.
	{ id: 267, method: 'GET', path: new RegExp(`^/flows/${ID}$`) },
];

export function isAllowedCall(method: string, path: string): boolean {
	return ALLOWED_CALLS.some((call) => call.method === method && call.path.test(path));
}

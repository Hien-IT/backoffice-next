The **User Directory** module lists users by status and by role. Here an admin invites new people, edits their details,
changes their role or suspends accounts; everyone can edit their own page.

## Opening the module

1. Click the **User Directory** tile in the module block.
2. Choose a group in the sidebar: active, suspended or invited users, all users, or a role.

![User Directory: table of users with name, email and role, and the sidebar with groups by status and by role](./images/users-1.png)

## Inviting users

1. Click the **+** button in the top corner and choose **Invite Users**.
2. Enter the email, choose a role and send the invitation.
3. Backoffice does not send emails: the invitation link is written to the server log. Take the link from there and pass
   it to the invited person.
4. The invited person opens the link, sets a password and signs in.

## Editing a user

1. Click a row to open the user's page.
2. Edit the name, email, role, language or theme and click the save button.
3. Change the **Status** to suspended to block sign-in while keeping the person's data.
4. On your own page you can set a new password, turn on two-factor authentication and add a
   [passkey](/docs/guides/passkey).

![User page of Lan Nguyen: name card with the email and the Editor role, and the form with First Name, Last Name, Email and Password](./images/users-2.png)

## Switching the language

1. Click the round button next to the bell at the bottom of the sidebar. It shows the language it switches to: **VI**
   for Vietnamese, **EN** for English.
2. The app changes at once and keeps the changes you have not saved. The language is saved to your user page.

The button does not show if your access policies do not let you edit your own language. The sign-in page has the same
button at the top of its card; the language you choose there is saved to your user page when you sign in.

## Setting a temporary password

When someone forgets their password or has just been given an account, an administrator sets a temporary password and
makes them change it at the next sign-in.

1. Open that user's page and type the password in the **Password** field.
2. Turn on **Require Password Change at Login** right below it and click the save button. The user's open sessions end.
3. Backoffice sends no email: give the temporary password to the user yourself.
4. When the user signs in, the app opens the **Change Password** page before any other page. They type a new password
   twice; it must follow the password policy and differ from the temporary one. Once saved, they use the app as usual and
   the temporary password no longer works.

Notes:

- This applies to accounts that sign in with a Backoffice email and password, also when they sign in with a passkey;
  LDAP and SSO accounts are not asked.
- Only the app blocks: a program that calls the API directly with that account keeps working until the password is
  changed.

## Password policies

A password policy is a named set of password rules: minimum length (1 to 128), required uppercase, lowercase, number and
special character, expiry days (1 to 3650), minimum days between two changes (1 to 365, less than the expiry days), how
many old passwords cannot be reused (at most 10) and a regex. An empty or 0 number turns that rule off. A note under each
field of the form explains that field.

1. Open **Settings**, choose **Password Policies** in the sidebar (admins only), click the **+** button, give it a name,
   turn on the rules you need and click save.
2. For the whole system: on the project **Settings** page, choose the policy in **Default Password Policy** in the
   security section.
3. For an access policy: open the policy under **Access Policies** and choose it in **Password Policy**, right after
   **Require 2FA**.

The rules of a user:

- When one or more of the user's access policies (direct or through the role) has a password policy, those policies are
  merged and the strictest value of each rule wins; the default policy is used only when none has one.
- The old **Auth Password Policy** field is no longer shown on the settings page and is no longer checked; only password
  policies apply.
- Rules apply from the next time a password is set; the current password is not checked again when a policy is
  assigned or made stricter.
- Only accounts that sign in with a Backoffice email and password are checked; LDAP and SSO accounts are not.

When a password is set:

- On the user page and on the **Change Password** page, a list of the rules in force sits under the password field, and
  each rule is marked as met while you type. The rule on old passwords is checked when you save.
- A password that breaks rules is refused on save, with one error per broken rule.
- The minimum days only stop users changing their own password; an admin setting someone's password, a reset link, an
  invitation and the required change page are not stopped.

Expiry:

- After the expiry days since the last change, the app opens the **Change Password** page saying the password expired,
  as it does for a temporary password.
- A password changed outside Backoffice (the CLI command, or another app on the same database) is noticed the next time
  the app opens and the expiry counts from then; its strength cannot be checked.
- Only the app blocks: a program that calls the API directly with an expired account keeps working.

Temporary lockout after failed logins:

- The two fields at the end of the password policy form, **Temporary Lockout After Failed Logins** (1 to 100) and
  **Temporary Lockout Duration (Minutes)** (1 to 1440), are filled in together; leave both empty and the policy sets no
  temporary lockout.
- A user who fails to sign in that many times in a row is locked for those minutes: every sign-in during the lock is
  refused, also with the right password and also with a passkey. The locked user only sees the wrong email or password
  message, the same as for a wrong password. When the time is over they can sign in again; nobody has to unlock them.
- A successful sign-in before the limit sets the count back to 0; a wrong one-time code counts as a failure too.
- The lockout of the default policy applies to every account that signs in with an email and password, also when the
  user's access policies have a password policy of their own; with several rules, the lowest number of failures and the
  longest duration are used.
- The lockout only stops new sign-ins: sessions that are signed in and API tokens keep working.
- An admin who opens the page of a temporarily locked user sees until when the account is locked and an **Unlock**
  button; setting a new password for the user unlocks the account as well. The temporary lock does not change the status
  of the account (unlike **Suspended**).
- The page of a **Suspended** account has a red notice above the form and an **Activate** button (for whoever may edit
  the Status field); after you confirm, it sets the status back to **Active** so the user can sign in, a temporary lock
  stays. The **Unlock** button also asks first.
- **Auth Login Attempts** on the settings page still runs next to it: after that many failures the account is suspended
  until an admin activates it again. Set the lockout to fewer failures than that, so the temporary lock comes first.

Deleting a password policy that is in use removes it from the settings and from every access policy; the delete dialog
lists where it is used.

## Sessions

The **Sessions** card of the user page, right after the Passkeys card, lists one row for each device signed in to the
account: browser and system, IP address, the page it signed in from, sign-in time, last use and expiry. The device you
are using is marked **This device**; a session signed in with a passkey is marked **Passkey**.

1. Open your own page (avatar menu, **Profile**).
2. To sign out one device, click the sign-out button at the end of its row and confirm. The next action on that device
   goes to the sign-in page.
3. To sign out every other device, click **Sign out all other sessions** at the top of the card and confirm. This device
   stays signed in.
4. The device you are using is not signed out from this card: use **Sign Out** in the avatar menu.

An administrator sees the same card on another user's page and can sign out one session or click **Sign out all
sessions**. Users who are not administrators never see someone else's sessions, even when they may edit users.

Notes:

- **Last Used** follows the last sign-in or session refresh, not every action.
- A session created by another app on the same database shows **Unknown** for sign-in time and last use.
- API tokens and a user's static token are not sessions and are not affected. An access token already given to a program
  keeps working until it expires.
- Signing out a session is not written to the activity log.

## API tokens

The **API Tokens** card of the user page, right after the Sessions card, holds named tokens for scripts, CI and
integrations. Each token acts with exactly that user's permissions. Each row shows the name, the last characters of the
token to recognise it, creation time, last use and expiry; an expired token is marked **Expired**.

1. Open your own page (avatar menu, **Profile**).
2. Click **Create Token**, enter a name and pick an expiry: 7, 30, 90 (the default) or 365 days, a custom date (the token
   works until the end of that day) or no expiry.
3. Click **Create Token**. The dialog shows the token value once: click **Copy** and keep it somewhere safe. Once the
   dialog is closed it cannot be shown again.
4. Send the token in the `Authorization: Bearer <token>` header or the `access_token` parameter, on REST and GraphQL.
   Prefer the header: a parameter in the URL can stay in server and proxy logs.
5. To rename or delete a token, open the menu at the end of its row. Once deleted, anything still using it gets a 401.

An administrator sees the same card on another user's page, can create tokens for that user (a service account, for
example) and delete them one by one. Users who are not administrators never see someone else's tokens, even when they
may edit users.

Notes:

- A user has at most 20 tokens, expired ones included: delete some to create more.
- An expired or deleted token, or one of a user who is no longer active, gets a 401 like a wrong token.
- A request signed with an API token cannot create, rename or delete tokens: sign in to manage them.
- **Last Used** is written at most once a minute for each token.
- Creating and deleting tokens is not written to the activity log.
- The static **Token** field of the user page is no longer shown; a static token set before keeps working. Use an API
  token instead, also as the source token of [Environment Sync](/docs/guides/environment-sync).

## Related

- A user's permissions come from their role and access policies: see [Roles and Policies](/docs/guides/roles-policies).
- API: [list users](/docs/api/users#list-users), [invite users](/docs/api/users#invite-user-s).
- API: [change the temporary password](/docs/api/backoffice#change-the-temporary-password-of-the-current-user).
- API: [password policies](/docs/api/backoffice#list-password-policies),
  [the password rules of a user](/docs/api/backoffice#get-the-password-rules-of-a-user),
  [unlock a user](/docs/api/backoffice#unlock-a-temporarily-locked-user).
- API: [sessions of the current user](/docs/api/backoffice#list-the-sessions-of-the-current-user),
  [sessions of a user](/docs/api/backoffice#list-the-sessions-of-a-user).
- API: [API tokens of the current user](/docs/api/backoffice#list-the-named-api-tokens-of-the-current-user),
  [API tokens of a user](/docs/api/backoffice#list-the-named-api-tokens-of-a-user).
- Configuration:
  [invite and password reset links](/docs/configuration/auth#invite-password-reset-and-registration-links).

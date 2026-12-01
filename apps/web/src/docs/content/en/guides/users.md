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

## Related

- A user's permissions come from their role and access policies: see [Roles and Policies](/docs/guides/roles-policies).
- API: [list users](/docs/api/users#list-users), [invite users](/docs/api/users#invite-user-s).
- API: [change the temporary password](/docs/api/backoffice#change-the-temporary-password-of-the-current-user).
- Configuration:
  [invite and password reset links](/docs/configuration/auth#invite-password-reset-and-registration-links).

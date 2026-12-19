Custom APIs let an admin create their own HTTP endpoints from a SQL statement with parameters, right in **Settings**: a
report that joins several tables, or one update of several tables in a single transaction, without writing an extension
or a flow. An endpoint is called at `/api/<path>` like any other route of the API.

## Turning the feature on

The feature is off by default. The operator turns it on with the variable
[`BACKOFFICE_CUSTOM_API_ENABLED`](/docs/configuration/data#custom-api)`=true`, with the same value on every instance.
While it is off, `/api/*` and `/backoffice/custom-apis` answer 404 and the page is not in the menu.

The feature runs on Postgres, MySQL and SQLite. On any other database type the page only gives the reason and has no
create button.

## Who can use it

- **Create, edit, delete, test**: admins only.
- **Call**: signed-in users (a session, a static token or an [API token](/docs/guides/users#api-tokens)). Admins can
  always call. Other users can call when they have at least one access policy listed under **Access Policies Allowed to
  Call** of the endpoint; the IP limits of the policy apply. Share sessions cannot call.

## Creating a GET endpoint

1. Open **Settings** → **Custom APIs** (at the end of the first group, under **System Status**) and click **Create
   Custom API**.
2. **Endpoint** card: enter a **Name**, choose the **Method** `GET`, enter the **Path** (for example `/orders/:id`:
   lowercase letters, numbers, hyphens, slashes and `:name` segments for path parameters). Method and path together are
   unique.
3. **Parameters** card: click **Add Parameter** for each value the caller sends (see [Parameters](#parameters)).
4. **SQL Statement** card: write one `select` statement. Values go into it as `:name`; they are never joined into the
   SQL text.
5. **Access Policies Allowed to Call** card: choose the policies that may call. With no policy, only admins can.
6. **Test Run** card: enter the parameter values and click **Run** (see [Test run](#test-run)).
7. Click **Save**. A save error shows right under the field it belongs to, with a notice at the top of the page.

![The form of a GET endpoint: the Endpoint card with the name, method GET, path /products/low-stock, status Enabled, 100 rows returned and a 5 second timeout; the Parameters card with the parameter below in the query, type integer, default value 20](./images/custom-apis-1.png)

In the SQL editor, Tab indents. To leave the editor with the keyboard, press Esc, then Tab.

**Rows Returned** is 100 by default; `-1` returns every row. **Statement Timeout (Seconds)** is 5 by default; `-1`
means no timeout. A GET statement runs in a read-only transaction enforced by the database: any write in it is refused
by the database.

## Parameters

| Field | Meaning |
| --- | --- |
| **Name** | Lowercase letters, numbers and underscores, starting with a letter. Not `current_user`, `current_role` or the name of a step. |
| **Location** | `path`, `query`; also `body` for POST and PATCH. A path parameter is always required. |
| **Type** | `string`, `integer`, `number`, `boolean`, `uuid`, `date`; `json` only in the body (the value goes into the statement whole). |
| **List of Values** | An array of a single type, for `in (:name)`; at most 100 items, not in the path. In the query, repeat the key (`?ids=1&ids=2`). |
| **Required**, **Default Value** | A parameter that is not required and not sent gets its default value, or `null`. |
| **Minimum**, **Maximum**, **Maximum Length** | The range of a number, the maximum length of a string. |

Each request also has two values set by the server, which the caller cannot send: `:current_user` (the id of the
caller) and `:current_role` (their role, or `null`).

A request that misses a required parameter, has the wrong type, is out of range or has an undeclared key is refused
with 400 and the name of the parameter.

## POST and PATCH endpoints

Choose the **Method** `POST` or `PATCH`: the SQL card becomes the **Steps** card. An endpoint has 1 to 10 steps that run
in order in **one transaction**; if a step fails, every step is rolled back. Do not write `begin`, `commit`, `rollback`
or `savepoint`: the server holds the transaction. Changing the method keeps the SQL and the steps being edited.

- Each step is one `insert`, `update` or `select` statement. There is no `delete` statement yet.
- An `insert` or `update` step has a **Minimum Affected Rows** (0 by default) and a **Maximum Affected Rows** (1 by
  default, `-1` for no limit). A count outside the range rolls back every step and the caller gets 400
  `CUSTOM_API_STEP_REJECTED` with the step name. This way an `update` without a `where` is rolled back; set the minimum
  to 1 when a step must match a row (for example taking stock).
- **Output Columns**: a later step reads values of the first row of an earlier step as `:<step name>_<column>`. A step
  with output columns that returns no row rolls back every step (400 `CUSTOM_API_STEP_NO_ROW`); so does a row missing a
  declared column (400 `CUSTOM_API_STEP_MISSING_COLUMN`).
- Drag a step to change the order.

The caller gets the result of the last step: `{ "data": [...] }` when the last step returns rows,
`{ "data": { "affected": <count> } }` when it does not (for example an `insert` on MySQL, which has no `returning`). Add a
final `select` step for the same shape on every database.

## Test run

Only GET endpoints have a test run. **Run** runs the statement being edited (no need to save) with the values entered,
read-only, up to 20 rows. The result shows in two tabs, **Table** and **JSON**, with the row count and the duration;
empty values show `NULL`. When the database refuses the statement, the panel shows the error code and the database
message. The result is not saved.

![The Test Run card: below set to 20, the Run button, the Table tab with four products and the columns name, sku, stock](./images/custom-apis-2.png)

The value of a list parameter takes the items separated by commas.

## Calling an endpoint

```bash
curl -H "Authorization: Bearer <token>" https://backoffice.example.com/api/orders/42
```

```bash
curl -X POST -H "Authorization: Bearer <token>" -H "Content-Type: application/json" \
  -d '{"product": 7, "qty": 1}' https://backoffice.example.com/api/orders
```

| Answer | When |
| --- | --- |
| 200 | Success. |
| 400 | A wrong parameter (named), a rejected step, a unique or foreign key error. |
| 401 | Not signed in, or a share session. |
| 403 | No policy of the endpoint's list. |
| 404 | No enabled endpoint matches the method and path, or the feature is off. |
| 500 | Another database error or a timeout; only a filtered error code, never the database message. |

The database message (table names, column names, the SQL) is never sent to the caller; admins see it in the test run and
in the server log. Each POST or PATCH call writes one server log line (endpoint, caller, rows per step, duration,
result), without the body or the parameter values. Answers are not cached; after a write commits, the cache is cleared
as for a write through `/items` (when `CACHE_AUTO_PURGE` is on).

## Blocked tables

On save, a statement naming a table that only holds secrets (sign-in sessions, tokens, passkeys, password history) is
refused. A statement with the users table or the shares table and `*` or the name of a secret column (password, token,
two-factor secret, `auth_data`) is refused too; joining the users table to read names and emails still works.

## Limits

- SQL runs directly on the database: it skips field permissions, validation, flows, activity, revisions and special
  fields (uuid, date created, user created, hash). Whoever writes the SQL handles these.
- The result is read into memory: `-1` rows on a large table can make the API run out of memory. When `QUERY_LIMIT_MAX`
  is set, the row count is lowered to it, even when the endpoint sets `-1`.
- A timeout longer than the load balancer timeout (300 seconds in the compose setup) loses the caller's connection
  first. A `-1` timeout lets a stuck statement hold its connection until the database stops it; a long statement holds a
  pool connection, and many calls at once can make other routes wait.
- The built-in rate limiter is off by default (`RATE_LIMITER_ENABLED`); the operator turns it on to limit calls.
- An extension endpoint named `api` cannot be called while the feature is on.
- Blocking secret tables and columns is a guard against mistakes, not a security boundary: dynamic SQL or a view can
  still read them.
- With `MARKETPLACE_TRUST=sandbox`, this is a new level of power for admins (reading and writing the database directly);
  this is why the feature is off by default.
- Editing, disabling or deleting an endpoint takes effect on every instance; if a message between instances is lost, an
  instance can serve the old definition for up to 60 seconds.
- Values in the path and the query are part of the URL, so they can end up in request logs and proxy logs; send
  sensitive data in the body.

## Environment sync

[Environment Sync](/docs/guides/environment-sync) has a **Custom APIs** group. Two environments treat endpoints with the
same method and path as the same endpoint; each access policy in the list is a dependency. The group only syncs between
two databases of the same type; otherwise its rows cannot be ticked and give the reason. The group still syncs while the
feature is off at the target: the endpoints only serve once it is on.

## Related

- API: [list custom endpoints](/docs/api/backoffice#list-custom-endpoints),
  [test run](/docs/api/backoffice#test-the-sql-of-a-get-endpoint),
  [call an endpoint](/docs/api/backoffice#call-a-custom-endpoint).
- [Roles and policies](/docs/guides/roles-policies), [Environment Sync](/docs/guides/environment-sync).

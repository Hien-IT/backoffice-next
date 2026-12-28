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

In the SQL editor, Tab indents. To leave the editor with the keyboard, press Esc, then Tab. When a statement may be
wrong, a hint under the editor gives the line, the column and the text near the error, for the database type of the
API. The hint does not block saving: the database decides when the statement runs.

**Rows Returned** is 100 by default; `-1` returns every row. **Statement Timeout (Seconds)** is 5 by default; `-1`
means no timeout. A GET statement runs in a read-only transaction enforced by the database: any write in it is refused
by the database.

## Parameters

| Field | Meaning |
| --- | --- |
| **Name** | Lowercase letters, numbers and underscores, starting with a letter. Not `current_user` or `current_role`. |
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

Choose the **Method** `POST` or `PATCH`: the SQL card becomes the **SQL Statements** card. Write 1 to 10 statements
separated by `;`, as in a SQL tool. They run in order in **one transaction**; if a statement fails, every statement is
rolled back. Do not write `begin`, `commit`, `rollback` or `savepoint`: the server holds the transaction.

- Each statement is one `insert`, `update` or `select`. There is no `delete` statement yet.
- The columns of the first row a statement returns are values for the later statements, under the column name or alias:
  `returning id as order_id` gives `:order_id`. On MySQL (no `returning`) use `select last_insert_id() as order_id`. A
  column never overwrites a declared parameter or `:current_user`, `:current_role`.
- A statement using a name no earlier statement returned (for example the earlier one had no row) rolls back every
  statement and the caller gets 400 `CUSTOM_API_STEP_MISSING_COLUMN` with the statement number and the name.
- The server does not count the affected rows: business conditions (for example stock left) go in the SQL.
- A save error of one statement reads "Statement n: ...".

```sql
insert into orders (customer, total) values (:current_user, :total) returning id as order_id;
update stock set qty = qty - 1 where product = :product and qty > 0;
select id, total from orders where id = :order_id
```

The caller gets the result of the last statement: `{ "data": [...] }` when it returns rows,
`{ "data": { "affected": <count> } }` when it does not (for example an `insert` on MySQL, which has no `returning`). Add a
final `select` statement for the same shape on every database.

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
| 400 | A wrong parameter (named), a statement using a name no earlier statement returned, a unique or foreign key error. |
| 401 | Not signed in, or a share session. |
| 403 | No policy of the endpoint's list. |
| 404 | No enabled endpoint matches the method and path, or the feature is off. |
| 500 | Another database error or a timeout; only a filtered error code, never the database message. |

The database message (table names, column names, the SQL) is never sent to the caller; admins see it in the test run and
in the server log. Each POST or PATCH call writes one server log line (endpoint, caller, rows per statement, duration,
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
  first. A `-1` timeout lets a stuck statement hold its connection until the database stops it.
- On PostgreSQL and MySQL the statements run on a connection pool of their own (`BACKOFFICE_CUSTOM_API_DB_POOL_MAX`, 5 on
  each instance by default), so long statements do not make other routes wait. When that pool is full, the next call
  to a custom endpoint waits for its turn: one caller with many slow calls still delays the other callers of custom
  endpoints. On SQLite there is one connection for everything.
- The built-in rate limiter is off by default (`RATE_LIMITER_ENABLED`); the operator turns it on to limit calls.
- An extension endpoint named `api` cannot be called while the feature is on.
- Blocking secret tables and columns is a guard against mistakes, not a security boundary: dynamic SQL or a view can
  still read them. A statement that returns a whole row of the users table or the shares table without a `*` or a column
  name is saved too, and returns password hashes and tokens: on PostgreSQL `to_jsonb(u)`, `row_to_json(u)`, `u::text` or
  `select u`. With these two tables, always name each column you need.
- On PostgreSQL, names that only a database superuser may use are refused when you save, also inside a string or a
  comment: server file functions (`pg_read_file`, `pg_ls_dir`, `lo_import` and the like), server administration
  functions, the catalogs with role passwords (`pg_authid`, `pg_shadow`), `set_config`, functions that run SQL from a
  string (`query_to_xml` and the like, `ts_stat`, `dblink`), and `U&"..."` names and `U&'...'` strings. This is a guard
  as well: functions of an extension are not listed, so the operator should give the API a database role that is not a
  superuser.
- The SQL of an endpoint holds at most 20,000 characters.
- Syntax that only one database has, and that would let text in a string or a comment run, is refused when you save:
  PostgreSQL `$$` strings, a comment inside a comment, a backtick; MySQL `/*! */`, `#` comments, `--` without a space
  after it; SQLite `[name]`; on PostgreSQL and MySQL a string where an odd number of `\` comes right before a quote or
  the end (write `\\`).
- A POST or PATCH call signed in by the session cookie must send `Content-Type: application/json`, also with an empty
  body; any other content type answers 415. Calls with a token are not concerned.
- With `MARKETPLACE_TRUST=sandbox`, this is a new level of power for admins (reading and writing the database directly);
  this is why the feature is off by default.
- Editing, disabling or deleting an endpoint takes effect on every instance; if a message between instances is lost, an
  instance can serve the old definition for up to 60 seconds.
- Values in the path and the query are part of the URL, so they can end up in request logs and proxy logs; send
  sensitive data in the body.
- The server does not limit the rows one statement writes: an `update` without a `where` runs on every row. Whoever
  writes the SQL sets the condition.
- The syntax hint comes from a parser in the browser, not from the database: it may flag a form only one database has,
  or miss an error the database reports.
- MariaDB: a GET statement that starts with `with` and has an `order by` may return its rows out of order when
  **Rows returned** has a limit. Write it without `with`, or add a `limit` to the statement itself. MySQL, Postgres and
  SQLite are not affected.

## Environment sync

[Environment Sync](/docs/guides/environment-sync) has a **Custom APIs** group. Two environments treat endpoints with the
same method and path as the same endpoint; each access policy in the list is a dependency. The group only syncs between
two databases of the same type; otherwise its rows cannot be ticked and give the reason. The group still syncs while the
feature is off at the target: the endpoints only serve once it is on.

## Brief for AI tools

To have an AI tool help you write the SQL and set up an endpoint: press **Copy** on the block below, fill in the lines
under "FILL IN", and paste it into the tool. For an admin, the database line already names the database of this API. The block lists the rules of the feature, so the answer can be saved
as it is. The answer is a draft only: run it in the test run (GET), read the SQL and call the endpoint with an account
that is not an admin before you turn it on.

```text
Help me write the SQL and the settings of a Backoffice "Custom API". Follow the rules below; when a rule is unclear, ask me instead of guessing.

FILL IN
- Database type: <PostgreSQL | MySQL | SQLite>
- The tables and columns involved (paste CREATE TABLE or the columns and their types): <...>
- What the API does, who calls it, what values they send, what they get back: <...>

THE FEATURE
- An admin defines an HTTP endpoint with parameterized SQL; it is called at /api/<path>.
- Callers must be signed in (session, static token or API token). Admins can always call; others need at least one access policy from the endpoint's list. An empty list means admins only.
- The SQL runs directly on the database: no field permissions, validation, flows, activity or revisions, and no automatic uuid, created date, created by or hashing. The SQL does that if needed.

ENDPOINT SETTINGS
- Name: required.
- Method: GET, POST or PATCH (no DELETE yet).
- Path: lowercase letters, digits, "-", "/" and ":name" segments for path parameters, for example /orders/:id. Method and path are unique; two paths that differ only in a ":name" are the same.
- Status: enabled or disabled (disabled answers 404).
- Rows returned: 100 by default, -1 for no limit.
- Statement timeout (seconds): 5 by default, -1 for no timeout.
- Access policies allowed to call: a list of policies.

PARAMETERS (each value the caller sends)
- Name: matches ^[a-z][a-z0-9_]*$; not current_user, current_role or access_token; unique.
- Location: path or query; body only for POST and PATCH. Each ":name" segment of the path needs exactly one path parameter with that name and the other way round; path parameters are required.
- Type: string, integer, number, boolean, uuid, date; json only in the body (bound as one value).
- List of values: an array of one simple type, at most 100 items, not in the path, used in "in (:name)". In the query, repeat the key: ?ids=1&ids=2.
- Required; Default value (a missing value gets the default, or null); Minimum, Maximum (numbers); Maximum length (strings).
- An undeclared key, a wrong type or a value out of range: 400 naming the parameter.

WRITING THE SQL
- Values go in only as :name. Never build SQL by joining strings.
- Two values set by the server for each request: :current_user (the caller's id) and :current_role (the caller's role, or null).
- Each :name must be a declared parameter, :current_user, :current_role, or (POST, PATCH) a column an earlier statement returns.
- Do not use "?" as a placeholder. PostgreSQL: write a real question mark as \? everywhere, even in strings. MySQL, SQLite: ? only inside strings or comments.
- Do not write :name: or ??. PostgreSQL: do not put a parameter name right after :: (like ::status).
- Words refused in every statement: begin, commit, rollback, savepoint, release, delete, truncate, drop, alter, create, grant, revoke, into outfile, into dumpfile. The server holds the transaction.
- Also refused: PostgreSQL $$ strings, nested comments, backticks; MySQL /*! */, # comments, -- without a space after it; SQLite [name]; PostgreSQL and MySQL: a string with an odd number of backslashes right before a quote or its end. PostgreSQL: no U&"..." or U&'...', no set_config, no server file or administration functions (pg_read_file, pg_ls_dir, lo_import, ...), no pg_authid or pg_shadow, no query_to_xml, ts_stat or dblink. At most 20,000 characters of SQL.
- Do not use the tables that hold only secrets (sessions, tokens, passkeys, password history). For the users and shares tables: no * and no secret columns (password, token, tfa_secret, auth_data); names and emails are fine.

GET
- Exactly one select statement (one starting with with is fine, without insert or update inside).
- Runs in a read-only transaction; the server adds a limit from Rows returned.
- Answers { "data": [ ...rows... ] }.

POST, PATCH
- A script of 1 to 10 insert, update or select statements separated by ";", run in order in one transaction; if one statement fails, every statement is rolled back.
- The columns of the first row a statement returns are values for the later statements, under the column name or alias: "returning id as order_id" gives :order_id. MySQL has no returning: add "select last_insert_id() as order_id". A column never overwrites a parameter or :current_user, :current_role.
- A statement using a :name no earlier statement returned (for example the earlier one had no row): everything is rolled back, 400 CUSTOM_API_STEP_MISSING_COLUMN.
- The server does not limit the affected rows: business conditions (for example stock left) go in the SQL.
- Answers the result of the last statement: { "data": [...] } when it returns rows; { "data": { "affected": n } } when it is an insert or update returning no row; { "data": [] } for a select with no row.

ANSWERS
- 400 wrong parameter, unique or foreign key error; 401 not signed in; 403 no matching policy; 404 no enabled endpoint matches the method and path; 415 a POST or PATCH call signed in by the session cookie without Content-Type: application/json; 500 another database error or a timeout (an error code only, never the database message).

PLEASE RETURN
1. Method, Path, Rows returned, Timeout.
2. A parameter table: Name, Location, Type, List of values, Required, Default, Minimum, Maximum, Maximum length.
3. The SQL (GET) or the script (POST, PATCH), in the syntax of the chosen database.
4. A sample curl command (header Authorization: Bearer <token>).
5. Your assumptions and what I should check.
```

## Related

- API: [list custom endpoints](/docs/api/backoffice#list-custom-endpoints),
  [test run](/docs/api/backoffice#test-the-sql-of-a-get-endpoint),
  [call an endpoint](/docs/api/backoffice#call-a-custom-endpoint).
- [Roles and policies](/docs/guides/roles-policies), [Environment Sync](/docs/guides/environment-sync).

System Status tells an admin at a glance whether the system is fine, without reading logs or calling the API by hand:
versions, database, migrations, indexes, cache, Redis, storage, extensions and flows, each part with a status label.
The page is read-only: no button changes or reruns anything.

## Who can see it

Admins only. Other users do not see the menu row, and opening the address directly shows the not-found page.

## Open the page

1. Open **Settings** → **System Status** (right below **Environment Sync**).
2. Read the **Overall status** label at the top, then the instance table: the rows labelled **Warning** or **Error**.
3. Click the name of an instance in the table to see its nine cards below the table.
4. Click **Refresh** to read again. The page never reloads by itself.

![The System Status page: the Overall status label, the instance count, an instance table of one row with its Overall label and the labels of the nine parts, then the Application, Database, Migrations and Indexes cards of that instance](./images/system-status-1.png)

## Levels

| Label | Meaning | What to do |
| --- | --- | --- |
| **OK** | The part works normally. | Nothing. |
| **Warning** | It still works but something needs a look: a test slower than the threshold, a failed index, an extension without files, an unknown migration, flows not all loaded. | Read the note of that part; fix it when convenient. |
| **Error** | The part cannot be used or did not answer within 5 seconds. | Act now: read the server logs or call `/server/health` for the full error. |

**Overall status** is the worst level of every instance; next to it is the number of instances at each level. The
**Overall** label of a row is the worst level of the parts of that instance. A failed part does not hide the others: it
shows its error code in place and the other parts keep their figures.

## The instance table

Each row is one running Backoffice instance (one row per replica), sorted by name: the name, the version, the
**Overall** label and the label of each part. The row marked **Answered this request** is the instance that received
that read and asked the others.

- Click the name of an instance to see its nine cards under the heading **Details: instance name**. Choosing an instance
  does not read again; when the page opens, the instance with the worst level is chosen. **Refresh** keeps the chosen
  instance while it still answers.
- **No answer**: the instance is still in the instance list but did not answer within 6 seconds, usually because it
  hangs, its link to the other instances is broken, or it is too slow. The **Overall** cell of its row reads **No
  answer**, counted as **Error**, with the time it was last seen; read the logs of that replica. A stopped instance
  leaves the table as soon as it shuts down cleanly, or after about 30 seconds when it was killed.
- **Could not ask the other instances**: the instance that received the read could not read the instance list or send
  the question (usually a Redis failure). The page only has the figures of that instance and **Overall status** is
  **Error**.
- Without Redis the system runs a single instance: the table has one row.

## The parts

- **Application**: the Backoffice version, the Node.js version, the uptime and the instance name.
- **Database**: the type, the version, the response time, the connections in use and free.
- **Migrations**: the Backoffice migrations applied out of those this version has; the names of migrations not run yet
  (Error) and of migrations in the database this version does not know (Warning, usually another instance running a
  newer version).
- **Indexes**: how many indexes are being created and how many failed, with the collection and index names. The error
  of each index is on the page of its collection: see [Collection Indexes](/docs/guides/collection-indexes).
- **Cache**: enabled or disabled, the store, the TTL and the result of the write test.
- **Redis**: configured or not, the ping time and the memory in use of the whole Redis server (not only this
  application). No Redis means the system runs a single instance.
- **Storage**: the result of the write test on each storage location.
- **Extensions**: how many extensions are installed and enabled, and the names of extensions in the database whose files
  are missing.
- **Flows**: the active flows by trigger and the flows this instance has loaded. The two numbers differing right after a
  flow changed is normal; click **Refresh** in a moment.

Long lists show the first 20 names and how many more there are.

## Notes

- Each read (opening the page or clicking **Refresh**) runs the **write test** on every instance: each instance writes
  and deletes a test file on each storage location and a test key of the cache, as `/server/health` does.
- The page never shows a secret: no environment variables, connection strings, hosts, user names, passwords or tokens.
  A failed part only carries an error code.

## Related

- API: [read the system status](/docs/api/backoffice#read-the-system-status).
- [Collection Indexes](/docs/guides/collection-indexes), [Extension Upload](/docs/guides/extension-upload),
  [Flows](/docs/guides/flows).

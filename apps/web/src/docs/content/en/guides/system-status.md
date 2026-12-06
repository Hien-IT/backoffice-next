System Status tells an admin at a glance whether the system is fine, without reading logs or calling the API by hand:
versions, database, migrations, indexes, cache, Redis, storage, extensions and flows, each part with a status label.
The page is read-only: no button changes or reruns anything.

## Who can see it

Admins only. Other users do not see the menu row, and opening the address directly shows the not-found page.

## Open the page

1. Open **Settings** → **System Status** (right below **Environment Sync**).
2. Read the **Overall status** label at the top, then the parts labelled **Warning** or **Error**.
3. Click **Refresh** to read again. The page never reloads by itself.

![The System Status page: the Overall status label, the instance name, the read time and the Application, Database, Migrations, Indexes, Cache, Redis, Storage, Extensions and Flows cards](./images/system-status-1.png)

## Levels

| Label | Meaning | What to do |
| --- | --- | --- |
| **OK** | The part works normally. | Nothing. |
| **Warning** | It still works but something needs a look: a test slower than the threshold, a failed index, an extension without files, an unknown migration, flows not all loaded. | Read the note of that part; fix it when convenient. |
| **Error** | The part cannot be used or did not answer within 5 seconds. | Act now: read the server logs or call `/server/health` for the full error. |

**Overall status** is the worst level of the parts. A failed part does not hide the others: it shows its error code in
place and the other parts keep their figures.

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

- The figures are those of one instance: the one that answered that read, named at the top of the page. With several
  replicas each **Refresh** may be answered by another instance.
- Each read (opening the page or clicking **Refresh**) runs the **write test**: it writes and deletes a test file on
  each storage location and a test key of the cache, as `/server/health` does.
- The page never shows a secret: no environment variables, connection strings, hosts, user names, passwords or tokens.
  A failed part only carries an error code.

## Related

- API: [read the system status](/docs/api/backoffice#read-the-system-status).
- [Collection Indexes](/docs/guides/collection-indexes), [Extension Upload](/docs/guides/extension-upload),
  [Flows](/docs/guides/flows).

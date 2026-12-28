Environment sync pulls configuration from another Backoffice environment into the one you are using, for example from a
test environment pulling the approved configuration from the development environment. The configuration covers the data
model, flows, roles and permissions, settings, translations, global bookmarks, dashboards, indexes, folders and the
enabled or disabled state of extensions. Data (items, files, users) is not copied.

## Who can use it

Admins only, in both environments. The target environment needs an [API token](/docs/guides/users#api-tokens) of an
admin of the source, or a file exported by an admin of the source. Create a separate token with an expiry for the sync
and delete it when it is no longer needed.

## Requirements

- Both environments run the same Backoffice version and have the same list of migrations.
- The server of the target environment can reach the source URL. If it cannot, use an export file of the source: see
  [When the target cannot reach the source](#when-the-target-cannot-reach-the-source).
- The URL, the token and the file are not stored: after reloading the page you have to enter or choose them again.

## Steps

1. Open **Settings** → **Environment Sync**.
2. Under **Source**, keep **Another Backoffice by URL**, enter the **Source URL** and the **Admin token of the
   source**; choose the groups to compare.
3. Click **Compare**. The form folds into one line that names the source (click **Change source** to open it again).
   Each group with a difference is a card; each configuration row shows its state: different, only at source, only
   here, same. The groups without a row are named at the end of the page.
4. Click the name of a row to open its changes under the row: each property has the value **Here (now)** and the value
   **After apply (source)**. One short change shows on the row itself.
5. Tick the rows to take over. A row that is only here is ticked to be deleted; rows deleted along with it are ticked
   and locked automatically.
6. Click **Apply**, read the confirmation dialog (the rows that will be deleted, the flows that will run right away) and
   confirm.

![Environment Sync page after a comparison: the line that names the source with the Change source button, the Differences tab, the search by name and the Data model card with orders only at source and products only here](./images/environment-sync-1.png)

### Reading the Data model group

Fields and relations sit under their collection. Each row is ticked on its own:

- **Collection settings** are the properties of the collection itself (note, display template, icon). Ticking this row
  does not take the fields of the collection.
- A collection that is only at the source is created together with its fields in one row.
- A collection that is only here: ticking it deletes the collection and its data in this environment.

## When the target cannot reach the source

Use a file when the server of the target environment cannot reach the source URL, for example when the source is inside
an internal network.

1. In the source environment, open **Settings** → **Environment Sync** and click **Export this environment**.
2. On the export page, tick the groups to put in the file (all ten by default), click **Export** and save the JSON file.
   For a file with the data model of some collections only, see
   [Exporting some collections only](#exporting-some-collections-only).
3. Move the file to the computer you use to open the target environment.
4. In the target environment, open **Settings** → **Environment Sync**, choose the source **Export file**, click
   **Choose file** and pick the file you saved. The groups to compare are ticked after the groups in the file.
5. Click **Compare**, then continue from step 4 above.

![Export this environment page: the ten groups to export all ticked, Collections of the data model set to Only the chosen collections with products ticked, the warning to keep the file like a secret and the Export button](./images/environment-sync-2.png)

The file holds the configuration of the ticked groups of the source at the time of the export; encrypted or concealed
fields are not in the file. A group that is not in the file cannot be compared. Export again when the source changes.
Both environments must still run the same Backoffice version and have the same list of migrations.

> [!WARNING] The export file holds the permissions, flows and settings of the source. Only admins can export it; keep
> the file like a secret and delete it after use.

### Exporting some collections only

While the **Data model** group is ticked, the export page has **Collections of the data model**:

- **Every collection** (the default): the file holds the whole data model.
- **Only the chosen collections**: tick the collections to put in the file; the search filters by name. Ticking or
  unticking a folder does the same to every collection inside it, also the ones the search hides. The file holds only the
  collections, fields and relations of those collections. A system collection is in the list only when an
  admin added a field to it (marked **custom fields**).

When a chosen collection uses one that is not chosen (the other side of a relation, a junction collection, the folder
it is in), the page names those collections, each with the chosen ones linked to it, next to an **Add n collections**
button. The page ticks nothing on its own. The notice covers every ticked collection, also the ones scrolled out of the
list; **Deselect All** next to the count clears every tick.

In the target environment such a file compares only the collections in the file; the **Data model** card names them.
The other collections of the target are not shown as "only here" rows, so they cannot be ticked for deletion by
mistake. A row that needs a collection or folder the target does not have cannot be ticked and names what is missing:
export again with that collection. The other groups (permissions, indexes, presets, flows) are still exported whole,
not filtered by the chosen collections.

## When something goes wrong

- All the changes of one apply run in a single transaction: if something fails halfway, no row is written.
- If either environment changed after the comparison, the apply is refused; click **Compare again**.
- A change that would remove your own admin access is refused.

> [!WARNING] The source admin token goes through the browser and the target server on every run. Use an `https` URL for
> the source; use `http` only inside a trusted internal network. With a file as the source, the target needs no token of
> the source.

## Related

- The target server blocks the addresses in [`IMPORT_IP_DENY_LIST`](/docs/configuration/files#import-from-url).
- API: [read the configuration state](/docs/api/backoffice#read-the-configuration-state) (the content of the export
  file), [compare](/docs/api/backoffice#compare-the-configuration-with-a-source-environment),
  [apply](/docs/api/backoffice#apply-the-selected-rows).

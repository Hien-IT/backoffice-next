The **Data Model** (in Settings) is where admins create collections and fields. Each collection is a table in the
database; each field is a column, together with how it is entered (interface) and shown (display) in the app.

## Opening the page

1. Click the **Settings** tile in the module block.
2. Choose **Data Model** in the sidebar.

![Data Model page: list of collections with products, and the system collections group at the end](./images/data-model-1.png)

## Creating a collection

1. Click the **+** button, enter the collection name (lowercase, no accents, with underscores) and choose the primary
   key type.
2. Choose the system fields you want ready-made (status, user created, date created...) and save.
3. Drag the collection to set its order in the Content menu, or move it into a folder.

## Adding and editing fields

1. Click a collection to open its page.
2. Click **Create Field**, choose a type (text, number, date, JSON, relation...), give it a name, then configure the
   interface, the display and the constraints.
3. Drag fields to change their order on the form; choose half or full width.
4. Click a field to edit it; the field's menu has a delete command. Deleting a field also deletes its column and data.

The **Validation** and **Conditions** of a field can also use the three
[case-insensitive operators](/docs/guides/content#filtering-without-case).

![products collection page: the fields id, status, name, sku, price, stock, min_stock and specs, with the Indexes card and the settings cards](./images/data-model-2.png)

Below the field list are the collection's settings cards: display, translations, archive, sort, and two cards that only
Backoffice has: [Indexes](/docs/guides/collection-indexes) and
[Content: Search, Import, Export](/docs/guides/collection-toggles).

> [!WARNING] Deleting a collection deletes the table and all the data in it. This cannot be undone.

## Changing the type and length of a field

With the Backoffice API on Postgres, MySQL or SQLite, a field that already holds data can change its type and length:
open the field, choose a new type in the **Type** box or edit the **Length** box (String fields) on the **Schema** tab,
then save. The Type box lists only the current type and the types it can change to on the database in use.

Before anything is sent, the app opens a confirmation dialog with the old and new type, the warning for that type pair,
and the default value, interface, display and indexes that will be removed. The database converts the existing values;
the change cannot be undone in the app. If the database refuses, the drawer stays open with the database's message and
the field keeps its type.

![Confirmation dialog that changes the type of price from Integer to Float, with the warning about lost precision and the Change Type button](./images/data-model-3.png)

The groups of the table below:

- **Safe**: every value converts, nothing is lost.
- **May be refused**: one value that cannot convert (for example the string `abc` to Integer) makes the database refuse
  the whole change, and nothing is changed.
- **Changes data**: the database converts every value without an error but can round numbers, cut text, drop the time
  or date part, or read values in the time zone of the database connection. The dialog names the risk of the chosen
  pair.

Postgres and MySQL:

| Current type | Safe | May be refused | Changes data |
| --- | --- | --- | --- |
| String | Text | Integer, Big Integer, Boolean, JSON | Float, Decimal, Date, Time, DateTime, Timestamp |
| Text | | Integer, Big Integer, Boolean, JSON | Float, Decimal, Date, Time, DateTime, Timestamp, String |
| Integer | Big Integer, String, Text | Decimal | Float |
| Big Integer | String, Text | Integer, Decimal | Float |
| Float | String, Text | | Integer, Big Integer, Decimal |
| Decimal | String, Text | | Integer, Big Integer, Float |
| Boolean | String, Text, Integer | | |
| Date | String, Text, DateTime | | Timestamp |
| Time | String, Text | | |
| DateTime | String, Text | | Date, Time, Timestamp |
| Timestamp | String, Text | | Date, Time, DateTime |
| UUID | String, Text | | |
| JSON | Text | | String |

SQLite has only safe pairs: String to Text; Integer to Big Integer, String, Text; Boolean to String, Text, Integer; Date
to DateTime, Timestamp; Big Integer, Float, Decimal, UUID and JSON to String, Text.

Reducing the length of a String field can cut longer text (Postgres) or be refused by the database (MySQL); SQLite keeps
the longer text. Increasing it loses nothing.

### Fields whose type cannot change

The Type box is locked, with a line under it giving the reason, when: the API is not Backoffice, the database is not
Postgres, MySQL or SQLite, the field belongs to a system collection, the field has no column (alias, group,
presentation), it is a relational field, the primary key, an auto-increment field, a generated column, or the current
type has no target type on that database (for example CSV).

### Indexes

Unique, plain, composite and trigram indexes of the [Indexes](/docs/guides/collection-indexes) card are still there
after the type change. Indexes that cannot exist on the new type (JSON on Postgres; Text and JSON on MySQL) and trigram
indexes when the new type is not String or Text are deleted; the dialog names each of them. They are deleted before the
type changes: if the database refuses, the app creates them again and tells which one could not be created again. In
the meantime the unique constraint does not apply, and a duplicate row added then makes creating it again fail.

### Limits

- Converting the data is up to the database; Backoffice does not check each row first.
- A large table can be locked while the type changes. Measured on Postgres with 10.2 million rows: Integer to Big
  Integer took 19 seconds and every read and write of that table waited until it was done; String to Text took under
  1 second.
- The type pair table is a measured list; other versions of Postgres and MySQL are taken to behave the same.
- MySQL outside its strict data mode can convert values that do not fit instead of refusing; the app cannot tell which
  mode it runs in.
- Places that use the field do not follow the new type: bookmarks and layout options (filters, sort), permissions,
  flows, display templates, form conditions, the sort and archive fields of the collection, and the collection field of
  an m2a relation. A bookmark whose filter no longer fits the new type makes the list page show an error with a reset
  button.

## Related

- API: [collections](/docs/api/collections#list-collections), [fields](/docs/api/fields#list-all-fields).

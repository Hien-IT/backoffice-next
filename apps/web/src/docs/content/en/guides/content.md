The **Content** module is where you work with data day to day: each collection (table) an admin creates in the Data
Model becomes an entry in the menu on the left, and each row of the table is an item you can view, create, edit or
delete. You only see the collections and fields your role is allowed to read.

## Opening the module

1. Click the **Content** tile in the module block at the top of the sidebar.
2. Choose a collection in the menu on the left, for example **Products**. The collection's bookmarks sit right under its
   name.

![Products collection list as a table: columns Product Name, Price, SKU and Status, with the search bar and filter button in the top corner](./images/content-1.png)

## Viewing, searching and filtering

- **Search**: type in the search box in the top corner; the list is filtered on every text field.
- **Filter**: click the **Filter** button, choose **Add Filter**, then pick a field, an operator and a value. Several
  conditions can be combined with "and" and "or" groups.
- **Layout**: open the right sidebar (the **i** button) to switch the layout between table, cards, calendar, kanban and
  map, and to choose columns and sorting. The calendar layout also has **Color Field**: pick a color picker field to
  paint each event in the color of its item.
- **Moving a kanban card on a touch screen**: hold the card for about half a second, then drag it; a quick swipe scrolls
  the board. The menu of the card also moves it to another group.
- **Pin column**: in the table layout, click the header of a column and choose **Pin column**. A pinned column moves to
  the start of the table and stays there while you scroll sideways; **Unpin column** puts it back in its place. The choice
  is remembered like the column widths. Pin only a few columns on a narrow screen: when they are wider than the screen,
  the other columns cannot be seen.
- **Bookmarks**: after filtering, click the bookmark icon next to the title to save this view under a name; the bookmark
  shows in the menu on the left.

Two kinds of filter that only Backoffice has are described on their own pages:
[filtering by a path in a JSON field](/docs/guides/json-path-filter) and
[comparing two fields](/docs/guides/field-compare-filter).

## Filtering without case

Text fields (types String, Text and CSV) have three more operators that ignore upper and lower case. They are in every
filter of the app, and on a path in a JSON field when its type is Text.

| Operator | Example with the value `aBc` | In the API |
|----------|------------------------------|------------|
| **Equals (insensitive)** | finds `ABC` and `abc` | `_ieq` |
| **Doesn't equal (insensitive)** | leaves out `ABC` and `abc`, keeps `abd` | `_nieq` |
| **Doesn't contain (insensitive)** | leaves out `xABCx`, keeps `abd` | `_nicontains` |

Items whose field is empty (null) match none of the three. Numbers and `true`, `false` typed as the value are compared as
text. `null` is read as "no value": equals then finds the empty items, doesn't equal the items that have a value.

- **Large collections**: the three operators cannot use the plain index of the field, so the database reads the whole
  table. On PostgreSQL 14 and later a [trigram index](/docs/guides/collection-indexes) on the field helps the equals
  operator: measured with 10 million items, about 3 seconds without the index and 0.23 seconds with it. The index does not
  help the other two.
- **Letters with accents** follow the rules of the database. PostgreSQL treats `Köln`, `KÖLN` and `köln` as the same.
  MySQL with the default collation of version 8 also ignores accents, so `Koln` matches too. SQLite only folds letters
  without accents, so `Köln` does not match `KÖLN`.
- **Permissions**: they cannot be used in the row filter of read, update and delete permissions. They can be used in the
  Validation and Conditions of a [field](/docs/guides/data-model#adding-and-editing-fields), in the Field Validation of a
  permission, and in the [import and export permissions](/docs/guides/import-export-permissions).

## The three Backoffice layouts

Besides the five layouts above, the item list of the Content module has **Tree**, **Timeline** and **Spreadsheet**. Choose
them in the **Layout** box of the right sidebar; their options are right under that box and are remembered like those of
the table. The Files and Users pages do not have these three layouts.

### Tree

For a collection with a many-to-one field that points to the collection itself, such as the parent of a category.

![Tree layout of the Categories collection: the first category is open and shows its children, each row has a drag handle and a menu](./images/content-3.png)

1. Choose the parent field in the options; it is already chosen when the collection has only one that fits.
2. Click the arrow of a row to open its children. Click the title to open the item.
3. Drag the handle at the start of a row to change the order or to move the item under another parent. The menu at the end
   of the row has the same moves for the keyboard: up, down, indent, outdent, to the root and **Move into…**.

Each drag or menu choice is **saved at once**; there is no Save button.

- While a search or filter is active, the result is a flat list and nothing can be dragged.
- Which rows are open is not remembered.
- Changing the order needs a sort field on the collection. The numbers start again in each level, so sorting by hand in
  the table layout later can change the order in the tree.
- Items in a parent loop (A is the parent of B, B is the parent of A) do not show in the tree.
- A collection with many items needs an [index](/docs/guides/collection-indexes) on the parent field to open rows fast.

### Timeline

For a collection with at least one date field.

![Timeline layout of the Campaigns collection: four campaigns on a twelve-month axis, one of them a diamond milestone, with the line of today](./images/content-4.png)

1. Choose the start date field; an end date field and a color field are optional.
2. Choose **Day**, **Week**, **Month** or **Quarter**, then use the previous, next and **Today** buttons to change the
   period.
3. Click a bar to open its item, or switch to **Table** to see the same items as a table.

An item without an end date, or with one that is not after its start date, is a diamond. An item without a start date does
not show and is counted next to the number of items. At most 500 items show at a time; the page tells you when there are
more. This layout is for viewing only: bars cannot be dragged to change dates.

### Spreadsheet

Like the table layout, pinned columns included, with cells you edit in place.

![Spreadsheet layout of the Products collection: two changed price cells with a corner mark, one cell being edited, the Save bar above and the last row with a waiting box in each column](./images/content-5.png)

1. Double-click a cell, or select it and press **Enter** or **F2**. Press **Enter** or click outside the cell to keep the
   value, **Esc** to cancel, **Tab** to go to the next cell.
2. Click a dashed box in the last row of the table and type to add a new item. Each box has the name of its column.
3. Click **Save Changes** to write everything, or **Discard** to drop it.

Changes are **saved only when you click Save Changes**. While some are not saved, the page asks before you go to another
page, change the sorting, search, filter or leave, and the delete, archive, batch edit and import buttons are off. When
something is wrong, the cell is marked and your changes stay so that you can fix them.

- Edited in place: text, numbers, yes or no, dates and times, and choice lists. For relations, files, JSON, rich text and
  fields with display conditions, open the item (the button at the end of the row).
- Several cells cannot be pasted at once, and there is no drag to fill.
- New items are saved first, then the changed ones. When the second part is refused, the page says that the new items were
  created.

## Creating, editing and deleting items

1. Click the **+** button in the top corner to create a new item, or click a row to open an item.
2. Fill in the fields of the form. Fields marked with `*` are required. If you type the id of the item yourself (a string
   id), it may only have unaccented Latin letters, digits, `-`, `_`, `.` and `:`, for example `order_01`; an error shows as
   soon as you leave the id field.
3. Click the save button (the check mark) in the top corner: the item is saved and the list opens again. The three-dot
   button next to it has the other ways to save, such as **Save and Create New** or **Save as Copy**.
4. To delete, open the item and click the trash icon, or select several rows in the list and click delete.

![Item page: form with Status, Product Name, SKU, Price, Stock, Minimum Stock and the JSON field Specs](./images/content-2.png)

The right sidebar of the item page has the edit history (revisions), comments, manually triggered flows and version
comparison.

> [!NOTE] An admin can hide the search box, the import part or the export part of each collection: see
> [Search, Import and Export Toggles](/docs/guides/collection-toggles).

### Choosing what the save button does

An admin chooses what the save button does after saving, for the whole project: open **Settings**, the field **Default
Save Action** (right after **Default Language**), choose an entry and save the page.

| Entry | After saving |
| --- | --- |
| **Save and Quit** | Opens the list again. An empty field does the same |
| **Save and Stay** | Stays on the saved item |
| **Save and Create New** | Opens a blank form for the next item |

- The name of the save button is what it will do; hover it to see the name. The three-dot menu leaves that action out and
  keeps the other ways to save.
- Other people get the new choice the next time they load the page. When the server caches answers, this can take up to 5
  minutes.
- For someone who may not create items, **Save and Create New** becomes **Save and Quit**. A collection with a single
  item (a singleton) always stays on its page.
- When you may not read the item you have just created, the list opens instead of that item.
- On the blank form that opens after **Save and Create New**, the save button is off until you enter something, so one
  click too many does not create an empty item.

The shortcuts on the item page do not follow this choice (`⌘` instead of `Ctrl` on macOS):

| Keys | What they do |
| --- | --- |
| `Ctrl` + `S` | Save and stay on the item |
| `Ctrl` + `Shift` + `S` | Save and create a new item |

## Related

- API: [list items](/docs/api/items#list-items), [create an item](/docs/api/items#create-an-item).
- Configuration: default and maximum number of items per page in
  [Query and user limits](/docs/configuration/security#query-and-user-limits).

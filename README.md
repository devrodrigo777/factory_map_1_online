# Factory Map · LOTO

Interactive 2D map of the factory floor to **track LOTO lockouts** (who locked, when, history, KPIs).
**React + Node + SQLite, 100% offline.**

## What's new (LOTO)

- **Lockout records with free-form fields**: create, rename and delete fields (Equipment, Sector, Locked by, Date… or any others) under *Fields and KPIs*. Assign a *role* to the fields the system needs to understand (equipment, sector, locked by, lock date, unlock date).
- **Excel import that appends**: *Import Excel* reads an `.xlsx` file, and you map each column to an existing field, create new fields or ignore it. Nothing is replaced; rows identical to existing records are skipped (optional), and every import can be **undone**.
- **Padlocks on the map**: under *Plants and areas*, select an area, check *Show padlock* and write the filter for its records:
  - **macro** area: `[Sector] == "Production"` → the padlock appears if there is any active lockout in the sector and, when clicked, lists all locked equipment;
  - **detail** area: `[Sector] == "Production" and [Equipment] == "Laser cutter"`.
  You choose which columns are shown on click. The map refreshes automatically every 30 s.
- **BI-style expressions** (calculated fields, filters, "active" definition, KPIs): `daysSince([Lock date]) > 7`, `oneOf([Sector], "A", "B")`, `if(cond, a, b)`… Help is built into the field, with a live test showing how many records match.
- **Dashboard**: active lockouts, locked equipment, oldest lockout, average time, custom KPIs, charts by group (choose the field), by month, average duration, and who locked the most.
- **Records**: table with search, filter, sorting, create/edit/delete and an *Unlock* button.

A lockout is **active** while the "Unlock date" role field is empty (or according to the expression you define).

- **Viewer** (`/`): pan/zoom with mouse and touch (pinch), clickable areas, animated zoom to the area and transition to the detail image, breadcrumb and a back button (which "zooms out" back to the originating area).
- **Admin** (`/admin`): upload/replace images, draw areas (polygon or rectangle), adjust vertices, move areas, and set name, code, description, color, opacity, label and **which image to open on click**. Any image can have areas that lead to other images (unlimited levels).

## Requirements

Node.js 18 or higher. Installing dependencies (`npm install`) requires internet **once**; after that, the system runs with no network at all (no CDN, fonts or external APIs).

## Performance (100k+ records)

Records are kept in an **in-memory cache** that is built once and updated incrementally on every edit. The map, dashboard, table and searches respond in a few milliseconds even with 100k records (measured: map ≈ 15 ms, dashboard ≈ 2 ms, 10 TVs refreshing together ≈ 0.3 s in total). The first query after the server starts builds the cache (≈ 1 s with 100k records). Memory usage: ≈ 400 MB with 100k records. Excel reading is **streamed** (100k-row files don't exhaust memory), and backup and Excel export don't block the system either.

## Settings (*Settings*, admin only)

- **Padlock color by lockout age**: configurable ranges (e.g. blue < 24 h, yellow > 24 h, orange > 72 h, red > 7 days). The color follows the **oldest** active lockout in the area, and the map shows a legend. It also sets the **recurrence** window (default 7 days).
- **Automatic backup**: on/off, daily at a set time or every N hours, data only or data + settings, how many to keep, **copy to another folder** (network/USB drive, with a *Test folder* button), status of the last and next backup, and *Back up now*.
- **Automatic import**: the system watches a folder and imports each `.xlsx` using an import profile (chosen, or the best match). Imported files go to `importados/` (or are deleted), and problematic ones go to `erros/` with the reason logged. It rejects files whose columns match less than the configured minimum. Files still being copied (modified < 10 s ago) are waited for.
- **Automatic task log** with the result of each run.

## History per equipment (padlock's *History* tab)

Clicking the padlock opens two tabs: **Lockouts** (active, with age and range color) and **History**: period KPIs, **most locked equipment**, **recurrence** (a new lockout within N days of the previous unlock, with the average time between lockouts) and a **timeline** per equipment. The dashboard also shows the most locked equipment and recurrence. There is a **PDF** button on the tab itself.

## Record change history

Every creation, edit, unlock and deletion stores who did it, when, and the **before and after value** of each field. In *Records*, the clock button shows a record's history; *Recent changes* shows the overall feed (including deletions). Imported records show which file they came from.

## PDF reports (*Reports*)

A4 landscape PDFs, ready to print: **Active lockouts** (shift handover, with color-coded age), **History by period** (KPIs, rankings, recurrence and details; filter by sector) and **Area/equipment sheet** (timeline included). You choose the table columns.

## Login and access roles

On **first access** the system asks you to create the administrator. After that, under *Users*, the administrator registers people and chooses their role:

| Role | What they can do |
|---|---|
| **Viewer** | view the map, padlocks, dashboard and records (read-only) |
| **Operator** | everything above + create/edit records, register unlocks, import Excel and manage import profiles |
| **Administrator** | everything: plants and areas, fields, KPIs, users, backup and restore |

- **Public view (optional)**: for TVs/kiosks, *Users → Map screen without login* exposes only the map, padlocks and lockouts per area, read-only. Everything else requires login.
- **Activity log**: every change action (who, what, when) is recorded and shown under *Users*. Records also store who created them.
- **Forgot the administrator password?** On the server: `npm run user -- admin NewPassword123` (creates or resets, with the admin role).
- Security: passwords hashed with scrypt, httpOnly cookie session (14 days), temporary lockout after failed attempts. If access is over plain HTTP on the internal network, traffic is not encrypted; for anything more exposed, put the system behind an HTTPS proxy.

## Backup and restore (*Backup*)

- **Data only**: records and import history.
- **Data + settings**: everything above + plants and images, areas/padlocks, fields, KPIs, import profiles and settings. Optionally includes users (with encrypted passwords).
- **Daily automatic backup** (full) in `server/data/backups/`, keeping the last 14 (`BACKUP_KEEP` changes this).
- **Restore**: from a `.zip` file or from a backup stored on the server. A data backup can **replace** or **append** (without duplicating). Before any restore, the system automatically creates a safety backup of the current state.
- **Export records (Excel)**: spreadsheet with all records and the state of each one.
- To move the system to another computer: full backup → install → restore.

## Daily import: import profiles

In the *Map the columns* step, save the mapping as a **profile** (e.g. "Daily lockouts"). The profile stores the mapping by **column name** (not position) and the option to ignore duplicates. For the next files:

1. choose the `.xlsx`; the system **automatically applies the best-matching profile** for the columns;
2. if everything was recognized, the mapping comes already collapsed: just click **Import**;
3. new columns in the file, or columns missing compared to the profile, are flagged.

Re-importing the same file doesn't duplicate anything, and fields created by one import are reused in later ones.

## How to run

```bash
npm install
npm run seed     # optional: creates a sample plant with one detail level
npm run dev      # development: web at http://localhost:5173, API at :3001
```

Production (a single process serving both the API and the site):

```bash
npm run build
npm start        # http://localhost:3001  (PORT=8080 npm start to change the port)
```

The server listens on `0.0.0.0`: tablets and phones on the same network can open `http://PC-IP:3001`.

## How to use the admin

1. **Upload image** → general plant (the first one becomes the home screen). Also upload the detail images.
2. Choose **Polygon** (tap to place corners; tap the first point or *Finish* to close) or **Rectangle** (two taps on opposite corners).
3. With the area selected: drag the points to adjust, drag the light points on the edges to create new corners, double-click/tap a point to remove it, and drag the area body to move it.
4. In the right panel, choose **On click, open** to select the detail image.
5. **Save**. Shortcuts: `Esc` cancels, `Enter` closes the polygon, `Backspace` removes the last point, `Delete` deletes the area.

## Structure

```
server/src/db.js      SQLite database (better-sqlite3) + migrations via PRAGMA user_version
server/src/index.js   REST API, image upload, serves client/dist
server/src/seed.js    sample data
server/data/          factory.db + uploads/  (back up by copying this folder)
client/src/hooks/usePanZoom.js   mouse/touch gestures and animations
client/src/components/MapStage   image + SVG layer of areas
client/src/components/Editor     admin area editor
client/src/pages/Viewer          viewer screen and transitions between images
```

## API

| Method | Route | Description |
|---|---|---|
| POST | `/api/auth/login` · `/auth/logout` · `/auth/setup` | authentication |
| GET/POST/PATCH/DELETE | `/api/users` | users (admin) |
| GET/POST | `/api/backup/*`, `/api/export/records.xlsx` | backup, restore, export |
| GET/POST/DELETE | `/api/import-profiles` | import profiles |
| GET/PUT | `/api/config` · POST `/api/jobs/backup/run`, `/api/jobs/import/run` | settings and automatic tasks (admin) |
| GET | `/api/areas/:id/history`, `/api/records/:id/history`, `/api/history/recent` | history per equipment and of changes |
| GET | `/api/reports/active.pdf`, `/reports/period.pdf`, `/reports/area/:id.pdf` | PDF reports |
| GET | `/api/maps` | list plants (with area count) |
| GET | `/api/maps/root` | home plant + areas |
| GET | `/api/maps/:id` | plant + areas |
| POST | `/api/maps` | upload image (`multipart`: `image`, `name`) |
| PATCH | `/api/maps/:id` | `{ name }` and/or `{ is_root: true }` |
| PUT | `/api/maps/:id/image` | replace the image (areas are kept) |
| PUT | `/api/maps/:id/areas` | replace all areas of the plant |
| DELETE | `/api/maps/:id` | delete plant and image |
| GET | `/api/maps/:id/lock-status` | active lockouts per area with a padlock |
| GET | `/api/areas/:id/records` | area records (`?history=1` includes closed ones) |
| GET/POST/PUT/DELETE | `/api/records` | lockout records |
| GET/POST/PATCH/DELETE | `/api/fields` | fields (free-form, calculated, roles) |
| GET/POST/PATCH/DELETE | `/api/kpis` | custom KPIs |
| POST | `/api/expr/test` | test an expression |
| GET | `/api/stats` | dashboard numbers |
| POST | `/api/import/preview`, `/api/import` | Excel import (appends) |
| GET/DELETE | `/api/imports` | import history / undo import |

## Data model

- `maps(id, name, image, width, height, is_root, ...)`
- `areas(id, map_id, name, code, description, points, color, opacity, show_label, target_map_id, sort_order, lock_filter, show_lock, display_fields)`
- `users` · `sessions` · `audit_log` · `import_profiles` · `record_history` · `job_log`
- `fields(key, label, type, role, expr, visible, sort_order)` · `records(data JSON, hash, import_id)` · `imports` · `kpis` · `settings`

Points are stored **normalized (0 to 1)**, so they remain correct if the image is replaced by another with a different resolution (but the same aspect ratio).

## Next steps

- Custom access roles (currently there are 3 fixed ones).

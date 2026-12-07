# filament-tracker data snapshots

This orphan branch holds nightly JSON snapshots of the live filament
database. It shares no history with `main`. The home server's
`scripts/backup-data.sh` (on `main`) writes `filament-data.json` from
`GET /api` and commits only when something changed, so `git log -p` here is
the change history of the data.

## Restore

Grab the snapshot you want:

    git show data:filament-data.json > filament-data.json
    git show <commit>:filament-data.json > filament-data.json   # an older one

Then use **Import Data** in the app bar and pick that file. It replaces
the filaments, flush volumes and next sample ID in the running app.

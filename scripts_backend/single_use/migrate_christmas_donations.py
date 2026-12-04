#!/usr/bin/env python3
"""Migrate legacy Christmas donations into per-UUID, per-year files.

Dry-run by default. Run with --apply while the server is stopped.
The legacy file is retained; existing year entries are never overwritten.
"""

import argparse
import json
from pathlib import Path
from uuid import UUID

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "world/customnpcs/scripts/data_auto"


def load_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--year", type=int, default=2025)
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--source", type=Path, default=DATA / "christmas_elf_donations.json")
    parser.add_argument("--uuid-map", type=Path, help="Optional JSON object mapping player names to UUIDs")
    args = parser.parse_args()

    names = {}
    cache = ROOT / "usercache.json"
    if cache.exists():
        for entry in load_json(cache):
            names.setdefault(entry["name"].lower(), set()).add(str(UUID(entry["uuid"])))
    jobs = DATA / "jobs.json"
    if jobs.exists():
        for uuid, entry in load_json(jobs).items():
            if entry.get("Name"):
                names.setdefault(entry["Name"].lower(), set()).add(str(UUID(uuid)))
    if args.uuid_map:
        for name, uuid in load_json(args.uuid_map).items():
            names[name.lower()] = {str(UUID(uuid))}

    year = str(args.year)
    pending = {}
    errors = []
    for name, entry in load_json(args.source).items():
        candidates = names.get(name.lower(), set())
        if len(candidates) != 1:
            errors.append(f"{name}: missing or ambiguous UUID")
            continue
        uuid = next(iter(candidates))
        path = DATA / "christmas_elf_donations" / f"{uuid}.json"
        data = pending.get(path)
        if data is None:
            data = load_json(path) if path.exists() else {}
        migrated = dict(entry, name=name)
        if year in data:
            if data[year] != migrated:
                errors.append(f"{name}: conflicting existing {year} entry")
            else:
                print(f"{name}: already migrated")
            continue
        data[year] = migrated
        pending[path] = data
        print(f"{name} -> {path.name} ({year})")

    if errors:
        print("\n".join(errors))
        print("No files written. Resolve conflicts or supply --uuid-map.")
        return 1

    if args.apply:
        for path, data in pending.items():
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(json.dumps(data, ensure_ascii=False, indent=4) + "\n", encoding="utf-8")
    print(f"{len(pending)} files {'written' if args.apply else 'to write (dry-run)'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

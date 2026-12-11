"""Writes the warehouse tables as Delta Lake tables. Run by scripts/lakehouse.mjs, which sends the rows on standard input.

python lakehouse_write.py <folder>        needs the packages in lakehouse-requirements.txt

Each run replaces a table's contents as a new version. Earlier versions stay readable.
"""
import json
import sys

from arro3.core import Array, DataType, Table
from deltalake import DeltaTable, write_deltalake

COUNTS = [("reported", DataType.int32()), ("solved", DataType.int32()), ("built_at", DataType.string())]
TABLES = {
    "monthly": [("area", DataType.string()), ("sample", DataType.bool()), ("month", DataType.string()), *COUNTS],
    "categories": [("area", DataType.string()), ("sample", DataType.bool()), ("category", DataType.string()), *COUNTS],
}


def main(folder: str):
    tables = json.loads(sys.stdin.buffer.read())
    for name, columns in TABLES.items():
        rows = tables[name]
        data = Table.from_pydict({column: Array([r[column] for r in rows], type=kind) for column, kind in columns})
        write_deltalake(f"{folder}/{name}", data, mode="overwrite")
        print(f"{name}: version {DeltaTable(f'{folder}/{name}').version()}, {len(rows)} rows")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    main(sys.argv[1])

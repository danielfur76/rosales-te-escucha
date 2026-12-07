#!/usr/bin/env python3
"""Aplica la migración y carga db/seed.sql en la base local de docker compose."""

from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
SEED = ROOT / "db" / "seed.sql"
MIGRATION = ROOT / "migrations" / "001_init.sql"

BASE_CMD = [
    "docker",
    "compose",
    "exec",
    "-T",
    "db",
    "psql",
    "-U",
    "postgres",
    "-d",
    "denuncias",
]


def run_psql(sql: str | None, description: str, extra_args: list[str] | None = None) -> str:
    cmd = BASE_CMD + ["-v", "ON_ERROR_STOP=1"] + (extra_args or [])
    result = subprocess.run(cmd, input=sql, text=True, capture_output=True)
    if result.returncode != 0:
        print(result.stdout, file=sys.stderr)
        print(result.stderr, file=sys.stderr)
        raise SystemExit(f"Error aplicando {description}")
    return result.stdout


def scalar(sql: str) -> str:
    return run_psql(None, "consulta", ["-tA", "-c", sql]).strip()


def main() -> None:
    run_psql(MIGRATION.read_text(encoding="utf-8"), "migrations/001_init.sql")

    count = scalar("SELECT COUNT(*) FROM reclamos;")
    if int(count) > 0:
        print(f"Seed omitido: ya existen {count} reclamos.")
        return

    print(run_psql(SEED.read_text(encoding="utf-8"), "db/seed.sql"))


if __name__ == "__main__":
    main()

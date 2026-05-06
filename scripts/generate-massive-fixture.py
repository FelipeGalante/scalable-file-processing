#!/usr/bin/env python3
import argparse
import os
import tempfile


def build_line(i: int) -> bytes:
    # Keep the fixture aligned with the processor examples: one 4-digit number per line.
    # The values cycle deterministically from 0000 through 9999.
    value = i % 10000
    return f"{value:04d}\n".encode("utf-8")


def ensure_fixture(path: str, size_gb: int) -> None:
    target_bytes = size_gb * 1024 * 1024 * 1024
    if os.path.exists(path):
        existing = os.path.getsize(path)
        if existing == target_bytes:
            with open(path, "rb") as f:
                first_line = f.readline().decode("utf-8", errors="ignore").strip()
            if len(first_line) == 4 and first_line.isdigit():
                print(f"Fixture already exists with expected size and format: {path} ({existing} bytes)")
                return
            print(f"Fixture exists with expected size but wrong format ({first_line!r}); regenerating.")
        else:
            print(f"Fixture exists but size mismatch ({existing} != {target_bytes}), regenerating.")

    os.makedirs(os.path.dirname(path), exist_ok=True)
    fd, tmp_path = tempfile.mkstemp(prefix="fixture-", suffix=".ndjson", dir=os.path.dirname(path))
    os.close(fd)

    written = 0
    line_no = 0
    with open(tmp_path, "wb") as f:
        while written < target_bytes:
            line = build_line(line_no)
            remaining = target_bytes - written
            if len(line) <= remaining:
                f.write(line)
                written += len(line)
                line_no += 1
                continue

            # Finish exactly at target size while preserving line-oriented format.
            filler_len = remaining - 1
            if filler_len < 0:
                filler_len = 0
            if filler_len > 0:
                f.write(b"9" * filler_len)
            f.write(b"\n")
            written = target_bytes

    os.replace(tmp_path, path)
    print(f"Generated fixture: {path} ({target_bytes} bytes)")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--path", required=True)
    parser.add_argument("--size-gb", type=int, required=True)
    args = parser.parse_args()
    ensure_fixture(args.path, args.size_gb)


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Verify Cursor connector mcp.json ships a concrete cloud URL (agentic check).

Exit 0 when every listed mcp.json uses https://factory.o-matic.ai/mcp and
contains no ${...} placeholders. Exit 1 otherwise.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
DEFAULT = "https://factory.o-matic.ai/mcp"
PATHS = [
    REPO / "hosts/cursor/bundled/mcp.json",
    REPO / "hosts/cursor/fallback/omatic-server-connection/mcp.json",
]


def main() -> int:
    failed = False
    for path in PATHS:
        if not path.is_file():
            print(f"MISSING {path}")
            failed = True
            continue
        data = json.loads(path.read_text())
        servers = data.get("mcpServers") or {}
        url = (servers.get("omatic-server") or {}).get("url")
        if url != DEFAULT:
            print(f"BAD_URL {path}: {url!r} (want {DEFAULT})")
            failed = True
        elif "${" in url:
            print(f"PLACEHOLDER {path}: {url!r}")
            failed = True
        else:
            print(f"OK {path.relative_to(REPO)} -> {url}")
        plugin = path.parent / ".cursor-plugin" / "plugin.json"
        if plugin.is_file():
            manifest = json.loads(plugin.read_text())
            if "variables" in manifest:
                print(f"VARIABLES_PRESENT {plugin} (Configure UI risk)")
                failed = True
            else:
                print(f"OK no variables in {plugin.relative_to(REPO)}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())

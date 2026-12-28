#!/usr/bin/env python3
"""Build a zero-Docker static dependency map of AcademyOS.

Scans:
  - apps/web/src/app/**/page.tsx        (page routes -> components)
  - apps/web/src/app/api/**/route.ts    (API routes -> methods, actions, libs, RPCs)
  - apps/web/src/components/**/*.{ts,tsx}
  - apps/web/src/lib/**/*.ts
  - supabase/migrations/**/*.sql        (latest definition per SQL function/RPC)

Outputs:
  - docs/app-map.json
  - docs/APP_MAP.md
"""
from __future__ import annotations

import json
import re
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WEB_SRC = ROOT / "apps" / "web" / "src"
APP_DIR = WEB_SRC / "app"
API_DIR = APP_DIR / "api"
COMP_DIR = WEB_SRC / "components"
LIB_DIR = WEB_SRC / "lib"
MIG_DIR = ROOT / "supabase" / "migrations"

OUT_JSON = ROOT / "docs" / "app-map.json"
OUT_MD = ROOT / "docs" / "APP_MAP.md"

SKIP_TEST_RE = re.compile(r"\.(test|spec)\.(ts|tsx)$")

IMPORT_RE = re.compile(
    r"""(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]""",
    re.MULTILINE,
)
DYNAMIC_IMPORT_RE = re.compile(r"""import\(\s*['"]([^'"]+)['"]\s*\)""")
HTTP_METHOD_RE = re.compile(
    r"""export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b"""
    r"""|export\s+const\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s*="""
)
API_PATH_RE = re.compile(r"""['"`](/api/[a-zA-Z0-9_/\-]+)(?:[?'"`])""")
# Matches .rpc('fn_name'), callRpc('fn_name'), rpc: 'fn_name', and quoted RPC names ending in _v\d+
RPC_CALL_RE = re.compile(
    r"""(?:\.\s*rpc\s*(?:<[^>]+>)?\s*\(\s*['"]([a-zA-Z0-9_]+)['"])"""
    r"""|(?:\brpc(?:Name)?\s*[:=]\s*['"]([a-zA-Z0-9_]+)['"])"""
    r"""|(?:\bcall[A-Za-z]*Rpc\s*\(\s*['"]([a-zA-Z0-9_]+)['"])"""
)
ACTION_CASE_RE = re.compile(
    r"""(?:case\s+['"]([a-zA-Z0-9_\-:]+)['"]\s*:)"""
    r"""|(?:action\s*===?\s*['"]([a-zA-Z0-9_\-:]+)['"])"""
    r"""|(?:action\s*:\s*['"]([a-zA-Z0-9_\-:]+)['"])"""
    r"""|(?:z\.literal\(\s*['"]([a-zA-Z0-9_\-:]+)['"]\s*\))"""
    r"""|(?:['"]action['"]\s*:\s*['"]([a-zA-Z0-9_\-:]+)['"])"""
)
CREATE_FN_RE = re.compile(
    r"""\bCREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+(?:([a-zA-Z0-9_]+)\.)?([a-zA-Z0-9_]+)\s*\(""",
    re.IGNORECASE,
)
DROP_FN_RE = re.compile(
    r"""\bDROP\s+FUNCTION\s+(?:IF\s+EXISTS\s+)?(?:([a-zA-Z0-9_]+)\.)?([a-zA-Z0-9_]+)\b""",
    re.IGNORECASE,
)
NON_ACTION_NOISE = {
    "string",
    "number",
    "boolean",
    "object",
    "GET",
    "POST",
    "PUT",
    "PATCH",
    "DELETE",
    "error",
    "ok",
    "success",
    "failed",
    "pending",
    "true",
    "false",
    "null",
    "undefined",
}


def rel(path: Path) -> str:
    return path.relative_to(ROOT).as_posix()


def rel_src(path: Path) -> str:
    return path.relative_to(WEB_SRC).as_posix()


def read_text(path: Path) -> str:
    try:
        return path.read_text(encoding="utf-8", errors="ignore")
    except OSError:
        return ""


def strip_sql_comments(sql: str) -> str:
    sql = re.sub(r"/\*[\s\S]*?\*/", "", sql)
    sql = re.sub(r"--[^\n]*", "", sql)
    return sql


def resolve_ts_import(spec: str, source_file: Path) -> str | None:
    if spec.startswith("@/"):
        base = WEB_SRC / spec[2:]
    elif spec.startswith("."):
        base = (source_file.parent / spec).resolve()
        try:
            base.relative_to(WEB_SRC)
        except ValueError:
            return None
    else:
        return None

    candidates = [
        base,
        base.with_suffix(".ts"),
        base.with_suffix(".tsx"),
        base / "index.ts",
        base / "index.tsx",
    ]
    for cand in candidates:
        if cand.is_file():
            return rel_src(cand)
    return None


def extract_imports(text: str, source_file: Path) -> list[str]:
    found: set[str] = set()
    for match in IMPORT_RE.finditer(text):
        resolved = resolve_ts_import(match.group(1), source_file)
        if resolved:
            found.add(resolved)
    for match in DYNAMIC_IMPORT_RE.finditer(text):
        resolved = resolve_ts_import(match.group(1), source_file)
        if resolved:
            found.add(resolved)
    return sorted(found)


def extract_api_paths(text: str) -> list[str]:
    paths: set[str] = set()
    for match in API_PATH_RE.finditer(text):
        p = match.group(1).rstrip("/")
        if p.startswith("/api/"):
            paths.add(p)
    return sorted(paths)


def extract_rpcs(text: str, known_rpcs: set[str]) -> list[str]:
    found: set[str] = set()
    for match in RPC_CALL_RE.finditer(text):
        name = match.group(1) or match.group(2) or match.group(3)
        if name:
            found.add(name.lower())
    # Also catch quoted references to known SQL functions (handles wrapper helpers & tables)
    for match in re.finditer(r"""['"]([a-zA-Z0-9_]+)['"]""", text):
        token = match.group(1).lower()
        if token in known_rpcs and ("_" in token or re.search(r"_v\d+$", token)):
            found.add(token)
    return sorted(found)


def extract_actions(text: str) -> list[str]:
    found: set[str] = set()
    for match in ACTION_CASE_RE.finditer(text):
        name = next((g for g in match.groups() if g), None)
        if name and name not in NON_ACTION_NOISE and len(name) <= 48:
            found.add(name)
    return sorted(found)


def classify_portal(route: str) -> str:
    if route.startswith("/[locale]/platform"):
        return "Platform Owner"
    if "/guardian" in route:
        return "Guardian"
    if "/trainer/" in route or route.endswith("/trainer"):
        return "Trainer"
    if route.startswith("/[locale]/workspace/[academy]/"):
        return "Academy Owner"
    if route == "/[locale]/workspace" or route == "/[locale]/workspace/[academy]":
        return "Workspace Hub"
    if route.startswith("/prepared-"):
        return "Prepared / Offline"
    if any(k in route for k in ("sign-in", "invitation", "service-setup")):
        return "Auth / Onboarding"
    return "Public / Other"


def scan_migrations() -> dict[str, dict]:
    rpcs: dict[str, dict] = {}
    if not MIG_DIR.is_dir():
        return rpcs
    for sql_file in sorted(MIG_DIR.glob("*.sql")):
        fname = rel(sql_file)
        text = strip_sql_comments(read_text(sql_file))
        for match in DROP_FN_RE.finditer(text):
            schema = (match.group(1) or "public").lower()
            name = match.group(2).lower()
            if name in rpcs:
                rpcs[name]["dropped_in"] = fname
        for match in CREATE_FN_RE.finditer(text):
            schema = (match.group(1) or "public").lower()
            name = match.group(2).lower()
            if name not in rpcs:
                rpcs[name] = {
                    "name": name,
                    "schema": schema,
                    "latest_migration": fname,
                    "migrations": [fname],
                    "dropped_in": None,
                }
            else:
                rpcs[name]["schema"] = schema
                rpcs[name]["latest_migration"] = fname
                rpcs[name]["dropped_in"] = None
                if fname not in rpcs[name]["migrations"]:
                    rpcs[name]["migrations"].append(fname)
    return rpcs


def scan_files(base: Path, exts: tuple[str, ...]) -> list[Path]:
    if not base.is_dir():
        return []
    out: list[Path] = []
    for p in sorted(base.rglob("*")):
        if p.is_file() and p.suffix in exts and not SKIP_TEST_RE.search(p.name):
            out.append(p)
    return out


def main() -> None:
    rpcs = scan_migrations()
    known_rpc_names = set(rpcs.keys())

    # 1. Scan lib modules
    libs: dict[str, dict] = {}
    for p in scan_files(LIB_DIR, (".ts", ".tsx")):
        key = rel_src(p)
        text = read_text(p)
        libs[key] = {
            "path": rel(p),
            "imports": extract_imports(text, p),
            "api_calls": extract_api_paths(text),
            "rpcs": extract_rpcs(text, known_rpc_names),
            "actions": extract_actions(text),
        }

    # 2. Scan components
    components: dict[str, dict] = {}
    # Next also supports components colocated with the page that imports them.
    special = {"page", "layout", "error", "global-error", "not-found", "loading", "template", "default"}
    colocated = [p for p in scan_files(APP_DIR, (".tsx",)) if p.stem not in special]
    for p in scan_files(COMP_DIR, (".ts", ".tsx")) + colocated:
        key = rel_src(p)
        text = read_text(p)
        components[key] = {
            "path": rel(p),
            "imports": extract_imports(text, p),
            "api_calls": extract_api_paths(text),
            "rpcs": extract_rpcs(text, known_rpc_names),
            "actions": extract_actions(text),
            "used_by_routes": [],
        }

    # 3. Scan API routes
    apis: dict[str, dict] = {}
    for p in sorted(API_DIR.rglob("route.ts")) if API_DIR.is_dir() else []:
        rel_route = p.parent.relative_to(APP_DIR).as_posix()
        route = "/" + rel_route
        text = read_text(p)
        methods = sorted(
            {
                m.group(1) or m.group(2)
                for m in HTTP_METHOD_RE.finditer(text)
                if (m.group(1) or m.group(2))
            }
        )
        direct_imports = extract_imports(text, p)
        direct_rpcs = set(extract_rpcs(text, known_rpc_names))
        direct_actions = set(extract_actions(text))
        # Expand 1 hop into non-hub imported lib files to catch RPCs/actions delegated to lib/
        HUB_LIBS = {"lib/onboarding-gateway.ts", "lib/onboarding-server.ts"}
        lib_deps: set[str] = set()
        for imp in direct_imports:
            if imp in libs:
                lib_deps.add(imp)
                if imp in HUB_LIBS:
                    continue
                direct_rpcs.update(libs[imp]["rpcs"])
                direct_actions.update(libs[imp]["actions"])
                for imp2 in libs[imp]["imports"]:
                    if imp2 in libs:
                        lib_deps.add(imp2)
                        if imp2 not in HUB_LIBS:
                            direct_rpcs.update(libs[imp2]["rpcs"])
        apis[route] = {
            "route": route,
            "file": rel(p),
            "methods": methods,
            "imports": direct_imports,
            "lib_deps": sorted(lib_deps),
            "actions": sorted(direct_actions)[:40],
            "rpcs": sorted(direct_rpcs),
            "callers": [],
        }

    # 4. Track API callers & RPC callers
    rpc_callers: dict[str, set[str]] = defaultdict(set)
    for route, info in apis.items():
        for rpc in info["rpcs"]:
            rpc_callers[rpc].add(f"api:{route}")
    for key, info in libs.items():
        for rpc in info["rpcs"]:
            rpc_callers[rpc].add(f"lib:{info['path']}")
        for api in info["api_calls"]:
            if api in apis and info["path"] not in apis[api]["callers"]:
                apis[api]["callers"].append(info["path"])
    for key, info in components.items():
        for rpc in info["rpcs"]:
            rpc_callers[rpc].add(f"component:{info['path']}")
        for api in info["api_calls"]:
            if api in apis and info["path"] not in apis[api]["callers"]:
                apis[api]["callers"].append(info["path"])

    for name, info in rpcs.items():
        info["callers"] = sorted(rpc_callers.get(name, set()))

    # 5. Scan page routes & trace transitive components -> APIs -> RPCs
    routes: dict[str, dict] = {}
    for p in sorted(APP_DIR.rglob("page.tsx")) if APP_DIR.is_dir() else []:
        rel_dir = p.parent.relative_to(APP_DIR).as_posix()
        route = "/" if rel_dir == "." else "/" + rel_dir
        text = read_text(p)
        direct_imports = extract_imports(text, p)

        # BFS up to 3 hops through components & libs
        visited_comp: set[str] = set()
        visited_lib: set[str] = set()
        queue: list[tuple[str, int]] = [(imp, 1) for imp in direct_imports]
        page_apis: set[str] = set(extract_api_paths(text))
        page_actions: set[str] = set(extract_actions(text))
        page_rpcs: set[str] = set(extract_rpcs(text, known_rpc_names))

        while queue:
            node, depth = queue.pop(0)
            if depth > 3:
                continue
            if node in components and node not in visited_comp:
                visited_comp.add(node)
                components[node]["used_by_routes"].append(route)
                c = components[node]
                page_apis.update(c["api_calls"])
                page_actions.update(c["actions"])
                page_rpcs.update(c["rpcs"])
                for nxt in c["imports"]:
                    if nxt not in visited_comp and nxt not in visited_lib:
                        queue.append((nxt, depth + 1))
            elif node in libs and node not in visited_lib:
                visited_lib.add(node)
                if node in {"lib/onboarding-gateway.ts", "lib/onboarding-server.ts"}:
                    continue
                l = libs[node]
                page_apis.update(l["api_calls"])
                page_actions.update(l["actions"])
                page_rpcs.update(l["rpcs"])
                for nxt in l["imports"]:
                    if nxt not in visited_lib:
                        queue.append((nxt, depth + 1))

        # Include RPCs from called APIs
        for api in page_apis:
            if api in apis:
                page_rpcs.update(apis[api]["rpcs"])
                if route not in apis[api]["callers"]:
                    apis[api]["callers"].append(route)

        routes[route] = {
            "route": route,
            "portal": classify_portal(route),
            "file": rel(p),
            "direct_components": sorted(
                [i for i in direct_imports if i in components]
            ),
            "all_components": sorted(visited_comp),
            "api_calls": sorted(page_apis),
            "actions": sorted(page_actions)[:40],
            "rpcs": sorted(page_rpcs),
        }

    for info in components.values():
        info["used_by_routes"] = sorted(set(info["used_by_routes"]))
    for info in apis.values():
        info["callers"] = sorted(set(info["callers"]))

    # 6. Build gaps heuristics
    uncalled_apis = sorted(
        [
            r
            for r, info in apis.items()
            if not info["callers"]
            and not any(x in r for x in ("/cron/", "/webhooks/", "-webhook", "/health", "/build-info", "/jobs/"))
        ]
    )
    active_rpcs = {k: v for k, v in rpcs.items() if not v["dropped_in"]}
    unused_rpcs = sorted([k for k, v in active_rpcs.items() if not v["callers"]])
    readonly_apis = sorted(
        [
            r
            for r, info in apis.items()
            if any(a in ("list", "owner-list", "profile", "read", "get") for a in info["actions"])
            and not any(
                any(k in a for k in ("update", "edit", "save", "correct", "toggle", "patch"))
                for a in info["actions"]
            )
        ]
    )

    portal_counts: dict[str, int] = defaultdict(int)
    for info in routes.values():
        portal_counts[info["portal"]] += 1

    data = {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "summary": {
            "routes": len(routes),
            "portals": dict(sorted(portal_counts.items())),
            "api_routes": len(apis),
            "components": len(components),
            "lib_modules": len(libs),
            "sql_functions_total": len(rpcs),
            "sql_functions_active": len(active_rpcs),
            "sql_functions_referenced": len(active_rpcs) - len(unused_rpcs),
            "uncalled_api_routes": len(uncalled_apis),
            "readonly_candidate_apis": len(readonly_apis),
        },
        "gaps": {
            "uncalled_apis": uncalled_apis,
            "readonly_candidate_apis": readonly_apis,
            "unused_sql_functions_count": len(unused_rpcs),
            "unused_sql_functions_sample": unused_rpcs[:40],
        },
        "routes": dict(sorted(routes.items())),
        "apis": dict(sorted(apis.items())),
        "components": dict(sorted(components.items())),
        "libs": dict(sorted(libs.items())),
        "rpcs": dict(sorted(rpcs.items())),
    }

    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")

    # Write concise human/AI readable Markdown summary
    lines: list[str] = [
        "# AcademyOS Full-App Map (Generated)",
        "",
        f"> Generated: `{data['generated_at']}` by `scripts/build_app_map.py` (zero-Docker static scan).",
        "> Query instantly with `python3 scripts/query_app_map.py --help`.",
        "",
        "## Summary",
        "",
        "| Metric | Count |",
        "| --- | ---: |",
        f"| Page routes | {data['summary']['routes']} |",
        f"| API routes | {data['summary']['api_routes']} |",
        f"| Components | {data['summary']['components']} |",
        f"| Lib modules | {data['summary']['lib_modules']} |",
        f"| SQL functions (active / total) | {data['summary']['sql_functions_active']} / {data['summary']['sql_functions_total']} |",
        f"| SQL functions referenced by app | {data['summary']['sql_functions_referenced']} |",
        "",
        "### Routes by Portal",
        "",
        "| Portal | Routes |",
        "| --- | ---: |",
    ]
    for portal, count in sorted(portal_counts.items()):
        lines.append(f"| {portal} | {count} |")

    lines.extend(["", "## Routes → Components → APIs", ""])
    by_portal: dict[str, list[dict]] = defaultdict(list)
    for info in routes.values():
        by_portal[info["portal"]].append(info)

    for portal in sorted(by_portal.keys()):
        lines.append(f"### {portal}")
        lines.append("")
        lines.append("| Route | Direct Components | API Calls | RPCs |")
        lines.append("| --- | --- | --- | ---: |")
        for info in sorted(by_portal[portal], key=lambda x: x["route"]):
            comps = ", ".join(Path(c).stem for c in info["direct_components"][:3])
            if len(info["direct_components"]) > 3:
                comps += f" (+{len(info['direct_components']) - 3})"
            api_s = ", ".join(a.replace("/api/", "") for a in info["api_calls"][:4])
            if len(info["api_calls"]) > 4:
                api_s += f" (+{len(info['api_calls']) - 4})"
            lines.append(
                f"| `{info['route']}` | {comps or '—'} | {api_s or '—'} | {len(info['rpcs'])} |"
            )
        lines.append("")

    lines.extend(
        [
            "## API Routes → Methods → Actions → RPCs",
            "",
            "| API Route | Methods | Actions (sample) | RPCs | Callers |",
            "| --- | --- | --- | ---: | ---: |",
        ]
    )
    for route, info in sorted(apis.items()):
        methods = ",".join(info["methods"]) or "—"
        acts = ", ".join(info["actions"][:5])
        if len(info["actions"]) > 5:
            acts += f" (+{len(info['actions']) - 5})"
        lines.append(
            f"| `{route}` | {methods} | {acts or '—'} | {len(info['rpcs'])} | {len(info['callers'])} |"
        )

    lines.extend(
        [
            "",
            "## Quick Gap Signals (Heuristic)",
            "",
            f"- **API routes with no detected frontend caller ({len(uncalled_apis)}):** "
            + (", ".join(f"`{r}`" for r in uncalled_apis) if uncalled_apis else "None"),
            f"- **APIs with list/profile actions but no update/edit/toggle action ({len(readonly_apis)}):** "
            + (", ".join(f"`{r}`" for r in readonly_apis) if readonly_apis else "None"),
            f"- **Active SQL functions not referenced directly by app ({len(unused_rpcs)}):** "
            "run `python3 scripts/query_app_map.py --gaps` for details (includes triggers/helpers/internal RPCs).",
            "",
            "## Common Queries",
            "",
            "```bash",
            "python3 scripts/query_app_map.py --summary",
            "python3 scripts/query_app_map.py --route /players",
            "python3 scripts/query_app_map.py --api /api/trainers",
            "python3 scripts/query_app_map.py --rpc correct_player_names",
            "python3 scripts/query_app_map.py --component OwnerProgramHubApp",
            "python3 scripts/query_app_map.py --gaps",
            "```",
            "",
        ]
    )

    OUT_MD.write_text("\n".join(lines), encoding="utf-8")
    print(
        f"Built app map: {data['summary']['routes']} routes, "
        f"{data['summary']['api_routes']} APIs, "
        f"{data['summary']['components']} components, "
        f"{data['summary']['sql_functions_active']} active SQL functions."
    )
    print(f"Wrote {rel(OUT_JSON)} and {rel(OUT_MD)}")


if __name__ == "__main__":
    main()

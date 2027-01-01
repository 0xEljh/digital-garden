"""Copy the Learning writer and its runtime dependencies from a clean frozen install."""

import argparse
import json
from pathlib import Path
import shutil
import tempfile


FILES = (
    "lib/learning", "lib/navigation", "lib/display-theme.ts", "scripts/garden-publish.ts",
    "package.json", "bun.lock", "tsconfig.json", "public/fonts",
)

# Include the packages whose licenses and fonts the renderer reads at runtime.
PACKAGES = (
    "mdast-util-from-markdown", "yaml", "parse5", "react", "react-dom",
    "scheduler", "@fontsource/ibm-plex-serif",
)


def package(out):
    for name in FILES:
        source = Path(name)
        (out / source).parent.mkdir(parents=True, exist_ok=True)
        if source.is_dir():
            shutil.copytree(source, out / source, symlinks=True,
                            ignore=shutil.ignore_patterns("*.test.ts", "*.test.tsx"))
        else:
            shutil.copyfile(source, out / source, follow_symlinks=False)

    # The frozen install hoists this entire dependency tree. Stop if that changes.
    pending = list(PACKAGES)
    seen = set()
    while pending:
        name = pending.pop()
        if name in seen:
            continue
        source = Path("node_modules") / name
        if (source.is_absolute() or source.resolve() != Path.cwd() / source
                or (source / "node_modules").exists()):
            raise ValueError(f"Review linked or nested dependency: {name}")
        metadata = json.loads((source / "package.json").read_text())
        if metadata["name"] != name:
            raise ValueError(f"Unexpected package at {source}")
        pending.extend(metadata.get("dependencies", {}))
        shutil.copytree(source, out / source, symlinks=True)
        seen.add(name)

    for path in out.rglob("*"):
        if path.is_symlink():
            raise ValueError(f"Review symlink: {path}")
    print(f"{len(seen)} runtime packages")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="New directory outside the source tree")
    output = parser.parse_args().output
    if output.exists() or output.is_symlink() or output.resolve().is_relative_to(Path.cwd()):
        parser.error("Choose a new path outside the source tree")
    with tempfile.TemporaryDirectory(dir=output.parent) as tmp:
        bundle = Path(tmp) / "renderer"
        package(bundle)
        bundle.rename(output)

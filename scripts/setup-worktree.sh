#!/usr/bin/env sh
# Sets up shared config files from the main worktree into the current worktree.
# .env.local is copied (so each worktree can have its own env vars).
# .claude and .agents are symlinked (shared local agent settings, not tracked in git).
# .worktree-setup.local in the main worktree can add paths, or change how a built-in
# path is set up, e.g. "copy .agents" (see .worktree-setup.local.example).
# Safe to run multiple times (idempotent).
#
# Usage: setup-worktree.sh [worktree-path] [--force|-f]
#   --force / -f  Overwrite existing files/symlinks

FORCE=false
WORKTREE_ARG=""
for arg in "$@"; do
  case "$arg" in
    --force|-f) FORCE=true ;;
    *) WORKTREE_ARG="$arg" ;;
  esac
done

echo "Setting up worktree config files..." >&2
COMMON_DIR=$(git rev-parse --git-common-dir 2>/dev/null)
[ -z "$COMMON_DIR" ] && echo "Not a git repo" >&2 && exit 1

COMMON_DIR=$(cd "$COMMON_DIR" && pwd)
MAIN_REPO=$(dirname "$COMMON_DIR")
CURRENT_DIR="${WORKTREE_ARG:-$(pwd)}"

if [ "$CURRENT_DIR" = "$MAIN_REPO" ]; then
  echo "Already in main worktree, nothing to do." >&2
  exit 0
fi

echo "Worktree: $CURRENT_DIR" >&2
echo "Main:     $MAIN_REPO" >&2

# Copy or symlink one path from the main worktree into the current worktree.
# Usage: setup_item <copy|link> <relative-path>
setup_item() {
  method=$1
  item=${2%/}

  # Only plain relative paths inside the repo: --force runs rm -rf on the target
  case "$item" in
    "" | . | /* | ..* | */..*)
      echo "  skip: '$2' (must be a relative path inside the repo)" >&2
      return
      ;;
  esac
  if git -C "$MAIN_REPO" ls-files --error-unmatch -- "$item" >/dev/null 2>&1; then
    echo "  skip: $item (tracked by git, the checkout provides it)" >&2
    return
  fi

  src="$MAIN_REPO/$item"
  dst="$CURRENT_DIR/$item"
  prefix=""
  if [ ! -e "$src" ] && [ ! -L "$src" ]; then
    echo "  skip: $item (not in main worktree)" >&2
    return
  fi
  if [ -e "$dst" ] || [ -L "$dst" ]; then
    if [ "$FORCE" != true ]; then
      echo "  skip: $item (already exists)" >&2
      return
    fi
    rm -rf "$dst"
    prefix="force "
  fi

  mkdir -p "$(dirname "$dst")"
  if [ "$method" = copy ]; then
    cp -R "$src" "$dst" && echo "  ${prefix}copied: $item" >&2
  else
    ln -s "$src" "$dst" && echo "  ${prefix}linked: $item -> $src" >&2
  fi
}

# Built-in items:
#   .env.local is copied so each worktree can have independent env vars
#   .claude and .agents are symlinked so agent settings stay in sync across worktrees
DEFAULTS="copy .env.local
link .claude
link .agents"

# Merge in .worktree-setup.local: one "<copy|link> <path>" per line, # for comments.
# A path listed more than once is set up once, with the method from its last line,
# so the local file wins over the built-in items.
LOCAL_CONFIG="$MAIN_REPO/.worktree-setup.local"
ITEMS=$(
  {
    printf '%s\n' "$DEFAULTS"
    [ -f "$LOCAL_CONFIG" ] && cat "$LOCAL_CONFIG"
  } | awk '
    {
      sub(/\r$/, "")
      if ($0 ~ /^[ \t]*(#|$)/) next
      method = $1
      path = $0
      sub(/^[ \t]*[^ \t]+[ \t]*/, "", path)
      sub(/[ \t]+$/, "", path)
      sub(/\/+$/, "", path)
      if (method != "copy" && method != "link") {
        printf "  skip: unknown method \047%s\047 (use copy or link)\n", method > "/dev/stderr"
        next
      }
      if (!(path in methods)) order[++n] = path
      else if (methods[path] != method) printf "  override: %s -> %s (from .worktree-setup.local)\n", path, method > "/dev/stderr"
      methods[path] = method
    }
    END { for (i = 1; i <= n; i++) print methods[order[i]], order[i] }
  '
)

printf '%s\n' "$ITEMS" | while read -r method item; do
  [ -n "$method" ] && setup_item "$method" "$item"
done

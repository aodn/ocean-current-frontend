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

set -eu
unset CDPATH

FORCE=false
WORKTREE_ARG=""
for arg in "$@"; do
  case "$arg" in
    --force|-f) FORCE=true ;;
    *) WORKTREE_ARG="$arg" ;;
  esac
done

echo "Setting up worktree config files..." >&2
# Everything is resolved from the target worktree, not from where this script lives, so a
# copy kept outside the repo works too.
TARGET_DIR=$(cd "${WORKTREE_ARG:-.}" && pwd -P)
CURRENT_DIR=$(git -C "$TARGET_DIR" rev-parse --show-toplevel)
COMMON_DIR=$(git -C "$CURRENT_DIR" rev-parse --path-format=absolute --git-common-dir)
if [ -n "$WORKTREE_ARG" ] && [ "$TARGET_DIR" != "$CURRENT_DIR" ]; then
  echo "Expected a worktree root: $TARGET_DIR" >&2
  exit 1
fi
# Only the main checkout uses the common Git directory; each linked worktree has its own.
# Checked first so postinstall in the main checkout always succeeds.
if [ "$(git -C "$CURRENT_DIR" rev-parse --absolute-git-dir)" = "$COMMON_DIR" ]; then
  echo "Already in main worktree, nothing to do." >&2
  exit 0
fi

# Find the main checkout: core.worktree when the Git directory records it (submodules),
# otherwise the folder holding .git. A --separate-git-dir clone records neither.
if [ "$(git -C "$COMMON_DIR" rev-parse --is-bare-repository)" = true ]; then
  echo "The repository is bare, so there is no main checkout to set up from." >&2
  exit 1
fi
MAIN_REPO=$(git config --file "$COMMON_DIR/config" core.worktree || true)
if [ -n "$MAIN_REPO" ]; then
  MAIN_REPO=$(cd "$COMMON_DIR" && cd "$MAIN_REPO" && pwd -P)
elif [ "${COMMON_DIR##*/}" = .git ]; then
  MAIN_REPO=$(dirname "$COMMON_DIR")
else
  echo "Cannot locate the main checkout for $COMMON_DIR (set core.worktree there)." >&2
  exit 1
fi

echo "Worktree: $CURRENT_DIR" >&2
echo "Main:     $MAIN_REPO" >&2

# Copy or symlink one path from the main worktree into the current worktree.
# Usage: setup_item <copy|link> <relative-path>
setup_item() {
  method=$1
  item=${2%/}

  # Only plain relative paths, so the target stays inside the worktree (--force runs
  # rm -rf on it). Symlinks in the main checkout's source path are followed on purpose.
  # Wrapping in slashes also catches an empty path (//) and .git itself (/.git/).
  case "/$item/" in
    *//* | */./* | */../* | */.git/*)
      echo "  skip: '$2' (must be a relative path inside the repo)" >&2
      return
      ;;
  esac
  parent=$item
  while [ "${parent%/*}" != "$parent" ]; do
    parent=${parent%/*}
    if [ -L "$CURRENT_DIR/$parent" ]; then
      echo "  skip: $item (destination parent $parent is a symlink)" >&2
      return
    fi
  done

  for checkout in "$MAIN_REPO" "$CURRENT_DIR"; do
    tracked=$(git -C "$checkout" --literal-pathspecs ls-files -- "$item")
    if [ -n "$tracked" ]; then
      echo "  skip: $item (tracked by git in $checkout)" >&2
      return
    fi
  done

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
    rm -rf "$dst" || fail "$item"
    prefix="force "
  fi

  mkdir -p "$(dirname "$dst")" || fail "$item"
  if [ "$method" = copy ]; then
    # -H copies what a symlinked source points to, not the link itself
    cp -RH "$src" "$dst" || fail "$item"
    echo "  ${prefix}copied: $item" >&2
  else
    ln -s "$src" "$dst" || fail "$item"
    echo "  ${prefix}linked: $item -> $src" >&2
  fi
}

# Name the item that failed (the command's own error names only the path), then stop.
fail() {
  echo "  failed: $1 (stopping setup)" >&2
  exit 1
}

# Built-in items:
#   .env.local is copied so each worktree can have independent env vars
#   .claude and .agents are symlinked so agent settings stay in sync across worktrees
DEFAULTS="copy .env.local
link .claude
link .agents"

# Merge in .worktree-setup.local: one "<copy|link> <path>" per line. # starts a comment,
# on its own line or after a space.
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
      sub(/[ \t]+#.*$/, "")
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

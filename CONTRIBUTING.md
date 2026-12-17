# Contributing

For first-time setup (clone, env vars, install, dev server) see the
[README](./README.md#getting-started).

## Git Worktrees

This project uses [git worktrees](https://git-scm.com/docs/git-worktree) to work on
multiple branches simultaneously without context-switching. Linked worktrees live
alongside the main checkout:

```
ocean-current-frontend/                          ← main worktree (this repo)
ocean-current-frontend.worktrees/
  fix/522-some-bug/                              ← linked worktree
  feature/123-new-thing/                         ← linked worktree
```

### Creating a worktree

Use the GitLens **Worktrees** pane in VS Code (or `git worktree add`). After creating,
run `yarn install` inside the new worktree to install dependencies.

### Automatic setup

Running `yarn install` in a new worktree also runs `scripts/setup-worktree.sh` (from the
`postinstall` script). It sets up files that are not tracked by git but are needed to
work:

| File         | Method                     | Reason                                    |
| ------------ | -------------------------- | ----------------------------------------- |
| `.env.local` | Copied from main worktree  | Each worktree may need different env vars |
| `.claude`    | Symlinked to main worktree | Shared Claude Code project settings       |
| `.agents`    | Symlinked to main worktree | Shared agent skills                       |

A git hook can't do this here: Husky points `core.hooksPath` at `.husky/_`, which is
generated per worktree, so a new worktree has no hooks until `yarn install` runs.

### Running setup manually

To re-run setup without `yarn install`:

```bash
# From inside the worktree
scripts/setup-worktree.sh

# From the repository root, targeting a specific worktree
scripts/setup-worktree.sh /path/to/worktree

# Force overwrite existing files (e.g. to refresh .env.local from main)
scripts/setup-worktree.sh --force
scripts/setup-worktree.sh /path/to/worktree --force
```

### Adding your own files

To provision extra untracked files or folders into your worktrees, copy
`.worktree-setup.local.example` to `.worktree-setup.local` in the main worktree and list
one `<copy|link> <path>` per line. `#` starts a comment, on its own line or after the path:

```
link .notes # shared notes
copy playwright.local.config.ts
```

- `copy` gives each worktree its own copy, for local config you may change per branch.
- `link` symlinks to the main worktree, so all worktrees share it.

The file is gitignored (it matches `*.local`), so the list is personal. Paths that are
missing from the main worktree, tracked by git, absolute, or contain `..` are skipped.
A symlink in the main worktree is followed, so `copy` copies what it points to.

You can also list the built-in items. Each path is set up only once, and the method in
your file wins: `copy .agents` gives the worktree its own copy of `.agents` instead of a
symlink, while `copy .env.local` and `link .claude` match the defaults and change nothing.

To add a file for everyone, add a line to `DEFAULTS` in `scripts/setup-worktree.sh`
instead.

The script is idempotent — safe to run multiple times. The `--force` flag overrides the
skip-if-exists check for all items. Paths tracked by Git in either worktree are skipped,
and so are paths inside a folder that is symlinked in the worktree. A failed copy or link
stops setup with a nonzero exit status and names the item that failed.

## Branch naming convention

Branch names follow the pattern `<prefix>/<issue-number>-<brief-description>`:

- `hotfix/` — quickly fix critical issues
- `fix/` — fix non-critical bugs
- `bugfix/` — fix non-critical bugs
- `feature/` — add, remove, or modify a feature
- `test/` — experimentation or POC
- `chore/` — maintenance (cleanup, docs, etc.)

Choose the issue number format based on where the issue was opened.

- `aodn/backlog` (default) uses the issue number alone, e.g. `feature/5348-navbar-date-picker`.
- `aodn/ocean-current-frontend` uses the `fe-` prefix, e.g. `bugfix/fe-440-sst-product-date-flash`.

The `fe-` prefix is only for branch names. When referencing an issue in a PR, commit,
comment or document, always use the full `owner/repository#number` format, even for
issues in this repository. Examples include `aodn/backlog#11164` and `aodn/ocean-current-frontend#440`.

## Making a commit

A pre-commit hook (Husky) runs on every commit:

- Linting on all staged files
- All tests
- Commit message format validation

### gitmoji

Every commit message must be prefixed with a [gitmoji](https://gitmoji.dev/). The most
commonly used ones in this project:

- 🐛 `:bug:` — fix a bug
- ✨ `:sparkles:` — introduce new features
- 💄 `:lipstick:` — add or update the UI and style files
- ✅ `:white_check_mark:` — add, update, or pass tests
- 🔥 `:fire:` — remove code or files

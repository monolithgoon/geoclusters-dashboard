# Git Cheat Sheet: Visual Edition

Diagrams use Mermaid. Simple histories use `gitGraph`. Concepts that need color or labels (the base, pointers, rewritten commits) use flowcharts. Commands follow the official [git-scm cheat sheet](https://git-scm.com/cheat-sheet).

**Color key (flowchart diagrams)**

| Color | Meaning |
|---|---|
| 🟣 Purple | Common base (merge base) |
| 🔵 Blue | `main` tip |
| 🟢 Green | `feature` tip |
| 🟠 Orange | New or rewritten commit |
| 🔴 Red | Bad, erased or abandoned commit |

**Contents:** [Lifecycle](#1-file-lifecycle) | [Branch](#2-branch-and-switch) | [Fast-forward](#3-fast-forward-merge) | [Three-way merge](#4-three-way-merge) | [Base](#5-the-base-merge-base) | [Rebase](#6-rebase) | [Squash](#7-squash-merge) | [Cherry-pick](#8-cherry-pick) | [Which one?](#9-which-one-do-i-use) | [Fetch/pull](#10-fetch-vs-pull) | [Push](#11-remotes-and-push) | [Discard](#12-discard-changes) | [Stash](#13-stash) | [Edit history](#14-edit-history) | [Reset/revert](#15-reset-vs-revert) | [Refs](#16-ways-to-refer-to-a-commit) | [Diff](#17-diff) | [Archaeology](#18-code-archaeology) | [Restore file](#19-restore-an-old-file) | [Config](#20-config-and-important-files)

---

## 1. File lifecycle

Where your changes live and which command moves them.

```mermaid
flowchart LR
  WD["Working directory"] -- "git add" --> ST["Staging area"]
  ST -- "git commit" --> REPO["Repository"]
  ST -- "git restore --staged" --> WD
  REPO -- "git restore --source COMMIT FILE" --> WD
  WD -- "git stash" --> SH["Stash"]
  SH -- "git stash pop" --> WD
```

| Goal | Command |
|---|---|
| Stage a file | `git add <file>` |
| Stage everything | `git add .` |
| Stage parts of a file | `git add -p` |
| Move a file | `git mv <old> <new>` |
| Delete a file | `git rm <file>` |
| Stop tracking, keep the file | `git rm --cached <file>` |
| Unstage one file | `git restore --staged <file>` or `git reset <file>` |
| Unstage everything | `git restore --staged .` or `git reset` |
| Check state | `git status` |
| Commit (opens editor) | `git commit` |
| Commit with message | `git commit -m 'message'` |
| Commit all tracked changes | `git commit -am 'message'` |

---

## 2. Branch and switch

A branch is a lightweight pointer to a commit. Creating one does not change history. Switching moves `HEAD`.

```mermaid
gitGraph
  commit id: "C0"
  commit id: "C1"
  commit id: "C2" tag: "main"
  branch feature
  checkout feature
  commit id: "C3" tag: "feature (HEAD)"
```

| Goal | Command |
|---|---|
| Create a branch at the current commit | `git branch <name>` |
| Switch branch | `git switch <name>` or `git checkout <name>` |
| Create and switch | `git switch -c <name>` or `git checkout -b <name>` |
| List branches | `git branch` |
| List by most recent commit | `git branch --sort=-committerdate` |
| Delete (safe) | `git branch -d <name>` |
| Delete (force) | `git branch -D <name>` |

---

## 3. Fast-forward merge

`main` has no new commits since `feature` split off, so Git just slides the `main` pointer forward. No merge commit, history stays linear. Use `--ff-only` to refuse anything else.

```mermaid
graph LR
    subgraph BEFORE["BEFORE: no new commits on main"]
        direction LR
        B0((C0)) --> B1((C1)) --> B2((C2)):::main
        B2 --> BF1((F1)) --> BF2((F2)):::feat
        BMP["main (HEAD)"]:::ptr -.-> B2
        BFP["feature"]:::ptr -.-> BF2
    end

    subgraph AFTER["AFTER: git merge --ff-only feature"]
        direction LR
        A0((C0)) --> A1((C1)) --> A2((C2)) --> AF1((F1)) --> AF2((F2)):::feat
        AP["main (HEAD) and feature"]:::ptr -.-> AF2
    end

    classDef main fill:#3b82f6,stroke:#1d4ed8,stroke-width:2px,color:#fff
    classDef feat fill:#10b981,stroke:#047857,stroke-width:2px,color:#fff
    classDef ptr fill:#f59e0b,stroke:#d97706,stroke-width:2px,color:#fff
```

```bash
git switch main
git merge --ff-only feature
```

---

## 4. Three-way merge

Both branches moved. Git finds the common ancestor (C1), then creates a merge commit with two parents. History is preserved as it happened.

```mermaid
gitGraph
  commit id: "C1"
  commit id: "C2"
  branch feature
  checkout feature
  commit id: "F1"
  commit id: "F2"
  checkout main
  commit id: "C3"
  merge feature id: "M1 (merge commit)"
```

```bash
git switch main
git merge feature
```

---

## 5. The base (merge-base)

The **base** is the most recent commit both branches share. Merge and rebase both start by finding it.

```mermaid
graph LR
    C0((C0)) --> C1((C1)) --> C2(("C2<br/>base")):::base
    C2 --> C3((C3)) --> C4(("C4<br/>main")):::main
    C2 --> F1((F1)) --> F2(("F2<br/>feature")):::feat

    classDef base fill:#9333ea,stroke:#6b21a8,stroke-width:2px,color:#fff
    classDef main fill:#3b82f6,stroke:#1d4ed8,stroke-width:2px,color:#fff
    classDef feat fill:#10b981,stroke:#047857,stroke-width:2px,color:#fff
```

Print the base commit with:

```bash
git merge-base main feature
```

---

## 6. Rebase

`git switch feature && git rebase main` lifts your commits, moves the base from C2 to C4 (the tip of `main`), and replays them as **brand-new commits** (the primes). Same changes, new hashes, linear history. The original F1 and F2 are abandoned.

```mermaid
graph TD
    subgraph BEFORE["BEFORE: diverged, base is C2"]
        direction LR
        C0((C0)) --> C1((C1)) --> C2(("C2<br/>base")):::base
        C2 --> C3((C3)) --> C4(("C4<br/>main")):::main
        C2 --> F1((F1)) --> F2(("F2<br/>feature")):::feat
    end

    subgraph AFTER["AFTER: git switch feature && git rebase main"]
        direction LR
        A0((C0)) --> A1((C1)) --> A2((C2)) --> A3((C3)) --> A4(("C4<br/>main<br/>new base")):::main
        A4 --> N1(("F1'")):::new --> N2(("F2'<br/>feature")):::feat
    end

    classDef base fill:#9333ea,stroke:#6b21a8,stroke-width:2px,color:#fff
    classDef main fill:#3b82f6,stroke:#1d4ed8,stroke-width:2px,color:#fff
    classDef feat fill:#10b981,stroke:#047857,stroke-width:2px,color:#fff
    classDef new fill:#f59e0b,stroke:#d97706,stroke-width:2px,color:#fff
```

Then `git switch main && git merge feature` is a fast-forward.

> **Never rebase commits that have already been pushed to a shared remote.**

---

## 7. Squash merge

`git switch main && git merge --squash feature && git commit` collapses the whole branch into one commit on `main`. The branch commits do not become part of `main`'s history.

**Before**

```mermaid
gitGraph
  commit id: "C1"
  commit id: "C2"
  branch feature
  checkout feature
  commit id: "F1"
  commit id: "F2"
  commit id: "F3"
```

**After**

```mermaid
gitGraph
  commit id: "C1"
  commit id: "C2"
  commit id: "F1+F2+F3 squashed"
```

---

## 8. Cherry-pick

`git cherry-pick <commit>` copies one commit onto your current branch without merging the rest.

```mermaid
gitGraph
  commit id: "C1"
  branch feature
  checkout feature
  commit id: "F1"
  commit id: "F2"
  commit id: "F3"
  checkout main
  commit id: "C2"
  cherry-pick id: "F2"
```

---

## 9. Which one do I use?

```mermaid
flowchart LR
  Q["Combining branches"] --> R{"Keep exact history?"}
  R -- "Yes" --> M["merge"]
  R -- "No, want it clean" --> S{"Shared branch?"}
  S -- "No" --> RB["rebase"]
  S -- "Yes" --> M
  Q --> SQ["Too many messy commits?<br/>squash merge"]
```

---

## 10. Fetch vs pull

`fetch` only updates your copy of the remote. `pull` also changes your local branch.

```mermaid
flowchart LR
  R["Remote: origin/main"] -- "git fetch" --> RC["Local copy: origin/main"]
  RC -- "git merge origin/main" --> L["Local: main"]
  R -- "git pull = fetch + merge" --> L
  R -- "git pull --rebase = fetch + rebase" --> L
```

| Goal | Command |
|---|---|
| Fetch, change no local branch | `git fetch origin main` |
| Fetch then merge | `git pull` or `git pull origin main` |
| Fetch then rebase | `git pull --rebase` |

---

## 11. Remotes and push

```mermaid
flowchart LR
  L["Local branch"] -- "git push" --> RB["Remote tracking branch"]
  L -- "git push -u origin name<br/>(first push of a branch)" --> RB
  L -- "git push --force-with-lease<br/>(after rewriting history)" --> RB
```

| Goal | Command |
|---|---|
| Add a remote | `git remote add <name> <url>` |
| Push `main` to `origin` | `git push origin main` |
| Push current branch to its tracking branch | `git push` |
| Push a never-pushed branch | `git push -u origin <name>` |
| Force push safely | `git push --force-with-lease` |
| Push tags | `git push --tags` |

> Prefer `--force-with-lease` over `--force`. It refuses to overwrite commits you have not seen.

---

## 12. Discard changes

```mermaid
flowchart TD
  A["Throw something away"] --> B{"What?"}
  B -- "Unstaged edits to one file" --> C["git restore FILE"]
  B -- "Staged + unstaged edits to one file" --> D["git restore --staged --worktree FILE"]
  B -- "All staged + unstaged edits" --> E["git reset --hard"]
  B -- "Untracked files" --> F["git clean"]
  B -- "Not sure, want to keep it" --> G["git stash"]
```

`git checkout <file>` and `git checkout HEAD <file>` are the older equivalents of the first two.

---

## 13. Stash

Park work in progress, get a clean working directory, come back later.

```mermaid
flowchart LR
  A["Dirty working directory"] -- "git stash" --> B["Clean directory + stash entry"]
  B -- "switch branches, fix things" --> C["Do other work"]
  C -- "git stash pop" --> D["Changes restored"]
```

---

## 14. Edit history

### Amend the last commit

`git commit --amend` changes the message or adds a forgotten file. The commit gets a **new hash**.

```mermaid
gitGraph
  commit id: "C1"
  commit id: "C2"
  commit id: "C3 (typo)"
```

```mermaid
gitGraph
  commit id: "C1"
  commit id: "C2"
  commit id: "C3' (fixed)"
```

### Undo the last commit, keep your files

`git reset HEAD^` moves the branch back one commit. Your working directory stays the same.

### Squash the last 5 commits with interactive rebase

`git rebase -i HEAD~5`, then change `pick` to `fixup` on every commit you want folded into the one before it.

```mermaid
gitGraph
  commit id: "C1"
  commit id: "A (pick)"
  commit id: "B (fixup)"
  commit id: "C (fixup)"
  commit id: "D (fixup)"
  commit id: "E (fixup)"
```

```mermaid
gitGraph
  commit id: "C1"
  commit id: "A+B+C+D+E"
```

### Undo a failed rebase

```mermaid
flowchart LR
  A["Rebase went wrong"] --> B["git reflog BRANCHNAME"]
  B --> C["Find the commit ID from before the rebase"]
  C --> D["git reset --hard COMMIT"]
```

---

## 15. Reset vs revert

`reset` rewinds the branch pointer and abandons commits (rewrites history). `revert` adds a new commit that applies the inverse of an old one (safe on shared branches).

```mermaid
graph TD
    subgraph RESET["git reset --hard C2 (local only)"]
        direction LR
        R1((C1)) --> R2(("C2")):::keep --> R3(("C3<br/>abandoned")):::gone
        RH["HEAD moves back to C2"]:::ptr -.-> R2
    end

    subgraph REVERT["git revert C2 (safe for shared branches)"]
        direction LR
        V1((C1)) --> V2(("C2<br/>bad commit")):::bad --> V3((C3)) --> VR(("Revert C2<br/>new commit")):::new
        VH["HEAD advances to the revert"]:::ptr -.-> VR
    end

    classDef keep fill:#10b981,stroke:#047857,stroke-width:2px,color:#fff
    classDef gone fill:#ef4444,stroke:#b91c1c,stroke-width:2px,stroke-dasharray:5 5,color:#fff
    classDef bad fill:#ef4444,stroke:#b91c1c,stroke-width:2px,color:#fff
    classDef new fill:#3b82f6,stroke:#1d4ed8,stroke-width:2px,color:#fff
    classDef ptr fill:#f59e0b,stroke:#d97706,stroke-width:2px,color:#fff
```

```mermaid
flowchart LR
  A["Undo a commit"] --> B{"Already pushed?"}
  B -- "No (local only)" --> C["git reset"]
  B -- "Yes (shared)" --> D["git revert HASH<br/>adds a new undo commit"]
  C --> E["--soft: keep changes staged"]
  C --> F["--mixed: keep changes unstaged"]
  C --> G["--hard: discard changes"]
```

| Mode | Moves branch | Staging area | Working directory |
|---|---|---|---|
| `--soft` | Yes | Kept | Kept |
| `--mixed` (default) | Yes | Reset | Kept |
| `--hard` | Yes | Reset | **Discarded** |

```bash
# Erase C3 and all local changes since C2 (local only!)
git reset --hard C2

# New commit that reverses C2 (safe for remotes)
git revert C2
```

---

## 16. Ways to refer to a commit

Anywhere you see `<commit>`, any of these work.

```mermaid
flowchart RL
  H["HEAD (current commit)"] --> P1["HEAD^ or HEAD~1"]
  P1 --> P2["HEAD~2"]
  P2 --> P3["HEAD~3 or HEAD^^^"]
```

| Form | Example |
|---|---|
| Branch | `main` |
| Tag | `v0.1` |
| Commit ID | `3e887ab` |
| Remote branch | `origin/main` |
| Current commit | `HEAD` |
| 3 commits ago | `HEAD~3` or `HEAD^^^` |

---

## 17. Diff

Which `git diff` compares which areas.

```mermaid
flowchart LR
  WD["Working directory"] <-->|"git diff"| ST["Staging area"]
  ST <-->|"git diff --staged"| HD["HEAD (last commit)"]
  WD <-.->|"git diff HEAD (both at once)"| HD
```

| Goal | Command |
|---|---|
| Unstaged changes | `git diff` |
| Staged changes | `git diff --staged` |
| Staged + unstaged | `git diff HEAD` |
| A commit vs its parent | `git show <commit>` |
| Two commits | `git diff <commit> <commit>` |
| One file since a commit | `git diff <commit> <file>` |
| Summary only | `git diff <commit> --stat` or `git show <commit> --stat` |

---

## 18. Code archaeology

| Goal | Command |
|---|---|
| Branch history | `git log main`, `git log --graph main`, `git log --oneline` |
| Commits that touched a file | `git log <file>` |
| Same, across renames | `git log --follow <file>` |
| Commits that added or removed some text | `git log -G banana` |
| Who last changed each line | `git blame <file>` |

---

## 19. Restore an old file

Pull one file's old version into your working directory without moving your branch.

```mermaid
flowchart LR
  OLD["File at commit 3e887ab"] -- "git restore FILE --source 3e887ab" --> WD["Working directory"]
```

Older form: `git checkout <commit> <file>`.

---

## 20. Config and important files

| Goal | Command or path |
|---|---|
| Set an option for this repo | `git config user.name 'Your Name'` |
| Set an option globally | `git config --global ...` |
| Add an alias | `git config alias.st status` |
| All config options | `man git-config` |
| Local config file | `.git/config` |
| Global config file | `~/.gitconfig` |
| Files to ignore | `.gitignore` |

---

## Command summary

| Command | What it does | Common use | Rewrites history? | Safe on shared remote? |
|---|---|---|---|---|
| `git switch -c name` | Create and move to a new branch | Start a task without touching main | No | Yes |
| `git merge x` (fast-forward) | Move pointer forward, no new commit | Pull updates when nothing diverged | No | Yes |
| `git merge x` (three-way) | Add a merge commit with two parents | Integrate a finished feature | No | Yes |
| `git merge-base a b` | Print the common ancestor | Find where branches diverged | No | Yes (read-only) |
| `git rebase x` | Replay commits onto a new base, new hashes | Keep history linear before merging | Yes | No (local only) |
| `git rebase -i` | Reorder, squash, edit commits | Clean up before a PR | Yes | No (local only) |
| `git merge --squash x` | Combine branch into one new commit | Land a messy branch as one commit | No (on target) | Yes |
| `git cherry-pick h` | Copy one commit to current branch | Grab a single fix | No | Yes |
| `git commit --amend` | Replace the last commit | Fix a typo or forgotten file | Yes | No (before push) |
| `git reset --hard c` | Rewind branch, discard changes | Wipe bad local commits | Yes | No (never public) |
| `git revert h` | Add a commit that undoes another | Undo a bug on shared main | No | Yes |
| `git stash` | Park uncommitted work | Switch tasks mid-change | No | n/a (local only) |
| `git push --force-with-lease` | Overwrite remote history safely | After rebasing your own branch | Yes (remote) | Risky, coordinate first |

---

## Rendering on your page

```html
<script type="module">
  import mermaid from "https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs";
  mermaid.initialize({ startOnLoad: true });
</script>
```

Wrap each diagram in `<pre class="mermaid">...</pre>`. If your page renders markdown directly, most renderers (GitHub, Obsidian, MkDocs Material) handle the ```` ```mermaid ```` fences as is.
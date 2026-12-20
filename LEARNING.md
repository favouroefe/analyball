# LEARNING.md — Engineering journal

## Session 1 (2026-12-20): Inspecting the repo

### Concepts
- **Git vs GitHub.** Git runs on your computer and records snapshots (commits) of your project. GitHub hosts a copy of that history online. Git works without GitHub.
- **Remote / `origin`.** A remote is another copy of the repo. `origin` is the conventional name for the one you cloned from. Ours is `https://github.com/favouroefe/analyball.git`.
- **Branch `main`** is the stable line of development. `origin/main` is your computer's record of where GitHub's `main` was last time you fetched. `main...origin/main` with nothing after it means they match.
- **Commit** = a saved snapshot with a message. Ours: `35df9ca Initial commit`.
- **Tracked vs ignored files.** Tracked files are ones Git records. Ignored files (listed in `.gitignore`) are never added. Listing a file in `.gitignore` does *not* untrack a file that's already tracked, which is why we verify instead of assuming.
- **Credential helper.** Git Credential Manager (`credential.helper = manager`) logs you in to GitHub through the browser, so you never paste tokens.

### Commands used
| Command | Meaning |
|---|---|
| `git status -sb` | short status plus branch tracking |
| `git remote -v` | list remotes and URLs |
| `git branch -a` | list local and remote branches |
| `git log --oneline` | compact history |
| `git ls-files` | list tracked files |
| `git config --get credential.helper` | see how Git logs in |

### Why secrets matter here
The repo is public, so anything pushed is visible to everyone and stays in history even if deleted later. An API key must live in `.env.local`, which is ignored, never in committed files.

### Exercise (try yourself)
Run `git log --stat` and `git show --stat HEAD`. Which file did the initial commit add? Then run `git ls-files | findstr env` (PowerShell) and explain why no output is the good result.

### Check questions
1. What is the difference between Git and GitHub?
2. What does `origin` refer to?
3. If `.env.local` is in `.gitignore` but was committed last week, is it protected? Why not?
4. Why do we write `.gitignore` before adding any API key?

*(Answers: discuss at the start of next session.)*

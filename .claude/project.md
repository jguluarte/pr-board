# pr-board

## This repo looks after itself

This repo maintains the pr-board mod on its own, so that work on the mod
stays out of Justin's other repos and he can focus in those. In his words:
"your repo is to self manage and maintain this plugin -- I don't want to be
reviewing PRs or anything -- I just want to keep things out of my other repo
so I can focus in there more easily".

## Review and merge

Work in this repo doesn't use pull requests. In his words: "I don't think you
need to use them unless I am actively involved for one reason or another."

An agent commits on a branch in its worktree. The repo's Coder,
`pr-board-coder`, reviews the diff and lands it on main as one commit with a
written message. Justin doesn't review it. This is his standing merge word
for this repo.

An Opus agent reviews most diffs before Coder lands them. Coder reads a small
one, a few lines, itself. In his words: "I think you can probably have an opus
agent do the reviewing most of the time."

A PR opens only for work Justin is actively taking part in.

## Main stays loadable

Main loads as a working mod at every commit. Sessions in his other repos can
load the mod straight from the main checkout at `~/code/pr-board`, through a
symlink. Work happens in worktrees, and the main checkout moves only when a
reviewed change lands.

## Where requests come from

Requests and feedback arrive by cross-session message from the `-chat`
sessions of his other repos, such as `p3r-companion-chat`. This repo's chat
session briefs them to Coder.

This repo's chat session, `pr-board-chat`, also takes tooling requests from
`p3r-companion-chat`, and only from that session. Those are fixes to Justin's
own tooling outside this repo, such as his status line or his dotfiles hooks.
Chat's own background agents do them. In his words: "and yes, you can do
tooling reqeusts from specifically the p3r chat".

A change to his `~/.claude/settings.json` still needs his own word in chat's
tab.

## After a merge

Every change to what the mod ships raises the version in
`.claude-plugin/plugin.json`. Once it lands on main, Coder tells this repo's
chat session, `pr-board-chat`, the new version. Chat then updates Justin's
user-scope install, so his sessions load the current mod:

```sh
claude plugin marketplace update pr-board
claude plugin update pr-board
```

In his words: "as things merge into the main of this repo - you have consent
to install / update the plugin".

The second command installs only when the version has changed, which is why
each of those changes raises it. A change under `.claude/` alone doesn't raise
the version, and chat runs neither command for it: nothing a session installs
changes.

## How the pane is used

The rules for how chat sessions use the pane are in
`~/.claude/rules/status-replies.md`, "The pr-board pane".

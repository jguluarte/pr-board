# pr-board

## This repo looks after itself

This repo maintains the pr-board mod on its own, so that work on the mod
stays out of Justin's other repos and he can focus in those. In his words:
"your repo is to self manage and maintain this plugin -- I don't want to be
reviewing PRs or anything -- I just want to keep things out of my other repo
so I can focus in there more easily".

## Review and merge

The repo's Coder, `pr-board-coder`, reviews each PR here and merges it once
its own review passes. Justin doesn't review these PRs, and they aren't
marked ready for him. This is his standing merge word for this repo.

## Where requests come from

Requests and feedback arrive by cross-session message from the `-chat`
sessions of his other repos, such as `p3r-companion-chat`. This repo's chat
session briefs them to Coder.

## After a merge

Sessions pick up the change with `claude plugin update pr-board`.

## How the pane is used

The rules for how chat sessions use the pane are in
`~/.claude/rules/status-replies.md`, "The pr-board pane".

# pr-board

A Claude Code mod that keeps a pane beside the chat, titled "PRs", listing
the pull requests in play and what state each one is in.

## What the pane shows

The pull requests are grouped under headings, such as "Ready for you" or
"In work". Each heading can have its own colour, and the headings appear in
the order Claude first used them.

Under a heading, each pull request has:

- its number, or a name for work with no pull request yet
- what it is, in a few words
- its state, dimmed, on the line below
- any links, such as the pull request's page or a preview

A row can carry a checkbox you tick for your own tracking. A link labelled
`story` is drawn pink and italic, and one ending in "commits" in green.

A row can also carry a round box, `( )`, to mark the pull request you're
looking at now; a marked box reads `(*)`. One row on the board is marked at
a time: ticking another row's box moves the mark there, and ticking the
marked row again clears it. The marked row is drawn first under its heading,
and the others keep their order.

Above the pull requests, a "Notes" section holds things that aren't a pull
request's state, such as a merge. Each note has a checkbox; ticking it hides
the note, and Claude is told it was seen.

The last line says when the pane was last updated, with a refresh button
that sends "refresh" to Claude. Until Claude has reported anything, the
pane says "No PR state yet."

## How it gets filled

The mod gives Claude a tool, `set`, which replaces everything in the pane.
Claude calls it whenever the state of a pull request changes, so the pane
holds what Claude last reported. The mod does not read GitHub itself. The
tool's reply tells Claude which pull request you're looking at, while its row
is still on the board.

The pane opens when a session whose name ends in `-chat` starts, such as
`claude -n pr-board-chat`. `/pr-board` opens it in any session, and again
after it has been closed.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install pr-board --marketplace jguluarte/pr-board
```

Answer `y` to add the marketplace, then pick a scope.

From a shell:

```
claude plugin install pr-board --marketplace jguluarte/pr-board
```

## License

MIT. See `LICENSE`.

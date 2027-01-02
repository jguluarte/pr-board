# pr-board

A Claude Code mod that keeps a pane beside the chat, titled "PRs", listing
the pull requests in play and what state each one is in.

## What the pane shows

The pull requests are grouped under headings, such as "Ready for you" or
"In work". Each heading can have its own colour. Claude can send the
headings in the order to draw them, as the `sectionOrder` input of `set`;
any heading it leaves out follows in the order Claude first used it. Naming
"🚧 In progress" there places the work in flight from the orchestrator's
file and the rows the pane moves there, and naming "💬 Waiting on Coder"
places the rows it moves there. A heading with nothing under it isn't drawn.

A heading can hold sub-sections, such as "Search" and "Registering" under
"Designs". Each has a sub-heading of its own, dimmed, on the line right above
its first pull request:

```text
🎨 Designs

#301 Colour tokens
ready

── Search
#310 Filter chips
one row of chips above the list

#311 Command palette
search from any page

── Registering
#320 One long form
everything on a single page
```

The pull requests in no sub-section come first, then the sub-sections in the
order Claude first used them.

Under a heading or a sub-heading, each pull request has:

- its number, or a name for work with no pull request yet
- what it is, in a few words, in bold
- its state, dimmed, on the line below
- any links, such as the pull request's page or a preview
- the review running on it, when there is one, at the right edge of the
  links' line

A review that runs in rounds before you read the pull request, such as one by
a set of agents, shows a spinner, its name and the round it's on. Once the
rounds are over, it shows a check mark and its name:

```text
page story                  ✳ agents ~ 2
page story                     ✅ agents
```

A row can have a colour of its own, to tell sorts of row apart, such as
orange for designs and blue for discussions. It colours the row's boxes,
number and buttons, the rule under them and what it is. The state, links and
review keep their own colours.

A row can carry a checkbox you tick for your own tracking. A link labelled
`story` is drawn pink and italic, and one ending in "commits" in green.

A row can also carry a round box, `( )`, to mark the pull request you're
looking at now; a marked box reads `(*)`. One pull request is marked at a
time: ticking another row's box moves the mark there, and ticking the marked
row again clears it. The marked row is drawn first under its heading, or
under its sub-heading when it has one.

The mark stays with the pull request when its row no longer offers the round
box: when Claude sends its row under another heading without the round box,
or when work in flight stands for it. There the mark is a bold red `(*)`,
before the pull request's number or before what the work is, and the text of
that row or that work is in italics, so after a while away you can see what
you were reviewing and that it moved. The row is drawn first there too, and
the work first among the work in flight. Pressing the red `(*)` clears the
mark.

A row can also show the red `(*)` under the heading you marked it under, once
Coder is working on your comments: it stays where you're looking. When you
take the mark off, by pressing the red `(*)` or by ticking another row's round
box, the row moves at once. It goes under "💬 Waiting on Coder" when Claude
has sent what you're waiting for, and under "🚧 In progress" when it hasn't.
A row that still has its round box stays where it is, and so does one Claude
sent under another heading.

A row can stand for a topic to talk through with Claude, such as `eslint`,
in place of a pull request. Ticking its round box sends "discuss" and its
name to Claude, such as "discuss eslint", so Claude turns to that topic with
you. Unticking it, or moving the mark on to another row, sends nothing more.
The row stays until Claude leaves it out, once the discussion is settled.

A row waiting on you can carry an `lgtm` button and a `needs coder` button.
Neither posts anything to GitHub.

Press `lgtm` once your review is on GitHub: it sends "lgtm" and the pull
request's number to Claude, such as "lgtm #250", so Claude reads your
review now.

Press `needs coder` once you've asked Coder something on the pull request
and are waiting for an answer: it sends "needs coder" and the number, such
as "needs coder #252".

Either press means you're done with that pull request until Coder comes
back, and the row's mark clears.

After `lgtm`, Coder has the pull request: its row moves under
"🚧 In progress", one line with its number and what it is, without the round
box or the buttons. In place of its state it shows, dimmed, "lgtm" and the
time you pressed it, such as "lgtm 14:05". Its links stay.

After `needs coder`, you're waiting on Coder's answer: the row moves under
"💬 Waiting on Coder", a heading in grey that sits right below the heading
the row came from, so it's out of the list you're working down. There the
row is one line, dimmed and italic: its number and what you're waiting for,
in a few words, which Claude sends once it knows what you asked. Until then
the line shows what the pull request is.

A row that moves when you take its mark off is drawn the same way under
either heading, except that under "🚧 In progress" it keeps its own state.

However it moved, the row is in no sub-section while it's there. It comes back
to its place under its own heading and sub-heading, as Claude sent it, when
Claude sends it with a different state, which Claude does once Coder has
responded.

The checkbox and the round box sit before the number, the checkbox first.
On a row with a button, the first line holds them and the number at the
left and the buttons at the right, drawn as dimmed, underlined words. A
dimmed rule runs under that line, and what the pull request is moves below
it.

Above the pull requests, a "Notes" section holds things that aren't a pull
request's state, such as a merge. Each note has a checkbox; ticking it hides
the note, and Claude is told it was seen.

The last line says when the pane was last updated, with a refresh button
that sends "refresh" to Claude. Until there are pull requests, notes or work
in flight to show, the pane says "No PR state yet."

## What fits

The pane is about 40 columns wide. These lengths keep each row readable
there; the mod draws whatever Claude sends, longer text included.

| Field             | Fits                                                   |
| ----------------- | ------------------------------------------------------ |
| `pr`              | 16 characters, with a button and the round box         |
| `what`            | 40 characters, one line                                |
| `state`           | 80 characters, two lines                               |
| `waitingFor`      | 30 characters, on one line with `pr`                   |
| `review`          | A `label` of 16 characters                             |
| `links`           | Labels that fit one line together, about 36 characters |
| A note's `text`   | 110 characters, three lines                            |
| A heading         | 26 characters                                          |
| `subsection`      | 30 characters, one line                                |

## How it gets filled

The mod gives Claude a tool, `set`, which replaces the pull requests, the
notes and the order of headings in the pane. Its `sectionOrder` input lists
the headings in the order to draw them, and naming "🚧 In progress" in it
places the work in flight and the rows the pane moves there; naming
"💬 Waiting on Coder" places the rows it moves there. A row's
`subsection` input names its sub-section within its section, its `accent`
input is the row's own colour, a theme colour or a hex one, its
`waitingFor` input is what you're waiting on Coder for, its `isDiscussion`
input makes it a topic to talk through, and its `review` input is the review
running on it: `{ "label", "round" }` while a round runs, and `{ "label" }`
once the rounds are over. Claude calls `set` whenever the state of a pull
request changes, so the pane holds what Claude last reported. The mod does not
read GitHub itself. The tool's reply tells Claude which pull request you're
looking at, while its row is still on the board. When the pane isn't drawn,
the reply says so, and whether you were the one who closed it.

## When it opens

The pane opens when a session whose name ends in `-chat` starts, such as
`claude -n pr-board-chat`. `/pr-board` opens it in any session, and again
after it has been closed.

Claude can open it too, with a tool named `open`. It's for when `set` replies
that `open` opens it; if you closed it, Claude leaves it closed unless you ask
for it. `set` never opens the pane.

On a terminal narrower than 144 columns, a pane Claude opens can wait
undrawn. The tool's reply then says why, and typing `/pr-board` shows it.

When Claude Code swaps one copy of the mod for another, such as an installed
one for one you're working on, a pane that was open comes back by itself, and
a pane you closed stays closed. That holds for the Todos pane too.

## The Todos tab

A second pane, titled "Todos", lists the work ahead in the order it can or
should be done. While both panes are open, each is a tab. Claude calls
`todos` whenever the work ahead or its order changes.

Each piece of work shows its place in the order and what it is, its status
on the line below, then any links, with a blank line between them:

```text
1. Split the settings page
next
#262

2. Rename the config keys
waiting on you: the naming question
```

The work that is `next` is in bold. A `waiting on you` status is drawn in
the warning colour; the other statuses are dimmed. The last line says when
the list was last updated. With an empty list, the pane says "No todos."

### How it gets filled

The mod gives Claude a second tool, `todos`, which replaces the whole list.
Each piece of work in it has:

| Field       | Holds                                                      |
| ----------- | ---------------------------------------------------------- |
| `what`      | The work, in a few words. Required.                        |
| `status`    | `next`, `queued`, `waiting on you` or `waiting`. Required. |
| `waitingOn` | What it waits on, drawn after the status. Optional.        |
| `links`     | Its links, `{ "label", "url" }` each. Optional.            |

The pane opens when Claude calls `todos` with work on the list; on a
terminal narrower than 144 columns, the reply says when it isn't drawn, and
`/pr-board` shows it. `/pr-board` and the `open` tool open it with the PR
board whenever the list has work.

### What fits

| Field       | Fits                                                       |
| ----------- | ---------------------------------------------------------- |
| `what`      | 36 characters, on one line with its place                  |
| `waitingOn` | 24 characters, on one line with `waiting on you: `         |
| `links`     | Labels that fit one line together, about 36 characters     |

## The orchestrator's file

A repo can run an orchestrator beside the chat session: a session that
starts coding agents, and knows the order pull requests should be reviewed
in and what work is in flight. It keeps both in a file, and the pane reads
the file.

### Where it lives

The file is `pr-board.json`. It goes in the folder Claude Code keeps for the
project under `~/.claude/projects/`, such as `-Users-me-code-my-repo`: the
one that holds the project's session transcripts (`*.jsonl`) and its
`memory` folder.

The pane reads the file from the folder that holds its own session's
transcript, so start the orchestrator and the chat session in the same
project folder.

### What it holds

```json
{
  "reviewOrder": ["#249", "#251", "#240"],
  "inFlight": [
    {
      "what": "Settings page",
      "now": "2 agents: rebuild, cold read",
      "next": "review, then ready",
      "links": [{ "label": "#252", "url": "https://github.com/o/r/pull/252" }]
    },
    { "what": "Docs audit", "now": "listing untrue lines", "links": [] }
  ]
}
```

`reviewOrder` lists pull requests in the order to review them, each named
exactly as `set` names it in a row's `pr`. Under every heading and
sub-heading, the rows it lists are drawn in its order, and the rows it
doesn't list follow in the order Claude sent them. The row you're looking at
still comes first, and ticked rows still come last.

`inFlight` holds one entry per piece of work, however many agents are on
it:

| Field   | Holds                                                          |
| ------- | -------------------------------------------------------------- |
| `what`  | The piece of work, in a few words. Required.                   |
| `now`   | What it is doing now. Required.                                |
| `next`  | What comes after. Optional.                                    |
| `links` | Its links, `{ "label", "url" }` each. Optional.                |

In the pane, an entry's `what` fits 40 characters, its `now` 80 and its
`next` 34.

`reviewOrder` and `inFlight` are both optional, and a missing one reads as
an empty list.

### How it is written

The orchestrator is the file's only writer. It rewrites the whole file each
time: it writes a temporary file in the same folder, then renames it to
`pr-board.json`. The mod only reads it.

### What the pane does with it

The mod reads the file when a session starts or reloads the mod, then checks
it every three seconds, and reads it again whenever its modified time
changes. The pane redraws with what it read.

The work in flight is drawn under the heading "🚧 In progress". The heading
sits where `sectionOrder` puts it, or else where Claude first used it, or
else after the headings Claude sent. When Claude's pull requests are under
that heading too, or the pane moved one there, they come first and the work in
flight follows, before any sub-sections. Beside the heading, dimmed, is the
time the file was last written, so a list from an orchestrator that has gone
quiet shows its age. Each entry shows what it is, then what it is doing now,
dimmed, on the line below, then "Next:" and what comes next when there is
one, then its links. With no entries and no pull requests under it, there is
no heading.

An entry with a link whose label names a row's pull request, exactly as
`set` names it in `pr`, such as `#252`, moves that pull request under the
work in flight. While the entry is in the file, the row isn't drawn: the
entry stands for it, and its `now` says who has it and what they're doing.
Once the orchestrator takes the entry out, the row is drawn again.

With no file, the pane shows only what Claude sent. A file that doesn't
parse, such as one caught halfway through a write, leaves the pane with what
it read last. When the file is removed, what the pane drew from it goes too.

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

import { atom, read, update } from 'claude-code'
import type {
  Register,
  UiOpenResult,
  ElementTable,
  PaneOpenArgs,
  EngineInterface,
} from 'claude-code'

import type {
  Row,
  Link,
  Mark,
  Todo,
  Work,
  Board,
  Report,
  Review,
  Status,
  Verdict,
  TodoList,
  PaneState,
  WaitingOnCoder,
  OrchestratorFile,
} from '../types'

const BOARD = { id: 'pr-board', title: 'PRs' }
const TODOS = { id: 'pr-board-todos', title: 'Todos' }
const TOOL = {
  SET: 'mcp__pr-board__set',
  OPEN: 'mcp__pr-board__open',
  TODOS: 'mcp__pr-board__todos',
} as const
const STORY_PINK = '#F4C2C2'
const TERMINAL_GREEN = '#33FF66'
const IN_FLIGHT_HEADING = '🚧 In progress'
const IN_FLIGHT_HEADING_COLOR = 'suggestion'
const WAITING_ON_CODER_HEADING = '💬 Waiting on Coder'
const WAITING_ON_CODER_HEADING_COLOR = 'inactive'

const headingFor: Record<Verdict, string> = {
  'lgtm': IN_FLIGHT_HEADING,
  'needs coder': WAITING_ON_CODER_HEADING,
}
const DISCUSS = 'discuss'

const empty: Board = { rows: [], notes: [], updatedAt: '' }
const board = atom({ plugin: 'pr-board', key: 'board' } as const, empty, {
  shape: 'board-4',
})
const seen = atom({ plugin: 'pr-board', key: 'seen' } as const, [] as string[], {
  shape: 'seen-1',
})

const ticked = atom({ plugin: 'pr-board', key: 'ticked' } as const, [] as string[], {
  shape: 'ticked-1',
})

const lookingAt = atom(
  { plugin: 'pr-board', key: 'lookingAt' } as const,
  null as Mark | null,
  { shape: 'lookingAt-2' },
)

const waitingOnCoder = atom(
  { plugin: 'pr-board', key: 'waitingOnCoder' } as const,
  {} as WaitingOnCoder,
  { shape: 'waitingOnCoder-3' },
)

const sectionOrder = atom(
  { plugin: 'pr-board', key: 'sectionOrder' } as const,
  [] as string[],
  { shape: 'sectionOrder-1' },
)

const unwritten: OrchestratorFile = {
  reviewOrder: [],
  inFlight: [],
  writtenAt: 0,
}
const orchestratorFile = atom(
  { plugin: 'pr-board', key: 'orchestratorFile' } as const,
  unwritten,
  { shape: 'orchestratorFile-1' },
)

const todoList = atom(
  { plugin: 'pr-board', key: 'todoList' } as const,
  { todos: [], updatedAt: '' } as TodoList,
  { shape: 'todoList-1' },
)

const paneStates = atom(
  { plugin: 'pr-board', key: 'paneStates' } as const,
  {} as Record<string, PaneState>,
  { shape: 'paneStates-1' },
)

const linkSchema = {
  type: 'object',
  properties: { label: { type: 'string' }, url: { type: 'string' } },
  required: ['label', 'url'],
}

const inputSchema = {
  type: 'object',
  properties: {
    rows: {
      type: 'array',
      description: 'One per PR in play, held PRs left out',
      items: {
        type: 'object',
        properties: {
          section: {
            type: 'string',
            description:
              'The heading it sits under, e.g. "Ready for you", ' +
              '"Needs your word", "In work"; sections show in sectionOrder, ' +
              'then in first-seen order. Up to 26 characters',
          },
          subsection: {
            type: 'string',
            description:
              'A quieter heading it sits under within its section, e.g. ' +
              '"Search" and "Registering" under "Designs". Rows without one ' +
              'draw first, then each subsection in first-seen order. Up to ' +
              '30 characters',
          },
          color: {
            type: 'string',
            description: "The section heading's colour: a theme key such as suggestion, warning, claude, success, or a hex colour",
          },
          accent: {
            type: 'string',
            description:
              "The colour of the row's own top, to tell sorts of row " +
              'apart, such as designs and discussions: the boxes, the pr, ' +
              'the lgtm and needs coder buttons, the rule under them and ' +
              'what. Takes what color takes. Leave it out to draw the row ' +
              'in the usual colours',
          },
          pr: {
            type: 'string',
            description:
              'e.g. "#179", or a name for work with no PR yet. Up to 16 ' +
              'characters when canSayLgtm or canSayNeedsCoder is set',
          },
          url: { type: 'string', description: "The PR's own page; the number becomes its link" },
          what: {
            type: 'string',
            description:
              'What it is, in a few words. Up to 40 characters, one line',
          },
          state: {
            type: 'string',
            description:
              'Ready, or draft and what is in work. Up to 80 characters, ' +
              'two lines',
          },
          links: {
            type: 'array',
            description:
              'Labels that fit on one line together, about 36 characters',
            items: linkSchema,
          },
          checkbox: {
            type: 'boolean',
            description: 'Draw a checkbox the user ticks for their own tracking; it stays ticked and the row stays shown',
          },
          canMarkLookingAt: {
            type: 'boolean',
            description:
              'Draw a round box the user ticks to mark the one PR ' +
              'they are looking at now; set it on rows waiting on them. ' +
              'The marked row is drawn first in its section, or in its ' +
              'subsection when it has one. ' +
              'If a later set sends its row without this, the mark follows ' +
              'the PR there, drawn bold and red, with the row in italics. ' +
              'Once Coder is working on the marked PR, send its row without ' +
              'this under the same section: when the user takes the mark ' +
              'off, the pane moves the row itself, under ' +
              `"${WAITING_ON_CODER_HEADING}" when it has waitingFor and ` +
              `under "${IN_FLIGHT_HEADING}" when it has none, and a changed ` +
              'state brings it back. Leave its state text unchanged until ' +
              'Coder has responded, and change it once the PR is the ' +
              "user's again. A marked row sent under another section stays " +
              'there. ' +
              'While the marked PR is in the rows just set, the reply names ' +
              'it, e.g. ' +
              '"Looking at: #249."',
          },
          isDiscussion: {
            type: 'boolean',
            description:
              'The row is a topic to talk through with the user, not a PR; ' +
              'it means something only with canMarkLookingAt, and draws as ' +
              'any other row. When the user ticks its round box, the pane ' +
              `sends "${DISCUSS} <pr>" as the user, e.g. ` +
              `"${DISCUSS} eslint": they are turning to that topic with you ` +
              'now, so take it up. The pane never removes the row: once the ' +
              'discussion is settled, leave the row out of the next set.',
          },
          canSayLgtm: {
            type: 'boolean',
            description:
              'Draw an lgtm button; set it on rows waiting on the ' +
              "user's review. Pressing it sends \"lgtm <pr>\" as the user, " +
              'e.g. "lgtm #250": their review is posted on that PR, so ' +
              'read it now. The pane then moves the row under ' +
              `"${IN_FLIGHT_HEADING}" itself, without its buttons, showing ` +
              'when they said lgtm in place of its state: do not move it. ' +
              'Leave its state text unchanged until Coder has responded, ' +
              "and change it once the PR is the user's again: a changed " +
              'state is what brings the row back.',
          },
          canSayNeedsCoder: {
            type: 'boolean',
            description:
              'Draw a needs coder button; set it on rows waiting on the ' +
              "user's review. Pressing it sends \"needs coder <pr>\" as the " +
              'user, e.g. "needs coder #252": they asked Coder something ' +
              'on that PR and wait for its answer. The pane then moves the ' +
              `row under "${WAITING_ON_CODER_HEADING}" itself, as one line ` +
              'with its pr and waitingFor: do not move it. Leave its state ' +
              'text unchanged until Coder has responded, and change it once ' +
              "the PR is the user's again: a changed state is what brings " +
              'the row back.',
          },
          waitingFor: {
            type: 'string',
            description:
              'What the user is waiting on Coder for, in a few words, e.g. ' +
              '"why the cache moved". Set it once you receive ' +
              '"needs coder <pr>" and know what they asked; set it too when ' +
              'they asked Coder something on the PR without pressing needs ' +
              'coder, and are waiting for the answer. Drawn beside ' +
              `the pr under "${WAITING_ON_CODER_HEADING}", in place of ` +
              'what, which is drawn when this is left out. Setting or ' +
              'changing it does not bring the row back; only a changed ' +
              'state does. Leave it out once Coder has answered. Up to 30 ' +
              'characters',
          },
          review: {
            type: 'object',
            description:
              'A review running on the PR before the user reads it, at ' +
              'the right edge of the line the links are on: a spinner, the ' +
              'label and the round, e.g. "agents ~ 1". Send round while a ' +
              'round is running, from 1. Leave round out once the rounds ' +
              'are over, which draws ✅ and the label. Leave review out ' +
              'when there is no review to show',
            properties: {
              label: {
                type: 'string',
                description: 'What the review is called. Up to 16 characters',
              },
              round: {
                type: 'integer',
                description:
                  'Send while a round is running, from 1. Leave it out once ' +
                  'the rounds are over: draws ✅ and the label',
              },
            },
            required: ['label'],
          },
        },
        required: ['section', 'pr', 'what', 'state', 'links'],
      },
    },
    notes: {
      type: 'array',
      description:
        'Things to tell the user that are not a PR status (a merge, a checkout to reload). ' +
        'Each has a checkbox; once checked it stays hidden, and the reply lists seen ids so they can be dropped.',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Stable id, e.g. "203-merged"' },
          pr: { type: 'string', description: 'The PR it is about, e.g. "#204"; drawn first, as its link' },
          url: { type: 'string', description: "That PR's page" },
          text: {
            type: 'string',
            description: 'Up to 110 characters, three lines',
          },
          links: { type: 'array', items: linkSchema },
        },
        required: ['id', 'text', 'links'],
      },
    },
    sectionOrder: {
      type: 'array',
      items: { type: 'string' },
      description:
        'Section headings in the order to draw them; sections it leaves out ' +
        'follow in first-seen order, and a heading with nothing under it ' +
        "draws nothing. The work in flight from the orchestrator's file and " +
        `the rows the pane moves there draw under "${IN_FLIGHT_HEADING}": ` +
        'name that heading to place them. The rows the pane moves under ' +
        `"${WAITING_ON_CODER_HEADING}" draw right below the heading the ` +
        'first of them was sent under: name that heading to place it ' +
        'elsewhere.',
    },
  },
  required: ['rows'],
}

const statuses: Status[] = ['next', 'queued', 'waiting on you', 'waiting']

const todosSchema = {
  type: 'object',
  properties: {
    todos: {
      type: 'array',
      description:
        'The work ahead, in the order it can or should be done; the pane ' +
        'numbers it in this order',
      items: {
        type: 'object',
        properties: {
          what: {
            type: 'string',
            description:
              'The work, in a few words. Up to 36 characters, one line',
          },
          status: {
            type: 'string',
            enum: statuses,
            description:
              'next: the work to do now, drawn bold; queued: work after ' +
              'it; waiting on you: held until the user acts, drawn in the ' +
              'warning colour; waiting: held by something else',
          },
          waitingOn: {
            type: 'string',
            description:
              'What it waits on, in a few words, e.g. "#262 to merge"; ' +
              'drawn after the status. Up to 24 characters',
          },
          links: {
            type: 'array',
            description:
              'Labels that fit on one line together, about 36 characters',
            items: linkSchema,
          },
        },
        required: ['what', 'status'],
      },
    },
  },
  required: ['todos'],
}

const isWorkOn = (work: Work, pr?: string) =>
  Boolean(work.links?.some(link => link.label === pr))

const isInFlight = (row: Row, inFlight: Work[]) =>
  inFlight.some(work => isWorkOn(work, row.pr))

const headingColor = (heading: string, members: Row[]) => {
  if (heading === WAITING_ON_CODER_HEADING) {
    return WAITING_ON_CODER_HEADING_COLOR
  }

  const sentUnder = members.filter(row => row.section === heading)
  const memberColor = sentUnder.find(row => row.color)?.color
  if (heading !== IN_FLIGHT_HEADING) return memberColor

  return memberColor ?? IN_FLIGHT_HEADING_COLOR
}

const isLookingAt = (row: Row, mark: Mark | null) =>
  row.pr === mark?.pr

const waitOnCoder = (row: Row, waiting: WaitingOnCoder) => {
  const wait = waiting[row.pr]

  return wait?.state === row.state ? wait : undefined
}

const canSayVerdict = (row: Row) =>
  Boolean(row.canSayLgtm || row.canSayNeedsCoder)

const clockTime = (ms: number) => new Date(ms).toTimeString().slice(0, 5)

const linkText = (link: Link, { Text }: ElementTable) => {
  if (link.label === 'story' || link.url.includes('/?path=/story/')) {
    return (
      <Text italic color={STORY_PINK}>
        {link.label}
      </Text>
    )
  }

  if (/commits?$/.test(link.label)) {
    return (
      <Text mono color={TERMINAL_GREEN}>
        {link.label}
      </Text>
    )
  }

  return <Text>{link.label}</Text>
}

const links = (list: Link[], elements: ElementTable) => {
  const { Box, Link } = elements

  return (
    <Box gap={1} flexWrap="wrap">
      {list.map(link => (
        <Box flexShrink={0}>
          <Link href={link.url}>{linkText(link, elements)}</Link>
        </Box>
      ))}
    </Box>
  )
}

const reviewStatus = (review: Review, { Text, Progress }: ElementTable) => {
  const isOver = review.round === undefined
  if (isOver) return <Text>✅ {review.label}</Text>

  return <Progress label={`${review.label} ~ ${review.round}`} />
}

const orchestratorFilePath = async ($: EngineInterface) => {
  const { transcriptPath } = await $.session.info()
  const lastSlash = transcriptPath.lastIndexOf('/')
  const transcriptFolder = transcriptPath.slice(0, lastSlash)

  return `${transcriptFolder}/pr-board.json`
}

const rereadOrchestratorFile = async ($: EngineInterface) => {
  const path = await orchestratorFilePath($)
  const stat = await $.fs.stat(path).catch(() => undefined)
  const writtenAt = stat?.mtimeMs ?? 0
  const lastRead = await read($, orchestratorFile)
  if (writtenAt === lastRead.writtenAt) return

  if (!stat) return update($, orchestratorFile, () => unwritten)

  const file = await $.fs.read(path).then(JSON.parse).catch(() => undefined)
  if (!file) return

  const { reviewOrder = [], inFlight = [] }: Partial<OrchestratorFile> = file
  await update($, orchestratorFile, () =>
    ({ reviewOrder, inFlight, writtenAt }))
}

const followOrchestratorFile = ($: EngineInterface) => {
  $.clock.every(3000, () => rereadOrchestratorFile($))
  void rereadOrchestratorFile($)
}

const setPaneState = ($: EngineInterface, id: string, state: PaneState) =>
  update($, paneStates, states => ({ ...states, [id]: state }))

const openPane = async ($: EngineInterface, pane: PaneOpenArgs) => {
  const opened = await $.ui.open(pane)
  await setPaneState($, pane.id, 'open')

  return opened
}

const openBoard = async ($: EngineInterface) => {
  const opened = await openPane($, BOARD)

  const { todos } = await read($, todoList)
  if (todos.length > 0) await openPane($, TODOS)

  return opened
}

const reopenPanes = async ($: EngineInterface) => {
  const states = await read($, paneStates)
  const panesToReopen = [BOARD, TODOS].filter(({ id }) =>
    states[id] === 'open')

  for (const pane of panesToReopen) await openPane($, pane)
}

const explainUndrawn = (opened: UiOpenResult) => {
  if (opened.isPlaced) return ''

  return ` It isn't drawn: ${opened.reason}. The user can type /pr-board to ` +
    'see it.'
}

const explainUndrawnBoard = async ($: EngineInterface) => {
  const panes = await $.ui.panes()
  const pane = panes.find(({ id }) => id === BOARD.id)
  if (pane?.isPlaced) return ''

  if (pane) {
    return " The pane is open but isn't drawn: the user can type /pr-board, " +
      'or widen the terminal.'
  }

  const states = await read($, paneStates)
  if (states[BOARD.id] === 'closed by user') {
    return " The pane isn't drawn: the user closed it. Leave it closed " +
      `unless they ask for it; ${TOOL.OPEN} opens it.`
  }

  return ` The pane isn't drawn: ${TOOL.OPEN} opens it.`
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.tool.register({
      name: 'set',
      description:
        'Replace the PR board pane beside the chat with the PRs in play. ' +
        'Call it whenever PR state changes.',
      inputSchema,
      isDeferred: false,
    })
    await $.tool.register({
      name: 'todos',
      description:
        'Replace the Todos pane beside the chat with the work ahead, in ' +
        'the order it can or should be done. Call it whenever that changes.',
      inputSchema: todosSchema,
      isDeferred: false,
    })
    await $.tool.register({
      name: 'open',
      description:
        'Open the PR board pane beside the chat, and the Todos pane when it ' +
        "has todos. Call it when set's reply says this tool opens it. When " +
        'the reply says the user closed it, call it only if they ask for it.',
      inputSchema: { type: 'object', properties: {} },
      isDeferred: false,
    })
    await $.command.register({ name: 'pr-board', description: 'Show the PR board pane' })
    followOrchestratorFile($)
    await reopenPanes($)

    return next(e)
  })

  let paneStatesBeforeClear: Record<string, PaneState> = {}
  on('session.end', { reason: 'clear' }, async ($, e, next) => {
    paneStatesBeforeClear = await read($, paneStates)

    return next(e)
  })

  on('classic.SessionStart', async ($, e, next) => {
    if (e.source === 'clear') {
      await update($, paneStates, () => paneStatesBeforeClear)
    }

    const sessionBegins = e.source !== 'clear' && e.source !== 'compact'

    if (sessionBegins && e.session_title?.endsWith('-chat')) {
      void openPane($, BOARD)
    }

    return next(e)
  })

  on('command.run', { command: 'pr-board' }, async $ => {
    await openBoard($)

    return { text: 'PR board opened.' }
  })

  const closedByUser = {
    id: [BOARD.id, TODOS.id],
    origin: { kind: 'person' },
  } as const
  on('ui.close', closedByUser, async ($, e, next) => {
    await setPaneState($, e.id, 'closed by user')

    return next(e)
  })

  on('tool.run', { tool: TOOL.SET }, async ($, e) => {
    const report = e as unknown as Report
    const { rows, notes = [] } = report
    const updatedAt = clockTime(Date.now())
    await update($, board, () => ({ rows, notes, updatedAt }))
    await update($, sectionOrder, () => report.sectionOrder ?? [])
    await update($, waitingOnCoder, waiting => {
      const stillWaiting = rows.flatMap(row => {
        const wait = waitOnCoder(row, waiting)

        return wait ? [[row.pr, wait]] : []
      })

      return Object.fromEntries(stillWaiting)
    })

    const mark = await read($, lookingAt)
    const lookingAtRow = rows.find(row => isLookingAt(row, mark))
    const lookingAtLine = lookingAtRow ? ` Looking at: ${lookingAtRow.pr}.` : ''

    const seenIds = await read($, seen)
    const seenNow = notes.filter(note => seenIds.includes(note.id)).map(note => note.id)
    const seenLine = seenNow.length > 0 ? ` Seen, drop next time: ${seenNow.join(', ')}.` : ''

    const updatedLine = `PR board updated at ${updatedAt}.`
    const undrawnLine = await explainUndrawnBoard($)

    return { result: updatedLine + lookingAtLine + seenLine + undrawnLine }
  })

  on('tool.run', { tool: TOOL.OPEN }, async $ => {
    const opened = await openBoard($)

    return { result: `PR board opened.${explainUndrawn(opened)}` }
  })

  on('tool.run', { tool: TOOL.TODOS }, async ($, e) => {
    const { todos } = e as unknown as Pick<TodoList, 'todos'>
    const updatedAt = clockTime(Date.now())
    await update($, todoList, () => ({ todos, updatedAt }))
    const updatedLine = `Todos updated at ${updatedAt}.`
    if (todos.length === 0) return { result: updatedLine }

    const opened = await openPane($, TODOS)

    return { result: updatedLine + explainUndrawn(opened) }
  })

  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    if (e.props.tool !== TOOL.SET) return next(e)
    const { Text } = $.ui.resolve(e)

    return <Text dimColor>PR board updated</Text>
  })

  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    if (e.props.tool !== TOOL.OPEN) return next(e)
    const { Text } = $.ui.resolve(e)

    return <Text dimColor>PR board opened</Text>
  })

  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    if (e.props.tool !== TOOL.TODOS) return next(e)
    const { Text } = $.ui.resolve(e)

    return <Text dimColor>Todos updated</Text>
  })

  on('ui.render', { component: 'Pane', requestId: BOARD.id }, async ($, e) => {
    const elements = $.ui.resolve(e)
    const { Box, Text, Link, Button } = elements

    const { rows, notes, updatedAt } = await read($, board)
    const headingOrder = await read($, sectionOrder)
    const seenIds = await read($, seen)
    const unseen = notes.filter(note => !seenIds.includes(note.id))
    const markSeen = (id: string) => () => update($, seen, ids => [...ids, id].slice(-200))

    const tickedIds = await read($, ticked)
    const isTicked = (row: Row) => Boolean(row.checkbox) && tickedIds.includes(row.pr)
    const toggleTick = (id: string) => () =>
      update($, ticked, ids => (ids.includes(id) ? ids.filter(other => other !== id) : [...ids, id]))

    const mark = await read($, lookingAt)
    const isMarked = (row: Row) => isLookingAt(row, mark)
    const isMarkedWork = (work: Work) => isWorkOn(work, mark?.pr)
    const stopLookingAt = (row: Row) =>
      update($, lookingAt, current =>
        (isLookingAt(row, current) ? null : current))

    const waiting = await read($, waitingOnCoder)
    const isWaitingOnCoder = (row: Row) => Boolean(waitOnCoder(row, waiting))
    const hasRoundBox = (row: Row) =>
      Boolean(row.canMarkLookingAt) && !isWaitingOnCoder(row)
    const hasMovedMark = (row: Row) => isMarked(row) && !hasRoundBox(row)
    const headingOf = (row: Row) => {
      const wait = waitOnCoder(row, waiting)
      if (!wait) return row.section
      if (wait.verdict) return headingFor[wait.verdict]

      return row.waitingFor ? WAITING_ON_CODER_HEADING : IN_FLIGHT_HEADING
    }

    const subheadingOf = (row: Row) => {
      const isSentAsWaiting = row.section === WAITING_ON_CODER_HEADING
      const isDrawnFlat = isWaitingOnCoder(row) || isSentAsWaiting

      return isDrawnFlat ? undefined : row.subsection
    }

    const { reviewOrder, inFlight, writtenAt } = await read($, orchestratorFile)

    const setWaitingOnCoder = (row: Row, verdict?: Verdict) =>
      update($, waitingOnCoder, current => ({
        ...current,
        [row.pr]: { verdict, state: row.state, since: Date.now() },
      }))

    const shouldWaitOnCoder = (row: Row) => {
      const isWhereMarked = row.section === mark?.section

      return hasMovedMark(row) && isWhereMarked && !isInFlight(row, inFlight)
    }

    const updateMark = async (change: (mark: Mark | null) => Mark | null) => {
      const unmarkedRow = rows.find(shouldWaitOnCoder)
      const updated = await update($, lookingAt, change)
      if (unmarkedRow) await setWaitingOnCoder(unmarkedRow)

      return updated
    }

    const toggleLookingAt = (row: Row) => async () => {
      const { pr, section } = row
      const updated = await updateMark(current =>
        (isLookingAt(row, current) ? null : { pr, section }))
      if (row.isDiscussion && isLookingAt(row, updated)) {
        say(`${DISCUSS} ${pr}`)
      }
    }

    const reviewPosition = (row: Row) => {
      const position = reviewOrder.indexOf(row.pr)

      return position === -1 ? reviewOrder.length : position
    }

    const lookingAtFirst = (a: Row, b: Row) =>
      Number(isMarked(b)) - Number(isMarked(a))
    const tickedLast = (a: Row, b: Row) =>
      Number(isTicked(a)) - Number(isTicked(b))
    const inReviewOrder = (a: Row, b: Row) =>
      reviewPosition(a) - reviewPosition(b)
    const inOrder = (members: Row[]) =>
      members.toSorted((a, b) =>
        lookingAtFirst(a, b) || tickedLast(a, b) || inReviewOrder(a, b))
    const lookingAtWorkFirst = (a: Work, b: Work) =>
      Number(isMarkedWork(b)) - Number(isMarkedWork(a))

    const placeWaitingOnCoder = (headings: string[]) => {
      const isPlaced = headings.includes(WAITING_ON_CODER_HEADING)
      const first = rows.find(row =>
        headingOf(row) === WAITING_ON_CODER_HEADING)
      if (isPlaced || !first) return headings

      const below = headings.indexOf(first.section) + 1

      return headings.toSpliced(below, 0, WAITING_ON_CODER_HEADING)
    }

    const subsectionsOf = (heading: string, members: Row[]) => {
      const sentUnder = rows.filter(row => row.section === heading)
      const subheadings = sentUnder.flatMap(row => row.subsection || [])

      return [...new Set(subheadings)]
        .map(subheading => ({
          subheading,
          members: members.filter(row => subheadingOf(row) === subheading),
        }))
        .filter(subsection => subsection.members.length > 0)
    }

    const rowHeadings = rows.map(row => row.section)
    const headings = [...headingOrder, ...rowHeadings, IN_FLIGHT_HEADING]
    const sections = placeWaitingOnCoder([...new Set(headings)])
      .map(heading => ({
        heading,
        members: rows.filter(row =>
          headingOf(row) === heading && !isInFlight(row, inFlight)),
        inFlight: heading === IN_FLIGHT_HEADING ? inFlight : [],
      }))
      .filter(section => section.members.length + section.inFlight.length > 0)

    // A press waits on what its handler returns, and a submit settles only
    // once the session is idle and its turn starts: no press awaits it.
    const say = (text: string) => {
      void $.prompt.submit({
        text,
        asUser: true,
        consent: `Pressed ${text} on the PR board`,
      })
    }

    const askForRefresh = () => say('refresh')

    const sayVerdict = (verdict: Verdict, row: Row) => async () => {
      await stopLookingAt(row)
      await setWaitingOnCoder(row, verdict)

      say(`${verdict} ${row.pr}`)
    }

    const footer = (
      <Box gap={1}>
        <Text dimColor>Updated {updatedAt || 'never'}</Text>
        <Button key="refresh" plain label="↻ refresh" onPress={askForRefresh} />
      </Box>
    )

    if (rows.length === 0 && unseen.length === 0 && inFlight.length === 0) {
      return (
        <Box flexDirection="column" flexGrow={1} justifyContent="space-between">
          <Text dimColor>No PR state yet.</Text>
          {footer}
        </Box>
      )
    }

    const prName = (row: Row) => {
      if (!row.url) return <Text>{row.pr}</Text>

      return <Link href={row.url} label={row.pr} />
    }

    const tickBox = (row: Row) => row.checkbox && (
      <Button
        key={`tick-${row.pr}`}
        plain
        onPress={toggleTick(row.pr)}
      >
        <Text color={row.accent}>{isTicked(row) ? '[x]' : '[ ]'}</Text>
      </Button>
    )

    const movedMark = (
      <Button
        key="moved-mark"
        plain
        label="(*)"
        onPress={() => updateMark(() => null)}
      >
        <Text bold color="error">(*)</Text>
      </Button>
    )

    const lookingAtBox = (row: Row) => {
      if (hasRoundBox(row)) {
        return (
          <Button
            key={`looking-at-${row.pr}`}
            plain
            onPress={toggleLookingAt(row)}
          >
            <Text color={row.accent}>{isMarked(row) ? '(*)' : '( )'}</Text>
          </Button>
        )
      }

      if (hasMovedMark(row)) return movedMark

      return null
    }

    const title = (row: Row) => (
      <Text bold italic={hasMovedMark(row)} color={row.accent}>
        {row.what}
      </Text>
    )

    const headerRule = (row: Row) => (
      <Text dimColor={!row.accent} color={row.accent} wrap="clip">
        {'─'.repeat(e.props.bodyColumns)}
      </Text>
    )

    const sayButton = (verdict: Verdict, row: Row) => (
      <Button
        key={`${verdict}-${row.pr}`}
        plain
        label={verdict}
        onPress={sayVerdict(verdict, row)}
      >
        <Text dimColor={!row.accent} color={row.accent} underline>
          {verdict}
        </Text>
      </Button>
    )

    const verdictButtons = (row: Row) => (
      <Box gap={2}>
        {row.canSayLgtm && sayButton('lgtm', row)}
        {row.canSayNeedsCoder && sayButton('needs coder', row)}
      </Box>
    )

    const stateLine = (row: Row) => {
      const wait = waitOnCoder(row, waiting)
      if (wait?.verdict !== 'lgtm') return row.state

      return `lgtm ${clockTime(wait.since)}`
    }

    const rowTop = (row: Row) => {
      if (isWaitingOnCoder(row) || !canSayVerdict(row)) {
        return (
          <Box gap={1}>
            {tickBox(row)}
            {lookingAtBox(row)}
            <Text italic={hasMovedMark(row)} color={row.accent}>
              {prName(row)} {title(row)}
            </Text>
          </Box>
        )
      }

      return (
        <Box flexDirection="column">
          <Box gap={1} justifyContent="space-between">
            <Box gap={1}>
              {tickBox(row)}
              {lookingAtBox(row)}
              <Text italic={hasMovedMark(row)} color={row.accent}>
                {prName(row)}
              </Text>
            </Box>
            {verdictButtons(row)}
          </Box>
          {headerRule(row)}
          {title(row)}
        </Box>
      )
    }

    const hasLinksLine = (row: Row) =>
      row.links.length > 0 || Boolean(row.review)

    const linksAndReview = (row: Row) => (
      <Box gap={1} justifyContent="space-between">
        {links(row.links, elements)}
        {row.review && (
          <Box flexShrink={0}>{reviewStatus(row.review, elements)}</Box>
        )}
      </Box>
    )

    const fullRow = (row: Row) => (
      <Box flexDirection="column">
        {rowTop(row)}
        <Text dimColor italic={hasMovedMark(row)}>{stateLine(row)}</Text>
        {hasLinksLine(row) && linksAndReview(row)}
      </Box>
    )

    const shortRow = (row: Row) => (
      <Text dimColor italic>
        {prName(row)} {row.waitingFor ?? row.what}
      </Text>
    )

    const shortRows = (members: Row[]) => (
      <Box flexDirection="column">
        {inOrder(members).map(shortRow)}
      </Box>
    )

    const fullRows = (members: Row[]) =>
      inOrder(members).map(row => fullRow(row))

    const subsectionRows = (subheading: string, members: Row[]) => (
      <Box flexDirection="column">
        <Text dimColor>── {subheading}</Text>
        <Box flexDirection="column" gap={1}>
          {fullRows(members)}
        </Box>
      </Box>
    )

    return (
      <Box flexDirection="column" flexGrow={1} gap={1}>
        {unseen.length > 0 && (
          <Box flexDirection="column" gap={1}>
            <Text bold underline color="success">
              📌 Notes
            </Text>
            {unseen.map(note => (
              <Box flexDirection="column">
                <Box gap={1}>
                  <Button key={note.id} plain label="[ ]" onPress={markSeen(note.id)} />
                  <Text>
                    {note.pr && note.url && <Link href={note.url} label={note.pr} />}
                    {note.pr && note.url && ' '}
                    {note.text}
                  </Text>
                </Box>
                {note.links.length > 0 && links(note.links, elements)}
              </Box>
            ))}
          </Box>
        )}

        {sections.map(section => (
          <Box flexDirection="column" gap={1}>
            <Box gap={1}>
              <Text
                bold
                underline
                color={headingColor(section.heading, section.members)}
              >
                {section.heading}
              </Text>
              {section.inFlight.length > 0 && (
                <Text dimColor>as of {clockTime(writtenAt)}</Text>
              )}
            </Box>
            {section.heading === WAITING_ON_CODER_HEADING
              ? shortRows(section.members)
              : fullRows(section.members.filter(row => !subheadingOf(row)))}
            {section.inFlight.toSorted(lookingAtWorkFirst).map(work => (
              <Box flexDirection="column">
                <Box gap={1}>
                  {isMarkedWork(work) && movedMark}
                  <Text italic={isMarkedWork(work)}>{work.what}</Text>
                </Box>
                <Text dimColor italic={isMarkedWork(work)}>{work.now}</Text>
                {work.next && (
                  <Text dimColor italic={isMarkedWork(work)}>
                    Next: {work.next}
                  </Text>
                )}
                {work.links && work.links.length > 0 && (
                  links(work.links, elements)
                )}
              </Box>
            ))}
            {subsectionsOf(section.heading, section.members)
              .map(({ subheading, members }) =>
                subsectionRows(subheading, members))}
          </Box>
        ))}

        <Box flexGrow={1} />
        {footer}
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: TODOS.id }, async ($, e) => {
    const elements = $.ui.resolve(e)
    const { Box, Text } = elements

    const { todos, updatedAt } = await read($, todoList)

    const footer = <Text dimColor>Updated {updatedAt || 'never'}</Text>

    if (todos.length === 0) {
      return (
        <Box flexDirection="column" flexGrow={1} justifyContent="space-between">
          <Text dimColor>No todos.</Text>
          {footer}
        </Box>
      )
    }

    const statusLine = ({ status, waitingOn }: Todo) => {
      const text = waitingOn ? `${status}: ${waitingOn}` : status
      if (status === 'waiting on you') {
        return <Text color="warning">{text}</Text>
      }

      return <Text dimColor>{text}</Text>
    }

    return (
      <Box flexDirection="column" flexGrow={1} gap={1}>
        {todos.map((todo, index) => (
          <Box flexDirection="column">
            <Text bold={todo.status === 'next'}>
              {index + 1}. {todo.what}
            </Text>
            {statusLine(todo)}
            {todo.links && todo.links.length > 0 && (
              links(todo.links, elements)
            )}
          </Box>
        ))}

        <Box flexGrow={1} />
        {footer}
      </Box>
    )
  })
}

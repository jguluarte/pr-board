import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Board, Link, OrchestratorFile, Report, Row, Work } from '../types'

const PANE = 'pr-board'
const TITLE = 'PRs'
const SET = 'mcp__pr-board__set'
const STORY_PINK = '#F4C2C2'
const TERMINAL_GREEN = '#33FF66'
const IN_FLIGHT_HEADING = '🚧 In progress'
const IN_FLIGHT_HEADING_COLOR = 'suggestion'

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
  null as string | null,
  { shape: 'lookingAt-1' },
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
              'then in first-seen order',
          },
          color: {
            type: 'string',
            description: "The section heading's colour: a theme key such as suggestion, warning, claude, success, or a hex colour",
          },
          pr: { type: 'string', description: 'e.g. "#179", or a name for work with no PR yet' },
          url: { type: 'string', description: "The PR's own page; the number becomes its link" },
          what: { type: 'string', description: 'What it is, in a few words' },
          state: { type: 'string', description: 'Ready, or draft and what is in work' },
          links: { type: 'array', items: linkSchema },
          checkbox: {
            type: 'boolean',
            description: 'Draw a checkbox the user ticks for their own tracking; it stays ticked and the row stays shown',
          },
          canMarkLookingAt: {
            type: 'boolean',
            description:
              'Draw a round box the user ticks to mark the one row ' +
              'they are looking at now; set it on rows waiting on them. ' +
              'The marked row is drawn first in its section. ' +
              'While it is on the board with this set, ' +
              'the reply names it, e.g. "Looking at: #249."',
          },
          canSayLgtm: {
            type: 'boolean',
            description:
              'Draw an lgtm button; set it on rows waiting on the ' +
              "user's review. Pressing it sends \"lgtm <pr>\" as the " +
              'user, e.g. "lgtm #250": their review is posted on that ' +
              'PR for you to read now. The button posts nothing itself.',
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
          text: { type: 'string' },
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
        "draws nothing. The work in flight from the orchestrator's file " +
        `draws under "${IN_FLIGHT_HEADING}": name that heading to place it.`,
    },
  },
  required: ['rows'],
}

const isInFlight = (row: Row, inFlight: Work[]) =>
  inFlight.some(work => work.links?.some(link => link.label === row.pr))

const sectionsOf = (rows: Row[], headingOrder: string[], inFlight: Work[]) => {
  const rowHeadings = rows.map(row => row.section)
  const headings = new Set([...headingOrder, ...rowHeadings])
  if (inFlight.length > 0) headings.add(IN_FLIGHT_HEADING)

  return [...headings]
    .map(heading => ({
      heading,
      members: rows.filter(row =>
        row.section === heading && !isInFlight(row, inFlight)),
      inFlight: heading === IN_FLIGHT_HEADING ? inFlight : [],
    }))
    .filter(section => section.members.length + section.inFlight.length > 0)
}

const headingColor = (heading: string, members: Row[]) => {
  const memberColor = members.find(row => row.color)?.color
  if (heading !== IN_FLIGHT_HEADING) return memberColor

  return memberColor ?? IN_FLIGHT_HEADING_COLOR
}

const isLookingAt = (row: Row, lookingAtId: string | null) =>
  Boolean(row.canMarkLookingAt) && row.pr === lookingAtId

const clockTime = (ms: number) => new Date(ms).toTimeString().slice(0, 5)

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
    await $.command.register({ name: 'pr-board', description: 'Show the PR board pane' })
    followOrchestratorFile($)

    return next(e)
  })

  on('classic.SessionStart', async ($, e, next) => {
    const sessionBegins = e.source !== 'clear' && e.source !== 'compact'

    if (sessionBegins && e.session_title?.endsWith('-chat')) {
      void $.ui.open({ id: PANE, title: TITLE })
    }

    return next(e)
  })

  on('command.run', { command: 'pr-board' }, async $ => {
    await $.ui.open({ id: PANE, title: TITLE })

    return { text: 'PR board opened.' }
  })

  on('tool.run', { tool: SET }, async ($, e) => {
    const report = e as unknown as Report
    const { rows, notes = [] } = report
    const updatedAt = clockTime(Date.now())
    await update($, board, () => ({ rows, notes, updatedAt }))
    await update($, sectionOrder, () => report.sectionOrder ?? [])

    const lookingAtId = await read($, lookingAt)
    const lookingAtRow = rows.find(row => isLookingAt(row, lookingAtId))
    const lookingAtLine = lookingAtRow ? ` Looking at: ${lookingAtRow.pr}.` : ''

    const seenIds = await read($, seen)
    const seenNow = notes.filter(note => seenIds.includes(note.id)).map(note => note.id)
    const seenLine = seenNow.length > 0 ? ` Seen, drop next time: ${seenNow.join(', ')}.` : ''

    const updatedLine = `PR board updated at ${updatedAt}.`

    return { result: updatedLine + lookingAtLine + seenLine }
  })

  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    if (e.props.tool !== SET) return next(e)
    const { Text } = $.ui.resolve(e)

    return <Text dimColor>PR board updated</Text>
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Link, Button } = $.ui.resolve(e)

    const { rows, notes, updatedAt } = await read($, board)
    const headingOrder = await read($, sectionOrder)
    const seenIds = await read($, seen)
    const unseen = notes.filter(note => !seenIds.includes(note.id))
    const markSeen = (id: string) => () => update($, seen, ids => [...ids, id].slice(-200))

    const tickedIds = await read($, ticked)
    const isTicked = (row: Row) => Boolean(row.checkbox) && tickedIds.includes(row.pr)
    const toggleTick = (id: string) => () =>
      update($, ticked, ids => (ids.includes(id) ? ids.filter(other => other !== id) : [...ids, id]))

    const lookingAtId = await read($, lookingAt)
    const toggleLookingAt = (id: string) => () =>
      update($, lookingAt, current => (current === id ? null : id))
    const isMarked = (row: Row) => isLookingAt(row, lookingAtId)

    const { reviewOrder, inFlight, writtenAt } = await read($, orchestratorFile)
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

    const askForRefresh = () =>
      $.prompt.submit({ text: 'refresh', asUser: true, consent: 'Pressed refresh on the PR board' })

    const sayLgtm = (pr: string) => () =>
      $.prompt.submit({
        text: `lgtm ${pr}`,
        asUser: true,
        consent: `Pressed lgtm for ${pr} on the PR board`,
      })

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

    const linkText = (link: Link) => {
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

    const links = (list: Link[]) => (
      <Box gap={1} paddingLeft={2} flexWrap="wrap">
        {list.map(link => (
          <Box flexShrink={0}>
            <Link href={link.url}>{linkText(link)}</Link>
          </Box>
        ))}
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
                {note.links.length > 0 && links(note.links)}
              </Box>
            ))}
          </Box>
        )}

        {sectionsOf(rows, headingOrder, inFlight).map(section => (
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
            {inOrder(section.members).map(row => (
              <Box flexDirection="column">
                <Box gap={1}>
                  {row.checkbox && (
                    <Button
                      key={`tick-${row.pr}`}
                      plain
                      label={tickedIds.includes(row.pr) ? '[x]' : '[ ]'}
                      onPress={toggleTick(row.pr)}
                    />
                  )}
                  {row.canMarkLookingAt && (
                    <Button
                      key={`looking-at-${row.pr}`}
                      plain
                      label={isMarked(row) ? '(*)' : '( )'}
                      onPress={toggleLookingAt(row.pr)}
                    />
                  )}
                  {row.canSayLgtm && (
                    <Button
                      key={`lgtm-${row.pr}`}
                      plain
                      label="lgtm"
                      onPress={sayLgtm(row.pr)}
                    />
                  )}
                  <Text>
                    {row.url ? <Link href={row.url} label={row.pr} /> : <Text bold>{row.pr}</Text>} {row.what}
                  </Text>
                </Box>
                <Box paddingLeft={2}>
                  <Text dimColor>{row.state}</Text>
                </Box>
                {row.links.length > 0 && links(row.links)}
              </Box>
            ))}
            {section.inFlight.map(work => (
              <Box flexDirection="column">
                <Text>{work.what}</Text>
                <Box paddingLeft={2}>
                  <Text dimColor>{work.now}</Text>
                </Box>
                {work.next && (
                  <Box paddingLeft={2}>
                    <Text dimColor>Next: {work.next}</Text>
                  </Box>
                )}
                {work.links && work.links.length > 0 && links(work.links)}
              </Box>
            ))}
          </Box>
        ))}

        <Box flexGrow={1} />
        {footer}
      </Box>
    )
  })
}

export type Link = { label: string; url: string }

export type Review = { label: string; round?: number }

export type Row = {
  section: string
  subsection?: string
  color?: string
  accent?: string
  pr: string
  url?: string
  what: string
  state: string
  links: Link[]
  checkbox?: boolean
  canMarkLookingAt?: boolean
  isDiscussion?: boolean
  canSayLgtm?: boolean
  canSayNeedsCoder?: boolean
  waitingFor?: string
  review?: Review
}

export type Note = { id: string; pr?: string; url?: string; text: string; links: Link[] }

export type Board = { rows: Row[]; notes: Note[]; updatedAt: string }

export type Report = Pick<Board, 'rows'> & Partial<Board> & {
  sectionOrder?: string[]
}

export type Verdict = 'lgtm' | 'needs coder'

export type WaitingOnCoder = Record<string, {
  verdict?: Verdict
  state: string
  since: number
}>

export type Mark = { pr: string; section: string }

export type Work = { what: string; now: string; next?: string; links?: Link[] }

export type OrchestratorFile = {
  reviewOrder: string[]
  inFlight: Work[]
  writtenAt: number
}

export type Status = 'next' | 'queued' | 'waiting on you' | 'waiting'

export type Todo = {
  what: string
  status: Status
  waitingOn?: string
  links?: Link[]
}

export type TodoList = { todos: Todo[]; updatedAt: string }

export type PaneState = 'open' | 'closed by user'

declare module 'claude-code' {
  interface PluginState {
    'pr-board': {
      board: Shaped<Board>
      seen: Shaped<string[]>
      ticked: Shaped<string[]>
      lookingAt: Shaped<Mark | null>
      waitingOnCoder: Shaped<WaitingOnCoder>
      sectionOrder: Shaped<string[]>
      orchestratorFile: Shaped<OrchestratorFile>
      todoList: Shaped<TodoList>
      paneStates: Shaped<Record<string, PaneState>>
    }
  }
}

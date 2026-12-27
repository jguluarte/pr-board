export type Link = { label: string; url: string }

export type Row = {
  section: string
  color?: string
  pr: string
  url?: string
  what: string
  state: string
  links: Link[]
  checkbox?: boolean
  canMarkLookingAt?: boolean
  canSayLgtm?: boolean
  canSayNeedsCoder?: boolean
  waitingFor?: string
}

export type Note = { id: string; pr?: string; url?: string; text: string; links: Link[] }

export type Board = { rows: Row[]; notes: Note[]; updatedAt: string }

export type Report = Pick<Board, 'rows'> & Partial<Board> & {
  sectionOrder?: string[]
}

export type Verdict = 'lgtm' | 'needs coder'

export type WaitingOnCoder = Record<string, {
  verdict: Verdict
  state: string
  saidAt: number
}>

export type Work = { what: string; now: string; next?: string; links?: Link[] }

export type OrchestratorFile = {
  reviewOrder: string[]
  inFlight: Work[]
  writtenAt: number
}

declare module 'claude-code' {
  interface PluginState {
    'pr-board': {
      board: Shaped<Board>
      seen: Shaped<string[]>
      ticked: Shaped<string[]>
      lookingAt: Shaped<string | null>
      waitingOnCoder: Shaped<WaitingOnCoder>
      sectionOrder: Shaped<string[]>
      orchestratorFile: Shaped<OrchestratorFile>
    }
  }
}

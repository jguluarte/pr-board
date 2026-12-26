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
}

export type Note = { id: string; pr?: string; url?: string; text: string; links: Link[] }

export type Board = { rows: Row[]; notes: Note[]; updatedAt: string }

declare module 'claude-code' {
  interface PluginState {
    'pr-board': {
      board: Shaped<Board>
      seen: Shaped<string[]>
      ticked: Shaped<string[]>
      lookingAt: Shaped<string | null>
    }
  }
}

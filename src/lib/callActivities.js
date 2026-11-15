import { useCallStore } from '../stores/useCallStore'
import { sendCallData, setCallDataHandler } from './calls'

// In-call extras riding the 'staie' RTCDataChannel: floating reactions and a
// tiny shared tic-tac-toe. Everything is peer-to-peer — nothing touches
// Firestore, so there's nothing to clean up server-side when the call ends.
//
// Game state lives in the call store. Roles come from callRole: the caller
// is X and moves first; both sides validate incoming moves against their own
// copy of the board, so a confused peer can desync the UI but never cheat.

// ---- Reactions ----

export function sendReaction(emoji) {
  addReaction(emoji, 'local')
  sendCallData({ t: 'reaction', emoji })
}

function addReaction(emoji, side) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
  const x = Math.round(8 + Math.random() * 84) // % from the left edge
  const { reactions } = useCallStore.getState()
  useCallStore.getState().setCall({ reactions: [...reactions, { id, emoji, side, x }] })
  setTimeout(() => {
    const current = useCallStore.getState()
    current.setCall({ reactions: current.reactions.filter((r) => r.id !== id) })
  }, 3200)
}

// ---- Tic-tac-toe ----

const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
]

function winnerOf(board) {
  for (const [a, b, c] of LINES) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) return board[a]
  }
  return board.every(Boolean) ? 'draw' : null
}

function myMark() {
  return useCallStore.getState().callRole === 'caller' ? 'X' : 'O'
}

export function startGame() {
  const game = freshGame()
  useCallStore.getState().setCall({ game })
  sendCallData({ t: 'game', a: 'start' })
}

export function closeGame() {
  useCallStore.getState().setCall({ game: null })
  sendCallData({ t: 'game', a: 'end' })
}

function freshGame() {
  return { board: Array(9).fill(null), turn: 'X', winner: null }
}

export function playCell(i) {
  const { game } = useCallStore.getState()
  if (!game || game.winner || game.board[i]) return
  const mark = myMark()
  if (game.turn !== mark) return
  applyMove(i, mark)
  sendCallData({ t: 'game', a: 'move', cell: i })
}

function applyMove(i, mark) {
  const { game } = useCallStore.getState()
  if (!game || game.board[i]) return
  const board = game.board.slice()
  board[i] = mark
  const winner = winnerOf(board)
  useCallStore.getState().setCall({
    game: { board, turn: mark === 'X' ? 'O' : 'X', winner },
  })
}

// A draw or win can be replayed without leaving the call.
export function rematch() {
  startGame()
}

// ---- Incoming data ----

function handleMessage(msg) {
  if (msg?.t === 'reaction' && typeof msg.emoji === 'string') {
    addReaction(msg.emoji.slice(0, 8), 'remote')
    return
  }
  if (msg?.t === 'game') {
    const { game } = useCallStore.getState()
    if (msg.a === 'start') {
      useCallStore.getState().setCall({ game: freshGame() })
    } else if (msg.a === 'move' && Number.isInteger(msg.cell) && msg.cell >= 0 && msg.cell < 9 && game) {
      // The remote mark is the opposite of mine; only accept on their turn.
      const remoteMark = myMark() === 'X' ? 'O' : 'X'
      if (game.turn === remoteMark && !game.winner) applyMove(msg.cell, remoteMark)
    } else if (msg.a === 'end') {
      useCallStore.getState().setCall({ game: null })
    }
  }
}

setCallDataHandler(handleMessage)

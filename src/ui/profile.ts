// Player profile bits that live outside the game store: chosen avatar and the daily streak.

// Keeps the app's earlier name on purpose: changing it would reset saved avatars and streaks.
const STORAGE_KEY = 'tara-trails-profile'

export const AVATARS = ['🦊', '🐼', '🦄', '🐯', '🐸', '🐵', '🦁', '🐨', '😎', '👾', '🤖', '🧚']

interface ProfileData {
  avatar: number
  streak: number
  lastVisit: string
}

function load(): ProfileData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw) return { avatar: 0, streak: 0, lastVisit: '', ...JSON.parse(raw) as Partial<ProfileData> }
  } catch {
    // Storage may be blocked; fall back to defaults.
  }
  return { avatar: 0, streak: 0, lastVisit: '' }
}

function save(data: ProfileData) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    // Ignore storage failures – the UI still works for this session.
  }
}

function dayKey(date: Date) {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`
}

export function getAvatar() {
  return AVATARS[load().avatar % AVATARS.length]
}

export function setAvatar(index: number) {
  save({ ...load(), avatar: index })
}

export function getStreak() {
  return load().streak
}

/** Records today's visit. Returns the streak and whether this is the first visit today. */
export function registerVisit() {
  const data = load()
  const today = new Date()
  const todayKey = dayKey(today)
  if (data.lastVisit === todayKey) return { streak: data.streak, newDay: false }
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)
  const streak = data.lastVisit === dayKey(yesterday) ? data.streak + 1 : 1
  save({ ...data, streak, lastVisit: todayKey })
  return { streak, newDay: true }
}

/** Level comes from the stars earned: every 15 stars is a new level. */
export function levelFromStars(stars: number) {
  const perLevel = 15
  return { level: Math.floor(stars / perLevel) + 1, progress: (stars % perLevel) / perLevel, toNext: perLevel - (stars % perLevel) }
}

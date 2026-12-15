import { useEffect, useState } from 'react'
import { onWrongShape, refitNow } from './stage'

/** Turning the device in the middle of some games keeps the old layout, so the child does not lose the game. */
export function RotateHint() {
  const [visible, setVisible] = useState(false)

  useEffect(() => onWrongShape(setVisible), [])

  if (!visible) return null
  return (
    <button type="button" className="rotate-hint" onClick={refitNow}>
      🔄 Start again, full size
    </button>
  )
}

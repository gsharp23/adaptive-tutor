import { useCallback, useEffect, useState } from 'react'

/**
 * A stopwatch that counts whole seconds while `running` is true and pauses while it is false.
 * Returns the seconds so far and a function that sets it back to zero.
 */
export function useStopwatch(running: boolean): [number, () => void] {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(timer)
  }, [running])
  const reset = useCallback(() => setSeconds(0), [])
  return [seconds, reset]
}

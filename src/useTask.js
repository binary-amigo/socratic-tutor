import { useRef, useState } from 'react'

/** Runs one async job at a time and keeps its error, so the caller can offer a retry. */
export function useTask() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const last = useRef(null)
  const running = useRef(false)

  async function run(job) {
    if (running.current) return
    running.current = true
    last.current = job
    setBusy(true)
    setError('')
    try {
      await job()
    } catch (e) {
      setError(e.message)
    } finally {
      running.current = false
      setBusy(false)
    }
  }
  return { busy, error, run, retry: () => run(last.current) }
}

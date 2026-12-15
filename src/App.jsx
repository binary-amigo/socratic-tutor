import { useEffect, useState } from 'react'
import { MotionConfig } from 'motion/react'
import { Toaster } from 'sonner'
import { api } from './api.js'
import Course from './Course.jsx'
import Home from './Home.jsx'

export default function App() {
  const [course, setCourse] = useState(null)
  const [me, setMe] = useState(null) // null while loading
  const [problem, setProblem] = useState('')

  // Asked again on every return home, so the day's count stays right.
  useEffect(() => {
    if (course) return
    api.me().then(
      (next) => {
        setMe(next)
        setProblem('')
      },
      (e) => setProblem(e.message),
    )
  }, [course])
  return (
    <MotionConfig reducedMotion="user">
      {course ? <Course key={course.id} initial={course} onBack={() => setCourse(null)} /> : <Home me={me} problem={problem} onOpen={setCourse} onSignedOut={() => setMe({ login: true, user: null })} />}
      <Toaster
        position="top-center"
        toastOptions={{ style: { background: 'var(--card)', color: 'var(--ink)', borderColor: 'var(--line)', borderRadius: 16, fontFamily: 'inherit' } }}
      />
    </MotionConfig>
  )
}

import { useState } from 'react'
import { MotionConfig } from 'motion/react'
import { Toaster } from 'sonner'
import Course from './Course.jsx'
import Home from './Home.jsx'

export default function App() {
  const [course, setCourse] = useState(null)
  return (
    <MotionConfig reducedMotion="user">
      {course ? <Course key={course.id} initial={course} onBack={() => setCourse(null)} /> : <Home onOpen={setCourse} />}
      <Toaster
        position="top-center"
        toastOptions={{ style: { background: 'var(--card)', color: 'var(--ink)', borderColor: 'var(--line)', borderRadius: 16, fontFamily: 'inherit' } }}
      />
    </MotionConfig>
  )
}

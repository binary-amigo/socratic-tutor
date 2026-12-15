import { useState } from 'react'
import Course from './Course.jsx'
import Home from './Home.jsx'

export default function App() {
  const [course, setCourse] = useState(null)
  const go = (next) => {
    setCourse(next)
    window.scrollTo(0, 0)
  }
  return (
    <>
      {course ? <Course key={course.id} initial={course} onBack={() => go(null)} /> : <Home onOpen={go} />}
      <footer className="in soft small">
        Runs the <a href="https://github.com/janestreet/agent_skills">socratic-tutor skill</a> that Jane Street published under the MIT license. This
        interface is independent and not made by Jane Street. Claude can misjudge an answer, so undo it if a verdict looks wrong.
      </footer>
    </>
  )
}

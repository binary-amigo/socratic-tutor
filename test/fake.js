/** Stands in for Claude. Answers containing "wrong" fail, "clarify" asks for clarification, anything else passes. */
export function fakeAsk(log = []) {
  return async (task) => {
    log.push(task)
    if (task.includes('What do you want to master?')) {
      const oneoff = task.includes('what is a mutex?') && !task.includes('confirmed')
      const names = ['Goroutines', 'Channels', 'Select', 'Sync package', 'Context', 'Race conditions']
      return { oneoff, title: 'Go concurrency', skills: names.map((name) => ({ name, about: 'Use it correctly in real programs' })), skill: 0, question: 'What does `go f()` do to the caller?' }
    }
    if (task.includes('chose a quick answer')) return { answer: 'A mutex is a **lock**.' }
    if (task.includes('Read this saved tutoring state')) return { topic: '', target: 4, focus: '', skills: [], misconceptions: [] }
    const answer = task.match(/The learner answered: (".*")/)?.[1]
    const result = !answer || answer.includes('clarify') ? null : answer.includes('wrong') ? 'fail' : 'pass'
    const done = task.includes('done is true')
    return {
      check: result && { result, unprompted: true, edge: true, teach: true, level: 3 },
      say: answer ? 'You named the block, so follow it through.' : '',
      misconception: result === 'fail' ? 'Thinks unbuffered sends return at once' : null,
      question: done ? '' : 'What prints here, and why?\n```go\nch := make(chan int)\nch <- 1\nfmt.Println(<-ch)\n```',
      skill: 1,
      done,
      levels: done ? [3, 2, 1, 1, 0, 1] : [],
      start: 1,
      why: 'Channels unlock the rest.',
    }
  }
}

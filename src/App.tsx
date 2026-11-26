import { useEffect, useState } from 'react'
import { MatrixGame } from './features/confusion-matrix/MatrixGame'

function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark')
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
  }, [theme])
  return (
    <main>
      <header className="site-header"><span className="eyebrow">RevenueOS AI / Field Notes</span><button onClick={() => setTheme(previous => previous === 'dark' ? 'light' : 'dark')} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>{theme === 'dark' ? 'Light theme' : 'Dark theme'}</button></header>
      <MatrixGame />
      <footer className="site-footer"><a href={`${import.meta.env.BASE_URL}docs/codebase-guide.html`}>Learn the SWE foundations behind this project</a></footer>
    </main>
  )
}
export default App

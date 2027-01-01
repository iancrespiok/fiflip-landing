import { useEffect, useState } from 'react'
import Header from './components/Header.jsx'
import Hero from './components/Hero.jsx'
import RenovationSection from './components/RenovationSection.jsx'
import InvestSection from './components/InvestSection.jsx'
import PortfolioSection from './components/PortfolioSection.jsx'
import ProjectDetailPage from './components/ProjectDetailPage.jsx'
import BudgetCalculatorPage from './components/BudgetCalculatorPage.jsx'
import LegalPage from './components/LegalPage.jsx'
import Footer from './components/Footer.jsx'
import WhatsAppButton from './components/WhatsAppButton.jsx'
import AdminApp from './admin/AdminApp.jsx'

export default function App() {
  const [pathname, setPathname] = useState(window.location.pathname)

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname)
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  // El título de cada proyecto lo pone ProjectDetailPage cuando termina de cargarlo.
  useEffect(() => {
    if (pathname.startsWith('/admin/gestion')) document.title = 'Gestión | FiFlip'
    else if (pathname.startsWith('/admin')) document.title = 'Admin | FiFlip'
    else if (pathname.startsWith('/presupuesto')) document.title = 'Presupuesto | FiFlip'
    else if (pathname.startsWith('/privacidad')) document.title = 'Privacidad | FiFlip'
    else if (pathname.startsWith('/terminos')) document.title = 'Términos | FiFlip'
    else if (!pathname.startsWith('/proyecto/')) document.title = 'FiFlip'
  }, [pathname])

  if (pathname.startsWith('/admin')) {
    return <AdminApp pathname={pathname} />
  }

  const projectMatch = pathname.match(/^\/proyecto\/(\d+)/)
  if (projectMatch) {
    return (
      <>
        <ProjectDetailPage id={projectMatch[1]} />
        <WhatsAppButton />
      </>
    )
  }

  if (pathname.startsWith('/presupuesto')) {
    return <BudgetCalculatorPage />
  }

  if (pathname.startsWith('/privacidad')) {
    return <LegalPage doc="privacidad" />
  }

  if (pathname.startsWith('/terminos')) {
    return <LegalPage doc="terminos" />
  }

  return (
    <>
      <Header />
      <Hero />
      <RenovationSection />
      <PortfolioSection />
      <InvestSection />
      <Footer />
      <WhatsAppButton />
    </>
  )
}

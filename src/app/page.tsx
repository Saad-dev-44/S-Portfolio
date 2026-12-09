import Hero from '@/sections/Hero'
import Thesis from '@/sections/Thesis'
import Capabilities from '@/sections/Capabilities'
import Work from '@/sections/Work'
import Contact from '@/sections/Contact'
import Footer from '@/components/layout/Footer'
import styles from './page.module.css'

export default function Home() {
  return (
    <>
      <main className={styles.main}>
        <Hero />
        <Thesis />
        <Capabilities />
        <Work />
        <Contact />
      </main>
      <Footer />
    </>
  )
}

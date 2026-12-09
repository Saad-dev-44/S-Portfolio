import ClientApp from './ClientApp'
import { profile, contactInfo } from '@/content/profile'

export default function Home() {
  return (
    <>
      {/* Crawler / no-JS shell. Removed from view the moment the app mounts. */}
      <div id="static-shell" className="static-shell">
        <h1>{profile.name}</h1>
        <p>{profile.role}</p>
        <p>{profile.summary}</p>
        <p>
          <a href={`mailto:${contactInfo.email}`}>{contactInfo.email}</a> · {contactInfo.phoneDisplay}
        </p>
      </div>
      <ClientApp />
    </>
  )
}

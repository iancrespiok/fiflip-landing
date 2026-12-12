import { useEffect } from 'react'
import { navigate } from '../router.js'
import Logo from './Logo.jsx'

const EMAIL = 'fiflip.ba@gmail.com'

// Textos de la app interna que publica videos en TikTok. Van en inglés porque
// los revisa TikTok para aprobar la app.
const DOCS = {
  privacidad: {
    title: 'FiFlip Content Publisher – Privacy Policy',
    updated: 'December 12, 2026',
    intro:
      'FiFlip Content Publisher ("the App") is an internal tool operated by FiFlip (Buenos Aires, Argentina). It publishes videos of FiFlip\'s own renovation projects to FiFlip\'s own social media accounts. This policy explains what data the App handles.',
    sections: [
      {
        heading: 'Data we access',
        text: 'When FiFlip connects its TikTok account, the App receives:',
        items: [
          <><strong>Basic account information</strong> (open ID, display name, username, avatar), only to show which account is connected.</>,
          <><strong>Access tokens</strong> that allow the App to upload and publish videos on that account, and to check the status of each post.</>,
        ],
        after:
          "The App does not access other users' data, followers, messages, or analytics, and it does not access data of TikTok users other than the connected FiFlip account.",
      },
      {
        heading: 'How we use it',
        items: [
          'The data is used only to publish videos that FiFlip has approved, on FiFlip\'s own account.',
          'It is never sold, shared with third parties, or used for advertising.',
        ],
      },
      {
        heading: 'Storage and security',
        items: [
          "Tokens are stored encrypted (AES-256) on FiFlip's own computer.",
          'They are never displayed, logged or shared.',
          "Videos and captions are FiFlip's own content.",
        ],
      },
      {
        heading: 'Retention and deletion',
        items: [
          'Data is kept only while the account is connected.',
          'Disconnecting the account in the App deletes the stored tokens.',
          "Access can also be revoked at any time from TikTok's settings: Settings and privacy → Security → Apps and services.",
        ],
      },
      {
        heading: 'Contact',
        text: <>For privacy questions or deletion requests, write to: <a href={`mailto:${EMAIL}`}>{EMAIL}</a></>,
      },
    ],
  },
  terminos: {
    title: 'FiFlip Content Publisher – Terms of Service',
    updated: 'December 12, 2026',
    intro:
      "FiFlip Content Publisher (\"the App\") is an internal tool operated by FiFlip, a home renovation company based in Buenos Aires, Argentina. It publishes videos about FiFlip's own renovation projects to FiFlip's own social media accounts.",
    sections: [
      {
        heading: '1. Who can use the App',
        text: 'The App is used only by FiFlip and its authorized staff. It is not offered to the public or to third parties, and no one can sign up for it.',
      },
      {
        heading: '2. Connected accounts',
        text: "FiFlip connects its own TikTok account (and other social accounts) through the official login of each platform. FiFlip can disconnect an account at any time, either from the App's settings or from the platform's own account settings.",
      },
      {
        heading: '3. Content',
        items: [
          'All content published through the App is created by FiFlip and belongs to FiFlip.',
          "Nothing is published without FiFlip's explicit approval of each video.",
          "FiFlip is responsible for complying with the terms and community guidelines of each platform, including TikTok's Terms of Service and Community Guidelines.",
        ],
      },
      {
        heading: '4. No warranty',
        text: 'The App is provided "as is" for internal use. FiFlip may change or stop it at any time.',
      },
      {
        heading: '5. Contact',
        text: <>For questions about these terms, write to: <a href={`mailto:${EMAIL}`}>{EMAIL}</a></>,
      },
    ],
  },
}

export default function LegalPage({ doc }) {
  const { title, updated, intro, sections } = DOCS[doc]

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [doc])

  return (
    <div style={{ minHeight: '100vh' }}>
      <header style={{ background: 'var(--black)' }}>
        <div className="wrap" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 78 }}>
          <a href="/" onClick={(e) => { e.preventDefault(); navigate('/') }} style={{ textDecoration: 'none' }}>
            <Logo variant="light" />
          </a>
          <button
            className="btn"
            style={{ background: 'transparent', border: '2px solid var(--white)', color: 'var(--white)' }}
            onClick={() => navigate('/')}
          >
            ← Volver al inicio
          </button>
        </div>
      </header>

      <article lang="en" className="wrap" style={{ paddingTop: 56, paddingBottom: 80, maxWidth: 720, lineHeight: 1.6 }}>
        <h1 style={{ fontSize: 'clamp(1.8rem, 4.5vw, 2.6rem)' }}>{title}</h1>
        <p style={{ marginTop: 12, color: 'var(--gray-400)', fontStyle: 'italic' }}>Last updated: {updated}</p>
        <p style={{ marginTop: 28, color: 'var(--gray-700)' }}>{intro}</p>

        {sections.map((s) => (
          <section key={s.heading} style={{ marginTop: 40 }}>
            <h2 style={{ fontSize: '1.3rem' }}>{s.heading}</h2>
            {s.text && <p style={{ marginTop: 12, color: 'var(--gray-700)' }}>{s.text}</p>}
            {s.items && (
              <ul style={{ marginTop: 12, paddingLeft: 22, color: 'var(--gray-700)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                {s.items.map((item, i) => <li key={i}>{item}</li>)}
              </ul>
            )}
            {s.after && <p style={{ marginTop: 12, color: 'var(--gray-700)' }}>{s.after}</p>}
          </section>
        ))}
      </article>
    </div>
  )
}

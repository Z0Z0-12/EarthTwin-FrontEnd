const navLinks = ['About', 'Services', 'Work', 'Contact']

export default function Navbar() {
  return (
    <nav
      className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-8 h-16"
      style={{
        backgroundColor: 'rgba(6, 50, 78, 0.08)',
        backdropFilter: 'blur(18px)',
        WebkitBackdropFilter: 'blur(18px)',
        borderBottom: '1px solid rgba(144, 224, 239, 0.08)',
      }}
    >
      {/* Logo */}
      <a
        href="/"
        style={{
          color: '#ffffff',
          fontWeight: 700,
          fontSize: '1.1rem',
          letterSpacing: '-0.02em',
          textDecoration: 'none',
          textShadow: '0 0 20px rgba(144,224,239,0.5)',
        }}
      >
        FORGE
      </a>

      {/* Links */}
      <ul className="flex items-center gap-8" style={{ listStyle: 'none' }}>
        {navLinks.map((link) => (
          <li key={link}>
            <a
              href={`#${link.toLowerCase()}`}
              style={{
                color: 'rgba(255,255,255,0.70)',
                fontSize: '0.875rem',
                textDecoration: 'none',
                transition: 'color 0.2s',
                fontWeight: 500,
                letterSpacing: '0.02em',
              }}
              onMouseEnter={e => (e.currentTarget.style.color = '#ffffff')}
              onMouseLeave={e => (e.currentTarget.style.color = 'rgba(255,255,255,0.70)')}
            >
              {link}
            </a>
          </li>
        ))}
      </ul>

      {/* Auth buttons */}
      <div className="flex items-center gap-3">
        <a
          href="#signin"
          style={{
            color: 'rgba(255,255,255,0.75)',
            fontSize: '0.875rem',
            fontWeight: 500,
            textDecoration: 'none',
            padding: '0.45rem 1rem',
            borderRadius: '999px',
            border: '1px solid rgba(144,224,239,0.20)',
            transition: 'border-color 0.2s, color 0.2s',
            backdropFilter: 'blur(8px)',
          }}
          onMouseEnter={e => {
            e.currentTarget.style.borderColor = 'rgba(144,224,239,0.50)'
            e.currentTarget.style.color = '#ffffff'
          }}
          onMouseLeave={e => {
            e.currentTarget.style.borderColor = 'rgba(144,224,239,0.20)'
            e.currentTarget.style.color = 'rgba(255,255,255,0.75)'
          }}
        >
          Sign in
        </a>
        <a
          href="#login"
          style={{
            backgroundColor: 'rgba(10, 120, 160, 0.55)',
            backdropFilter: 'blur(12px)',
            color: '#ffffff',
            padding: '0.45rem 1.25rem',
            borderRadius: '999px',
            fontSize: '0.875rem',
            fontWeight: 500,
            textDecoration: 'none',
            border: '1px solid rgba(144,224,239,0.30)',
            transition: 'background-color 0.2s, box-shadow 0.2s, border-color 0.2s',
            boxShadow: '0 0 16px rgba(72,202,228,0.25)',
          }}
          onMouseEnter={e => {
            e.currentTarget.style.backgroundColor = 'rgba(18, 150, 195, 0.70)'
            e.currentTarget.style.boxShadow = '0 0 24px rgba(72,202,228,0.50)'
            e.currentTarget.style.borderColor = 'rgba(144,224,239,0.55)'
          }}
          onMouseLeave={e => {
            e.currentTarget.style.backgroundColor = 'rgba(10, 120, 160, 0.55)'
            e.currentTarget.style.boxShadow = '0 0 16px rgba(72,202,228,0.25)'
            e.currentTarget.style.borderColor = 'rgba(144,224,239,0.30)'
          }}
        >
          Log in
        </a>
      </div>
    </nav>
  )
}

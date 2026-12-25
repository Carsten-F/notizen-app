/** A device that was signed in once always opens the app, so capturing never depends on network or session. */
export function view(session: 'loading' | 'none' | 'active', knownDevice: boolean): 'splash' | 'login' | 'app' {
  if (session === 'active' || knownDevice) return 'app'
  return session === 'loading' ? 'splash' : 'login'
}

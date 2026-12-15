const { hostname, protocol, origin } = import.meta.env.SSR ? new URL('https://geonotes.in/') : window.location
export const deployed = hostname === 'geonotes.in' || hostname.endsWith('.geonotes.in')
const base = deployed ? 'https://geonotes.in' : origin

export const links = {
  site: base + '/',
  map: deployed ? protocol + '//web.geonotes.in/' : origin + '/web/',
  me: deployed ? protocol + '//utkarsh.geonotes.in/' : origin + '/utkarsh/',
  privacy: base + '/privacy/',
  terms: base + '/terms/',
  repo: 'https://github.com/CRASH579/Geonotes',
  github: 'https://github.com/CRASH579',
  email: 'utkarsh57917@gmail.com',
  linkedin: 'https://www.linkedin.com/in/utkarshjain579/'
}

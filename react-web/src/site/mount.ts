import { createRoot, hydrateRoot } from 'react-dom/client'
import type {ReactNode} from 'react'
import { deployed } from '../shared/urls'

export function showPage(content:ReactNode) {
  const target=document.getElementById('root')!
  // Local previews have same-origin paths instead of the canonical hostnames.
  if(deployed && target.hasChildNodes())hydrateRoot(target,content)
  else createRoot(target).render(content)
}

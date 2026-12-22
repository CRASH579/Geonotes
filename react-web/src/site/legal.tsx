import { showPage } from './mount'
import { ArrowUpRight } from 'lucide-react'
import { Brand } from '../shared/ui'
import { links } from '../shared/urls'
import './site.css'

function Privacy(){
  return <>
    <h1>Privacy</h1>
    <p>GeoNotes lets you put a note at an exact point on a map. Keep it private or share it with friends, a group or anyone browsing the map.</p>
    <h2>What others see</h2>
    <p>Signed-in people can find you by your display name or username. A shared note shows your profile, its text, the time and the exact location. A person with a link still needs access to the note. Public pins are readable without an account.</p>
    <p>Friends includes everyone on your accepted friends list, including people you add later. Members of a group can see its shared pins, including people who join later. Anyone can join a public group. Removing someone’s access can’t remove copies they already made.</p>
    <h2>Location</h2>
    <p>The map works without GPS. Choose Locate me to request access. With permission, the blue dot shows your position while the map tab is visible. A fresh map opens near you. A shared link opens at the shared place. Move around the map freely and tap Locate me to return to your position.</p>
    <p>GeoNotes sends the map centre and search radius to Supabase to find nearby pins. When the map centres on you, this includes your location. The dot updates on your device. Other users can’t see it. A pin or location link you share contains the coordinates you chose. You can turn off access in your browser’s site settings.</p>
    <p>Recent places you choose in search stay in the open tab. Clear them in search or reload the page. Coordinates and GeoNotes location links go straight to the map. If you include a place name in a link, anyone you send it to can read that name.</p>
    <h2>Accounts and service providers</h2>
    <p>Supabase hosts accounts and notes in Mumbai. Your sign-in email stays out of your public profile. Your browser stores your sign-in session so you can come back. On a shared device, sign out when you’re done.</p>
    <p>Vercel serves these sites. Google handles Google sign-in. Account emails may be delivered by Resend. Map requests go to OpenFreeMap or OpenStreetMap. Submitted place names go to Photon by Komoot. These providers receive the information needed to process requests, such as your IP address and the requested area or search text.</p>
    <h2>Reports and older notes</h2>
    <p>Moderators can review public notes and snapshots of reported content, including the reason and the reporter’s profile. The original GeoNotes archive is separate. Ownerless notes stay in a restricted archive. Notes matched to an earlier account can be restored as private pins after verification.</p>
    <h2>Managing your data</h2>
    <p>Moving a note to Trash hides it from others. Restored notes are private until you share them again. Your notes stay stored until permanently removed. To request a copy, correction or permanent deletion of your information, email <Contact/> from the address you use for GeoNotes.</p>
  </>
}
function Contact(){return <a href={'mailto:'+links.email}>{links.email}</a>}
function Terms(){
  return <>
    <h1>Using GeoNotes</h1>
    <p>GeoNotes is a personal project by Utkarsh Jain. You can browse public pins, create your own notes and choose who can see them.</p>
    <h2>Share with care</h2>
    <p>Only post content you have permission to share. Keep other people’s private information and sensitive locations off the map. Don’t use GeoNotes for harassment, impersonation, spam or tracking someone without permission.</p>
    <h2>Your notes</h2>
    <p>You keep ownership of what you write. You allow GeoNotes to store, display and deliver it to the audience you choose. You can change the audience or move a note to Trash. Keep a separate copy of anything important.</p>
    <h2>Moderation</h2>
    <p>Use Report on a note to flag a problem. Moderators may hide content or suspend accounts that misuse the service. If you think there’s been a mistake, contact <Contact/>.</p>
    <h2>On the ground</h2>
    <p>Places and local conditions change. Pins reflect what other people wrote, and map details can be incomplete. Check local signs and access rules before visiting.</p>
  </>
}
export default function Policy({privacy}:{privacy:boolean}){
 return <>
  <header className="frame site-header"><Brand/><a href={links.map} className="action clear">Open map <ArrowUpRight/></a></header>
  <main className="frame legal">{privacy?<Privacy/>:<Terms/>}</main>
  <footer className="frame site-foot"><Brand/><div className="row"><a href={links.privacy}>Privacy</a><a href={links.terms}>Terms</a><a href={links.me}>About Utkarsh</a></div></footer>
</>
}
if(!import.meta.env.SSR)showPage(<Policy privacy={location.pathname.startsWith('/privacy')}/>)

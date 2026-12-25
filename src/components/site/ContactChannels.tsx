import { Mail, ExternalLink } from 'lucide-react'

export const CONTACT_EMAIL = 'Evermontcreditunion@gmail.com'
// Set only after the institution provides the official channel URL.
const officialYoutubeUrl: string = ''

export function ContactChannels() {
  return <div className="contact-channels flex flex-wrap items-center gap-4 text-sm">
    <a className="inline-flex items-center gap-2 rounded-full bg-[#0504AA] px-5 py-3 font-semibold text-white" href={`mailto:${CONTACT_EMAIL}`}><Mail size={16}/>Chat Us · Email</a>
    <a href="https://x.com/evermont_credit?s=11" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline">EVERMONT on X <ExternalLink size={14}/></a>
    {officialYoutubeUrl && <a href={officialYoutubeUrl} target="_blank" rel="noopener noreferrer">EVERMONT on YouTube</a>}
  </div>
}

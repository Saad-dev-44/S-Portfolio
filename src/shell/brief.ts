/** The application every site collects in its own way, and the channels it can leave by. */
import { contactInfo, profile } from '@/content/profile'

export interface Brief {
  need: string
  stage: string
  timeline: string
  offer: string
  name: string
  company: string
  note: string
}

export const emptyBrief: Brief = { need: '', stage: '', timeline: '', offer: '', name: '', company: '', note: '' }

export function briefText(b: Brief, via: string) {
  const lines = [
    `Hi ${profile.first},`,
    '',
    b.offer && `I'm interested in: ${b.offer}`,
    b.need && `What we need: ${b.need}`,
    b.stage && `Where we are: ${b.stage}`,
    b.timeline && `Timeline: ${b.timeline}`,
    b.company && `Company: ${b.company}`,
    b.note ? `\n${b.note}` : '',
    '',
    b.name ? `— ${b.name}` : '',
    '',
    `(sent from your site, ${via})`,
  ]
  return lines
    .filter((l) => typeof l === 'string')
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function briefLinks(b: Brief, via: string) {
  const text = briefText(b, via)
  const subject = `${b.offer || 'Project'}${b.need ? `: ${b.need}` : ''}${b.company ? ` (${b.company})` : ''}`
  return {
    mail: `mailto:${contactInfo.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`,
    whatsapp: `${contactInfo.whatsappHref}?text=${encodeURIComponent(text)}`,
    telegram: contactInfo.telegramHref,
    text,
  }
}

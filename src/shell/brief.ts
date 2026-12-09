/** The contact brief every site collects in its own way, and the three channels it can leave by. */
import { contactInfo, profile } from '@/content/profile'

export interface Brief {
  need: string
  budget: string
  timeline: string
  name: string
  company: string
  note: string
}

export const emptyBrief: Brief = { need: '', budget: '', timeline: '', name: '', company: '', note: '' }

export function briefText(b: Brief, via: string) {
  const lines = [
    `Hi ${profile.first},`,
    '',
    b.need && `I need: ${b.need}`,
    b.budget && `Budget: ${b.budget}`,
    b.timeline && `Timeline: ${b.timeline}`,
    b.company && `Company: ${b.company}`,
    b.note ? `\n${b.note}` : '',
    '',
    b.name ? `— ${b.name}` : '',
    '',
    `(sent from your site, ${via})`,
  ]
  return lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function briefLinks(b: Brief, via: string) {
  const text = briefText(b, via)
  const subject = `Project brief${b.need ? `: ${b.need}` : ''}${b.company ? ` (${b.company})` : ''}`
  return {
    mail: `mailto:${contactInfo.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`,
    whatsapp: `${contactInfo.whatsappHref}?text=${encodeURIComponent(text)}`,
    telegram: contactInfo.telegramHref,
    text,
  }
}

/**
 * Markdown restreint des textes de fiches, rendu en HTML sûr : le texte est d'abord échappé, puis seules quelques
 * formes sont reconnues —
 *   paragraphes séparés par une ligne vide ;
 *   listes à puces (lignes commençant par « - » ou « * ») ;
 *   **gras**, *italique* ou _italique_ ;
 *   liens [texte](https://…) ou [texte](mailto:…), ouverts dans un nouvel onglet.
 * Une ligne simple (sans ligne vide) se fond dans le paragraphe, comme en Markdown.
 */
export function markdown(src: string): string {
  return src
    .trim()
    .split(/\n\s*\n/)
    .map((block) => {
      const lines = block.split('\n').map((l) => l.trim())
      if (lines.every((l) => /^[-*]\s+/.test(l))) {
        return `<ul>${lines.map((l) => `<li>${inline(l.replace(/^[-*]\s+/, ''))}</li>`).join('')}</ul>`
      }
      return `<p>${inline(lines.join(' '))}</p>`
    })
    .join('')
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const escape = (s: string) => s.replace(/[&<>"']/g, (c) => ESCAPES[c])

/** Adresses acceptées pour un lien : web ou courriel (jamais javascript:, data:…). */
const SAFE_URL = /^(https?:\/\/|mailto:)[^\s]+$/i

function inline(text: string): string {
  // liens mis de côté le temps des emphases (un « _ » d'adresse ne doit pas devenir de l'italique)
  const links: string[] = []
  let s = escape(text).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (whole, label: string, url: string) => {
    const href = url.replace(/&amp;/g, '&')
    if (!SAFE_URL.test(href)) return whole
    links.push(`<a href="${escape(href)}" target="_blank" rel="noopener noreferrer">${emphasis(label)}</a>`)
    return `\u0000${links.length - 1}\u0000`
  })
  s = emphasis(s)
  return s.replace(/\u0000(\d+)\u0000/g, (_, i: string) => links[Number(i)])
}

function emphasis(s: string): string {
  return s
    .replace(/\*\*(?=\S)(.+?)(?<=\S)\*\*/g, '<strong>$1</strong>')
    .replace(/(?<![*\w])\*(?=\S)(.+?)(?<=\S)\*(?![*\w])/g, '<em>$1</em>')
    .replace(/(?<![\w])_(?=\S)(.+?)(?<=\S)_(?![\w])/g, '<em>$1</em>')
}

export type SeoInput = {
  title: string
  description: string
  content: string
  keyword: string
}

export type SeoAnalysis = {
  wordCount: number
  keywordCount: number
  keywordDensity: number
  readability: number | null
  headingCount: number
  titleLength: number
  descriptionLength: number
  score: number
  suggestions: string[]
}

function countSyllables(word: string): number {
  const cleaned = word.toLowerCase().replace(/[^a-z]/g, '')
  if (!cleaned) return 0
  if (cleaned.length <= 3) return 1
  const groups = cleaned.match(/[aeiouy]+/g)?.length || 1
  const silentE = /e$/.test(cleaned) && !/le$/.test(cleaned)
  return Math.max(1, groups - Number(silentE))
}

export function analyzeSeo({ title, description, content, keyword }: SeoInput): SeoAnalysis {
  const words = content.trim().match(/\b[\p{L}\p{N}'’-]+\b/gu) || []
  const sentences = content.split(/[.!?]+/).filter(sentence => sentence.trim().length > 0)
  const syllables = words.reduce((sum, word) => sum + countSyllables(word), 0)
  const readability = words.length && sentences.length
    ? Math.max(0, Math.min(100, Math.round(206.835 - 1.015 * (words.length / sentences.length) - 84.6 * (syllables / words.length))))
    : null
  const keywordCount = keyword.trim()
    ? content.toLocaleLowerCase().split(keyword.trim().toLocaleLowerCase()).length - 1
    : 0
  const headingCount = (content.match(/^\s{0,3}#{1,6}\s+.+$/gm) || []).length +
    (content.match(/<h[1-6]\b/gi) || []).length
  const suggestions: string[] = []
  if (title.length < 30 || title.length > 60) suggestions.push('Aim for an SEO title between 30 and 60 characters.')
  if (description.length < 120 || description.length > 160) suggestions.push('Aim for a meta description between 120 and 160 characters.')
  if (!keyword.trim()) suggestions.push('Add a target keyword to measure keyword placement and density.')
  else if (!keywordCount) suggestions.push('Use the target keyword naturally in the content.')
  else if (keywordCount / Math.max(words.length, 1) > 0.03) suggestions.push('Keyword density is above 3%; consider reducing repetition.')
  if (headingCount < 2) suggestions.push('Add structured headings to make the content easier to scan.')
  if (!content.trim()) suggestions.push('Add content to calculate word count and readability.')
  else if (readability !== null && readability < 50) suggestions.push('Simplify long sentences and use more familiar words.')

  const score = Math.max(0, 100
    - Number(title.length < 30 || title.length > 60) * 15
    - Number(description.length < 120 || description.length > 160) * 15
    - Number(!keyword.trim() || !keywordCount) * 20
    - Number(headingCount < 2) * 15
    - Number(readability !== null && readability < 50) * 10
    - Number(words.length < 300) * 10)

  return {
    wordCount: words.length,
    keywordCount,
    keywordDensity: words.length ? Number((keywordCount / words.length * 100).toFixed(1)) : 0,
    readability,
    headingCount,
    titleLength: title.length,
    descriptionLength: description.length,
    score,
    suggestions,
  }
}

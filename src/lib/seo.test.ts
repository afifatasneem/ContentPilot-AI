import { describe, expect, it } from 'vitest'
import { analyzeSeo } from './seo'

describe('SEO analysis', () => {
  it('calculates word count, headings, literal keyword frequency, and density', () => {
    const result = analyzeSeo({
      title: 'Remote work guide for teams',
      description: 'A practical introduction to remote work for modern teams.',
      content: '# Remote work\n\nRemote work helps teams. Use remote work practices.',
      keyword: 'remote work',
    })
    expect(result.wordCount).toBe(10)
    expect(result.keywordCount).toBe(3)
    expect(result.keywordDensity).toBe(30)
    expect(result.headingCount).toBe(1)
  })

  it('reports absent content and missing keyword instead of inventing a score', () => {
    const result = analyzeSeo({ title: '', description: '', content: '', keyword: '' })
    expect(result.wordCount).toBe(0)
    expect(result.readability).toBeNull()
    expect(result.keywordDensity).toBe(0)
    expect(result.suggestions).toContain('Add a target keyword to measure keyword placement and density.')
  })
})

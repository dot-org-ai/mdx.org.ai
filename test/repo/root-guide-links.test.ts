import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { resolve, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = realpathSync(resolve(__dirname, '../..'))
const guides = ['README.md', 'DEV.md', 'ROADMAP.md', 'TODO.md']

describe('root guides', () => {
  for (const guide of guides) {
    const page = resolve(root, guide)
    if (!existsSync(page)) continue

    it(`${guide} links to existing local files and sections`, () => {
      const markdown = readFileSync(page, 'utf8').replace(/^```[\s\S]*?^```/gm, '')
      for (const [, link] of markdown.matchAll(/\]\(([^\s)]+)\)/g)) {
        if (!link || /^(?:[a-z]+:|\/\/)/i.test(link)) continue
        const [path, section] = decodeURI(link).split('#')
        const target = resolve(root, path || guide)
        expect(existsSync(target), link).toBe(true)
        if (section && /\.mdx?$/i.test(target)) {
          expect(realpathSync(target).startsWith(root + sep), link).toBe(true)
          const headings = [...readFileSync(target, 'utf8').matchAll(/^#{1,6}\s+(.+)$/gm)]
          const anchors = headings.map(([, text = '']) =>
            text
              .trim()
              .toLowerCase()
              .replace(/[^\p{L}\p{N}_ -]/gu, '')
              .replaceAll(' ', '-')
          )
          expect(anchors, link).toContain(section)
        }
      }
    })
  }
})

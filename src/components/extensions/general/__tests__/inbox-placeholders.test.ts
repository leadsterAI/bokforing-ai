import { describe, expect, it } from 'vitest'
import { PLACEHOLDER_CLOCK_SLACK_MS, placeholdersBeside } from '../inbox-placeholders'

const started = '2026-12-25T09:00:00.000Z'
const placeholder = { id: 'temp-1', isPlaceholder: true, fileName: 'kvitto.jpg', created_at: started }
const at = (ms: number) => new Date(Date.parse(started) + ms).toISOString()

describe('placeholdersBeside', () => {
  it('keeps a placeholder whose stored row the read does not hold', () => {
    expect(placeholdersBeside([placeholder], [{ id: 'a', source: 'upload', file_name: 'annat.jpg', created_at: at(1000) }])).toEqual([placeholder])
  })

  it('drops the placeholder the read was made for', () => {
    expect(placeholdersBeside([placeholder], [], 'temp-1')).toEqual([])
  })

  it('drops a placeholder whose stored row the upload named, once the read holds it', () => {
    const named = { ...placeholder, storedId: 'row-1' }
    expect(placeholdersBeside([named], [{ id: 'row-1', created_at: at(500) }])).toEqual([])
    expect(placeholdersBeside([named], [{ id: 'row-2', created_at: at(500) }])).toEqual([named])
  })

  it('drops a placeholder when a live update brings its upload before the upload answers', () => {
    expect(placeholdersBeside([placeholder], [{ id: 'row-1', source: 'upload', file_name: 'kvitto.jpg', created_at: at(800) }])).toEqual([])
    // Another clock: a stored row a little before the placeholder's own start still counts.
    expect(placeholdersBeside([placeholder], [{ id: 'row-1', source: 'upload', file_name: 'kvitto.jpg', created_at: at(-60_000) }])).toEqual([])
  })

  it('never takes an older upload of the same file name, nor a mail, for the new one', () => {
    const older = { id: 'old', source: 'upload', file_name: 'kvitto.jpg', created_at: at(-PLACEHOLDER_CLOCK_SLACK_MS - 1000) }
    const mailed = { id: 'mail', source: 'email', file_name: 'kvitto.jpg', created_at: at(1000) }
    expect(placeholdersBeside([placeholder], [older, mailed])).toEqual([placeholder])
  })

  // An iPhone names every camera photo "image.jpg": the photo before, already
  // in the list and still named by its file, must not take the next one's row.
  it('never lets a row the list already held take a placeholder\'s place', () => {
    const earlier = { id: 'row-1', source: 'upload', file_name: 'kvitto.jpg', created_at: at(-20_000) }
    expect(placeholdersBeside([placeholder, earlier], [earlier])).toEqual([placeholder])
  })

  it('lets each new row take one placeholder\'s place, the oldest upload first', () => {
    const second = { ...placeholder, id: 'temp-2', created_at: at(5000) }
    const row = { id: 'row-1', source: 'upload', file_name: 'kvitto.jpg', created_at: at(800) }
    expect(placeholdersBeside([second, placeholder], [row])).toEqual([second])
  })

  it('keeps the row the read was made for from a later upload of the same name', () => {
    const second = { ...placeholder, id: 'temp-2', created_at: at(5000) }
    const row = { id: 'row-1', source: 'upload', file_name: 'kvitto.jpg', created_at: at(800) }
    expect(placeholdersBeside([second, placeholder], [row], 'temp-1')).toEqual([second])
  })

  it('leaves a row an upload\'s answer named to that upload alone', () => {
    const named = { ...placeholder, storedId: 'row-1' }
    const other = { ...placeholder, id: 'temp-2', created_at: at(1000) }
    const row = { id: 'row-1', source: 'upload', file_name: 'kvitto.jpg', created_at: at(800) }
    expect(placeholdersBeside([other, named], [row])).toEqual([other])
  })

  it('leaves the rows that are not placeholders to the read', () => {
    expect(placeholdersBeside([{ id: 'row-9', created_at: started }], [])).toEqual([])
  })
})

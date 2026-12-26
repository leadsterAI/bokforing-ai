import { describe, expect, it } from 'vitest'
import { findPaper } from '../PaperPicture'

/** A grey photo: a dark table with a bright sheet at the given box (in pixels). */
function photo(width: number, height: number, sheet: { x: number; y: number; w: number; h: number } | null, table = 90, paper = 235) {
  const grey = new Array<number>(width * height).fill(table)
  if (sheet) for (let y = sheet.y; y < sheet.y + sheet.h; y++) for (let x = sheet.x; x < sheet.x + sheet.w; x++) grey[y * width + x] = paper
  return grey
}

describe('findPaper: the sheet in a photographed receipt', () => {
  it('finds the bright sheet on a darker table, widened a little', () => {
    const box = findPaper(photo(160, 200, { x: 50, y: 40, w: 60, h: 120 }), 160, 200)
    expect(box).not.toBeNull()
    expect(box!.x).toBeCloseTo(50 / 160 - 0.02, 2)
    expect(box!.width).toBeCloseTo(60 / 160 + 0.04, 2)
    expect(box!.y).toBeCloseTo(40 / 200 - 0.02, 2)
  })

  it('cuts nothing where no sheet stands out: all paper, all table, or a speck', () => {
    expect(findPaper(photo(160, 200, null, 230), 160, 200)).toBeNull()
    expect(findPaper(photo(160, 200, null, 90), 160, 200)).toBeNull()
    expect(findPaper(photo(160, 200, { x: 0, y: 0, w: 160, h: 200 }), 160, 200)).toBeNull()
    expect(findPaper(photo(160, 200, { x: 70, y: 90, w: 6, h: 6 }), 160, 200)).toBeNull()
  })
})

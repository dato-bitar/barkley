import { describe, expect, it } from 'vitest'

import { BARKLEY_POSES, headCrop, POSE_ART, poseBox } from '@/features/ui/barkley-art'

describe('poseBox', () => {
  it('keeps the picture ratio when the width is given', () => {
    expect(poseBox('ready', { width: 487 })).toEqual({ height: 640, width: 487 })
    expect(poseBox('ready', { width: 112 })).toEqual({ height: 147, width: 112 })
  })

  it('keeps the picture ratio when the height is given', () => {
    expect(poseBox('sleep', { height: 284 })).toEqual({ height: 284, width: 640 })
    expect(poseBox('sleep', { height: 71 })).toEqual({ height: 71, width: 160 })
  })

  it('gives every pose a real box at a small size', () => {
    for (const pose of BARKLEY_POSES) {
      const box = poseBox(pose, { width: 24 })
      expect(box.width).toBe(24)
      expect(box.height).toBeGreaterThan(0)
    }
  })
})

describe('headCrop', () => {
  const SIZE = 160

  it('puts the middle of his head in the middle of the circle', () => {
    for (const pose of BARKLEY_POSES) {
      const crop = headCrop(pose, SIZE)
      const { x, y } = POSE_ART[pose].head
      expect(crop.left + x * crop.width).toBeCloseTo(SIZE / 2, 0)
      expect(crop.top + y * crop.height).toBeCloseTo(SIZE / 2, 0)
    }
  })

  it('fills the circle with the head but leaves a margin for his ears', () => {
    for (const pose of BARKLEY_POSES) {
      const crop = headCrop(pose, SIZE)
      const headWidth = POSE_ART[pose].head.span * crop.width
      expect(headWidth).toBeGreaterThan(SIZE * 0.8)
      expect(headWidth).toBeLessThan(SIZE)
    }
  })

  it('keeps the picture ratio while zooming', () => {
    const crop = headCrop('ready', SIZE)
    expect(crop.height / crop.width).toBeCloseTo(640 / 487, 2)
  })
})

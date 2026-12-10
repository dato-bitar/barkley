// The 3D Barkley: one character sheet, six poses, one dog everywhere.
// Numbers only — the pictures themselves live next door in barkley.tsx.

export const BARKLEY_POSES = ['ready', 'wag', 'skeptic', 'growl', 'confused', 'sleep'] as const

/**
 * ready = home, welcome and waiting · wag = Low risk · skeptic = Medium risk
 * growl = High risk · confused = no data and errors · sleep = an empty list.
 */
export type BarkleyPose = (typeof BARKLEY_POSES)[number]

export interface PoseArt {
  /** The picture's own pixel size (assets/barkley/3d/<pose>.png); only the ratio is used. */
  height: number
  width: number
  /** His head inside the picture: centre as a fraction of it, span as a fraction of its width. */
  head: { span: number; x: number; y: number }
}

/** Measured once from the trimmed pictures. Regenerate the pictures and these follow. */
export const POSE_ART = {
  confused: { head: { span: 0.87, x: 0.48, y: 0.22 }, height: 640, width: 508 },
  growl: { head: { span: 0.63, x: 0.31, y: 0.26 }, height: 607, width: 615 },
  ready: { head: { span: 0.95, x: 0.5, y: 0.21 }, height: 640, width: 487 },
  skeptic: { head: { span: 0.8, x: 0.4, y: 0.25 }, height: 640, width: 478 },
  sleep: { head: { span: 0.46, x: 0.28, y: 0.42 }, height: 284, width: 640 },
  wag: { head: { span: 0.92, x: 0.44, y: 0.24 }, height: 640, width: 568 },
} as const satisfies Record<BarkleyPose, PoseArt>

/** Breathing room around the head so his ears never touch the circle. */
const HEAD_ZOOM = 1.15

/** The box a pose fills when one side is given; the other side follows the picture's ratio. */
export function poseBox(
  pose: BarkleyPose,
  fit: { height: number } | { width: number },
): {
  height: number
  width: number
} {
  const art = POSE_ART[pose]
  if ('width' in fit) return { height: Math.round((fit.width * art.height) / art.width), width: fit.width }
  return { height: fit.height, width: Math.round((fit.height * art.width) / art.height) }
}

/**
 * Head in a circle: the picture is blown up until his head fills the circle, then shifted so the
 * head sits in the middle. Everything outside is clipped by the wrapper, so no cropping is needed.
 */
export function headCrop(
  pose: BarkleyPose,
  size: number,
): { height: number; left: number; top: number; width: number } {
  const art = POSE_ART[pose]
  const width = Math.round(size / (art.head.span * HEAD_ZOOM))
  const height = Math.round((width * art.height) / art.width)
  return {
    height,
    left: Math.round(size / 2 - art.head.x * width),
    top: Math.round(size / 2 - art.head.y * height),
    width,
  }
}

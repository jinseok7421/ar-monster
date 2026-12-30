// A picture of the pet in the player's own room, with its name under it. It is made and kept on the phone;
// it leaves only if the player hands it to someone.
const LONG = 1600

// `source` is the canvas with the camera and the monster in it. It must be read in the same moment it was drawn.
// `behind` fetches what the camera saw, where that is not in the canvas.
export async function compose(source, name, kind, behind) {
  if (behind) {
    const all = document.createElement('canvas'), front = document.createElement('canvas')
    all.width = front.width = source.width; all.height = front.height = source.height
    front.getContext('2d').drawImage(source, 0, 0)
    const g = all.getContext('2d')
    g.drawImage(await behind(), 0, 0, all.width, all.height)
    g.drawImage(front, 0, 0)
    source = all
  }
  const k = Math.min(1, LONG / Math.max(source.width, source.height)), c = document.createElement('canvas'), g = c.getContext('2d')
  const w = c.width = Math.round(source.width * k), h = c.height = Math.round(source.height * k), u = Math.min(w, h) / 100
  g.fillStyle = '#1c1532'
  g.fillRect(0, 0, w, h)
  g.imageSmoothingQuality = 'high'
  g.drawImage(source, 0, 0, w, h)
  const low = g.createLinearGradient(0, h - 34 * u, 0, h)
  low.addColorStop(0, 'rgba(17,13,24,0)'); low.addColorStop(1, 'rgba(17,13,24,.82)')
  g.fillStyle = low
  g.fillRect(0, h - 34 * u, w, 34 * u)
  const font = getComputedStyle(document.body).fontFamily
  g.textBaseline = 'alphabetic'
  g.fillStyle = '#fff3df'
  g.font = `800 ${8 * u}px ${font}`
  g.fillText(name, 6 * u, h - 11.5 * u, w - 12 * u)
  g.fillStyle = '#e9b45f'
  g.font = `600 ${3.6 * u}px ${font}`
  g.fillText(kind, 6.2 * u, h - 6 * u, w * 0.5)
  g.textAlign = 'right'
  g.fillText(document.title, w - 6 * u, h - 6 * u, w * 0.4)
  g.strokeStyle = 'rgba(233,180,95,.8)'
  g.lineWidth = 0.4 * u
  g.strokeRect(2.4 * u, 2.4 * u, w - 4.8 * u, h - 4.8 * u)
  return new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.9))
}

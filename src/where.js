// Where the page has been opened. Inside a messenger the camera may stay off; a computer has nothing to walk about with.
export function place(ua, touch = false) {
  if (/KAKAOTALK/i.test(ua)) return 'kakao'
  if (/NAVER\(inapp|Instagram|FBAN|FBAV|FB_IAB|\bLine\/|DaumApps|everytimeApp|Snapchat|musical_ly|TikTok|Barcelona/i.test(ua)) return 'inside'
  if (/Mobi|Android|iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && touch)) return 'phone'
  return 'computer'
}
// Opened from the home screen: it keeps its own pets, apart from Safari's, and on some phones it gets no camera.
export const alone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches
export const browserName = (ua) => (/Android/i.test(ua) ? '크롬' : '사파리')
// Kakao's own way out of its browser. Not in its public papers and said to fail on some paths, so the page offers the address as well.
export const outOfKakao = (url) => `kakaotalk://web/openExternal?url=${encodeURIComponent(url)}`

// Fade-ups, as theirs: an element with the class "fade-up" is drawn 12 px low and transparent, and
// rises into place over 0.6 s once its top is 15 % above the bottom of the window. fade-d1, -d2 and
// -d3 hold it back 90, 180 and 270 ms, so a page's title, lead and buttons arrive one after the other.
// The CSS is in index.css; this only marks an element data-shown when it comes into view, once.
// React does not own that attribute, so a re-render never hides a shown element again.
//
// A reload or Back changes nothing on the screen (Rasmus's rule, stricter than theirs): what is in
// the window when the page is drawn again is there at once (data-instant, no fade); only what the
// visitor scrolls to afterwards fades up.
//
// One observer for the whole site: it watches #root for new elements, so a page opened inside the
// site fades up the same way as one loaded from the address bar.
export function startFadeUps(root: HTMLElement) {
  const fresh = '.fade-up:not([data-shown])'
  let instantUntil = 0
  let firstDraw = true
  let returning = false
  try {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
    returning = nav?.type === 'reload' || nav?.type === 'back_forward'
  } catch {
    // no timing: a plain visit
  }
  addEventListener('popstate', () => {
    instantUntil = performance.now() + 1200
  })
  const instant = () => performance.now() < instantUntil
  const show = (el: Element) => {
    if (instant()) el.setAttribute('data-instant', '')
    el.setAttribute('data-shown', '')
  }
  if (typeof IntersectionObserver === 'undefined' || typeof MutationObserver === 'undefined') {
    // Nothing to wait for: show everything as it comes.
    const all = () => root.querySelectorAll(fresh).forEach((el) => el.setAttribute('data-shown', ''))
    all()
    if (typeof MutationObserver !== 'undefined') new MutationObserver(all).observe(root, { childList: true, subtree: true })
    return
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        show(e.target)
        io.unobserve(e.target)
      }
    },
    { rootMargin: '0px 0px -15% 0px' },
  )
  // On a reload or Back, what is in the window shows at once. The check waits for the next frame,
  // which comes before the page is painted and after the browser or keepPlace has put the place back.
  const inWindow = (el: Element) => {
    const r = el.getBoundingClientRect()
    return r.bottom > 0 && r.top < innerHeight && (r.width > 0 || r.height > 0)
  }
  const pending = new Set<Element>()
  const settle = () => {
    for (const x of pending) {
      if (instant() && inWindow(x)) show(x)
      else io.observe(x)
    }
    pending.clear()
  }
  const watch = (el: Element) => {
    const found = el.matches(fresh) ? [el, ...el.querySelectorAll(fresh)] : [...el.querySelectorAll(fresh)]
    for (const x of found) {
      if (!instant()) {
        io.observe(x)
        continue
      }
      if (!pending.size) requestAnimationFrame(settle)
      pending.add(x)
    }
  }
  new MutationObserver((records) => {
    if (firstDraw && records.some((r) => r.addedNodes.length)) {
      firstDraw = false
      if (returning) instantUntil = performance.now() + 1200
    }
    for (const r of records) r.addedNodes.forEach((n) => n instanceof Element && watch(n))
  }).observe(root, { childList: true, subtree: true })
}

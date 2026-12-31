export function find<T extends Element = HTMLElement>(
  root: ParentNode,
  selector: string,
): T {
  const element = root.querySelector<T>(selector)
  if (!element) {
    throw new Error(`The landing page has no ${selector}`)
  }

  return element
}

export const findAll = <T extends Element = HTMLElement>(
  root: ParentNode,
  selector: string,
) => [...root.querySelectorAll<T>(selector)]

export function setOpacity(element: HTMLElement, opacity: number) {
  element.style.visibility = opacity > 0.001 ? "visible" : "hidden"
  element.style.opacity = opacity.toFixed(3)
}

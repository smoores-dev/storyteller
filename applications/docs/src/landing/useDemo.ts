import useIsomorphicLayoutEffect from "@docusaurus/useIsomorphicLayoutEffect"
import { type RefObject, useState } from "react"

import { bookFor } from "./demo/books"
import { type Demo, createDemo, initialState } from "./demo/demo"
import { loadChapter } from "./demo/story"

const FONTS = [
  '400 20px "Young Serif"',
  "400 18px Literata",
  "italic 400 18px Literata",
  '400 17px "IBM Plex Sans"',
]

export function useDemo(root: RefObject<HTMLElement>) {
  const [demo, setDemo] = useState<Demo | null>(null)
  const [state, setState] = useState(initialState)

  useIsomorphicLayoutEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

    const start = async () => {
      const fonts = FONTS.map((font) => document.fonts.load(font))
      const [chapter] = await Promise.all([
        loadChapter(bookFor(navigator.languages)),
        Promise.allSettled(fonts),
      ])

      if (root.current && !signal.aborted) {
        const options = { chapter, signal, onChange: setState }
        setDemo(createDemo(root.current, options))
      }
    }

    void start()
    return () => controller.abort()
  }, [root])

  return { demo, state }
}

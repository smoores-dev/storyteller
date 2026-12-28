const SVG_NAMESPACE = "http://www.w3.org/2000/svg"
const FILTER_ID = "storyteller-theme-filter"
const CLASS_NAME = "storyteller-theme-filtered"
const STYLE_ID = "storyteller-image-theme-filters-style"
const SAMPLE_SIZE = 64
// Allow small chroma shifts introduced by JPEG compression in EPUB images.
const CHANNEL_TOLERANCE = 8
const ALPHA_THRESHOLD = 16
const SMALL_IMAGE_RATIO = 0.5

const parseColor = (value) => {
  if (typeof value !== "string") return null
  const match = /^#?([\da-f]{6})$/i.exec(value.trim())
  if (!match) return null
  const rgb = Number.parseInt(match[1], 16)
  return [
    ((rgb >> 16) & 0xff) / 255,
    ((rgb >> 8) & 0xff) / 255,
    (rgb & 0xff) / 255,
  ]
}

const getTableValues = (backgroundColor, foregroundColor) => {
  const background = parseColor(backgroundColor)
  const foreground = parseColor(foregroundColor)
  if (!background || !foreground) return null
  return foreground.map(
    (component, index) => `${component} ${background[index]}`,
  )
}

const getColumnWidth = (doc) => {
  const win = doc.defaultView
  if (!win || !doc.body) return null
  const columnWidth = Number.parseFloat(
    win.getComputedStyle(doc.documentElement).columnWidth,
  )
  if (Number.isFinite(columnWidth) && columnWidth > 0) return columnWidth
  return doc.body.getBoundingClientRect().width || null
}

const isSmallEnough = (img) => {
  const doc = img.ownerDocument
  const win = doc.defaultView
  const columnWidth = getColumnWidth(doc)
  if (!win || !columnWidth) return false

  const maxWidth = win.getComputedStyle(img).maxWidth
  let maxImageWidth = columnWidth
  if (maxWidth.endsWith("%")) {
    const percentage = Number.parseFloat(maxWidth)
    if (Number.isFinite(percentage))
      maxImageWidth = (columnWidth * percentage) / 100
  } else if (maxWidth !== "none" && maxWidth !== "auto") {
    const value = Number.parseFloat(maxWidth)
    if (Number.isFinite(value) && value > 0) maxImageWidth = value
  }

  const availableWidth = Math.min(columnWidth, maxImageWidth)
  const displayedWidth = img.getBoundingClientRect().width
  return (
    displayedWidth > 0 && displayedWidth < availableWidth * SMALL_IMAGE_RATIO
  )
}

const createSvgElement = (doc, name, attributes = {}) => {
  const element = doc.createElementNS(SVG_NAMESPACE, name)
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value)
  }
  return element
}

const installInDocument = (doc) => {
  const head = doc.head
  const body = doc.body
  if (!head || !body) return

  const style = doc.createElement("style")
  style.id = STYLE_ID
  style.textContent = `img.${CLASS_NAME} { filter: url(#${FILTER_ID}); }`
  // Keep the reader's custom CSS later in the cascade so it can override us.
  head.prepend(style)

  const svg = createSvgElement(doc, "svg", {
    class: "filter-definitions",
    "aria-hidden": "true",
    width: "0",
    height: "0",
    style: "position:absolute;width:0;height:0;overflow:hidden;",
  })
  const filter = createSvgElement(doc, "filter", {
    id: FILTER_ID,
    "color-interpolation-filters": "sRGB",
  })
  filter.append(
    createSvgElement(doc, "feColorMatrix", {
      type: "saturate",
      values: "0",
      result: "gray",
    }),
  )
  const transfer = createSvgElement(doc, "feComponentTransfer", { in: "gray" })
  const tableFunctions = []
  for (const channel of ["R", "G", "B"]) {
    const fn = createSvgElement(doc, `feFunc${channel}`, {
      type: "table",
      tableValues: "0 1",
    })
    tableFunctions.push(fn)
    transfer.append(fn)
  }
  transfer.append(createSvgElement(doc, "feFuncA", { type: "identity" }))
  filter.append(transfer)
  svg.append(filter)
  body.append(svg)
  return tableFunctions
}

class DocumentImageClassifier {
  #win
  #tableFunctions
  #attached = true
  #canvas = null
  #grayscale = new WeakMap()
  #images = new Set()
  #onDetach
  #onLoad = (event) => this.#request(event.target)

  constructor(win, tableFunctions, onDetach) {
    this.#win = win
    this.#tableFunctions = tableFunctions ?? []
    this.#onDetach = onDetach
  }

  updateColors(backgroundColor, foregroundColor) {
    const values = getTableValues(backgroundColor, foregroundColor)
    for (const [index, fn] of this.#tableFunctions.entries()) {
      fn.setAttribute("tableValues", values?.[index] ?? "0 1")
    }
  }

  attach() {
    for (const img of this.#win.document.querySelectorAll("img")) {
      this.#register(img)
    }
    this.#win.addEventListener("unload", () => this.#detach(), { once: true })
  }

  #detach() {
    if (!this.#attached) return
    this.#attached = false
    for (const img of this.#images) {
      img.removeEventListener("load", this.#onLoad)
    }
    this.#images.clear()
    this.#canvas = null
    this.#onDetach?.()
  }

  #register(img) {
    if (!this.#attached || this.#images.has(img)) return
    this.#images.add(img)
    img.addEventListener("load", this.#onLoad)
    this.#request(img)
  }

  #request(img) {
    if (!this.#attached) return
    if (!this.#shouldAttempt(img)) return
    void this.#process(img)
  }

  #shouldAttempt(img) {
    if (!img.isConnected) return false
    if (!img.getAttribute("src") && !img.getAttribute("srcset")) return false
    // A lazy image has not selected a source yet. Its load event will ask us
    // to try again without forcing the image to load during the initial scan.
    return img.loading !== "lazy" || !!img.currentSrc
  }

  async #process(img) {
    try {
      if (!img.complete || img.naturalWidth === 0) await this.#decode(img)
      if (!this.#attached) return

      const grayscale = this.#isGrayscale(img)
      this.#grayscale.set(img, grayscale)
      this.#updateClass(img)
    } catch {
      this.#grayscale.delete(img)
      img.classList.remove(CLASS_NAME)
    }
  }

  async #decode(img) {
    if (img.complete && img.naturalWidth > 0) return
    if (typeof img.decode === "function") {
      await img.decode()
      return
    }

    await new Promise((resolve, reject) => {
      const cleanup = () => {
        img.removeEventListener("load", loaded)
        img.removeEventListener("error", failed)
      }
      const loaded = () => {
        cleanup()
        resolve()
      }
      const failed = () => {
        cleanup()
        reject(new Error("Image failed to load"))
      }
      img.addEventListener("load", loaded, { once: true })
      img.addEventListener("error", failed, { once: true })
    })
  }

  #updateClass(img) {
    if (!this.#attached) return
    const grayscale = this.#grayscale.get(img) === true
    img.classList.toggle(CLASS_NAME, grayscale && isSmallEnough(img))
  }

  refresh() {
    for (const img of this.#images) this.#updateClass(img)
  }

  #isGrayscale(img) {
    if (!this.#canvas) {
      this.#canvas = this.#win.document.createElement("canvas")
      this.#canvas.width = this.#canvas.height = SAMPLE_SIZE
    }
    const context = this.#canvas.getContext("2d", {
      willReadFrequently: true,
    })
    if (!context) throw new Error("Canvas is unavailable")

    context.clearRect(0, 0, SAMPLE_SIZE, SAMPLE_SIZE)
    context.drawImage(img, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE)
    const pixels = context.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data
    let sawOpaquePixel = false
    for (let index = 0; index < pixels.length; index += 4) {
      if (pixels[index + 3] < ALPHA_THRESHOLD) continue
      sawOpaquePixel = true
      if (
        Math.abs(pixels[index] - pixels[index + 1]) > CHANNEL_TOLERANCE ||
        Math.abs(pixels[index + 1] - pixels[index + 2]) > CHANNEL_TOLERANCE
      )
        return false
    }
    return sawOpaquePixel
  }
}

export class ReaderImageClassifier {
  #documents = new Map()
  #backgroundColor = null
  #foregroundColor = null

  attach(doc) {
    const win = doc.defaultView
    if (!win) return

    if (this.#documents.has(doc)) return
    const tableFunctions = installInDocument(doc)

    const docFilter = new DocumentImageClassifier(win, tableFunctions, () =>
      this.#documents.delete(doc),
    )
    this.#documents.set(doc, docFilter)
    docFilter.updateColors(this.#backgroundColor, this.#foregroundColor)
    docFilter.attach()
  }

  refresh() {
    for (const docFilter of this.#documents.values()) docFilter.refresh()
  }

  updateColors(backgroundColor, foregroundColor) {
    this.#backgroundColor = backgroundColor
    this.#foregroundColor = foregroundColor
    for (const docFilter of this.#documents.values())
      docFilter.updateColors(backgroundColor, foregroundColor)
  }
}

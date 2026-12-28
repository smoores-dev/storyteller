import type { Page } from "@playwright/test"

import type { BookDefinition } from "./harness.d.ts"
import { test, expect } from "./support.ts"

const image = (color: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"><rect width="2" height="2" fill="${color}"/></svg>`,
  )}`

const alphaImage = (alpha: number) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"><rect x="1" y="1" width="1" height="1" fill="#808080"/><rect width="1" height="1" fill="rgba(102,128,102,${alpha})"/></svg>`,
  )}`

const grayImage = image("#808080")
const colorImage = image("#ff0000")
const transparentImage = image("none")
const compressionImage = image("rgb(128, 134, 130)")
const subtleColorImage = image("rgb(128, 138, 130)")
const nearTransparentImage = alphaImage(0.04)
const visibleTransparentImage = alphaImage(0.08)

const imageBook: BookDefinition = {
  sections: [
    {
      id: "images.html",
      html: `
        <img id="gray" src="${grayImage}" />
        <img id="color" src="${colorImage}" />
        <img id="transparent" src="${transparentImage}" />
      `,
    },
  ],
}

const compressionBook: BookDefinition = {
  sections: [
    {
      id: "compression.html",
      html: `
        <img id="compression" src="${compressionImage}" />
        <img id="subtle-color" src="${subtleColorImage}" />
        <img id="alpha" src="${nearTransparentImage}" style="width:20px" />
        <img
          id="alpha-visible"
          src="${visibleTransparentImage}"
          style="width:20px"
        />
        <img id="color" src="${colorImage}" />
      `,
    },
  ],
}

const sizeBook: BookDefinition = {
  sections: [
    {
      id: "size.html",
      html: `
        <img id="small" src="${grayImage}" style="width:20px" />
        <img id="large" src="${grayImage}" style="width:90%" />
        <img
          id="constrained"
          src="${grayImage}"
          style="width:40%;max-width:40%"
        />
      `,
    },
  ],
}

const settleImages = async (page: Page) => {
  await page.evaluate(async () => {
    const doc = window.reader.document()
    await Promise.all(
      Array.from(doc.querySelectorAll("img"), (img) =>
        img.decode().catch(() => undefined),
      ),
    )
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    )
  })
}

const defaultTheme = {
  backgroundColor: "#FFFFFF",
  foregroundColor: "#000000",
}

const updateTheme = (page: Page, patch: Record<string, unknown>) =>
  page.evaluate((patch) => window.reader.theme(patch), patch)

test("installs a document filter and marks only grayscale images", async ({
  reader,
  page,
}) => {
  await reader.open({ book: imageBook })
  await updateTheme(page, defaultTheme)
  await page.waitForFunction(() => {
    const doc = window.reader.document()
    return doc
      .querySelector("#gray")
      ?.classList.contains("storyteller-theme-filtered")
  })
  await settleImages(page)

  const result = await page.evaluate(() => {
    const doc = window.reader.document()
    const filter = doc.getElementById("storyteller-theme-filter")
    const style = doc.getElementById("storyteller-image-theme-filters-style")
    const gray = doc.querySelector("#gray")
    return {
      gray: doc
        .querySelector("#gray")
        ?.classList.contains("storyteller-theme-filtered"),
      color: doc
        .querySelector("#color")
        ?.classList.contains("storyteller-theme-filtered"),
      transparent: doc
        .querySelector("#transparent")
        ?.classList.contains("storyteller-theme-filtered"),
      filterNamespace: filter?.namespaceURI,
      matrix: filter?.querySelector("feColorMatrix")?.getAttribute("values"),
      tables: Array.from(
        filter?.querySelectorAll("feFuncR, feFuncG, feFuncB") ?? [],
        (element) => element.getAttribute("tableValues"),
      ),
      alpha: filter?.querySelector("feFuncA")?.getAttribute("type"),
      style: style?.textContent,
      grayFilter: gray ? doc.defaultView?.getComputedStyle(gray).filter : null,
    }
  })

  expect(result.gray).toBe(true)
  expect(result.color).toBe(false)
  expect(result.transparent).toBe(false)
  expect(result.filterNamespace).toBe("http://www.w3.org/2000/svg")
  expect(result.matrix).toBe("0")
  expect(result.tables).toEqual(["0 1", "0 1", "0 1"])
  expect(result.alpha).toBe("identity")
  expect(result.style).toContain("url(#storyteller-theme-filter)")
  expect(result.grayFilter).toContain("storyteller-theme-filter")
})

test("detects images after real EPUB resource rewriting", async ({
  reader,
  page,
}) => {
  await reader.open({ book: "/fixtures/image-theming.epub" })
  await updateTheme(page, defaultTheme)
  await page.waitForFunction(() => {
    const img = window.reader
      .document()
      .querySelector<HTMLImageElement>("#gray")
    return (
      img?.classList.contains("storyteller-theme-filtered") &&
      img.currentSrc.startsWith("blob:")
    )
  })
  await settleImages(page)

  const result = await page.evaluate(() => {
    const doc = window.reader.document()
    return {
      gray: doc
        .querySelector("#gray")
        ?.classList.contains("storyteller-theme-filtered"),
      color: doc
        .querySelector("#color")
        ?.classList.contains("storyteller-theme-filtered"),
      transparent: doc
        .querySelector("#transparent")
        ?.classList.contains("storyteller-theme-filtered"),
      source: doc.querySelector<HTMLImageElement>("#gray")?.currentSrc,
    }
  })
  expect(result.gray).toBe(true)
  expect(result.color).toBe(false)
  expect(result.transparent).toBe(false)
  expect(result.source).toMatch(/^blob:/)
})

test("updates filter colors without re-detecting images", async ({
  reader,
  page,
}) => {
  await reader.open({ book: imageBook })
  await updateTheme(page, defaultTheme)
  await page.waitForFunction(() =>
    window.reader
      .document()
      .querySelector("#gray")
      ?.classList.contains("storyteller-theme-filtered"),
  )

  await page.evaluate(() => {
    const win = window.reader.document().defaultView
    if (!win) throw new Error("Missing window")
    const original = win.CanvasRenderingContext2D.prototype.drawImage
    Object.assign(win, { imageDrawCount: 0 })
    win.CanvasRenderingContext2D.prototype.drawImage = function (
      this: CanvasRenderingContext2D,
      ...args: unknown[]
    ) {
      Reflect.set(win, "imageDrawCount", Reflect.get(win, "imageDrawCount") + 1)
      return Reflect.apply(original, this, args)
    }
  })

  await updateTheme(page, {
    backgroundColor: "#0000FF",
    foregroundColor: "#FF8000",
  })
  const result = await page.evaluate(() => {
    const doc = window.reader.document()
    const filter = doc.getElementById("storyteller-theme-filter")
    return {
      tables: Array.from(
        filter?.querySelectorAll("feFuncR, feFuncG, feFuncB") ?? [],
        (element) => element.getAttribute("tableValues"),
      ),
      drawCount: doc.defaultView
        ? Reflect.get(doc.defaultView, "imageDrawCount")
        : null,
      gray: doc
        .querySelector("#gray")
        ?.classList.contains("storyteller-theme-filtered"),
    }
  })
  expect(result.tables).toEqual(["1 0", "0.5019607843137255 0", "0 1"])
  expect(result.drawCount).toBe(0)
  expect(result.gray).toBe(true)
})

test("allows custom CSS to override the image filter", async ({
  reader,
  page,
}) => {
  await reader.open({ book: imageBook })
  await updateTheme(page, {
    ...defaultTheme,
    customCSS: "img.storyteller-theme-filtered { filter: grayscale(1); }",
  })
  const filter = await page.evaluate(() => {
    const gray = window.reader.document().querySelector("#gray")
    return gray
      ? window.reader.document().defaultView?.getComputedStyle(gray).filter
      : null
  })
  expect(filter).toContain("grayscale")
})

test("accepts small compression-like channel differences as grayscale", async ({
  reader,
  page,
}) => {
  await reader.open({ book: compressionBook })
  await updateTheme(page, defaultTheme)
  await settleImages(page)

  const result = await page.evaluate(() => {
    const doc = window.reader.document()
    return {
      compression: doc
        .querySelector("#compression")
        ?.classList.contains("storyteller-theme-filtered"),
      subtleColor: doc
        .querySelector("#subtle-color")
        ?.classList.contains("storyteller-theme-filtered"),
      alpha: doc
        .querySelector("#alpha")
        ?.classList.contains("storyteller-theme-filtered"),
      alphaVisible: doc
        .querySelector("#alpha-visible")
        ?.classList.contains("storyteller-theme-filtered"),
      color: doc
        .querySelector("#color")
        ?.classList.contains("storyteller-theme-filtered"),
    }
  })
  expect(result.compression).toBe(true)
  expect(result.subtleColor).toBe(false)
  expect(result.alpha).toBe(true)
  expect(result.alphaVisible).toBe(false)
  expect(result.color).toBe(false)
})

test("filters small images and rechecks them after resizing", async ({
  reader,
  page,
}) => {
  await reader.open({ book: sizeBook })
  await updateTheme(page, defaultTheme)
  await settleImages(page)

  const initial = await page.evaluate(() => {
    const doc = window.reader.document()
    return {
      small: doc
        .querySelector("#small")
        ?.classList.contains("storyteller-theme-filtered"),
      large: doc
        .querySelector("#large")
        ?.classList.contains("storyteller-theme-filtered"),
      constrained: doc
        .querySelector("#constrained")
        ?.classList.contains("storyteller-theme-filtered"),
    }
  })
  expect(initial.small).toBe(true)
  expect(initial.large).toBe(false)
  expect(initial.constrained).toBe(false)

  await page.evaluate(() => {
    const img = window.reader
      .document()
      .querySelector<HTMLImageElement>("#large")
    if (!img) throw new Error("Missing image")
    img.style.width = "20px"
  })
  await updateTheme(page, {})
  await page.waitForFunction(() =>
    window.reader
      .document()
      .querySelector("#large")
      ?.classList.contains("storyteller-theme-filtered"),
  )
})

test("initializes a new filter and detector for each chapter", async ({
  reader,
  page,
}) => {
  const book: BookDefinition = {
    sections: [
      {
        id: "first.html",
        html: `<img id="first-image" src="${grayImage}" />`,
      },
      {
        id: "second.html",
        html: `<img id="second-image" src="${grayImage}" />`,
      },
    ],
  }
  await reader.open({ book })
  await updateTheme(page, defaultTheme)
  await page.waitForFunction(() =>
    window.reader
      .document()
      .querySelector("#first-image")
      ?.classList.contains("storyteller-theme-filtered"),
  )

  await updateTheme(page, {
    backgroundColor: "#0000FF",
    foregroundColor: "#FF0000",
  })
  await reader.navigate("second.html")
  await page.waitForFunction(() => {
    const doc = window.reader.document()
    return (
      doc
        .querySelector("#second-image")
        ?.classList.contains("storyteller-theme-filtered") &&
      doc.getElementById("storyteller-theme-filter") !== null &&
      doc.getElementById("storyteller-image-theme-filters-style") !== null
    )
  })
  const tables = await page.evaluate(() => {
    const filter = window.reader
      .document()
      .getElementById("storyteller-theme-filter")
    return Array.from(
      filter?.querySelectorAll("feFuncR, feFuncG, feFuncB") ?? [],
      (element) => element.getAttribute("tableValues"),
    )
  })
  expect(tables).toEqual(["1 0", "0 0", "0 1"])
})

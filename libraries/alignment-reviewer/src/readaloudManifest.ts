import { z } from "zod"

const LinkSchema = z.object({
  href: z.string().exactOptional(),
  type: z.string().exactOptional(),
  title: z.string().exactOptional(),
  properties: z
    .object({
      references: z
        .array(z.object({ href: z.string().exactOptional() }))
        .exactOptional(),
    })
    .exactOptional(),
})

export const ReadaloudManifestSchema = z.object({
  readingOrder: z.array(LinkSchema).exactOptional(),
  resources: z.array(LinkSchema).exactOptional(),
})

export type ReadaloudManifest = z.infer<typeof ReadaloudManifestSchema>

function pathOf(href: string): string {
  return decodeURIComponent(href.split("#")[0] ?? href)
}

export function guidedNavigationHref(
  manifest: ReadaloudManifest,
  textHref: string,
): string | null {
  const path = pathOf(textHref)
  const link = manifest.readingOrder?.find((candidate) =>
    candidate.properties?.references?.some(
      (reference) =>
        reference.href !== undefined && pathOf(reference.href) === path,
    ),
  )
  return link?.href ?? null
}

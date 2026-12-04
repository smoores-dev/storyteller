import type { ExclusionVerdict } from "./exclusions.ts"

/** Maps an epub:type value on a spine item's body to a verdict */
export type ExclusionRule = {
  match: string
  verdict: ExclusionVerdict
  division?: boolean
}

const NAVIGATION_TYPES = [
  "toc",
  "toc-brief",
  "landmarks",
  "page-list",
  "loi",
  "lot",
  "loa",
  "lov",
]

const SOMETIMES_NARRATED_TYPES = [
  "cover",
  "titlepage",
  "halftitlepage",
  "index",
  "glossary",
  "bibliography",
  "copyright-page",
  "colophon",
  "contributors",
  "seriespage",
  "imprint",
  "imprimatur",
  "errata",
  "revision-history",
  "other-credits",
  "footnote",
  "footnotes",
  "endnote",
  "endnotes",
  "rearnote",
  "rearnotes",
  "dedication",
  "epigraph",
  "acknowledgments",
  "acknowledgements",
  "foreword",
  "preface",
  "introduction",
  "appendix",
  "afterword",
  "preamble",
  "abstract",
]

const NARRATED_TYPES = [
  "chapter",
  "part",
  "volume",
  "division",
  "prologue",
  "epilogue",
  "conclusion",
]

function types(values: string[], verdict: ExclusionVerdict): ExclusionRule[] {
  return values.map((match) => ({ match, verdict }))
}

function divisions(): ExclusionRule[] {
  return [
    {
      match: "frontmatter",
      verdict: "review",
      division: true,
    },
    {
      match: "bodymatter",
      verdict: "include",
      division: true,
    },
    {
      match: "backmatter",
      verdict: "review",
      division: true,
    },
  ]
}

export const EXCLUSION_RULES: ExclusionRule[] = [
  ...types(NAVIGATION_TYPES, "exclude"),
  ...types(SOMETIMES_NARRATED_TYPES, "review"),
  ...types(NARRATED_TYPES, "include"),
  ...divisions(),
]

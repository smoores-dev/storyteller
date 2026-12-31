export type BookKind = "ebook" | "audiobook"

export interface Book {
  id: string
  name: string
  title: string
  description: string
  chapter: string
  narrator: string
  language: string
  lang: string
  vertical: boolean
  rightToLeft: boolean
  spine: Record<BookKind, string>
}

export const BOOKS: [Book, ...Book[]] = [
  {
    id: "holmes",
    name: "Sherlock Holmes",
    title: "The Adventures of Sherlock Holmes",
    description: "The Adventures of Sherlock Holmes",
    chapter: "A Scandal in Bohemia",
    narrator: "David Clarke",
    language: "English",
    lang: "en",
    vertical: false,
    rightToLeft: false,
    spine: {
      ebook: "The Adventures of Sherlock Holmes",
      audiobook: "Sherlock Holmes",
    },
  },
  {
    id: "prozess",
    name: "Der Prozess",
    title: "Der Prozess",
    description: "Der Prozess, a German novel",
    chapter: "Erstes Kapitel",
    narrator: "Availle",
    language: "German",
    lang: "de",
    vertical: false,
    rightToLeft: false,
    spine: { ebook: "Der Prozess", audiobook: "Der Prozess" },
  },
  {
    id: "lazarillo",
    name: "Lazarillo de Tormes",
    title: "Lazarillo de Tormes",
    description: "Lazarillo de Tormes, a Spanish novel",
    chapter: "Prólogo",
    narrator: "Tux",
    language: "Spanish",
    lang: "es",
    vertical: false,
    rightToLeft: false,
    spine: { ebook: "Lazarillo de Tormes", audiobook: "Lazarillo de Tormes" },
  },
  {
    id: "kokoro",
    name: "こころ",
    title: "こころ",
    description: "こころ, a Japanese novel",
    chapter: "先生と私\u3000一",
    narrator: "ekzemplaro",
    language: "Japanese",
    lang: "ja",
    vertical: true,
    rightToLeft: true,
    spine: { ebook: "こころ\u3000夏目漱石", audiobook: "こころ" },
  },
  {
    id: "zhaohua",
    name: "朝花夕拾",
    title: "朝花夕拾",
    description: "朝花夕拾, a Chinese book of essays",
    chapter: "狗・貓・鼠",
    narrator: "Jing Li",
    language: "Chinese",
    lang: "zh-Hant",
    vertical: true,
    rightToLeft: true,
    spine: { ebook: "朝花夕拾\u3000魯迅", audiobook: "朝花夕拾" },
  },
  {
    id: "iveret",
    name: "העיוורת",
    title: "העיוורת",
    description: "העיוורת, a Hebrew story",
    chapter: "פרק א",
    narrator: "Guy Lederfein",
    language: "Hebrew",
    lang: "he",
    vertical: false,
    rightToLeft: true,
    spine: { ebook: "העיוורת\u2003יעקב שטיינברג", audiobook: "העיוורת" },
  },
  {
    id: "kalila",
    name: "كليلة ودمنة",
    title: "كليلة ودمنة",
    description: "كليلة ودمنة, an Arabic book of fables",
    chapter: "مقدمة صاحب النسخة",
    narrator: "Aida Boumaza",
    language: "Arabic",
    lang: "ar",
    vertical: false,
    rightToLeft: true,
    spine: { ebook: "كليلة ودمنة\u2003ابن المقفع", audiobook: "كليلة ودمنة" },
  },
]

const languageOf = (tag: string) => tag.split("-")[0]

export const bookFor = (languages: readonly string[]) =>
  languages
    .map((tag) =>
      BOOKS.find(({ lang }) => languageOf(lang) === languageOf(tag)),
    )
    .find((book) => book !== undefined) ?? BOOKS[0]

export const directionOf = ({ vertical, rightToLeft }: Book) =>
  rightToLeft && !vertical ? "rtl" : "ltr"

export const bookFile = (book: Book, name: string) =>
  `/landing/${book.id}/${name}`

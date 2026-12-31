import { type Book, bookFile } from "./books"

type RawWord = [
  text: string,
  start: number,
  end: number,
  flags?: number,
  reading?: string,
  readingLength?: number,
]

interface RawStory {
  end: number
  paragraphs: RawWord[][][]
}

interface RawRecording {
  step: number
  peak: string
  rms: string
  letters: string
  times: number[]
}

export interface Word {
  index: number
  sentence: number
  text: string
  start: number
  end: number
  italic: boolean
  punctuation: boolean
  group: number
  reading: { text: string; words: number } | null
}

interface Sentence {
  index: number
  startsParagraph: boolean
  words: Word[]
  start: number
  end: number
}

export interface Story {
  book: Book
  end: number
  words: Word[]
  sentences: Sentence[]
}

export interface Recording {
  step: number
  peak: Uint8Array
  rms: Uint8Array
  letters: { letter: string; time: number }[]
}

export interface Chapter {
  story: Story
  recording: Recording
}

const ITALIC = 1
const PUNCTUATION = 2
const SAME_GROUP = 4

function readStory(raw: RawStory, book: Book): Story {
  const words: Word[] = []
  const sentences: Sentence[] = []

  for (const paragraph of raw.paragraphs) {
    for (const [position, rawWords] of paragraph.entries()) {
      const own = rawWords.map(
        ([text, start, end, flags = 0, reading, readingLength = 1]) => {
          const word: Word = {
            index: words.length,
            sentence: sentences.length,
            text,
            start,
            end,
            italic: (flags & ITALIC) > 0,
            punctuation: (flags & PUNCTUATION) > 0,
            group:
              flags & SAME_GROUP ? words[words.length - 1].group : words.length,
            reading: reading ? { text: reading, words: readingLength } : null,
          }

          words.push(word)
          return word
        },
      )

      sentences.push({
        index: sentences.length,
        startsParagraph: position === 0,
        words: own,
        start: own[0].start,
        end: own[own.length - 1].end,
      })
    }
  }

  return { book, end: raw.end, words, sentences }
}

const bytes = (base64: string) =>
  Uint8Array.from(atob(base64), (character) => character.charCodeAt(0))

const readRecording = (raw: RawRecording): Recording => ({
  step: raw.step,
  peak: bytes(raw.peak),
  rms: bytes(raw.rms),
  letters: [...raw.letters].map((letter, i) => ({
    letter,
    time: raw.times[i],
  })),
})

async function readJson<T>(url: string): Promise<T> {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`${url} answered ${response.status}`)
  }

  return (await response.json()) as T
}

const chapters = new Map<string, Promise<Chapter>>()

const loadPicture = (url: string) =>
  new Promise<unknown>((resolve) => {
    const picture = new Image()
    picture.onload = resolve
    picture.onerror = resolve
    picture.src = url
  })

async function fetchChapter(book: Book): Promise<Chapter> {
  const [story, recording] = await Promise.all([
    readJson<RawStory>(bookFile(book, "story.json")),
    readJson<RawRecording>(bookFile(book, "recording.json")),
    loadPicture(bookFile(book, "ebook.webp")),
    loadPicture(bookFile(book, "audiobook.webp")),
  ])

  return { story: readStory(story, book), recording: readRecording(recording) }
}

export function loadChapter(book: Book) {
  let chapter = chapters.get(book.id)
  if (!chapter) {
    chapter = fetchChapter(book)
    chapter.catch(() => chapters.delete(book.id))
    chapters.set(book.id, chapter)
  }

  return chapter
}

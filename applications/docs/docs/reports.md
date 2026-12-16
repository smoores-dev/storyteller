---
title: Book Reports
---

Every time Storyteller aligns a book, it writes a **Book Report**.

The Book Report contains fine-grained information about the integrity and
success of your alignment. At the very top level it takes the percentage of
sentences matched and the percentage of audio matched and gives you an overall
score. If 100% of your ebook matched and 100% of your audio matched, that is
obviously a _perfect_ alignment! This is possible with Storyteller.

![Perfect Alignment](/img/v3-reports-perfect.png)

If your book has an **S**, your alignment is perfect or near-perfect and you can
generally go straight to reading. The report is most useful when the grade is
lower than you expected and you want to know why, or when you notice obvious,
large misalignments while you were listening. Occasionally even a book with an
**A** or **S** score will suddenly have a chapter that is poorly aligned.

![v3 Book Report showing poorly aligned section](/img/v3-alignment-report.png)

---

## Alignment summary

The top of the report shows the overall grade and the numbers used to derive it:

- **The Grade**: S, A, B, C, D, F
- **Sentences aligned**: the percentage of the ebook's sentences that were
  matched to the narration.
- **Audio placed**: the percentage of the audiobook that was attached to some
  piece of text.
- **Confidence**: how closely the matched sentences agreed with the audio,
  averaged across chapters. It doesn't affect the grade.
- Generally you can ignore the number of chapters _skipped_ and _to check_.
  These are not reliable at this time.
- Information on when the alignment was done, with what method, and how long it
  took.

## What the grade means

:::note

This scoring method is actively being reworked to give even better at-a-glance
information, but this is what it is for now.

:::

| Grade | Label     | Sentences aligned | Audio placed        |
| ----- | --------- | ----------------- | ------------------- |
| **S** | Excellent | 94.5% or more     | 98.5% or more       |
| **A** | Strong    | 89.5% or more     | 96.5% or more       |
| **B** | Good      | under 89.5%       | 96.5% or more       |
| **C** | Fair      | 89.5% or more     | under 96.5%         |
| **D** | Weak      | under 89.5%       | under 96.5%         |
| **F** | Failed    | 50% or less       | **and** 50% or less |

A book also gets an **F** if there is no text or no audio to measure at all.

In practice:

- **S** is a perfect or near-perfect alignment.
- **A** is generally really good but a quick scan of the reel can show you if
  there are potentially meaningful alignment issues or just some legitimately
  unaligned sections of either the audiobook or epub.
- **B** usually means the _ebook_ has a lot of text that isn't in the audio:
  un-narrated introductions, copious notes, an index, a long glossary. The audio
  is almost all placed, so the story itself is very likely fine.
- **C** usually means the _audiobook_ has material that isn't in the text: bonus
  interviews, an author's note recorded only for the audio edition, a preview of
  the next book. The text is almost all matched, so again, the story is very
  likely fine.
- **D** is where you should take a closer look. Both numbers are low, which is
  much more likely to mean something actually went wrong.
- **F** means the alignment didn't really work. The book is probably not usable
  as a readaloud.

So a **B** or **C** can still be a really great alignment! The grade is telling
you _which side_ has extra material, not necessarily that the readaloud is
broken. A quick scan of the reel will tell you which you are looking at. Below
we will go through how to improve the grade using the book reporter if the
alignment is actually fine.

---

## How the percentages are calculated

### Sentences aligned

Storyteller counts every sentence in every chapter it tried to align, and how
many of those it matched to the narration. A sentence also counts as matched if
it's a single sentence sitting between two matched neighbors (its timing gets
filled in from the sentences on either side).

Chapters that were **skipped** (by a rule, or because you excluded them) are not
counted at all.

### Audio placed

Storyteller adds up how many seconds of audio were attached to text, and divides
by the total length of the audiobook. Any audio you've **excluded** in the book
reporter is taken out of the total.

Short gaps are hidden in the "Audio not placed" list by default (you can show
them), but every second still counts toward the percentage.

---

## Reading the report

### The reel

![The reel](/img/v3-reports-reel.png)

Across the top is the **reel**: a strip of blocks, one per chapter, that you can
view in book order or in audio order. The key just below the reel explains the
colours.

Each chapter block is coloured by the share of its sentences that were matched:

- **Blue**: 95% and up
- **Green**: 90 to 95%
- **Gold**: 80 to 90%
- **Red**: under 80%

Inside a block, the fill shows what happened to each stretch of sentences:

- **matched**: a solid fill. These sentences were found in the narration.
- **filled in from neighbours**: a lighter fill. These sentences weren't found
  directly, so their timing was estimated from the sentences around them.
- **not read**: stripes. These sentences aren't in the audio.
- **no text**: audio that has no text to go with it.
- **skipped**: a faded block. Storyteller didn't try to align this chapter.

The thin strip above each block is the audio track, coloured by how much of the
track was placed. Click a chapter to open it, or click its audio to play from
there.

The thin bar at the very top is an overview of the whole book. Drag the window
in it to scroll, or drag its edges to zoom in and out. Solid blue in both strips
is a perfect or near perfect alignment. Red or gold blocks and long runs of
stripes are where the alignment has not gone well.

### Epub chapters

Below the reel is every chapter in the book, with how many of its sentences were
matched. You can sort it by position in the book or by how well it matched.

![Chapters section of book report](/img/v3-reports-chapters.png)

Chapters that weren't matched will show one of these labels to tell you why:

- **not found**: Storyteller tried to align this chapter but couldn't find it in
  the audio.
- **too short**: the chapter has too little text to align reliably.
- **navigation**: the chapter is a table of contents or other navigation, so
  Storyteller didn't try to align it.
- **no text**: the chapter has no text to align (an image-only page, for
  example).
- **skipped**: a rule decided this chapter isn't usually narrated, or you
  excluded it, and Storyteller didn't try to align it.
- **Worth a listen**: a rule flagged this chapter as _sometimes_ narrated
  (forewords, dedications, glossaries, endnotes, anything in the front or back
  matter). Storyteller aligned it anyway, but suggests you check. _This is not
  well-deployed at this time and should be largely ignored._
- **audio only**: narration that has no matching text. Currently, there is no
  way to access these via the epub, but we have plans to potentially add spine
  items so that you can listen to these audio only sections from within the
  epub.

Pick a chapter to see its text in the right window. **Dimmed** text was not
matched to the narration; **struck** text is not read at all. You can play the
audio, follow along with the narration, and jump between problem areas. You can
actually play the readaloud for chapters in this window to see exactly where
alignment problems are.

We have plans to incorporate an editor into the book reporter so that minor
corrections can be done in situ!

### Unplaced audio

Below the chapter list is the unplaced audio section which lists every stretch
of audio that didn't get attached to any text, with where it falls (between
which chapters) and how long it is. Click one to listen to it. This is where
you'll usually find the publisher's intro, credits, and any bonus material.
Sometimes, if you are lucky, they are even properly labeled in the audiobook
metadata.

If you choose to exclude these, they will still be present in the book, but they
will be removed from the denominator when calculating the overall grade. This
results in a _cosmetic_ improvement to the score but does not impact the actual
alignment in any way.

![Unplaced audio](/img/v3-reports-audio.png)

## Why isn't my book an S?

Here is a non-exhaustive list of reasons why your book is not an "S" grade.

- **The audiobook has bonus material**, or **the ebook has extra text**. See the
  grade descriptions above. If you're happy with the readaloud, you can leave
  it. This is by far the most common reason for a score that is not an "S". Even
  a "C" score can be an essentially _perfect_ alignment.
- **A chapter was marked "not found", but it really wasn't narrated.** A
  foreword, a glossary, an index, notes. This is normal! You can **approve** it
  to tell Storyteller that's correct and it shouldn't count against the grade.
- **A chapter was marked as "skipped", but audio narration for it exists.** This
  should not happen with the latest algorithm, but if it has happened, simply
  override the exclusion and re-align.
- **A chapter was matched with the wrong audio.** This does not happen often,
  but when it does, it is easy to spot. The best fix is to **exclude** the
  chapter and re-align. The aligner will run again without that chapter, which
  frees up the audio for the chapter it actually belongs to.
- **Your books are _not_ a match**. If the score is really terrible, there is a
  good chance you have the wrong book. The incorrect translation, an abridged
  audiobook, books that share a title but are different books, two different
  languages... all of these are examples that will — obviously — lead to
  terrible alignments! These are universally fixed by fixing your match.
- **There is a weird problem with your ebook.** Epubs are kind of the wild west
  and also have been around for a long time. A poorly formatted epub can be
  responsible for a failed alignment. Sometimes the only fix is to open up the
  actual epub and fix it.
- **There is a weird problem with your audiobook.** First and foremost: is your
  audiobook by any chance an xHE-AAC file? Those do not align. For more
  information, join our [Discord](https://discord.gg/KhSvFqcrza) and see the
  [FAQ on xHE-AAC files](https://discord.com/channels/1300864558545764352/1347921426526634044/1553030922134233148).
  Another common issue is zero length chapter markers. The good news is that
  both are fixable!
- **You have hit one of the known limitations of Storyteller's aligner or _found
  a new limitation!_** If this is you, we _definitely_ want to hear about it.
  Come say hi on [Discord](https://discord.gg/KhSvFqcrza) and we can help you
  out!

---

## Using the Book Reporter

You can approve, exclude, and include both chapters and audio to either improve
the score cosmetically or change the way the aligner behaves in hopes of getting
a superior result on re-alignment. You can make a decision about any chapter or
audio segment by using the buttons next to it.

<iframe src="https://giphy.com/embed/3otPowNsOsyFUonx1S" width="480" height="269" style="" frameBorder="0" class="giphy-embed" allowFullScreen></iframe><p><a href="https://giphy.com/gifs/filmeditor-clueless-movie-3otPowNsOsyFUonx1S">via GIPHY</a></p>

Remember that most changes in the Book Report will not impact the actual
alignment, they will just adjust the calculated grade. This still has value for
many users as it confirms that the actual "book" is well aligned.

### Approve

**Approve** means "this alignment is correct as it is." The sentences that
_weren't_ matched stop counting against the grade, and the chapter is treated as
fully matched.

- For a chapter that wasn't found at all, approving removes it from the count
  entirely.
- For a chapter that's partly matched (an abridged chapter, or one with
  un-narrated footnotes), approving removes just the unmatched sentences.

Approving takes effect right away and does not need a realignment. It's a
cosmetic improvement to the grade, nothing more: the readaloud itself doesn't
change.

### Exclude

**Exclude** means "this chapter shouldn't be aligned." It's removed from the
count right away, and the chapter is marked **Pending** until you realign. When
you realign, the aligner skips that chapter, so any audio it had claimed is free
to match somewhere else.

Use **exclude** when a chapter was matched to the _wrong_ audio.

### Include

**Include** is the opposite of a skip. If a rule skipped a chapter that you know
_is_ narrated, include it and realign, and Storyteller will try to align it.

### Approve or exclude?

For a chapter that wasn't found at all, approve and exclude have the same effect
on the grade. The difference is that exclude asks you to realign.

For a chapter that _was_ partly matched:

- If the match is **wrong**, and the chapter shouldn't have matched anything,
  **exclude** it and realign.
- If the match is **right** but patchy, and you'd like the grade to reflect
  that, **approve** it.

### Excluding audio

In the **Audio not placed** section, you can exclude a stretch of audio. That
stretch stops counting toward "Audio placed", so excluding the publisher's intro
or a bonus interview will raise the grade. For very short books, even just,
_This is Audible_ and _We hope you have enjoyed this audiobook..._ can be enough
to sink the book to a "C" score. Remember though that audio exclusions are
cosmetic only.

### Realigning

Whenever you have changes that need a realignment (an exclude or an include),
the report shows how many changes are waiting and a **Realign now** button.
Realigning uses your cached emissions, so it's much faster than the first
alignment.

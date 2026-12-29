@file:OptIn(InternalReadiumApi::class)

package expo.modules.readium

import java.io.File
import java.net.URL
import java.util.zip.ZipFile
import kotlinx.coroutines.runBlocking
import org.readium.r2.navigator.epub.EpubNavigatorFragment
import org.readium.r2.shared.InternalReadiumApi
import org.readium.r2.shared.publication.Href
import org.readium.r2.shared.publication.Link
import org.readium.r2.shared.publication.Locator
import org.readium.r2.shared.publication.Manifest
import org.readium.r2.shared.publication.Publication
import org.readium.r2.shared.publication.epub.EpubLayout
import org.readium.r2.shared.publication.epub.layoutOf
import org.readium.r2.shared.publication.indexOfFirstWithHref
import org.readium.r2.shared.publication.presentation.presentation
import org.readium.r2.shared.publication.services.positions
import org.readium.r2.shared.publication.services.positionsByReadingOrder
import org.readium.r2.shared.util.RelativeUrl
import org.readium.r2.shared.util.Try
import org.readium.r2.shared.util.Url
import org.readium.r2.shared.util.asset.AssetRetriever
import org.readium.r2.shared.util.asset.DefaultArchiveOpener
import org.readium.r2.shared.util.asset.DefaultFormatSniffer
import org.readium.r2.shared.util.data.Container
import org.readium.r2.shared.util.data.Readable
import org.readium.r2.shared.util.data.decodeString
import org.readium.r2.shared.util.data.decodeXml
import org.readium.r2.shared.util.data.readDecodeOrNull
import org.readium.r2.shared.util.file.FileResourceFactory
import org.readium.r2.shared.util.fromEpubHref
import org.readium.r2.shared.util.getOrElse
import org.readium.r2.shared.util.mediatype.MediaType
import org.readium.r2.shared.util.resource.Resource
import org.readium.r2.shared.util.resource.TransformingContainer
import org.readium.r2.shared.util.resource.TransformingResource
import org.readium.r2.shared.util.xml.ElementNode
import org.readium.r2.streamer.PublicationOpener
import org.readium.r2.streamer.parser.epub.EpubParser

object BookService {

    private fun isUtf16(bytes: ByteArray): Boolean {
        if (bytes.size >= 2) {
            val first = bytes[0].toInt() and 0xff
            val second = bytes[1].toInt() and 0xff
            if ((first == 0xff && second == 0xfe) || (first == 0xfe && second == 0xff)) return true
        }

        if (bytes.size >= 4) {
            val first = bytes[0].toInt() and 0xff
            val second = bytes[1].toInt() and 0xff
            val third = bytes[2].toInt() and 0xff
            val fourth = bytes[3].toInt() and 0xff
            if (
                (first == 0x3c && second == 0 && third == 0x3f && fourth == 0) ||
                    (first == 0 && second == 0x3c && third == 0 && fourth == 0x3f)
            )
                return true
        }

        return String(bytes, Charsets.ISO_8859_1).lineSequence().take(10).any {
            it.contains("encoding", ignoreCase = true) && it.contains("utf-16", ignoreCase = true)
        }
    }

    private fun injectReaderScript(bytes: ByteArray, scriptUrl: String): ByteArray {
        if (isUtf16(bytes)) return bytes

        val html = String(bytes, Charsets.ISO_8859_1)
        val headEnd = Regex("</head\\s*>", RegexOption.IGNORE_CASE).find(html) ?: return bytes
        val script = "<script type=\"text/javascript\" src=\"$scriptUrl\"></script>"
        val insertionPoint = headEnd.range.first
        val transformed =
            html.substring(0, insertionPoint) + script + html.substring(insertionPoint)
        return transformed.toByteArray(Charsets.ISO_8859_1)
    }

    /** Returns the resource data as an XML Document at the given [url], or null. */
    @OptIn(InternalReadiumApi::class)
    private suspend inline fun Container<Readable>.readDecodeXmlOrNull(url: Url): ElementNode? =
        readDecodeOrNull(url) { it.decodeXml() }

    private val retriever: AssetRetriever =
        AssetRetriever(
            FileResourceFactory(),
            DefaultArchiveOpener(),
            DefaultFormatSniffer(),
        )

    @OptIn(InternalReadiumApi::class)
    private val opener: PublicationOpener = PublicationOpener(EpubParser())

    private var publications: MutableMap<String, Publication> = mutableMapOf()

    private var publicationDirectories: MutableMap<String, String> = mutableMapOf()

    private var clips: MutableMap<String, List<OverlayPar>> = mutableMapOf()

    fun extractArchive(archiveUrl: URL, extractedUrl: URL) {
        ZipFile(archiveUrl.path).use { zip ->
            zip.entries()
                .asSequence()
                .filterNot { it.isDirectory }
                .forEach { entry ->
                    zip.getInputStream(entry).use { input ->
                        val newFile = File(extractedUrl.path, entry.name)
                        newFile.parentFile?.mkdirs()
                        newFile.outputStream().use { output ->
                            input.copyTo(output)
                        }
                    }
                }
        }
    }

    fun getPublication(bookUuid: String): Publication? {
        return publications[bookUuid]
    }

    // Seeds clips for getClip() without a full openPublication — used by the
    // Android Auto session callback, which can't block on XML parsing. Skips
    // if clips are already present so repeat Auto taps don't re-parse; the
    // in-app openPublication path always overwrites regardless.
    fun setClips(bookUuid: String, clips: List<OverlayPar>) {
        if (!this.clips.containsKey(bookUuid)) {
            this.clips[bookUuid] = clips
        }
    }

    fun getResource(bookUuid: String, link: Link): Resource? {
        val publication =
            getPublication(bookUuid)
                ?: throw Exception("Publication for book $bookUuid is unopened.")
        return publication.get(link)
    }

    suspend fun getPositions(bookUuid: String): List<Locator> {
        val publication =
            getPublication(bookUuid)
                ?: throw Exception("Publication for book $bookUuid is unopened.")
        return publication.positions()
    }

    @OptIn(InternalReadiumApi::class)
    fun getClip(bookUuid: String, locator: Locator): OverlayPar? {
        val clips = this.clips[bookUuid] ?: return null

        val fragment =
            try {
                locator.locations.fragments.first()
            } catch (_: Exception) {
                return null
            }

        return clips.first {
            Url.fromEpubHref(it.textResource) == locator.href && it.fragmentId == fragment
        }
    }

    fun getOverlayClips(bookUuid: String): List<OverlayPar> {
        return this.clips[bookUuid] ?: listOf()
    }

    @OptIn(InternalReadiumApi::class)
    private suspend fun locateFromPositions(bookUuid: String, link: Link): Locator {
        val publication =
            getPublication(bookUuid)
                ?: throw Exception("Publication for book $bookUuid is unopened.")

        val readingOrderIndex =
            publication.readingOrder.indexOfFirstWithHref(link.url())
                ?: throw Exception(
                    "Could not find a locator for href ${link.href} in reading order for book $bookUuid"
                )

        return publication.positionsByReadingOrder()[readingOrderIndex].first()
    }

    @OptIn(InternalReadiumApi::class)
    suspend fun buildFragmentLocator(bookUuid: String, href: Url, fragment: String): Locator {
        val publication =
            getPublication(bookUuid)
                ?: throw Exception("Publication for book $bookUuid is unopened.")

        val defaultLocator =
            Locator(
                href = href,
                mediaType = MediaType.XHTML,
            )

        val link = publication.linkWithHref(href) ?: return defaultLocator

        val resource = publication.get(link) ?: return defaultLocator
        val htmlContent =
            resource.readDecodeOrNull { Try.success(it.decodeString()) }?.getOrNull()
                ?: return defaultLocator
        val fragmentRegex = Regex("id=\"${fragment}\"")
        val startOfFragment = fragmentRegex.find(htmlContent)?.range?.start ?: return defaultLocator
        val progression = startOfFragment.toDouble() / htmlContent.length.toDouble()
        val startOfChapterProgression =
            locateFromPositions(bookUuid, link).locations.totalProgression ?: return defaultLocator
        val chapterIndex =
            publication.readingOrder.indexOfFirstWithHref(link.url()) ?: return defaultLocator
        val nextChapterIndex = chapterIndex + 1
        val startOfNextChapterProgression =
            nextChapterIndex.let {
                if (it == publication.readingOrder.size) {
                    return@let 1.0
                } else {
                    val nextChapterLink = publication.readingOrder[nextChapterIndex]
                    return@let locateFromPositions(bookUuid, nextChapterLink)
                        .locations
                        .totalProgression
                }
            } ?: return defaultLocator
        val totalProgression =
            startOfChapterProgression +
                (progression * (startOfNextChapterProgression - startOfChapterProgression))

        return Locator(
            href = href,
            mediaType = MediaType.XHTML,
            locations =
                Locator.Locations(
                    fragments = listOf(fragment),
                    progression = progression,
                    totalProgression = totalProgression,
                ),
        )
    }

    fun getFragments(bookUuid: String, locator: Locator): List<OverlayPar> {
        val clips = this.clips[bookUuid] ?: return emptyList()
        return clips.filter { Url.fromEpubHref(it.textResource) == locator.href }
    }

    fun getFragment(bookUuid: String, clipUrl: String, position: Double): OverlayPar? {
        val clips = this.clips[bookUuid] ?: return null

        val clipsInUrl = clips.filter { it.audioResource == clipUrl }

        return searchForClip(clipsInUrl, position)
    }

    fun getPreviousFragment(bookUuid: String, locator: Locator): OverlayPar? {
        val currentFragment = locator.locations.fragments.firstOrNull() ?: return null
        val clips = this.clips[bookUuid] ?: return null
        val currentIndex = clips.indexOfFirst {
            Url.fromEpubHref(it.textResource) == locator.href && it.fragmentId == currentFragment
        }
        if (currentIndex == 0) return null
        val previousIndex = currentIndex.dec()
        return clips[previousIndex]
    }

    fun getNextFragment(bookUuid: String, locator: Locator): OverlayPar? {
        val currentFragment = locator.locations.fragments.firstOrNull() ?: return null
        val clips = this.clips[bookUuid] ?: return null
        val currentIndex = clips.indexOfFirst {
            Url.fromEpubHref(it.textResource) == locator.href && it.fragmentId == currentFragment
        }
        if (currentIndex == 0) return null
        val nextIndex = currentIndex.inc()
        return clips[nextIndex]
    }

    fun locateLink(bookUuid: String, link: Link): Locator? {
        val publication = getPublication(bookUuid) ?: return null
        return publication.locatorFromLink(link)
    }

    suspend fun openPublication(bookUuid: String, url: URL, clips: List<OverlayPar>?): Publication {
        val directory = url.toString().trimEnd('/')
        val cached = publications[bookUuid]

        if (cached != null && publicationDirectories[bookUuid] == directory) {
            return cached
        }

        val file = File(url.toURI())

        require(file.exists())

        val container =
            DirectoryContainer(file).getOrElse {
                throw Exception("Failed to open publication at $url: ${it.message}")
            }

        val asset =
            this.retriever.retrieve(container, MediaType.EPUB).getOrElse {
                throw Exception("Failed to open publication at $url: ${it.message}")
            }

        val publication =
            opener
                .open(
                    asset,
                    allowUserInteraction = false,
                    onCreatePublication = { ->
                        val builder = this
                        val readerScriptUrl =
                            EpubNavigatorFragment.assetUrl("storyteller-reader.js")?.toString()
                        builder.container =
                            TransformingContainer(builder.container) { url, resource ->
                                val link = manifest.linkWithHref(url)
                                if (
                                    link?.mediaType?.isHtml != true ||
                                        (link != null &&
                                            manifest.metadata.presentation.layoutOf(link) ==
                                                EpubLayout.FIXED)
                                ) {
                                    return@TransformingContainer resource
                                }

                                val scriptUrl =
                                    readerScriptUrl ?: return@TransformingContainer resource
                                TransformingResource(resource) { bytes ->
                                    Try.success(injectReaderScript(bytes, scriptUrl))
                                }
                            }

                        runBlocking {
                            val containerUrl =
                                RelativeUrl("META-INF/container.xml") ?: return@runBlocking
                            val containerXml =
                                builder.container.readDecodeXmlOrNull(containerUrl)
                                    ?: return@runBlocking

                            val opfPath =
                                containerXml
                                    .getFirst("rootfiles", Namespaces.OPC)
                                    ?.getFirst("rootfile", Namespaces.OPC)
                                    ?.getAttr("full-path") ?: return@runBlocking

                            val opfUrl = Url.fromEpubHref(opfPath) ?: return@runBlocking
                            val opfXmlDocument =
                                builder.container.readDecodeXmlOrNull(opfUrl) ?: return@runBlocking
                            val packageDocument =
                                PackageDocument.parse(opfXmlDocument, opfUrl) ?: return@runBlocking

                            val manifestItems = packageDocument.manifest

                            @Suppress("UNCHECKED_CAST")
                            val itemById =
                                manifestItems.filter { it.id != null }.associateBy(Item::id)
                                    as Map<String, Item>
                            val readingOrder = builder.manifest.readingOrder.toMutableList()

                            for (manifestItem in manifestItems) {
                                val mediaOverlayId = manifestItem.mediaOverlay ?: continue
                                val mediaOverlayHref = itemById[mediaOverlayId]?.href ?: continue
                                val manifestItemHref = manifestItem.href
                                val linkIndex =
                                    readingOrder.indexOfFirstWithHref(manifestItemHref) ?: continue
                                val link = readingOrder[linkIndex]
                                readingOrder[linkIndex] =
                                    link.addProperties(mapOf("mediaOverlay" to mediaOverlayHref))
                            }

                            builder.manifest = builder.manifest.copy(readingOrder = readingOrder)
                        }
                    },
                )
                .getOrElse { throw Exception("Failed to open publication at $url: ${it.message}") }

        publications[bookUuid] = publication
        publicationDirectories[bookUuid] = directory
        if (clips == null) {
            makeMediaOverlays(bookUuid, publication)
        } else {
            this.clips[bookUuid] = clips
        }

        return publication
    }

    suspend fun buildAudiobookManifest(bookUuid: String): Manifest {
        val publication =
            getPublication(bookUuid)
                ?: throw Exception("Publication for book $bookUuid is unopened.")
        val bookClips =
            this.clips[bookUuid] ?: throw Exception("Book $bookUuid has no media overlays")

        val clipsByHref = bookClips.groupBy { Url.fromEpubHref(it.textResource) }

        suspend fun buildAudiobookTocLink(link: Link): Link? {
            val children = link.children.mapNotNull { buildAudiobookTocLink(it) }
            val fallbackLink =
                children.firstOrNull()?.let {
                    Link(
                        href = it.href,
                        mediaType = it.mediaType,
                        title = link.title,
                        duration = 0.0,
                        children = children,
                    )
                }

            val tocLocator = locateLink(bookUuid, link) ?: return fallbackLink
            val tocProgression = tocLocator.locations.progression ?: return fallbackLink
            val plainLink = publication.linkWithHref(tocLocator.href) ?: return fallbackLink
            val chapterClips = clipsByHref[plainLink.url()] ?: return fallbackLink
            val clip =
                searchForClipByProgression(bookUuid, chapterClips, tocProgression)
                    ?: return fallbackLink

            val clipResource =
                publication.resources.firstOrNull { it.href.toString() == clip.audioResource }
                    ?: return fallbackLink

            val linkUrl = RelativeUrl("${clipResource.href}#t=${clip.start}") ?: return fallbackLink

            return Link(
                href = Href(linkUrl),
                mediaType = clipResource.mediaType,
                title = link.title,
                children = children,
            )
        }

        val clips = emptyMap<String, Double>().toMutableMap()

        for (clip in bookClips) {
            val audioResource = clip.audioResource
            val duration = clips.getOrDefault(clip.audioResource, 0.0)
            val end = clip.end
            val start = clip.start
            clips[audioResource] = duration + end - start
        }

        return Manifest(
            metadata = publication.metadata,
            tableOfContents = publication.tableOfContents.mapNotNull { buildAudiobookTocLink(it) },
            readingOrder =
                clips.entries.mapNotNull {
                    publication.linkWithHref(Url.fromEpubHref(it.key)!!)?.copy(duration = it.value)
                },
        )
    }

    @OptIn(InternalReadiumApi::class)
    private suspend fun makeMediaOverlays(bookUuid: String, publication: Publication) {
        val bookClips: MutableList<OverlayPar> = mutableListOf()

        val mediaOverlayLinks = publication.resources.filter { it.mediaType == MediaType.SMIL }

        for (link in mediaOverlayLinks) {
            val smilResource = publication.get(link)
            try {
                val smilXml =
                    smilResource?.readDecodeOrNull { Try.success(it.decodeXml()) }?.getOrNull()
                        ?: continue
                val mediaOverlays = SmilParser.parse(publication, smilXml, link) ?: continue
                bookClips.addAll(mediaOverlays.clips())
            } finally {
                smilResource?.close()
            }
        }

        this.clips[bookUuid] = bookClips
    }
}

suspend fun searchForClipByProgression(
    bookUuid: String,
    clips: List<OverlayPar>,
    progression: Double,
): OverlayPar? {
    var startIndex = 0
    var endIndex = clips.size - 1
    while (startIndex <= endIndex) {
        val midIndex = (startIndex + endIndex) / 2
        val midItem = clips[midIndex]
        val prevIndex = midIndex.dec()
        val prevItem = if (prevIndex < 0) null else clips[prevIndex]
        if (
            progression >
                (BookService.buildFragmentLocator(
                        bookUuid,
                        Url.fromEpubHref(midItem.textResource)!!,
                        midItem.fragmentId,
                    )
                    .locations
                    .progression ?: 0.0)
        ) {
            startIndex = midIndex + 1
            continue
        }
        if (
            prevItem != null &&
                progression <
                    (BookService.buildFragmentLocator(
                            bookUuid,
                            Url.fromEpubHref(midItem.textResource)!!,
                            midItem.fragmentId,
                        )
                        .locations
                        .progression ?: 0.0)
        ) {
            endIndex = midIndex - 1
            continue
        }
        return midItem
    }
    return null
}

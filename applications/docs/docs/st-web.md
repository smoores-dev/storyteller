---
title: Storyteller web reader
---

Storyteller also supports reading/listening to books in the web browser, whether
you have aligned the books in the past or not. This is useful if you don't want
to install the Storyteller mobile apps, or if you want to read books on a
computer.

![v3 web reader showing highlight and underline style](/img/v3-web-reader.png)

## Settings

The v3 web reader is highly customizable.

### Free Browse

While the Storyteller web reader is great for reading any EPUB, like all of
Storyteller it is optimized around playing readaloud books. Generally, it seems
clear that you want the visual to be locked with the audio so that the
highlighted text moves precisely with the audio spoken. However, there are times
when you may want to listen to the audio and be free to browse around in the
text of the book. To do so, just toggle the Storyteller icon in the menu bar to
off. This will temporarily give you the ability to browse around the pages while
the audio continues to run.

### Reader settings

#### Themes

![v3 web theme settings](/img/v3-web-theme.png)

We have several popular light and dark themes to select from as well as
Storyteller's dynamic light and dark theme that matches the highlighting color
with the dominant color from the book's cover art.

#### Text

The v3 web reader text layout can be customized to a high degree including
adding custom fonts.

![v3 web custom fonts](/img/v3-web-fonts.png)

##### Adding a custom font

You can add a custom font to the web reader by clicking the "Reading Settings"
button in the top right corner of the reader, scrolling down, and selecting
"Custom" from the "Font family" dropdown.

This reveals a new form where you can add the name and URL of the font you want
to use.

You may name the font whatever you want, but in the URL field you need to add
the precise link, in the form used for embedding a font on a webpage. A good
source for fonts is [Google Fonts](https://fonts.google.com), and you can get
the precise line of code needed by selecting **Get Font** from the desired font
page then **<> Get embed code**. In the third line highlighted below you will
find the line to copy and paste into Storyteller.

![v3-web-reader-custom-font-google](/img/st-web.png)

#### Layout

Basic layout settings are available. When using the scrolling layout and playing
audio, the currently playing sentence is highlighted and remains approximately
centered on the page.

![v3 web layout](/img/v3-web-layout.png)

#### Readaloud

Settings for the readaloud style include the decorations, color, dim background
text and sync offset.

![v3 web readaloud settings](/img/v3-web-readaloud.png)

Here are examples of all the available styles. Please note in the last example
that the text is dimmed while the audio is playing.

![v3 web highlight styles](/img/st-web-2.png)

#### Behavior

![v3 web behavior selections](/img/v3-web-behavior.png)

### Other controls

Additionally, the menubar offers quick access to a sleep timer, audio playback
speed control, the table of contents for the book, volume control, and a quick
full screen/window toggle.

## Installing as PWA

You can install Storyteller as a progressive web app (PWA) on your device if you
wish to do so. Currently, this does not provide any additional features such as
offline reading, but we might consider adding them in the future.

While technically possible to install Storyteller as a PWA on some mobile
devices in most regions, we recommend using the
[Storyteller mobile apps](./st-apps.md) instead.

### Chromium-based browsers (Chrome, Edge, Brave, Vivaldi, etc.)

When opening Storyteller in a Chromium-based browser on any desktop OS (Windows,
macOS, Linux), you will be prompted to install it as a PWA.

![Storyteller Web Reader - Install as PWA](/img/pwa-chromium.png)

### Firefox

Firefox recently added support for installing PWAs on Windows. This may extend
to other browsers based on Firefox (e.g. Zen).

To enable this, you need to either go to
`Settings > Firefox Labs > Add sites to your taskbar`.

![Storyteller Web Reader - Add to taskbar](/img/pwa-firefox-setting.png)

Or, you can set `browser.taskbarTabs.enabled` to `true` in the `about:config`
page.

![Storyteller Web Reader - About config](/img/pwa-firefox-aboutconfig.png)

Note that if you do not see the Firefox Labs option, you are likely either using
a non-Windows OS or you are using a version of Firefox that does not support
this feature, and won't be able to install Storyteller as a PWA.

### Safari and WebKit based browsers

Simply click `Share` on the Storyteller web interface, and select `Add to Dock`

![Storyteller Web Reader - Add to Dock](/img/pwa-safari-macos.png)

## Browser specific behavior

For the smoothest and most bug-free experience we recommend using a Chromium
based browser to read your books.

### Chromium-based browsers (Chrome, Edge, Brave, Vivaldi, etc.)

Chromium-based browsers support an additional picture-in-picture mode, which
allows you to easily pause and resume reading/listening to your book while doing
something else. You will notice it when tabbing out of the browser and back in.

This behavior is not supported in other browsers until they implement the
[Document Picture-in-Picture API](https://developer.mozilla.org/en-US/docs/Web/API/Document_Picture-in-Picture_API).

### Safari and WebKit based browsers (e.g. Orion)

Safari users may experience some more buggy behavior, as a few Safari specific
workarounds are in place.

### Firefox and Firefox based browsers (e.g. Zen)

Firefox has suboptimal performance when skipping through audio, e.g., when
manually navigating pages/chapters/sentences. Some audio distortion may be heard
when pausing or unpausing.

This is likely due to the way Firefox handles audio and video, namely by
destroying and recreating the audio stream when seeking. This may vary depending
on your operating system.

Related bugs:

- https://bugzilla.mozilla.org/show_bug.cgi?id=1923203

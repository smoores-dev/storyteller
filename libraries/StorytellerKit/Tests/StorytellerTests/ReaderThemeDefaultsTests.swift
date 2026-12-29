import Foundation
import Testing

@testable import StorytellerKit

@Test
func readerThemeTransparencyPreservesExplicitValues() throws {
    var theme = ReaderTheme.builtInLight
    #expect(theme.readaloudHighlightFade == 0.75)
    theme.readaloudHighlightFade = 0
    let data = try JSONEncoder().encode(theme)
    let saved = try JSONDecoder().decode(ReaderTheme.self, from: data)
    #expect(saved.readaloudHighlightFade == 0)

    var legacy = try #require(JSONSerialization.jsonObject(with: data) as? [String: Any])
    legacy.removeValue(forKey: "readaloudHighlightFade")
    let restored = try JSONDecoder().decode(
        ReaderTheme.self,
        from: JSONSerialization.data(withJSONObject: legacy),
    )
    #expect(restored.readaloudHighlightFade == 0.75)
}

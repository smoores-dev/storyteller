#if os(iOS) || os(macOS)
import Foundation
import Testing

@testable import StorytellerAppleKit
@testable import StorytellerKit

@Test(arguments: [0, 6, 10, 11, 100])
func menuBarSlotsPreserveLengthAndOrder(count: Int) throws {
    let slots: [PlayerComplication] = (0..<count).map {
        $0.isMultiple(of: 2) ? .search : .playbackSpeed
    }
    let config = StorytellerGlobalConfig.ReadingBar(menuBarSlots: slots)
    let data = try JSONEncoder().encode(config)
    let saved = try JSONDecoder().decode(StorytellerGlobalConfig.ReadingBar.self, from: data)
    #expect(SlotLayout.sanitized(saved.menuBarSlots, for: .menuBar) == slots)
    #expect(SlotLayout.padded(slots, for: .dockLeading).count == 2)
}
#endif

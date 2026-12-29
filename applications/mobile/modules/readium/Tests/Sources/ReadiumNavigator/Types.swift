// Stand-ins for the ReadiumNavigator API surface that `EPUBView.swift` uses.
//
// Shapes (initializers, labels, parameter order, optionality) mirror
// readium/swift-toolkit 3.6.0 so that `EPUBView` compiles unchanged. Behaviour
// that `EPUBView` observes lives in `EPUBNavigatorViewController.swift` of this
// directory and cites the upstream file:line it mirrors.
import CoreGraphics
import Foundation
import ReadiumShared
import UIKit

// MARK: - Theme / preferences

public struct Color: Hashable {
    public let uiColor: UIColor

    public init?(hex: String) {
        self.uiColor = UIColor("#\(hex)")
    }

    public init?(color: UIColor) {
        self.uiColor = color
    }
}

public enum TextAlignment: Hashable {
    case start, left, right, center, justify, startJustify, end, endJustify
}

public struct FontFamily: Hashable {
    public let rawValue: String
    public init(rawValue: String) {
        self.rawValue = rawValue
    }
}

public struct EPUBPreferences: Equatable {
    public var backgroundColor: Color?
    public var fontFamily: FontFamily?
    public var fontSize: Double?
    public var lineHeight: Double?
    public var paragraphSpacing: Double?
    public var scroll: Bool?
    public var textAlign: TextAlignment?
    public var textColor: Color?

    public init(
        backgroundColor: Color? = nil,
        fontFamily: FontFamily? = nil,
        fontSize: Double? = nil,
        lineHeight: Double? = nil,
        paragraphSpacing: Double? = nil,
        scroll: Bool? = nil,
        textAlign: TextAlignment? = nil,
        textColor: Color? = nil,
    ) {
        self.backgroundColor = backgroundColor
        self.fontFamily = fontFamily
        self.fontSize = fontSize
        self.lineHeight = lineHeight
        self.paragraphSpacing = paragraphSpacing
        self.scroll = scroll
        self.textAlign = textAlign
        self.textColor = textColor
    }
}

public struct EPUBDefaults {
    public var publisherStyles: Bool?
    public var scroll: Bool?

    public init(publisherStyles: Bool? = nil, scroll: Bool? = nil) {
        self.publisherStyles = publisherStyles
        self.scroll = scroll
    }
}

// MARK: - Decorations

public struct Decoration {
    public enum Style: Hashable {
        case highlight(tint: UIColor?, isActive: Bool)
        case underline(tint: UIColor?)
        case curvature
    }

    public var id: String
    public var locator: Locator
    public var style: Style?

    public init(id: String, locator: Locator, style: Style? = nil) {
        self.id = id
        self.locator = locator
        self.style = style
    }
}

public struct HTMLDecorationTemplate {
    public init() {}

    public static func defaultTemplates() -> [Decoration.Style: HTMLDecorationTemplate] {
        [:]
    }
}

public struct OnDecorationActivatedEvent {
    public var decoration: Decoration
    public var rect: CGRect?
    public var point: CGPoint?
}

// MARK: - Fonts

public protocol HTMLFontFamilyDeclaration {}

public struct CSSFontFace {
    public enum Style {
        case normal, italic
    }

    public enum Weight {
        case variable(ClosedRange<Int>)
        case standard(Standard?)

        public enum Standard {
            case thin, light, normal, bold
        }
    }

    public var file: FileURL
    public var style: Style
    public var weight: Weight

    public init(file: FileURL, style: Style, weight: Weight) {
        self.file = file
        self.style = style
        self.weight = weight
    }
}

public struct CSSFontFamilyDeclaration: HTMLFontFamilyDeclaration {
    public var fontFamily: FontFamily
    public var fontFaces: [CSSFontFace]

    public init(fontFamily: FontFamily, fontFaces: [CSSFontFace]) {
        self.fontFamily = fontFamily
        self.fontFaces = fontFaces
    }

    public func eraseToAnyHTMLFontFamilyDeclaration() -> any HTMLFontFamilyDeclaration {
        self
    }
}

// MARK: - Navigator protocols

public protocol Navigator: AnyObject {
    var currentLocation: Locator? { get }
    func go(to locator: Locator, options: NavigatorGoOptions) async -> Bool
}

public protocol VisualNavigator: Navigator {}

public protocol SelectableNavigator: VisualNavigator {
    func currentSelection() async -> Selection?
}

public struct NavigatorGoOptions: Equatable {
    public var animated: Bool

    public init(animated: Bool = false) {
        self.animated = animated
    }

    public static let animated = NavigatorGoOptions(animated: true)
    public static let instant = NavigatorGoOptions(animated: false)
}

public struct Selection {
    public var frame: CGRect?
    public var locator: Locator

    public init(frame: CGRect? = nil, locator: Locator) {
        self.frame = frame
        self.locator = locator
    }
}

public enum NavigatorError: Error, CustomStringConvertible {
    case noPreviousResource
    case noNextResource
    case spreadNotLoaded
    case invalidLocator

    public var description: String {
        switch self {
            case .noPreviousResource: return "no previous resource"
            case .noNextResource: return "no next resource"
            case .spreadNotLoaded: return "spread not loaded"
            case .invalidLocator: return "invalid locator"
        }
    }

    public var localizedDescription: String { description }
}

// Stand-ins for the handful of UIKit types that `EPUBView.swift` touches.
//
// There is no UIKit on macOS, so the harness provides just enough of it to
// compile the view outside of an app. These types carry no behaviour beyond
// what `EPUBView` relies on; if a future change to `EPUBView` uses more UIKit,
// the compile error is the signal to extend this file.
import CoreGraphics
import Foundation

@MainActor @preconcurrency
open class UIView: NSObject {
    public var frame: CGRect = .zero
    public var bounds: CGRect {
        get { frame }
        set { frame = newValue }
    }
    public private(set) var subviews: [UIView] = []
    public internal(set) var superview: UIView?
    public var isUserInteractionEnabled = true
    /// `UIView` exposes this as `override var traitCollection` on iOS.
    public var traitCollection = UITraitCollection()

    public override init() {
        super.init()
    }

    public func addSubview(_ view: UIView) {
        subviews.append(view)
        view.superview = self
    }

    public func removeFromSuperview() {
        superview?.subviews.removeAll { $0 === self }
        superview = nil
    }

    public func setNeedsLayout() {}
    public func layoutIfNeeded() {}
    open func layoutSubviews() {}
}

/// `UIViewController` only as far as `EPUBView` needs it: it embeds the
/// navigator's `view` and reads nothing else.
@MainActor @preconcurrency
open class UIViewController: NSObject {
    public let view: UIView = UIView()

    public override init() {
        super.init()
    }
}

public final class UIColor: Hashable {
    public let name: String
    public init(_ name: String) {
        self.name = name
    }

    public static func == (lhs: UIColor, rhs: UIColor) -> Bool {
        lhs.name == rhs.name
    }

    public func hash(into hasher: inout Hasher) {
        hasher.combine(name)
    }

    public static let yellow = UIColor("yellow")
    public static let clear = UIColor("clear")
    public static let label = UIColor("label")
}

public struct UIEdgeInsets: Equatable {
    public var top: Double
    public var left: Double
    public var bottom: Double
    public var right: Double

    public init(top: Double, left: Double, bottom: Double, right: Double) {
        self.top = top
        self.left = left
        self.bottom = bottom
        self.right = right
    }

    public static let zero = UIEdgeInsets(top: 0, left: 0, bottom: 0, right: 0)
}

public enum UIUserInterfaceIdiom {
    case phone
    case pad
    case unspecified
}

public struct UITraitCollection {
    public var userInterfaceIdiom: UIUserInterfaceIdiom = .unspecified
}

@MainActor @preconcurrency
public class UIGestureRecognizer: NSObject {}

public protocol UIGestureRecognizerDelegate: AnyObject {
    func gestureRecognizer(
        _ gestureRecognizer: UIGestureRecognizer,
        shouldRecognizeSimultaneouslyWith otherGestureRecognizer: UIGestureRecognizer,
    ) -> Bool
}

// Stand-in for ExpoModulesCore's view support.
@_exported import UIKit

/// `EPUBView` subclasses this in the pod. Real `ExpoView` is a `UIView`.
@MainActor @preconcurrency
open class ExpoView: UIView {
    public override init() {
        super.init()
    }
}

/// Stand-in for `ExpoModulesCore.EventDispatcher`.
///
/// Every event the view sends is recorded so a test can assert on what reached
/// JavaScript. `EPUBView` declares one `let` per event, so each event name gets
/// its own instance and its own `payloads` list.
public final class EventDispatcher {
    public private(set) var payloads: [[String: Any]] = []

    public init() {}

    public func callAsFunction(_ payload: [String: Any] = [:]) {
        payloads.append(payload)
    }

    public func reset() {
        payloads.removeAll()
    }
}

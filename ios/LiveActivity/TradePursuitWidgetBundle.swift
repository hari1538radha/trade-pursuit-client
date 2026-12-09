// Replace the bundle file Xcode made for the widget extension with this one.
import SwiftUI
import WidgetKit

@main
struct TradePursuitWidgetBundle: WidgetBundle {
    var body: some Widget {
        if #available(iOS 16.2, *) { TradePursuitLiveActivity() }
    }
}

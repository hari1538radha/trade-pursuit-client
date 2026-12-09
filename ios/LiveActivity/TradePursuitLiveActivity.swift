// Trade Pursuit · Live Activity for the Dynamic Island and the Lock Screen.
// Add this file (and GenericAttributes.swift from the plugin) to the widget extension target. See ../../IOS.md.
//
// The app sends string values:
//   mode    "cooldown" | "day"
//   title   "Cool-down" | "Today"
//   status  "Step away" | "+$240" / "−₹1,850"
//   message one line of detail
//   endAt   UNIX seconds when a cool-down ends ("" for the trading day)
//   accent  "coral" | "mint"
import ActivityKit
import SwiftUI
import WidgetKit

private let indigo = Color(red: 0.24, green: 0.17, blue: 0.55)
private let coral = Color(red: 0.90, green: 0.38, blue: 0.29)
private let mint = Color(red: 0.36, green: 0.72, blue: 0.62)

@available(iOS 16.2, *)
private extension ActivityViewContext where Attributes == GenericAttributes {
    var v: [String: String] { state.values }
    var isCooldown: Bool { v["mode"] == "cooldown" }
    var endDate: Date? { Double(v["endAt"] ?? "").map { Date(timeIntervalSince1970: $0) } }
    var accent: Color { v["accent"] == "mint" ? mint : coral }
    var icon: String { isCooldown ? "hourglass" : "chart.line.uptrend.xyaxis" }
}

@available(iOS 16.2, *)
struct TradePursuitLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: GenericAttributes.self) { context in
            // Lock Screen and banner
            HStack(spacing: 14) {
                ZStack {
                    Circle().fill(context.accent.opacity(0.18)).frame(width: 46, height: 46)
                    Image(systemName: context.icon).font(.system(size: 20, weight: .semibold)).foregroundStyle(context.accent)
                }
                VStack(alignment: .leading, spacing: 3) {
                    Text(context.v["title"] ?? "Trade Pursuit").font(.headline).foregroundStyle(indigo)
                    Text(context.v["message"] ?? "").font(.subheadline).foregroundStyle(.secondary).lineLimit(2)
                }
                Spacer(minLength: 8)
                if context.isCooldown, let end = context.endDate {
                    Text(timerInterval: Date()...max(end, Date()), countsDown: true)
                        .font(.system(size: 28, weight: .light, design: .rounded)).monospacedDigit()
                        .foregroundStyle(context.accent).frame(maxWidth: 96, alignment: .trailing)
                } else {
                    Text(context.v["status"] ?? "").font(.system(size: 24, weight: .light, design: .rounded)).foregroundStyle(context.accent)
                }
            }
            .padding(16)
            .activityBackgroundTint(Color.white.opacity(0.78))
            .activitySystemActionForegroundColor(indigo)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Label(context.v["title"] ?? "", systemImage: context.icon)
                        .font(.headline).foregroundStyle(context.accent).padding(.leading, 4)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    if context.isCooldown, let end = context.endDate {
                        Text(timerInterval: Date()...max(end, Date()), countsDown: true)
                            .font(.system(.title2, design: .rounded)).monospacedDigit().foregroundStyle(context.accent)
                            .frame(maxWidth: 90, alignment: .trailing)
                    } else {
                        Text(context.v["status"] ?? "").font(.system(.title2, design: .rounded)).foregroundStyle(context.accent)
                    }
                }
                DynamicIslandExpandedRegion(.bottom) {
                    Text(context.v["message"] ?? "").font(.subheadline).foregroundStyle(.secondary).lineLimit(2).padding(.top, 4)
                }
            } compactLeading: {
                Image(systemName: context.icon).foregroundStyle(context.accent)
            } compactTrailing: {
                if context.isCooldown, let end = context.endDate {
                    Text(timerInterval: Date()...max(end, Date()), countsDown: true)
                        .monospacedDigit().frame(maxWidth: 44).foregroundStyle(context.accent)
                } else {
                    Text(context.v["status"] ?? "").font(.caption).foregroundStyle(context.accent)
                }
            } minimal: {
                Image(systemName: context.icon).foregroundStyle(context.accent)
            }
            .keylineTint(context.accent)
        }
    }
}

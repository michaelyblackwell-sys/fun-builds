// The machine on the desktop: still pictures made ahead of time, swapped on a timeline.
import AppKit
import SwiftUI
import WidgetKit

struct MachineEntry: TimelineEntry {
    let date: Date
    let look: Look
    let large: Bool
}

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> MachineEntry {
        let now = Date()
        return MachineEntry(date: now, look: Look(date: now, stage: 4, until: now.addingTimeInterval(8 * 3600)), large: context.family == .systemLarge)
    }

    func getSnapshot(in context: Context, completion: @escaping (MachineEntry) -> Void) {
        if context.isPreview { completion(placeholder(in: context)); return }
        let now = Date()
        let look = Day.look(at: now, Day.runs(around: now, Day.times(), Calendar.current))
        completion(MachineEntry(date: now, look: look, large: context.family == .systemLarge))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<MachineEntry>) -> Void) {
        let large = context.family == .systemLarge
        let plan = Day.timeline(from: Date(), Day.times(), Calendar.current)
        let entries = plan.looks.map { MachineEntry(date: $0.date, look: $0, large: large) }
        let policy: TimelineReloadPolicy
        if let more = plan.more { policy = .after(more) } else { policy = .atEnd }
        completion(Timeline(entries: entries, policy: policy))
    }
}

/// A picture from the pictures folder, in the widget's own bundle.
func picture(_ name: String) -> NSImage {
    let folder = Bundle.main.resourceURL?.appendingPathComponent("pictures")
    guard let url = folder?.appendingPathComponent(name), let image = NSImage(contentsOf: url) else {
        NSLog("Wound Down is missing the picture \(name)")
        return NSImage(size: NSSize(width: 1, height: 1))
    }
    return image
}

struct MachineView: View {
    let entry: MachineEntry

    var body: some View {
        GeometryReader { space in
            machine(picture("\(entry.look.picture)-\(entry.large ? "L" : "S").jpg"), space.size)
        }
        .containerBackground(for: .widget) { Color(red: 14 / 255, green: 52 / 255, blue: 56 / 255) }
        .widgetURL(URL(string: "wounddown://times"))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Wound Down. " + entry.look.words + ".")
    }

    /// The picture fills the whole card, whatever its exact shape.
    func machine(_ image: NSImage, _ card: CGSize) -> some View {
        let scale = max(card.width / image.size.width, card.height / image.size.height)
        return ZStack {
            Image(nsImage: image)
                .resizable()
                .widgetAccentedRenderingMode(.fullColor)
                .frame(width: image.size.width * scale, height: image.size.height * scale)
            if entry.large {
                Text(entry.look.words)
                    .font(.system(size: card.width * 0.036, weight: .medium, design: .serif))
                    .foregroundStyle(entry.look.stage == nil ? Color(red: 0.66, green: 0.72, blue: 0.67) : Color(red: 0.95, green: 0.87, blue: 0.66))
                    .position(x: card.width / 2, y: card.height * 0.94)
            }
        }
        .frame(width: card.width, height: card.height)
        .clipped()
    }
}

@main
struct WoundDownWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "WoundDown", provider: Provider()) { entry in
            MachineView(entry: entry)
        }
        .configurationDisplayName("Wound Down")
        .description("A small gold machine that runs down with your day. Click it to set your times.")
        .supportedFamilies([.systemSmall, .systemLarge])
        .contentMarginsDisabled()
    }
}

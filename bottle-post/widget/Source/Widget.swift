// The stamp on the desktop: still pictures made ahead of time, swapped on a timeline.
import AppKit
import SwiftUI
import WidgetKit

struct StampEntry: TimelineEntry {
    let date: Date
    let look: Look
    let large: Bool
}

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> StampEntry {
        let now = Date()
        return StampEntry(date: now, look: Look(date: now, scene: "12", night: false, atSea: 3, ashore: ["sample"]), large: context.family == .systemLarge)
    }

    func getSnapshot(in context: Context, completion: @escaping (StampEntry) -> Void) {
        if context.isPreview { completion(placeholder(in: context)); return }
        let now = Date()
        completion(StampEntry(date: now, look: Sea.look(at: now, Sea.bottles(), Calendar.current), large: context.family == .systemLarge))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<StampEntry>) -> Void) {
        let large = context.family == .systemLarge
        let entries = Sea.timeline(from: Date(), Sea.bottles(), Calendar.current).map { StampEntry(date: $0.date, look: $0, large: large) }
        completion(Timeline(entries: entries, policy: .atEnd))
    }
}

/// A picture from the pictures folder, in the widget's own bundle.
func picture(_ name: String) -> NSImage {
    let folder = Bundle.main.resourceURL?.appendingPathComponent("pictures")
    guard let url = folder?.appendingPathComponent(name), let image = NSImage(contentsOf: url) else {
        NSLog("Bottle Post is missing the picture \(name)")
        return NSImage(size: NSSize(width: 1, height: 1))
    }
    return image
}

struct StampView: View {
    let entry: StampEntry

    // The card is 500 units wide. These match the pictures in pictures/.
    var size: String { entry.large ? "L" : "S" }
    var pixels: CGFloat { entry.large ? 1.4 : 0.72 }                       // picture pixels in one unit
    var edge: CGFloat { entry.large ? 37 : 54 }                            // where the printed picture starts
    var stretch: CGFloat { (500 - 2 * edge) / 446 }
    static let places: [CGPoint] = [CGPoint(x: 140, y: 447), CGPoint(x: 340, y: 440), CGPoint(x: 243, y: 470), CGPoint(x: 418, y: 468), CGPoint(x: 72, y: 472)]

    var body: some View {
        GeometryReader { space in
            stamp(unit: min(space.size.width, space.size.height) / 500)
                .frame(width: space.size.width, height: space.size.height)
        }
        .containerBackground(for: .widget) { Color(red: 12 / 255, green: 69 / 255, blue: 79 / 255) }
        .widgetURL(address(entry.large ? nil : entry.look.ashore.first))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(spoken)
    }

    func stamp(unit: CGFloat) -> some View {
        ZStack(alignment: .topLeading) {
            plain(picture("scene-\(entry.look.scene)-\(size).jpg"), unit)
            ForEach(Array(entry.look.ashore.prefix(5).enumerated()), id: \.offset) { index, id in
                bottle(index, id, unit)
            }
            if entry.look.atSea != nil { count(unit) }
            if entry.large { postmark(unit) }
        }
        .frame(width: 500 * unit, height: 500 * unit)
    }

    /// A picture at its own size in units.
    func plain(_ image: NSImage, _ unit: CGFloat) -> some View {
        Image(nsImage: image)
            .resizable()
            .widgetAccentedRenderingMode(.fullColor)
            .frame(width: image.size.width / pixels * unit, height: image.size.height / pixels * unit)
    }

    @ViewBuilder func bottle(_ index: Int, _ id: String, _ unit: CGFloat) -> some View {
        let place = StampView.places[index]
        let x = (edge + (place.x - 27) * stretch) * unit
        let y = (edge + (place.y - 52) * stretch) * unit
        if entry.large {
            Link(destination: address(id)) { plain(picture("bottle-\(index)-L.png"), unit) }.position(x: x, y: y)
        } else {
            plain(picture("bottle-\(index)-S.png"), unit).position(x: x, y: y)
        }
    }

    func count(_ unit: CGFloat) -> some View {
        HStack(alignment: .bottom, spacing: 0) {
            ForEach(Array(String(entry.look.atSea ?? 0).enumerated()), id: \.offset) { _, digit in
                plain(picture("digit-\(digit)-\(size).png"), unit)
            }
            plain(picture("at-sea-\(size).png"), unit).padding(.leading, 5 * unit)
        }
        .offset(x: (edge + 12) * unit, y: (edge + 4) * unit)
    }

    func postmark(_ unit: CGFloat) -> some View {
        let today = Calendar.current.dateComponents([.month, .day], from: entry.date)
        let ink = entry.look.night ? Color(red: 0.87, green: 0.91, blue: 0.95) : Color(red: 0.07, green: 0.22, blue: 0.29)
        return VStack(spacing: -1 * unit) {
            inked("month-\(today.month ?? 1)-L.png", ink, unit)
            inked("day-\(today.day ?? 1)-L.png", ink, unit)
        }
        .rotationEffect(.radians(-0.16))
        .opacity(0.72)
        .position(x: 412 * unit, y: 86 * unit)
    }

    func inked(_ name: String, _ ink: Color, _ unit: CGFloat) -> some View {
        let image = picture(name)
        return Image(nsImage: image)
            .renderingMode(.template)
            .resizable()
            .foregroundStyle(ink)
            .frame(width: image.size.width / pixels * unit, height: image.size.height / pixels * unit)
    }

    /// A click on a bottle opens it, and a click anywhere else opens the app ready to write.
    /// The small stamp has room for one address only, so with a bottle ashore the whole stamp opens it.
    func address(_ id: String?) -> URL {
        URL(string: "bottlepost://" + (id.map { "open/" + $0 } ?? "write")) ?? URL(fileURLWithPath: "/")
    }

    var spoken: String {
        guard let sea = entry.look.atSea else { return "Bottle Post can't read its notes" }
        return "Bottle Post. \(sea) at sea, \(entry.look.ashore.count) on the shore."
    }
}

@main
struct BottlePostWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "BottlePost", provider: Provider()) { entry in
            StampView(entry: entry)
        }
        .configurationDisplayName("Bottle Post")
        .description("A stamp of your sea. It shows how many notes are out, and any bottle that has washed up.")
        .supportedFamilies([.systemSmall, .systemLarge])
        .contentMarginsDisabled()
    }
}

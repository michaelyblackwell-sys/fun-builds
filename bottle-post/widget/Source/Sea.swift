// What the widget knows about the sea, and when its picture changes.
import Foundation

struct Bottle: Decodable { let state: String; let lands: Double }   // the words of a note are never read here
struct NotesFile: Decodable { let bottles: [String: Bottle] }

struct Look {
    let date: Date
    let scene: String        // which picture of the day, such as "17.5"
    let night: Bool          // pale postmark ink on a dark sky
    let atSea: Int?          // nil when the notes can't be read
    let ashore: [String]     // ids, the first to land first
}

enum Sea {
    static let hours: [Double] = [0, 3, 5, 6, 6.5, 7, 7.5, 8, 9, 10, 11, 12, 13, 14, 15, 16, 16.5, 17, 17.5, 18, 18.5, 19, 19.5, 20, 21, 22, 23]

    /// The notes file, in the real home folder (a widget's own home folder is a private one).
    static func fileURL() -> URL {
        var home = NSHomeDirectory()
        if let user = getpwuid(getuid()), let dir = user.pointee.pw_dir { home = String(cString: dir) }
        return URL(fileURLWithPath: home).appendingPathComponent("Library/Application Support/Bottle Post/notes.json")
    }

    /// nil: there is a file and it can't be read. Empty: nothing thrown yet.
    static func bottles() -> [String: Bottle]? {
        do {
            let data = try Data(contentsOf: fileURL())
            return try JSONDecoder().decode(NotesFile.self, from: data).bottles
        } catch let error as CocoaError where error.code == .fileReadNoSuchFile {
            return [:]
        } catch {
            NSLog("Bottle Post can't read its notes: \(error)")
            return nil
        }
    }

    static func look(at date: Date, _ bottles: [String: Bottle]?, _ calendar: Calendar) -> Look {
        let parts = calendar.dateComponents([.hour, .minute], from: date)
        let hour = Double(parts.hour ?? 12) + Double(parts.minute ?? 0) / 60
        let scene = hours.last(where: { $0 <= hour }) ?? 0
        let name = scene == scene.rounded() ? String(Int(scene)) : String(scene)
        let now = date.timeIntervalSince1970 * 1000
        let sea = (bottles ?? [:]).filter { $0.value.state == "sea" }
        let landed = sea.filter { $0.value.lands <= now }.sorted { ($0.value.lands, $0.key) < ($1.value.lands, $1.key) }
        return Look(date: date, scene: name, night: scene < 5.9 || scene >= 18.8,
                    atSea: bottles == nil ? nil : sea.count - landed.count, ashore: landed.map { $0.key })
    }

    /// Every change in the next 12 hours: a new picture, midnight, a bottle landing. At least 5 minutes apart, as Apple asks.
    static func timeline(from now: Date, _ bottles: [String: Bottle]?, _ calendar: Calendar) -> [Look] {
        let end = now.addingTimeInterval(12 * 3600)
        var dates: [Date] = []
        for ahead in 0...1 {
            guard let day = calendar.date(byAdding: .day, value: ahead, to: calendar.startOfDay(for: now)) else { continue }
            for hour in hours {
                if let date = calendar.date(bySettingHour: Int(hour), minute: hour == hour.rounded() ? 0 : 30, second: 0, of: day) { dates.append(date) }
            }
        }
        for bottle in (bottles ?? [:]).values where bottle.state == "sea" { dates.append(Date(timeIntervalSince1970: bottle.lands / 1000)) }
        var kept = [now]
        for date in dates.sorted() where date > now && date <= end {
            if date.timeIntervalSince(kept[kept.count - 1]) >= 300 { kept.append(date) }
            else if kept.count > 1 { kept[kept.count - 1] = date }          // two changes close together become the later one
            else { kept.append(now.addingTimeInterval(300)) }
        }
        return kept.map { look(at: $0, bottles, calendar) }
    }
}

// When the machine is wound, when it stops, and which picture belongs to each moment between.
import Foundation

struct Times: Codable, Equatable {
    var start: Int                    // minutes after midnight
    var stop: Int                     // the same; earlier than start means the next morning
    static let first = Times(start: 12 * 60, stop: 2 * 60)
    var sensible: Bool { (0..<1440).contains(start) && (0..<1440).contains(stop) && start != stop }
}

struct Look {
    let date: Date
    let stage: Int?                   // 0 is just wound; nil is stopped
    let until: Date                   // when it stops, or when it is wound again
    var picture: String { stage.map { "stage-\($0)" } ?? "rest" }
    var words: String {
        let clock = DateFormatter()
        clock.dateStyle = .none
        clock.timeStyle = .short
        return (stage == nil ? "At rest until " : "Runs until ") + clock.string(from: until)
    }
}

enum Day {
    static let stages = 24            // one picture for each, in pictures/
    static let ahead = 18             // pictures handed over at a time, to keep the widget light

    /// The times you picked, in the real home folder (a widget's own home folder is a private one).
    static func fileURL() -> URL {
        var home = NSHomeDirectory()
        if let user = getpwuid(getuid()), let dir = user.pointee.pw_dir { home = String(cString: dir) }
        return URL(fileURLWithPath: home).appendingPathComponent("Library/Application Support/Wound Down/times.json")
    }

    static func times() -> Times {
        do {
            let times = try JSONDecoder().decode(Times.self, from: Data(contentsOf: fileURL()))
            return times.sensible ? times : .first
        } catch let error as CocoaError where error.code == .fileReadNoSuchFile {
            return .first
        } catch {
            NSLog("Wound Down can't read its times: \(error)")
            return .first
        }
    }

    /// The runs from two days back to three days on. Built from clock times, so a clock change makes one run an hour longer or shorter.
    static func runs(around now: Date, _ times: Times, _ calendar: Calendar) -> [DateInterval] {
        let today = calendar.startOfDay(for: now)
        func moment(_ minutes: Int, _ offset: Int) -> Date? {
            guard let day = calendar.date(byAdding: .day, value: offset, to: today) else { return nil }
            return calendar.date(bySettingHour: minutes / 60, minute: minutes % 60, second: 0, of: day)
        }
        return (-2...3).compactMap { offset in
            guard let from = moment(times.start, offset), let to = moment(times.stop, times.stop > times.start ? offset : offset + 1), to > from else { return nil }
            return DateInterval(start: from, end: to)
        }
    }

    /// How many pictures one run uses: all of them, or fewer in a short run, so they stay 5 minutes apart as Apple asks.
    static func steps(_ run: DateInterval) -> Int { min(stages, max(1, Int(run.duration / 300))) }

    static func look(at date: Date, _ runs: [DateInterval]) -> Look {
        if let run = runs.last(where: { $0.start <= date && date < $0.end }) {
            let count = steps(run)
            let step = min(count - 1, Int((date.timeIntervalSince(run.start) + 1) * Double(count) / run.duration))
            return Look(date: date, stage: step * stages / count, until: run.end)
        }
        return Look(date: date, stage: nil, until: runs.first(where: { $0.start > date })?.start ?? date)
    }

    /// The next pictures, and when to ask for more. After those come only the coming starts and stops,
    /// so if the Mac was asleep at that moment it still wakes to a machine that is rightly wound or stopped.
    static func timeline(from now: Date, _ times: Times, _ calendar: Calendar) -> (looks: [Look], more: Date?) {
        let runs = self.runs(around: now, times, calendar)
        var changes: Set<Date> = []
        for run in runs {
            let count = steps(run)
            for step in 0..<count { changes.insert(run.start.addingTimeInterval(run.duration * Double(step) / Double(count))) }
            changes.insert(run.end)
        }
        let last = runs.last?.start ?? now                                          // nothing is known past the last run's start
        let coming = changes.filter { $0 > now && $0 <= last }.sorted()
        let turns = Set(runs.flatMap { [$0.start, $0.end] })
        let kept = coming.enumerated().filter { $0.offset < ahead || turns.contains($0.element) }.map { $0.element }
        return (([now] + kept).map { look(at: $0, runs) }, coming.count > ahead ? coming[ahead] : nil)
    }
}

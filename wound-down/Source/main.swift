// The app behind the machine: one small window where the two times are set.
import AppKit
import WebKit
import WidgetKit

final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate {
    var window: NSWindow!
    let machine = NSImageView(frame: NSRect(x: 28, y: 190, width: 364, height: 382))
    var moving: WKWebView!                                                         // the same machine, really swinging
    var ready = false
    let words = NSTextField(labelWithString: "")
    let startPicker = NSDatePicker(frame: NSRect(x: 272, y: 138, width: 120, height: 28))
    let stopPicker = NSDatePicker(frame: NSRect(x: 272, y: 98, width: 120, height: 28))
    let summary = NSTextField(wrappingLabelWithString: "")
    var clock: Timer?
    let gold = NSColor(red: 0.95, green: 0.87, blue: 0.66, alpha: 1)

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.mainMenu = menu()
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 420, height: 600), styleMask: [.titled, .closable, .miniaturizable], backing: .buffered, defer: false)
        window.title = "Wound Down"
        window.appearance = NSAppearance(named: .darkAqua)
        window.backgroundColor = NSColor(red: 0.04, green: 0.15, blue: 0.16, alpha: 1)
        window.isReleasedWhenClosed = false
        guard let view = window.contentView else { return }

        machine.imageScaling = .scaleAxesIndependently
        machine.wantsLayer = true
        machine.layer?.cornerRadius = 22
        machine.layer?.masksToBounds = true
        view.addSubview(machine)
        words.frame = NSRect(x: 28, y: 203, width: 364, height: 20)
        words.alignment = .center
        words.font = NSFont.systemFont(ofSize: 13, weight: .medium)
        view.addSubview(words)

        // The swinging machine covers the still one as soon as it has loaded. If it ever can't, the still one is there.
        moving = WKWebView(frame: machine.frame, configuration: WKWebViewConfiguration())
        moving.navigationDelegate = self
        moving.isHidden = true
        view.addSubview(moving)
        if let page = Bundle.main.resourceURL?.appendingPathComponent("page/index.html") {
            moving.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
        }
        window.delegate = self

        let times = Day.times()
        place(startPicker, times.start, "Wound up at", view)
        place(stopPicker, times.stop, "Runs down by", view)
        summary.frame = NSRect(x: 28, y: 24, width: 364, height: 56)
        summary.font = NSFont.systemFont(ofSize: 12)
        summary.textColor = NSColor(white: 1, alpha: 0.65)
        view.addSubview(summary)

        if !FileManager.default.fileExists(atPath: Day.fileURL().path) { save(times) }
        show(times)
        clock = Timer.scheduledTimer(timeInterval: 30, target: self, selector: #selector(tick), userInfo: nil, repeats: true)
        window.initialFirstResponder = startPicker
        window.center()
        window.setFrameAutosaveName("times")
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        redraw()
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
    func applicationWillTerminate(_ notification: Notification) { redraw() }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        ready = true
        tick()
        moving.isHidden = false
    }

    /// Nothing moves while the window is minimized, hidden or fully covered.
    func windowDidChangeOcclusionState(_ notification: Notification) { pause() }

    func pause() { run("machinePause(\(!window.occlusionState.contains(.visible)))") }

    func run(_ script: String) {
        if ready { moving.evaluateJavaScript(script, completionHandler: nil) }
    }

    /// Text as a JavaScript string, safely.
    func quoted(_ text: String) -> String {
        guard let data = try? JSONEncoder().encode([text]), let list = String(data: data, encoding: .utf8) else { return "''" }
        return list + "[0]"
    }

    // a click on the widget: wounddown://times
    func application(_ application: NSApplication, open urls: [URL]) {
        if window != nil { window.makeKeyAndOrderFront(nil) }
    }

    /// The pickers live on one plain winter day, so a clock change can never bend them.
    var plain: Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(secondsFromGMT: 0) ?? .current
        return calendar
    }

    func place(_ picker: NSDatePicker, _ minutes: Int, _ name: String, _ view: NSView) {
        picker.datePickerStyle = .textFieldAndStepper
        picker.datePickerElements = .hourMinute
        picker.calendar = plain
        picker.timeZone = plain.timeZone
        picker.dateValue = Date(timeIntervalSince1970: Double(minutes) * 60)
        picker.target = self
        picker.action = #selector(changed)
        let label = NSTextField(labelWithString: name)
        label.frame = NSRect(x: 28, y: picker.frame.minY + 4, width: 230, height: 20)
        label.font = NSFont.systemFont(ofSize: 14, weight: .medium)
        label.textColor = gold
        picker.setAccessibilityLabel(name)
        view.addSubview(label)
        view.addSubview(picker)
    }

    func minutes(_ picker: NSDatePicker) -> Int {
        let parts = plain.dateComponents([.hour, .minute], from: picker.dateValue)
        return (parts.hour ?? 0) * 60 + (parts.minute ?? 0)
    }

    @objc func changed() {
        let times = Times(start: minutes(startPicker), stop: minutes(stopPicker))
        guard times.sensible else {
            summary.stringValue = "Those two are the same, so nothing has changed yet. Pick two different times."
            return
        }
        guard save(times) else { return }
        show(times)
        NSObject.cancelPreviousPerformRequests(withTarget: self, selector: #selector(redraw), object: nil)
        perform(#selector(redraw), with: nil, afterDelay: 0.8)                      // once you have stopped changing it
    }

    @objc func tick() {
        let times = Times(start: minutes(startPicker), stop: minutes(stopPicker))
        if times.sensible { show(times) }
    }

    @objc func redraw() { WidgetCenter.shared.reloadAllTimelines() }

    @discardableResult func save(_ times: Times) -> Bool {
        do {
            let file = Day.fileURL()
            try FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
            try JSONEncoder().encode(times).write(to: file, options: .atomic)
            return true
        } catch {
            summary.stringValue = "Couldn't save the times: \(error.localizedDescription)"
            return false
        }
    }

    func show(_ times: Times) {
        let now = Date()
        let look = Day.look(at: now, Day.runs(around: now, times, Calendar.current))
        let pictures = Bundle.main.builtInPlugInsURL?.appendingPathComponent("WoundDownWidget.appex/Contents/Resources/pictures")
        machine.image = pictures.flatMap { NSImage(contentsOf: $0.appendingPathComponent("\(look.picture)-L.jpg")) }
        words.stringValue = look.words
        run("machineShow(\(look.stage ?? -1), \(quoted(look.words)))")
        words.textColor = look.stage == nil ? NSColor(red: 0.66, green: 0.72, blue: 0.67, alpha: 1) : gold
        let length = (times.stop - times.start + 1440) % 1440
        summary.stringValue = "It runs for \(spoken(length))\(times.stop < times.start ? ", past midnight" : "") and rests for \(spoken(1440 - length)). Changes save by themselves."
    }

    func spoken(_ minutes: Int) -> String {
        let hours = minutes / 60, rest = minutes % 60
        var parts: [String] = []
        if hours > 0 { parts.append(hours == 1 ? "1 hour" : "\(hours) hours") }
        if rest > 0 { parts.append(rest == 1 ? "1 minute" : "\(rest) minutes") }
        return parts.joined(separator: " ")
    }

    func menu() -> NSMenu {
        let bar = NSMenu()
        func add(_ title: String, _ items: [NSMenuItem]) {
            let holder = NSMenuItem()
            let menu = NSMenu(title: title)
            items.forEach { menu.addItem($0) }
            holder.submenu = menu
            bar.addItem(holder)
        }
        func item(_ title: String, _ action: Selector, _ key: String) -> NSMenuItem { NSMenuItem(title: title, action: action, keyEquivalent: key) }
        add("Wound Down", [item("About Wound Down", #selector(NSApplication.orderFrontStandardAboutPanel(_:)), ""), item("Hide Wound Down", #selector(NSApplication.hide(_:)), "h"), item("Quit Wound Down", #selector(NSApplication.terminate(_:)), "q")])
        add("Window", [item("Close", #selector(NSWindow.performClose(_:)), "w"), item("Minimize", #selector(NSWindow.performMiniaturize(_:)), "m")])
        return bar
    }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.run()

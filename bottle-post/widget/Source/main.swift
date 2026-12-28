// The app behind the stamp: one window where notes are written, thrown, opened and kept.
import AppKit
import ImageIO
import UniformTypeIdentifiers
import WebKit
import WidgetKit

/// Keeps the notes in one file. The copy from before the last change stays beside it.
final class NotesStore {
    let file = Sea.fileURL()

    func load() throws -> String {
        guard FileManager.default.fileExists(atPath: file.path) else { return "" }
        return try String(contentsOf: file, encoding: .utf8)
    }

    func save(_ text: String) throws {
        let data = Data(text.utf8)
        _ = try JSONDecoder().decode(NotesFile.self, from: data)            // never write something the widget couldn't read
        let folder = file.deletingLastPathComponent()
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        if let old = try? Data(contentsOf: file) { try? old.write(to: folder.appendingPathComponent("notes-before.json"), options: .atomic) }
        try data.write(to: file, options: .atomic)
    }

    // Pictures: one JPEG file each, in a folder beside the notes.

    /// Only the plain names the page makes, so nothing else on this Mac can be reached.
    func pictureFile(_ name: String) throws -> URL {
        guard name.range(of: "^p[0-9a-f]{20}$", options: .regularExpression) != nil else { throw CocoaError(.fileReadInvalidFileName) }
        return file.deletingLastPathComponent().appendingPathComponent("pictures").appendingPathComponent(name + ".jpg")
    }

    func savePicture(_ name: String, _ base64: String) throws {
        let target = try pictureFile(name)
        guard let data = Data(base64Encoded: base64), !data.isEmpty else { throw CocoaError(.fileWriteUnknown) }
        try FileManager.default.createDirectory(at: target.deletingLastPathComponent(), withIntermediateDirectories: true)
        try data.write(to: target, options: .atomic)
    }

    func loadPicture(_ name: String) throws -> String {
        try Data(contentsOf: pictureFile(name)).base64EncodedString()
    }

    func removePicture(_ name: String) throws {
        let target = try pictureFile(name)
        if FileManager.default.fileExists(atPath: target.path) { try FileManager.default.removeItem(at: target) }
    }
}

/// Any picture macOS can open, iPhone photos included, turned the right way up and made small enough to hand to the page.
func smallPicture(_ url: URL) throws -> String {
    let options: [CFString: Any] = [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceThumbnailMaxPixelSize: 1600]
    guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
          let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else { throw CocoaError(.fileReadCorruptFile) }
    let data = NSMutableData()
    guard let target = CGImageDestinationCreateWithData(data, UTType.png.identifier as CFString, 1, nil) else { throw CocoaError(.fileWriteUnknown) }
    CGImageDestinationAddImage(target, image, nil)
    guard CGImageDestinationFinalize(target) else { throw CocoaError(.fileWriteUnknown) }
    return "data:image/png;base64," + (data as Data).base64EncodedString()
}

final class AppDelegate: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate {
    let notes = NotesStore()
    var window: NSWindow!
    var web: WKWebView!
    var ready = false
    var waiting: String?

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.mainMenu = menu()
        let setup = WKWebViewConfiguration()
        setup.userContentController.add(self, name: "sea")
        web = WKWebView(frame: NSRect(x: 0, y: 0, width: 1060, height: 780), configuration: setup)
        web.navigationDelegate = self
        window = NSWindow(contentRect: web.frame, styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        window.title = "Bottle Post"
        window.contentView = web
        window.contentMinSize = NSSize(width: 380, height: 520)
        window.isReleasedWhenClosed = false
        window.center()
        window.setFrameAutosaveName("sea")
        if let page = Bundle.main.resourceURL?.appendingPathComponent("page/index.html") {
            web.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
        }
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        WidgetCenter.shared.reloadAllTimelines()
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }

    // a click on the stamp: bottlepost://write or bottlepost://open/<bottle>
    func application(_ application: NSApplication, open urls: [URL]) {
        guard let url = urls.first else { return }
        waiting = url.host == "open" ? url.lastPathComponent : "write"
        if window != nil { window.makeKeyAndOrderFront(nil) }
        show()
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        ready = true
        show()
    }

    func show() {
        guard ready, let bottle = waiting else { return }
        waiting = nil
        run("window.bottleOpen(\(quoted(bottle)))")
    }

    // the page asks for the notes, or hands them over to be saved
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let ask = message.body as? [String: Any], let id = ask["id"] as? Int, let what = ask["op"] as? String else { return }
        let text = ask["text"] as? String ?? ""
        let name = ask["name"] as? String ?? ""
        do {
            var answer = ""
            switch what {
            case "load": answer = try notes.load()
            case "save":
                try notes.save(text)
                WidgetCenter.shared.reloadAllTimelines()
            case "picture-pick": answer = try pickPicture()
            case "picture-save": try notes.savePicture(name, text)
            case "picture-load": answer = try notes.loadPicture(name)
            case "picture-remove": try notes.removePicture(name)
            default: throw CocoaError(.featureUnsupported)
            }
            run("window.seaReply(\(id), true, \(quoted(answer)))")
        } catch {
            NSLog("Bottle Post: \(error)")
            run("window.seaReply(\(id), false, \(quoted(error.localizedDescription)))")
        }
    }

    /// Empty when you change your mind.
    func pickPicture() throws -> String {
        let panel = NSOpenPanel()
        panel.allowedContentTypes = [.image]
        panel.allowsMultipleSelection = false
        panel.canChooseDirectories = false
        panel.message = "Choose a picture for this note."
        panel.prompt = "Add"
        guard panel.runModal() == .OK, let url = panel.url else { return "" }
        return try smallPicture(url)
    }

    func run(_ script: String) { web.evaluateJavaScript(script, completionHandler: nil) }

    /// Text as a JavaScript string, safely.
    func quoted(_ text: String) -> String {
        guard let data = try? JSONEncoder().encode([text]), let list = String(data: data, encoding: .utf8) else { return "''" }
        return list + "[0]"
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
        add("Bottle Post", [item("About Bottle Post", #selector(NSApplication.orderFrontStandardAboutPanel(_:)), ""), item("Hide Bottle Post", #selector(NSApplication.hide(_:)), "h"), item("Quit Bottle Post", #selector(NSApplication.terminate(_:)), "q")])
        add("Edit", [item("Undo", Selector(("undo:")), "z"), item("Redo", Selector(("redo:")), "Z"), .separator(), item("Cut", #selector(NSText.cut(_:)), "x"), item("Copy", #selector(NSText.copy(_:)), "c"), item("Paste", #selector(NSText.paste(_:)), "v"), item("Select All", #selector(NSText.selectAll(_:)), "a")])
        add("Window", [item("Close", #selector(NSWindow.performClose(_:)), "w"), item("Minimize", #selector(NSWindow.performMiniaturize(_:)), "m")])
        return bar
    }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.run()

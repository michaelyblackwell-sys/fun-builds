# Bottle Post

Write yourself a note, throw it in the sea, and it washes up on a day you can't predict. It's drawn as a living postage stamp: its value is how many bottles are at sea, its postmark is today's date, and its sky follows the clock.

There are two versions.

## The Mac widget
`widget/` is a native desktop widget. You need macOS 15 or later, Xcode, and a free Apple Account added in Xcode with an Apple Development certificate (Xcode > Settings > accounts tab > Manage Certificates > + > Apple Development).

1. Open Terminal in the `widget` folder and run `bash build.sh`.
2. If your Mac asks to use a key in your keychain, type your login password and press Always Allow.
3. When it says DONE, right-click the desktop, choose Edit Widgets, and search for Bottle Post.

Your notes stay on your Mac, in Application Support in your Library folder. The landing days are in there too, so don't peek. To remove it, take the stamp off the desktop and put Bottle Post Widget from Applications in the Trash.

## The page
`index.html` is the first version, made to run as an artifact in Claude, where it keeps its notes. Opened as a file it draws the sea but can't keep a note, and it says so.

## How it works
- A bottle's landing day is picked when you throw it. A bottle is ashore once that moment has passed, so nothing has to be running on the day.
- `widget/Source/Sea.swift` reads how many bottles are out, never the words in them. `Widget.swift` is the stamp, `main.swift` the window where you write.

## Made with
Swift, WidgetKit, and plain JavaScript with canvas. Kalam, Karla and Yeseva One, used under the SIL Open Font License (copies in `widget/Source/page/`).

## Not tested
The widget was built and runs on a Mac with macOS 27. The version here, which can send a picture along with a note, hasn't been compiled on a Mac yet. The page hasn't been tried in Safari.

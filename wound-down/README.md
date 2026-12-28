# Wound Down

A Mac desktop widget: a small gold machine that runs down as your day does. Freshly wound, its key swings wide and all its lights are on. Through the day the swing gets smaller, the spring goes slack and the lights go out. When your day is over it hangs still until your start time.

## Build it
You need a Mac with macOS 15 or later, Xcode, and a free Apple Account added in Xcode with an Apple Development certificate (Xcode > Settings > accounts tab > Manage Certificates > + > Apple Development).

1. Open Terminal in this folder and run `bash build.sh`.
2. If your Mac asks to use a key in your keychain, type your login password and press Always Allow.
3. When it says DONE, right-click the desktop, choose Edit Widgets, and search for Wound Down.
4. Click the machine to set your two times. It starts out wound at 12:00 PM and stopped at 2:00 AM.

The script compiles with Xcode's compiler, signs with your own certificate and puts one app in Applications. It never asks for an administrator password.

To remove it, take the widget off the desktop and put Wound Down from Applications in the Trash.

## How it works
- `Source/Day.swift` decides which of 25 pictures belongs to each moment, including past midnight and across clock changes.
- `Source/Widget.swift` is the widget. `Source/main.swift` is the small window with the two times.
- `Source/page/machine.js` draws the machine. The still pictures and the moving one in the window both come from it.

## Made with
Swift, WidgetKit, and plain JavaScript with canvas. No outside libraries, and nothing goes online.

## Not tested
The first version was built and runs on a Mac with macOS 27. The version here, with the machine moving in its window, hasn't been compiled on a Mac yet.

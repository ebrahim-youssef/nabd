# Device check list

One device test round is one full pass of this list on one target. Run it with the signed release
APK (R8 is on in release builds, so a debug build proves nothing about release). Mark each line
pass or fail, and write what you saw for every fail. See [the plan](./play-release-plan.md) for
when each round runs.

Targets: emulator on API 32, emulator on API 36, then the owner's phone.

## Before you start

- [ ] Note the target, the Android version, the APK version and versionCode.
- [ ] Clean install (uninstall any older nabd first), except for the Update section.
- [ ] Phone language Arabic, location on, time set automatically.

## 1. First launch and onboarding

- [ ] The app opens with no crash and no blank screen.
- [ ] Onboarding runs to the end and asks for location and notifications at the right step.
- [ ] Prayer times on Home match a trusted source for the current city.
- [ ] Arabic text is not clipped anywhere (check the last letter of labels and buttons).

## 2. Screens

- [ ] Every tab opens: Home, Today, Adhkar, More.
- [ ] Every screen under More opens and shows real content.
- [ ] The layout is right to left everywhere; no screen is mirrored wrongly.
- [ ] Cards on the «لم يُسجَّل» and «أعمال اليوم» sheets have space between them.

## 3. Recording the wird

- [ ] Ticking an item shows a toast; the toast disappears on its own after a few seconds.
- [ ] Undo in the toast reverses the tick.
- [ ] Ticking from a sheet, then closing the sheet quickly: the item is saved (or a failure shows
      on Home).
- [ ] Progress on Home and Today agrees after ticks.

## 4. Adhkar

- [ ] Morning and evening adhkar keep their place after leaving and coming back.
- [ ] Daily adhkar keep their count (count part of one, leave, come back: same count).
- [ ] A finished daily dhikr shows as done, and the next one is highlighted.
- [ ] After-prayer and sleep adhkar start from zero each time.
- [ ] After the wird day changes (after Fajr), daily counts start from zero.

## 5. Prayer alarms and adhan

- [ ] Alarms are scheduled for the coming prayers (emulator: `adb shell dumpsys alarm`).
- [ ] The adhan fires on time with sound and the «صلّيت» action.
- [ ] Pressing «صلّيت» ticks that prayer in the wird.
- [ ] The adhan follows the in-app setting when the ringer is on silent and on vibrate.
- [ ] Do Not Disturb on: the behavior matches the setting and nothing crashes.

## 6. Notifications

- [ ] The status bar icon is the nabd logo in white, not a square, in light and dark themes.
- [ ] The countdown notification (when turned on) is silent, ongoing and its time ticks.
- [ ] Collapsed and expanded layouts show the right date, time and remaining time.
- [ ] The expanded countdown label changes colour at the adhan, 30 minutes after it and 30 minutes
      before the next one, and stays readable after switching between light and dark.
- [ ] The city name appears beside the Hijri date with internet on; without a geocoder the date
      stands alone.
- [ ] Notifications permission denied: the app explains and offers settings; no crash.

## 7. Widgets

- [ ] The small widget shows the right current and next prayer.
- [ ] The large widget shows the right content.
- [ ] Both widgets update after a prayer time passes.

## 8. Device states

- [ ] Location denied, then granted later: prayer times recover.
- [ ] Location off at the system level: the app explains; no crash.
- [ ] Airplane mode: every screen works (the app is offline).
- [ ] Time zone change: prayer times and alarms move to the new zone.
- [ ] Battery saver on: alarms still fire.

## 9. Persistence

- [ ] Force stop (`am kill` or swipe away), reopen: all data is there.
- [ ] Reboot: the same alarms are scheduled again, the countdown notification comes back, data is
      there.

## 10. Themes

- [ ] فاتح, ليلي and حسب الجهاز all apply everywhere, including notifications and widgets.
- [ ] حسب الصلاة: the app is light from sunrise, warmer from asr, dusk from maghrib, dark from isha
      and lightens again from fajr. It changes by itself while the app is open. Notifications and
      widgets keep following the phone's theme.
- [ ] حسب الصلاة without a location follows the phone's theme, and Settings says so.

## 11. Update (owner phone round only)

- [ ] Install the previous release APK, record some data, then install this build over
      it: data is kept, alarms are rescheduled, no crash.

## Result

- Round passes when every line passes. Anything that fails on the owner's phone goes on the gap
  list in #313.

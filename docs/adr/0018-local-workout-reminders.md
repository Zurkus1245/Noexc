# 0018 Workout reminders: local notifications on the phone, one hour before

Status: accepted (founder approval, 2026-12-08). Implemented 2026-12-08: `features/reminders`, `shared/reminders`,
`reminderEnabled` preference; not yet run on a device. Adds the dependency `expo-notifications`. Covers
FR-NOTIF-102/104/105 for the client reminder only; server push (CLAUDE.md §3 "Push: FCM/APNs behind `PushProvider`")
stays a target for later, with the worker.
Legal readings are ours; a lawyer must confirm them before release (backlog D2).

## Context
- Stage 1 (2026-12-08) lets the client pick any training time (HH:MM, 5-minute steps). It is stored as `User.trainingTime`
  and read in `User.timezone`. It is health data (ADR 0014), so the coach sees it only with `coach_access` + `health_data`.
- The client wants a reminder one hour before a planned workout.
- Server push needs FCM or APNs. Both are foreign. A push token linked to an account is personal data, and so is the
  push itself if its timing reveals the schedule. Sending it through a foreign service raises the cross-border question
  of ADR 0008. It also needs the worker (`apps/worker`, pg-boss), which is not built.
- A local notification is scheduled by the app on the phone itself. No token, no server, no foreign service: nothing
  leaves the device.

## Decision
1. **Local notifications through `expo-notifications`**: only its local scheduling API. No push token is requested
   or sent. Size and maintenance: Expo's own module, MIT licence, works in Expo Go and in EAS builds.
   Alternative `notifee`: more features, but a separate native module, and no other need for it.
2. **When**: 60 minutes before `trainingTime` on each date that has a calendar entry (coach plan or own plan), one per
   date. The instant comes from `zonedInstant` in `packages/domain` (client zone; a time after midnight such as 00:30
   gives 23:30 on the day before; days with a clock change are handled there).
3. **No reminder** when that date's workout has already started or ended, when the date is missed, or when the
   reminder instant is in the past.
4. **Rolling window of 14 days**. iOS keeps at most 64 pending local notifications. The app cancels its own reminders
   and schedules them again from the calendar it already loads: on start, on return to the foreground, after a change
   to the calendar, the time or the switch, and after a workout starts.
5. **Switch**: `reminderEnabled` is a user preference boolean, next to `showStreak` (contract + API + migration).
   Default off. `trainingTime` null still means "survey not finished", so it is not used as the switch.
6. **Permission** is asked only when the client turns the switch on, never at app start. When it is refused, the
   switch stays off and the screen says how to allow it in the phone settings.
7. **Lock screen text is generic**: title "Тренировка через час", no plan name, exercises, weight or health data
   (CLAUDE.md §9). Tapping it opens Today.
8. **Sign-out and account deletion cancel** every scheduled reminder. A coach link change needs nothing extra: the
   next reschedule reads the new calendar.
9. **Coach**: no reminders for coaches in this stage.

## Consequences
- Works without network once scheduled; no personal data leaves the phone, no new vendor.
- A change made by the coach reaches the phone only at the next app open (no push). Accepted for the MVP; server push
  later fixes it.
- If the client never opens the app for 14 days, reminders stop. Accepted.
- Web preview (ADR 0012): no reminders; the switch is hidden there.
- Tests: pure scheduling logic (dates, skip rules, window) in jest; the `expo-notifications` calls behind a small
  adapter that tests mock.

## Open questions (for the lawyer, D2)
- Does the existing `health_data` consent cover the coach seeing the training time, or does it need its own wording?
- Store review: the RuStore and App Store wording for the permission text.

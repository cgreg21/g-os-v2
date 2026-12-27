"""The bridge to iCloud, against a false account but the true classes of pyicloud: no network, no Apple account.

    <folder>/venv/bin/python -B -m unittest discover -s tests/icloud
"""

import io
import json
import os
import sys
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "icloud"))
import icloud  # noqa: E402

from pyicloud import exceptions  # noqa: E402
from pyicloud.services.reminders.exceptions import RemindersApiError, RemindersZoneNotFoundError  # noqa: E402
from pyicloud.services.reminders.models import (  # noqa: E402
    ListRemindersResult, RecurrenceDayOfWeek, RecurrenceFrequency, RecurrenceRule, Reminder, RemindersList,
)
from pyicloud.services.reminders.service import RemindersService  # noqa: E402

LIST = RemindersList(id="List/1", title="G-os ")
AT = int(datetime(2026, 12, 31, 15, 30).timestamp()) * 1000


class Account:
    """A false account. `service` refuses the calls that the true one would."""

    def __init__(self, *reminders, lists=(LIST,), rules=()):
        self.kept = {reminder.id: reminder for reminder in reminders}
        self.rules = list(rules)
        self.service = mock.create_autospec(RemindersService, instance=True)
        self.service.lists.side_effect = lambda: iter(lists)
        self.service.list_reminders.side_effect = self.listed
        self.service.get.side_effect = self.get
        self.service.create.side_effect = self.create
        self.service.update.side_effect = lambda reminder: self.kept.update({reminder.id: reminder})
        self.service.delete.side_effect = lambda reminder: self.kept.pop(reminder.id)

    def listed(self, found, **_options):
        open_ones = [one for one in self.kept.values() if one.list_id == found.id and not one.completed]
        return ListRemindersResult(reminders=open_ones, alarms={}, triggers={}, attachments={}, hashtags={},
                                   recurrence_rules={rule.id: rule for rule in self.rules})

    def get(self, reminder_id):
        if reminder_id not in self.kept:
            raise LookupError(reminder_id)
        return self.kept[reminder_id].model_copy()

    def create(self, found, title, *, due_date, alarm):
        made = Reminder(id=f"Reminder/{len(self.kept) + 1}", list_id=found.id, title=title, due_date=due_date, time_zone=str(due_date.tzinfo))
        self.kept[made.id] = made
        return made

    def exchange(self, known=(), changes=None):
        asked = json.dumps(list(known)) + "\n" + (json.dumps(changes) + "\n" if changes else "")
        with mock.patch("sys.stdin", io.StringIO(asked)), mock.patch("sys.stdout", io.StringIO()) as said, mock.patch("sys.stderr", io.StringIO()):
            icloud.exchange(lambda: self.service)
        return [json.loads(line) for line in said.getvalue().splitlines()]


def reminder(name="Reminder/1", **fields):
    due = datetime.fromtimestamp(AT / 1000, timezone.utc)
    return Reminder(**{"id": name, "list_id": LIST.id, "title": "Garage", "due_date": due, "time_zone": "Europe/Paris", **fields})


class Bridge(unittest.TestCase):
    def test_reads_the_list_only(self):
        account = Account(reminder(), reminder("Reminder/2", list_id="List/2"), lists=(RemindersList(id="List/2", title="Courses"), LIST))
        [snapshot, results] = account.exchange()
        self.assertEqual(snapshot, {"list": "List/1", "gone": [], "reminders": [{"id": "Reminder/1", "text": "Garage", "at": AT, "rule": None}]})
        self.assertEqual(results, {"results": []})
        account.service.update.assert_not_called()

    def test_says_when_the_list_is_missing(self):
        self.assertEqual(Account(lists=()).exchange(), [{"error": "list"}])
        shared = RemindersList(id="List/3", title="g-os", scope="shared")
        self.assertEqual(Account(lists=(shared,)).exchange(), [{"error": "list"}])

    def test_checks_what_is_missing(self):
        account = Account(reminder(), reminder("Reminder/2", completed=True), reminder("Reminder/3", list_id="List/2"))
        [snapshot, _results] = account.exchange(["Reminder/1", "Reminder/2", "Reminder/3", "Reminder/4"])
        self.assertEqual(snapshot["gone"], ["Reminder/2", "Reminder/3", "Reminder/4"])
        # Still open, but left out of the answer: neither here nor gone.
        account.service.list_reminders.side_effect = lambda found, **_options: Account().listed(found)
        self.assertEqual(account.exchange(["Reminder/1"])[0]["gone"], [])

    def test_an_unsure_answer_stops_everything(self):
        account = Account()
        for error, said in [
            (RemindersApiError("Lookup reminder failed", payload=[{"serverErrorCode": "NOT_FOUND"}]), None),
            (RemindersApiError("Lookup reminder failed", payload=[{"serverErrorCode": "THROTTLED"}]), "failed"),
            (RemindersZoneNotFoundError("ZONE_NOT_FOUND"), "failed"),
            (exceptions.PyiCloudConnectionException("no answer"), "network"),
            (exceptions.PyiCloudFailedLoginException("No password set"), "login"),
        ]:
            account.service.get.side_effect = error
            answer = account.exchange(["Reminder/1"])
            self.assertEqual(answer[0].get("error"), said)
            self.assertEqual(answer[0].get("gone"), None if said else ["Reminder/1"])

    def test_creates_with_an_alarm_and_a_rule(self):
        account = Account()
        rule = {"frequency": 1, "interval": 2, "days": [0, 2], "dates": []}
        [_snapshot, results] = account.exchange(changes=[{"do": "create", "id": 1, "text": "Poubelles", "at": AT + 420, "rule": rule}])
        self.assertEqual(results, {"results": [{"id": "Reminder/1"}]})
        self.assertIs(account.service.create.call_args.kwargs["alarm"], True)
        self.assertEqual(icloud.moment(account.kept["Reminder/1"]), AT)
        asked = account.service.create_recurrence_rule.call_args.kwargs
        self.assertEqual((asked["frequency"], asked["interval"]), (RecurrenceFrequency.WEEKLY, 2))
        self.assertEqual([day.day_of_the_week for day in asked["days_of_the_week"]], [1, 3])

    def test_a_reminder_half_made_is_taken_back(self):
        account = Account()
        account.service.create_recurrence_rule.side_effect = RemindersApiError("no")
        rule = {"frequency": 0, "interval": 1, "days": [], "dates": []}
        [_snapshot, results] = account.exchange(changes=[{"do": "create", "id": 1, "text": "Pilule", "at": AT, "rule": rule}])
        self.assertEqual((results, account.kept), ({"results": [{"error": "failed"}]}, {}))

    def test_completes_and_moves_but_never_deletes(self):
        account = Account(reminder(), reminder("Reminder/2"), reminder("Reminder/3"))
        [_snapshot, results] = account.exchange(changes=[
            {"do": "complete", "id": "Reminder/1"}, {"do": "complete", "id": "Reminder/9"}, {"do": "move", "id": "Reminder/2", "at": AT + 86_400_000}])
        self.assertEqual(results, {"results": [{}, {"error": "failed"}, {}]})
        self.assertTrue(account.kept["Reminder/1"].completed)
        self.assertEqual(icloud.moment(account.kept["Reminder/2"]), AT + 86_400_000)
        self.assertEqual(icloud.moment(account.kept["Reminder/3"]), AT)
        account.service.delete.assert_not_called()

    def test_whole_days_and_floating_times_are_clock_times(self):
        day = reminder(all_day=True, time_zone=None, due_date=datetime(2026, 12, 31, tzinfo=timezone.utc))
        self.assertEqual(icloud.moment(day), int(datetime(2026, 12, 31, 9).timestamp()) * 1000)
        self.assertEqual(icloud.due_at(icloud.moment(day), day), day.due_date)
        floating = reminder(time_zone=None, due_date=datetime(2026, 12, 31, 15, 30, tzinfo=timezone.utc))
        self.assertEqual(icloud.moment(floating), AT)
        self.assertEqual(icloud.due_at(AT, floating), floating.due_date)
        self.assertIsNone(icloud.moment(reminder(due_date=None)))

    def test_says_how_a_reminder_comes_back(self):
        def rule(**fields):
            return RecurrenceRule(id="R", reminder_id="Reminder/1", **fields)

        def said(*rules):
            return Account(reminder(), rules=rules).exchange()[0]["reminders"][0]["rule"]

        weekly = rule(frequency=RecurrenceFrequency.WEEKLY, days_of_the_week=[RecurrenceDayOfWeek(day_of_the_week=2)])
        self.assertEqual(said(weekly), {"frequency": 1, "interval": 1, "days": [1], "dates": [], "other": False})
        self.assertFalse(said(rule(frequency=RecurrenceFrequency.YEARLY, months_of_the_year=[12]))["other"])
        for unknown in [rule(occurrence_count=3), rule(frequency=RecurrenceFrequency.YEARLY, months_of_the_year=[5]), rule(set_positions=[-1]),
                        rule(frequency=RecurrenceFrequency.MONTHLY, days_of_the_week=[RecurrenceDayOfWeek(day_of_the_week=2, week_number=1)])]:
            self.assertTrue(said(unknown)["other"])


class Connection(unittest.TestCase):
    """Signing in, with a false Apple."""

    def connect(self, folder, api, typed=("moi@example.org", "123 456")):
        answers = iter(typed)
        with mock.patch("pyicloud.PyiCloudService", return_value=api) as signed, mock.patch("getpass.getpass", return_value="secret"), \
                mock.patch("builtins.input", lambda _text: next(answers)), mock.patch("sys.stdout", io.StringIO()) as said:
            icloud.connect(folder)
        return signed, said.getvalue()

    def test_keeps_the_account_but_not_the_password(self):
        api = mock.Mock(requires_2fa=True, security_key_names=None, is_trusted_session=False, reminders=Account().service)
        with tempfile.TemporaryDirectory() as folder:
            signed, said = self.connect(folder, api)
            api.validate_2fa_code.assert_called_once_with("123456")
            api.trust_session.assert_called_once_with()
            self.assertIn("est trouvée", said)
            self.assertEqual(sorted(os.listdir(folder)), ["account", "lock"])
            self.assertEqual(Path(folder, "account").read_text(), "moi@example.org")
            self.assertEqual(os.stat(Path(folder, "account")).st_mode & 0o777, 0o600)
            # Later exchanges sign in without it, and without looking for a saved one.
            with mock.patch("pyicloud.PyiCloudService", return_value=mock.Mock(is_trusted_session=True)) as later:
                icloud.sign_in(folder)
            self.assertEqual(later.call_args.args, ("moi@example.org",))
            import keyring
            self.assertIsNone(keyring.get_password("pyicloud://icloud-password", "moi@example.org"))

    def test_a_refused_connection_leaves_no_account(self):
        with tempfile.TemporaryDirectory() as folder:
            api = mock.Mock(requires_2fa=False, requires_2sa=False, is_trusted_session=False)
            api.trust_session.return_value = False
            with self.assertRaises(SystemExit) as refused:
                self.connect(folder, api)
            self.assertIn("Apple a refusé", str(refused.exception))
            self.assertFalse(os.path.exists(Path(folder, "account")))
            with self.assertRaises(icloud.Refusal):
                icloud.sign_in(folder)


if __name__ == "__main__":
    unittest.main()

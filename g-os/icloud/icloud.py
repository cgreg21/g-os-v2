"""The bridge between g-os and the reminders of iCloud, which only pyicloud can reach from Linux.

    icloud.py connect <folder>   asks for the Apple account, in a terminal
    icloud.py sync <folder>      one exchange with g-os, one JSON message a line

An exchange: g-os says which reminders it knows, this program answers with those of the list, g-os sends what to change
there, and this program answers with what became of each change. Deciding is the work of g-os (src/reminders/models);
nothing is ever deleted here but a reminder this program has just failed to create whole.

The password is never kept: only the session Apple trusts is, in <folder>, readable by its owner alone.
"""

import fcntl
import getpass
import json
import os
import sys
from datetime import datetime, timezone

LIST = "g-os"
# When a reminder of a whole day is shown.
MORNING = 9

# pyicloud looks for a saved password by itself: there is none, and the password store must not be opened for it.
os.environ["PYTHON_KEYRING_BACKEND"] = "keyring.backends.null.Keyring"


class Refusal(Exception):
    """What g-os or the user can act on, as one word."""


def is_list(found):
    return found.title.strip().casefold() == LIST and found.scope == "private" and not (found.deleted or found.is_group)


def find_list(service):
    return next((found for found in list(service.lists()) if is_list(found)), None)


# Moments: g-os counts in milliseconds. A reminder of a whole day, or without a time zone, is the same clock time everywhere.

def moment(reminder):
    due = reminder.due_date
    if due is None:
        return None
    if due.tzinfo is None:
        due = due.replace(tzinfo=timezone.utc)
    if reminder.all_day or not reminder.time_zone:
        due = due.astimezone(timezone.utc).replace(tzinfo=None)
        if reminder.all_day:
            due = due.replace(hour=MORNING, minute=0, second=0, microsecond=0)
    return int(due.timestamp()) * 1000


def due_at(at, reminder):
    seconds = at // 1000
    if reminder.all_day or not reminder.time_zone:
        due = datetime.fromtimestamp(seconds).replace(tzinfo=timezone.utc)
        return due.replace(hour=0, minute=0, second=0) if reminder.all_day else due
    return datetime.fromtimestamp(seconds, timezone.utc)


# How a reminder comes back. Apple counts the days of a week from 1, g-os from 0, both from Sunday.

def rule_of(rules, reminder):
    if not rules:
        return None
    rule = rules[0]
    months = rule.months_of_the_year
    if months and int(rule.frequency) == 3 and reminder.due_date and months == [datetime.fromtimestamp(moment(reminder) / 1000).month]:
        months = []
    other = (len(rules) > 1 or rule.frequency_invalid or rule.occurrence_count or months or rule.weeks_of_the_year
             or rule.days_of_the_year or rule.set_positions or any(day.week_number for day in rule.days_of_the_week))
    return {
        "frequency": int(rule.frequency),
        "interval": rule.interval,
        "days": [day.day_of_the_week - 1 for day in rule.days_of_the_week],
        "dates": list(rule.days_of_the_month),
        "other": bool(other),
    }


def described(reminder, rules):
    return {
        "id": reminder.id,
        "text": reminder.title,
        "at": moment(reminder),
        "rule": rule_of([rule for rule in rules if rule.reminder_id == reminder.id], reminder),
    }


def is_gone(service, reminder_id, found):
    """Whether a reminder missing from the list is really done, deleted or elsewhere: an answer cut short is not enough."""
    from pyicloud.services.reminders.exceptions import RemindersApiError, RemindersZoneNotFoundError

    try:
        reminder = service.get(reminder_id)
    except LookupError:
        return True
    except RemindersZoneNotFoundError:
        raise
    except RemindersApiError as error:
        if "NOT_FOUND" in f"{error} {error.payload}":
            return True
        raise
    return reminder.completed or reminder.deleted or reminder.list_id != found.id


def snapshot(service, found, known):
    result = service.list_reminders(found, download_assets=False)
    rules = list(result.recurrence_rules.values())
    reminders = [described(reminder, rules) for reminder in result.reminders if not (reminder.completed or reminder.deleted)]
    present = {reminder["id"] for reminder in reminders}
    gone = [reminder_id for reminder_id in known if reminder_id not in present and is_gone(service, reminder_id, found)]
    return {"list": found.id, "reminders": reminders, "gone": gone}


def create(service, found, change):
    from tzlocal import get_localzone

    from pyicloud.services.reminders.models import RecurrenceDayOfWeek, RecurrenceFrequency

    # Without an alarm, the devices of Apple show the date but stay silent.
    due = datetime.fromtimestamp(change["at"] // 1000, get_localzone())
    reminder = service.create(found, change["text"], due_date=due, alarm=True)
    rule = change.get("rule")
    if rule:
        try:
            service.create_recurrence_rule(
                reminder,
                frequency=RecurrenceFrequency(rule["frequency"]),
                interval=rule["interval"],
                days_of_the_week=[RecurrenceDayOfWeek(day_of_the_week=day + 1) for day in rule["days"]],
                days_of_the_month=rule["dates"],
            )
        except Exception:
            # Half made, it would come back only once: g-os makes it again next time.
            service.delete(service.get(reminder.id))
            raise
    return reminder.id


def move(service, change):
    reminder = service.get(change["id"])
    if not (reminder.completed or reminder.deleted):
        reminder.due_date = due_at(change["at"], reminder)
        service.update(reminder)


def complete(service, change):
    reminder = service.get(change["id"])
    if not (reminder.completed or reminder.deleted):
        reminder.completed = True
        service.update(reminder)


def apply(service, found, change):
    if change["do"] == "create":
        return {"id": create(service, found, change)}
    {"move": move, "complete": complete}[change["do"]](service, change)
    return {}


def refusal_of(error):
    """The word g-os knows for a failure."""
    import requests

    from pyicloud import exceptions
    from pyicloud.services.reminders.exceptions import RemindersAuthError

    if isinstance(error, Refusal):
        return str(error)
    if isinstance(error, (exceptions.PyiCloudConnectionException, requests.ConnectionError, requests.Timeout)):
        return "network"
    if isinstance(error, exceptions.PyiCloudPCSTimeoutException):
        return "access"
    if isinstance(error, (exceptions.PyiCloudFailedLoginException, exceptions.PyiCloudAuthRequiredException, RemindersAuthError,
                          exceptions.PyiCloud2FARequiredException, exceptions.PyiCloudAcceptTermsException)):
        return "login"
    return "failed"


def session_folder(folder):
    return os.path.join(folder, "session")


def account_file(folder):
    return os.path.join(folder, "account")


def read_account(folder):
    try:
        with open(account_file(folder), encoding="utf-8") as file:
            return file.read().strip()
    except FileNotFoundError:
        return ""


def lock(folder):
    """One program at a time writes the session."""
    file = open(os.path.join(folder, "lock"), "w", encoding="utf-8")
    fcntl.flock(file, fcntl.LOCK_EX)
    return file


def sign_in(folder):
    from pyicloud import PyiCloudService

    account = read_account(folder)
    if not account:
        raise Refusal("login")
    api = PyiCloudService(account, cookie_directory=session_folder(folder), with_family=False)
    if not api.is_trusted_session:
        raise Refusal("login")
    return api


def say(message):
    print(json.dumps(message), flush=True)


def changes_asked():
    line = sys.stdin.readline()
    return json.loads(line) if line.strip() else []


def exchange(service_of):
    """One exchange with g-os; `service_of` signs in and gives the reminders."""
    try:
        known = changes_asked()
        service = service_of()
        found = find_list(service)
        if found is None:
            raise Refusal("list")
        say(snapshot(service, found, known))
    except Exception as error:
        # The kind of the error only: its text can hold the account, or the reminders.
        print(type(error).__name__, file=sys.stderr)
        say({"error": refusal_of(error)})
        return
    results = []
    for change in changes_asked():
        try:
            results.append(apply(service, found, change))
        except Exception as error:
            print(type(error).__name__, file=sys.stderr)
            results.append({"error": refusal_of(error)})
    say({"results": results})


def second_factor(api):
    if api.security_key_names:
        raise SystemExit("Ce compte demande une clé de sécurité, que cette connexion ne sait pas utiliser.")
    api.request_2fa_code()
    for _attempt in range(3):
        code = input("Code de validation affiché sur votre appareil Apple (ou reçu par SMS) : ").strip().replace(" ", "")
        if api.validate_2fa_code(code):
            return
        print("Ce code n’est pas accepté.")
    raise SystemExit("Connexion abandonnée.")


def ask_account(folder):
    former = read_account(folder)
    typed = input("Identifiant Apple (Entrée : le même que la dernière fois) : " if former else "Identifiant Apple : ").strip()
    if not (typed or former):
        raise SystemExit("Connexion abandonnée.")
    return typed or former


def connect(folder):
    from pyicloud import PyiCloudService

    os.umask(0o077)
    account = ask_account(folder)
    password = getpass.getpass("Mot de passe (il ne s’affiche pas, et g-os ne le garde pas) : ")
    if not password:
        raise SystemExit("Connexion abandonnée.")
    held = lock(folder)
    try:
        api = PyiCloudService(account, password, cookie_directory=session_folder(folder), with_family=False)
        if api.requires_2fa or api.requires_2sa:
            second_factor(api)
        if not api.is_trusted_session and not api.trust_session():
            raise Refusal("login")
        found = find_list(api.reminders)
    except Exception as error:
        raise SystemExit({
            "network": "iCloud ne répond pas. Vérifiez la connexion à Internet, puis recommencez.",
            "login": "Apple a refusé la connexion : identifiant, mot de passe, ou conditions à accepter sur icloud.com.",
            "access": "Autorisez l’accès aux données iCloud sur le Web (iPhone : Réglages, votre nom, iCloud), puis recommencez.",
        }.get(refusal_of(error), f"La connexion a échoué ({type(error).__name__}).")) from None
    finally:
        held.close()
    # Written last, whole: g-os starts to synchronise when this file changes.
    draft = f"{account_file(folder)}.new"
    with open(draft, "w", encoding="utf-8") as file:
        file.write(account)
    os.replace(draft, account_file(folder))
    print("\nConnecté.")
    if found is None:
        print(f"Il reste à créer une liste nommée « {LIST} » dans l’app Rappels de l’iPhone : g-os la trouvera tout seul.")
    else:
        print(f"La liste « {found.title} » est trouvée : seule celle-ci sera synchronisée.")


def main():
    action, folder = sys.argv[1:]
    if action == "connect":
        connect(folder)
        return
    with lock(folder):
        exchange(lambda: sign_in(folder).reminders)


if __name__ == "__main__":
    try:
        main()
    except (KeyboardInterrupt, EOFError):
        raise SystemExit("\nConnexion abandonnée.") from None

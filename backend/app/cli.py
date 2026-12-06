"""Login server commands (UC-01, UC-17 in docs/accounts-and-login/01-use-case-specification.md).

Usage (from the project root):
    docker compose exec api python -m cli create-admin
    docker compose exec api python -m cli reset-link --email ana@example.com
    docker compose exec api python -m cli unlock --email ana@example.com
    docker compose exec api python -m cli link-owner --owner-id 3 --email ana@example.com
    docker compose exec api python -m cli cleanup

Passwords only through a prompt without echo (never as an argument). Everything is written
to the security log with actor "cli". None of this is exposed over HTTP.
"""
import argparse
import getpass
import sys

from fastapi import HTTPException

import models  # noqa: F401  registers every model
from database.connection import SessionLocal
from services import auth_service as auth
from services import user_service


def _fail(message: str) -> None:
    print(f"Error: {message}", file=sys.stderr)
    sys.exit(1)


def _ask(prompt: str) -> str:
    try:
        return input(prompt).strip()
    except EOFError:
        _fail("No input. Run this command in an interactive terminal (docker compose exec -it ...).")


def _ask_password(name: str, email: str) -> str:
    while True:
        try:
            password = getpass.getpass("Password: ")
            confirm = getpass.getpass("Confirm password: ")
        except EOFError:
            _fail("No input. Run this command in an interactive terminal (docker compose exec -it ...).")
        if password != confirm:
            print(auth.MSG_PASSWORDS_DONT_MATCH)
            continue
        from services import security

        problems = security.password_problems(password, email=email, name=name)
        if problems:
            print(problems[0])
            continue
        return password


def cmd_create_admin(args) -> None:
    db = SessionLocal()
    try:
        email = args.email or _ask("Email: ")
        owner_id = None
        name = args.name
        free_owners = user_service.owners_without_account(db)
        if args.owner_id is not None:
            owner_id = args.owner_id
        elif free_owners and not name:
            print("Owners without an account:")
            for owner in free_owners:
                print(f"  {owner.id}: {owner.name}")
            choice = _ask("Link to an existing owner? [number / Enter = create new]: ")
            if choice:
                if not choice.isdigit() or int(choice) not in {o.id for o in free_owners}:
                    _fail("Choose one of the numbers above.")
                owner_id = int(choice)
        if owner_id is None and not name:
            name = _ask("Name: ")
        display_name = name
        if owner_id is not None:
            display_name = next((o.name for o in free_owners if o.id == owner_id), None)
        password = _ask_password(display_name or "", email)
        user = user_service.create_admin(db, email=email, password=password, name=name, owner_id=owner_id)
        print(f"Admin created: {user.email}. Sign in on the web with this email.")
    except HTTPException as e:
        _fail(e.detail)
    finally:
        db.close()


def cmd_reset_link(args) -> None:
    db = SessionLocal()
    try:
        user = auth.find_user_by_email(db, args.email)
        if user is None:
            _fail(user_service.MSG_USER_NOT_FOUND)
        link = user_service.new_reset_link(db, user, actor=None, meta=auth.CLI)
        print("Reset link (valid for 1 hour, works once):")
        print(link)
    except HTTPException as e:
        _fail(e.detail)
    finally:
        db.close()


def cmd_unlock(args) -> None:
    db = SessionLocal()
    try:
        user = auth.find_user_by_email(db, args.email)
        user_service.unlock(db, user, args.email, actor=None, meta=auth.CLI)
        print(f"Failed sign-in attempts cleared for {args.email.strip().lower()}.")
    finally:
        db.close()


def cmd_link_owner(args) -> None:
    db = SessionLocal()
    try:
        user = user_service.link_owner(db, args.owner_id, args.email)
        print(f"Owner {args.owner_id} is now linked to {user.email}.")
    except HTTPException as e:
        _fail(e.detail)
    finally:
        db.close()


def cmd_cleanup(args) -> None:
    db = SessionLocal()
    try:
        counts = auth.cleanup(db, force=True)
        print("Removed: " + ", ".join(f"{v} {k}" for k, v in counts.items()))
    finally:
        db.close()


def main(argv=None) -> None:
    parser = argparse.ArgumentParser(prog="python -m cli", description="Bank of Ideas server commands")
    sub = parser.add_subparsers(dest="command", required=True)

    p = sub.add_parser("create-admin", help="Create an admin account (asks for the password)")
    p.add_argument("--email")
    p.add_argument("--name", help="Name of a new owner for this account")
    p.add_argument("--owner-id", type=int, help="Link to an existing owner without an account")
    p.set_defaults(func=cmd_create_admin)

    p = sub.add_parser("reset-link", help="Print a one-time password reset link (1 hour)")
    p.add_argument("--email", required=True)
    p.set_defaults(func=cmd_reset_link)

    p = sub.add_parser("unlock", help="Clear failed sign-in attempts for an email")
    p.add_argument("--email", required=True)
    p.set_defaults(func=cmd_unlock)

    p = sub.add_parser("link-owner", help="Link an owner without an account to an account")
    p.add_argument("--owner-id", type=int, required=True)
    p.add_argument("--email", required=True)
    p.set_defaults(func=cmd_link_owner)

    p = sub.add_parser("cleanup", help="Delete expired sessions, tokens, attempts and old log entries")
    p.set_defaults(func=cmd_cleanup)

    args = parser.parse_args(argv)
    args.func(args)


if __name__ == "__main__":
    main()

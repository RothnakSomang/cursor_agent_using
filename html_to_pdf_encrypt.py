#!/usr/bin/env python3
import argparse
import subprocess
import sys
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright


def convert_html_to_pdf(input_html: Path, output_pdf: Path, base_url: str | None = None) -> None:

    output_pdf.parent.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        context_kwargs: dict[str, object] = {}
        if base_url:
            context_kwargs["base_url"] = base_url
        context = browser.new_context(**context_kwargs)
        page = context.new_page()

        target: str
        if input_html.exists():
            target = input_html.resolve().as_uri()
        else:
            candidate = str(input_html)
            scheme = urlparse(candidate).scheme
            if scheme in {"http", "https", "file"}:
                target = candidate
            else:
                raise FileNotFoundError(f"Input not found and not a URL: {candidate}")

        page.goto(target, wait_until="networkidle")
        page.pdf(path=str(output_pdf), print_background=True, format="A4")
        browser.close()


def encrypt_pdf(input_pdf: Path, output_pdf: Path, user_password: str, owner_password: str | None = None) -> None:

    if owner_password is None:
        owner_password = user_password

    cmd = [
        "qpdf",
        "--encrypt",
        user_password,
        owner_password,
        "256",
        "--",
        str(input_pdf),
        str(output_pdf),
    ]
    subprocess.run(cmd, check=True)


def main() -> int:
    parser = argparse.ArgumentParser(description="Convert HTML to PDF and optionally encrypt with a password.")
    parser.add_argument("input", help="Input HTML file path or URL")
    parser.add_argument("output", help="Output PDF file path")
    parser.add_argument("--password", dest="password", help="Password to encrypt PDF (user password)")
    parser.add_argument("--owner-password", dest="owner_password", help="Owner password (defaults to same as user password)")
    parser.add_argument("--base-url", dest="base_url", help="Base URL for resolving relative links in HTML")

    args = parser.parse_args()

    input_path = Path(args.input)
    output_path = Path(args.output)

    # If output is a directory, place a file with same stem
    if output_path.is_dir():
        output_path = output_path / f"{input_path.stem or 'document'}.pdf"

    tmp_output = output_path
    if args.password:
        tmp_output = output_path.with_suffix(".unencrypted.pdf")

    try:
        convert_html_to_pdf(input_path, tmp_output, base_url=args.base_url)
    except Exception as exc:
        print(f"Failed to create PDF: {exc}", file=sys.stderr)
        return 1

    if args.password:
        encrypted_output = output_path
        try:
            encrypt_pdf(tmp_output, encrypted_output, args.password, args.owner_password)
        except subprocess.CalledProcessError as exc:
            print(f"Failed to encrypt PDF (qpdf error): {exc}", file=sys.stderr)
            return 1
        finally:
            try:
                if tmp_output.exists():
                    tmp_output.unlink()
            except OSError:
                pass

    print(f"Wrote {output_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())


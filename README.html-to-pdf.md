### HTML → PDF with password protection

Prereqs are installed by the automation above: Playwright (Chromium) and qpdf.

Run examples:

```bash
/workspace/.venv/bin/python /workspace/html_to_pdf_encrypt.py /workspace/sample.html /workspace/output.pdf --password secret123
```

Arguments:
- `input`: HTML file path or URL. Local files are loaded via `file://` automatically.
- `output`: Destination PDF file path.
- `--password`: Sets a user password; enables 256-bit encryption via qpdf.
- `--owner-password`: Optional owner password (defaults to same as user password).
- `--base-url`: Optional base URL for resolving relative links when navigating URLs.

Notes:
- The tool uses Playwright Chromium to render HTML and `qpdf` to encrypt the resulting PDF.
- If `--password` is provided, an unencrypted temporary file is created and removed after encryption.


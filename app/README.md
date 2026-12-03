# Muninn Proof as a desktop app (Windows)

Opens the guided demo and the full app in their own window (Edge or Chrome app mode: no address bar, own taskbar icon). Everything runs on this computer: a small server on `127.0.0.1` serves the in-browser simulation (`mock.js`), and it stops when you close the window. No Solana, Rust or Node is needed.

## Set up once

Requires Python 3.11+ (standard library only) and Microsoft Edge or Google Chrome.

```powershell
powershell -ExecutionPolicy Bypass -File app\kisayol-olustur.ps1
```

This puts a **Muninn Proof** shortcut on the Desktop and in the Start menu. Pin it to the taskbar from there if you like.

## Run without a shortcut

```powershell
pythonw app\muninn_proof_app.py
```

## Notes

- Each launch rebuilds `site/` from `kanit/src/kanit/static/`, so source edits show up the next time you open the app.
- Port 5173 is used when free; otherwise any free port. If the app is already open, a second launch opens another window on the same server.
- The app window uses its own browser profile in `%LOCALAPPDATA%\MuninnProof\browser-profile`, separate from your normal browser.
- Works without internet: the fonts (Urbanist, DM Sans, JetBrains Mono; SIL OFL) are bundled in `kanit/src/kanit/static/fonts/`. Only the optional links to Solana Explorer and GitHub need a connection.

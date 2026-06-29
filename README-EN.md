# Real Local Password Manager

English | [中文](README.md)

Real Local Password Manager is a local-first encrypted password manager built with Tauri v2, React, TypeScript, and Rust. It keeps passwords, API keys, secure notes, images, and documents in a local SQLite vault.

The goal is simple: keep data on your machine, encrypt sensitive records, and make everyday password management clear, fast, and dependable.

## Features

- Master password setup, unlock, change, and vault reset
- Argon2id key derivation and AES-256-GCM data encryption
- Passwords, API keys, secure notes, and image/document vaults
- Folders, tags, favorites, pinning, recycle bin, and batch actions
- Password strength scoring, password generator, and reused-password checks
- Global search, filters, sorting, and keyboard shortcuts
- Light/dark themes, Chinese/English UI, and persistent settings
- JSON/CSV import and export, local backup, and restore

## Download

Download the latest Windows installer from [Releases](https://github.com/BeristW/Real-Local-Password-Manager/releases).

## Development

### Requirements

- Node.js 18+
- Rust 1.70+
- Tauri v2 system prerequisites

### Run Locally

```bash
git clone https://github.com/BeristW/Real-Local-Password-Manager.git
cd Real-Local-Password-Manager
npm install
npm run tauri:dev
```

### Build

```bash
npm run tauri:build
```

Release artifacts are generated in `src-tauri/target/release/bundle/`.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Desktop | Tauri v2 |
| Frontend | React 19 + TypeScript + Vite |
| State | Zustand |
| Backend | Rust |
| Database | SQLite |
| Encryption | Argon2id + AES-256-GCM |
| Icons | Lucide React |

## Security Notes

- User data is not uploaded by default.
- The master password is never stored in plain text.
- Sensitive records are encrypted before being written to the local database.
- Clipboard contents are cleared automatically after copy actions.

## License

MIT License
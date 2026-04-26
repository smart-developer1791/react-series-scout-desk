<div align="center">

# ✦ Series Scout Desk

**React TV discovery board powered by the public TVMaze API**

[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=111111)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![Vercel](https://img.shields.io/badge/Vercel-Static_Deploy-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://vercel.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow?style=for-the-badge)](LICENSE)

</div>

---

## ✨ Highlights

- Search TV shows with TVMaze fuzzy search
- Load country/date schedule data alongside discovery results
- Filter by genre, status, minimum rating, and sort mode
- Score shows with a local scout-match model
- Render show posters directly from the API
- Inspect selected show rating, network, country, premiere date, summary, and links
- Save a watchlist in `localStorage`
- Vercel-ready static deployment

## 🛠️ Tech Stack

| Layer | Technology |
|------|------------|
| Framework | React 19 |
| Language | TypeScript 6 |
| Styling | Tailwind CSS 4 |
| Icons | lucide-react |
| Build Tool | Vite 8 |
| API | TVMaze API |
| Hosting | Static deployment ready |

## 🗂️ Project Structure

```text
react-series-scout-desk/
|-- public/
|   `-- favicon.svg
|-- src/
|   |-- lib/
|   |   `-- tvmazeApi.ts
|   |-- App.tsx
|   |-- index.css
|   `-- main.tsx
|-- LICENSE
|-- package.json
|-- vercel.json
`-- README.md
```

## 🚀 Local Development

```bash
npm install
npm run dev
```

## 🏗️ Build

```bash
npm run build
```

## 🌐 Vercel Deployment

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new)

## 🔌 API Note

This project uses public TVMaze endpoints:

```text
https://api.tvmaze.com/search/shows?q=office
https://api.tvmaze.com/schedule?country=US&date=2026-04-25
```

TVMaze public endpoints do not require authentication.

## 📄 License

MIT License. See [LICENSE](LICENSE).

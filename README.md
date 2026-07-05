<div align="center">

# ✦ Preact Log Anomaly Explorer

**A local access-log triage dashboard for latency spikes, status-code bursts, and suspicious clients.**

![Preact](https://img.shields.io/badge/Preact-10-673ab8?style=for-the-badge&logo=preact&logoColor=ffffff)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178c6?style=for-the-badge&logo=typescript&logoColor=ffffff)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=ffffff)
![Logs](https://img.shields.io/badge/Logs-anomaly-ea580c?style=for-the-badge)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=ffffff)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new)

</div>

---

## Highlights

- **Access Log Parsing:** Reads timestamp, IP, method, path, status, bytes, latency, and user agent.
- **Status Filters:** Switch between all, 2xx, 3xx, 4xx, and 5xx traffic.
- **Method & Latency Filters:** Narrow traffic by HTTP method and minimum latency.
- **Anomaly Signals:** Surfaces 5xx bursts, client warnings, slow requests, and suspicious IPs.
- **Latency Visualization:** Shows request latency bars in the event table.
- **Sample Log:** Includes a ready-to-test `sample-access.log`.
- **Responsive Triage:** Stacks cleanly on mobile while preserving dense desktop tables.

## Project Structure

```text
src/
|-- main.tsx
|-- app.tsx           # Log parser, filters, anomaly signals, request table
`-- index.css
```

## Tech Stack

- Preact 10, TypeScript 6, Vite 8
- Tailwind CSS 4
- `lucide-preact`
- `date-fns` for timestamp formatting

## Included Sample Data

- `public/sample-access.log` provides realistic access-log rows for testing.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

## Extension Notes & Nuances

- The parser expects the bundled timestamp/IP/method/path/status/bytes/latency/user-agent format.
- Add Apache or NGINX parser presets if you want to ingest raw production formats directly.
- Very large logs should be parsed in a worker to keep UI filtering smooth.

## Build & Checks

```bash
npm run build
npm run preview
```

## Vercel Deployment

The repository includes a Vite-ready `vercel.json` with SPA rewrites.

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "framework": "vite",
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "rewrites": [
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ]
}
```

## License

MIT License. See [LICENSE](./LICENSE).

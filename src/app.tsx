import { useMemo, useState } from 'preact/hooks'
import { format, parseISO } from 'date-fns'
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Clock3,
  FileText,
  Filter,
  Gauge,
  Globe2,
  Search,
  ServerCrash,
  SlidersHorizontal,
  Upload,
} from 'lucide-preact'

type StatusFilter = 'all' | '2xx' | '3xx' | '4xx' | '5xx'
type MethodFilter = 'all' | string

type LogRow = {
  time: string
  ip: string
  method: string
  path: string
  status: number
  bytes: number
  latency: number
  agent: string
}

const sampleLog = `2026-06-26T09:00:01Z 203.0.113.14 GET /api/orders 200 1280 42 "Mozilla/5.0"
2026-06-26T09:00:06Z 203.0.113.14 GET /api/orders 200 1328 39 "Mozilla/5.0"
2026-06-26T09:01:12Z 198.51.100.8 POST /api/login 401 420 96 "curl/8.4"
2026-06-26T09:01:18Z 198.51.100.8 POST /api/login 401 420 104 "curl/8.4"
2026-06-26T09:02:04Z 192.0.2.44 GET /assets/app.js 304 0 18 "Chrome"
2026-06-26T09:03:22Z 203.0.113.77 GET /api/invoices 500 880 742 "Mozilla/5.0"
2026-06-26T09:03:26Z 203.0.113.77 GET /api/invoices 502 910 820 "Mozilla/5.0"
2026-06-26T09:04:11Z 198.51.100.8 POST /api/login 429 512 118 "curl/8.4"
2026-06-26T09:05:46Z 203.0.113.22 GET /healthz 200 64 7 "kube-probe"
2026-06-26T09:06:03Z 192.0.2.12 GET /api/search?q=cloud 200 2450 188 "Safari"`

const filters: StatusFilter[] = ['all', '2xx', '3xx', '4xx', '5xx']

const parseLogs = (source: string): LogRow[] => source
  .split(/\r?\n/)
  .map((line) => line.trim())
  .filter(Boolean)
  .map((line) => {
    const match = line.match(/^(\S+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(\d{3})\s+(\d+)\s+(\d+)\s+"([^"]*)"$/)
    if (!match) {
      return null
    }

    return {
      time: match[1],
      ip: match[2],
      method: match[3],
      path: match[4],
      status: Number(match[5]),
      bytes: Number(match[6]),
      latency: Number(match[7]),
      agent: match[8],
    }
  })
  .filter((row): row is LogRow => Boolean(row))

const percentile = (values: number[], target: number) => {
  if (values.length === 0) {
    return 0
  }

  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * target))]
}

export function App() {
  const [logText, setLogText] = useState(sampleLog)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [methodFilter, setMethodFilter] = useState<MethodFilter>('all')
  const [latencyFloor, setLatencyFloor] = useState(0)
  const rows = useMemo(() => parseLogs(logText), [logText])
  const methods = [...new Set(rows.map((row) => row.method))]
  const maxObservedLatency = Math.max(...rows.map((row) => row.latency), 1)
  const visibleRows = rows.filter((row) => {
    const bucket = `${Math.floor(row.status / 100)}xx` as StatusFilter
    const matchesStatus = statusFilter === 'all' || bucket === statusFilter
    const matchesMethod = methodFilter === 'all' || row.method === methodFilter
    const matchesLatency = row.latency >= latencyFloor
    const matchesQuery = `${row.ip} ${row.method} ${row.path} ${row.status} ${row.agent}`.toLowerCase().includes(query.toLowerCase())

    return matchesStatus && matchesMethod && matchesLatency && matchesQuery
  })
  const errors = rows.filter((row) => row.status >= 500)
  const warnings = rows.filter((row) => row.status >= 400 && row.status < 500)
  const p95 = percentile(rows.map((row) => row.latency), 0.95)
  const uniqueIps = new Set(rows.map((row) => row.ip)).size
  const topPaths = Object.entries(rows.reduce<Record<string, number>>((acc, row) => {
    acc[row.path] = (acc[row.path] ?? 0) + 1
    return acc
  }, {})).sort((a, b) => b[1] - a[1])
  const suspiciousIps = Object.entries(rows.reduce<Record<string, { errors: number; requests: number }>>((acc, row) => {
    acc[row.ip] = acc[row.ip] ?? { errors: 0, requests: 0 }
    acc[row.ip].requests += 1
    acc[row.ip].errors += row.status >= 400 ? 1 : 0
    return acc
  }, {})).filter(([, item]) => item.errors > 1 || item.requests > 2)
  const maxLatency = Math.max(...visibleRows.map((row) => row.latency), 1)

  const loadSample = async () => {
    const response = await fetch('/sample-access.log')
    setLogText(await response.text())
  }

  const loadFile = async (file: File | null) => {
    if (!file) {
      return
    }

    setLogText(await file.text())
  }

  return (
    <main class="min-h-screen bg-[#f6f8fb] text-slate-950">
      <section class="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <header class="flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
          <div class="flex items-center gap-3">
            <div class="flex h-11 w-11 items-center justify-center rounded-lg bg-amber-600 text-white">
              <Activity size={24} />
            </div>
            <div>
              <p class="text-xs font-semibold uppercase tracking-[0.18em] text-amber-700">Access log anomaly triage</p>
              <h1 class="text-2xl font-semibold tracking-tight sm:text-3xl">Preact Log Anomaly Explorer</h1>
            </div>
          </div>
          <div class="flex flex-wrap gap-2">
            <button class="inline-flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800 hover:bg-amber-100" type="button" onClick={loadSample}>
              <FileText size={16} />
              Load sample
            </button>
            <label class="inline-flex cursor-pointer items-center gap-2 rounded-md bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800">
              <Upload size={16} />
              Import log
              <input class="sr-only" type="file" accept=".log,.txt,text/plain" onChange={(event) => void loadFile(event.currentTarget.files?.[0] ?? null)} />
            </label>
          </div>
        </header>

        <section class="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[
            { label: 'Requests', value: rows.length.toLocaleString(), icon: BarChart3, color: 'text-slate-700' },
            { label: '5xx errors', value: errors.length.toString(), icon: ServerCrash, color: 'text-red-700' },
            { label: 'P95 latency', value: `${p95} ms`, icon: Gauge, color: 'text-amber-700' },
            { label: 'Unique IPs', value: uniqueIps.toString(), icon: Globe2, color: 'text-cyan-700' },
          ].map((item) => {
            const Icon = item.icon
            return (
              <div class="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
                <div class={`mb-3 flex h-9 w-9 items-center justify-center rounded-md bg-slate-100 ${item.color}`}>
                  <Icon size={18} />
                </div>
                <p class="text-sm text-slate-500">{item.label}</p>
                <p class="mt-1 text-3xl font-semibold tracking-tight">{item.value}</p>
              </div>
            )
          })}
        </section>

        <section class="grid gap-4 xl:grid-cols-[360px_minmax(0,1fr)_340px]">
          <aside class="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
            <div class="border-b border-slate-200 p-4">
              <div class="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-950">
                <Filter size={16} />
                Filters
              </div>
              <label class="flex items-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-600">
                <Search size={16} />
                <input class="w-full border-0 bg-transparent outline-none" value={query} onInput={(event) => setQuery(event.currentTarget.value)} placeholder="IP, path, agent" />
              </label>
              <div class="mt-3 grid grid-cols-5 gap-2">
                {filters.map((item) => (
                  <button class={`rounded-md border px-2 py-1.5 text-xs font-bold uppercase ${statusFilter === item ? 'border-amber-300 bg-amber-50 text-amber-800' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`} type="button" onClick={() => setStatusFilter(item)}>
                    {item}
                  </button>
                ))}
              </div>
              <label class="mt-3 flex items-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-600">
                <SlidersHorizontal size={16} />
                <select class="w-full border-0 bg-transparent outline-none" value={methodFilter} onChange={(event) => setMethodFilter(event.currentTarget.value)}>
                  <option value="all">all methods</option>
                  {methods.map((method) => <option value={method}>{method}</option>)}
                </select>
              </label>
              <label class="mt-3 block">
                <span class="mb-2 flex items-center justify-between text-sm font-semibold text-slate-700">
                  <span>Latency threshold</span>
                  <span class="font-mono text-xs text-amber-700">{latencyFloor} ms</span>
                </span>
                <input
                  class="w-full accent-amber-600"
                  type="range"
                  min="0"
                  max={maxObservedLatency}
                  step="10"
                  value={latencyFloor}
                  onInput={(event) => setLatencyFloor(Number(event.currentTarget.value))}
                />
              </label>
            </div>
            <textarea class="thin-scrollbar h-[620px] w-full border-0 bg-slate-950 p-4 font-mono text-xs leading-5 text-amber-50 outline-none" value={logText} onInput={(event) => setLogText(event.currentTarget.value)} />
          </aside>

          <section class="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 p-4">
              <div class="flex items-center gap-2 text-sm font-semibold text-slate-950">
                <Clock3 size={16} />
                Request stream
              </div>
              <span class="text-xs font-medium text-slate-500">{visibleRows.length} visible</span>
            </div>
            <div class="thin-scrollbar overflow-auto">
              <table class="min-w-[760px] w-full border-collapse text-left text-sm">
                <thead class="bg-slate-50 text-xs uppercase tracking-[0.14em] text-slate-500">
                  <tr>
                    <th class="px-4 py-3">Time</th>
                    <th class="px-4 py-3">IP</th>
                    <th class="px-4 py-3">Request</th>
                    <th class="px-4 py-3">Status</th>
                    <th class="px-4 py-3">Latency</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((row) => (
                    <tr class="border-t border-slate-100 hover:bg-amber-50/40">
                      <td class="px-4 py-3 font-mono text-xs text-slate-600">{format(parseISO(row.time), 'HH:mm:ss')}</td>
                      <td class="px-4 py-3 font-mono text-xs text-slate-700">{row.ip}</td>
                      <td class="px-4 py-3">
                        <p class="font-mono text-xs font-semibold text-slate-950">{row.method} {row.path}</p>
                        <div class="mt-2 h-1.5 rounded-full bg-slate-100">
                          <div class="h-full rounded-full bg-amber-500" style={{ width: `${Math.max(4, (row.latency / maxLatency) * 100)}%` }} />
                        </div>
                      </td>
                      <td class="px-4 py-3">
                        <span class={`rounded px-2 py-1 text-xs font-semibold ${row.status >= 500 ? 'bg-red-50 text-red-700' : row.status >= 400 ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>{row.status}</span>
                      </td>
                      <td class="px-4 py-3 font-mono text-xs text-slate-600">{row.latency} ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <aside class="grid gap-4">
            <div class="rounded-lg border border-slate-200 bg-white shadow-sm">
              <div class="flex items-center gap-2 border-b border-slate-200 p-4 text-sm font-semibold text-slate-950">
                <AlertTriangle size={16} />
                Anomaly signals
              </div>
              <div class="space-y-3 p-4">
                {[
                  ['Client warnings', warnings.length.toString()],
                  ['Server errors', errors.length.toString()],
                  ['Slowest request', `${Math.max(...rows.map((row) => row.latency), 0)} ms`],
                ].map(([label, value]) => (
                  <div class="rounded-md border border-slate-200 p-3">
                    <p class="text-xs text-slate-500">{label}</p>
                    <p class="mt-1 text-lg font-semibold text-slate-950">{value}</p>
                  </div>
                ))}
              </div>
            </div>

            <div class="rounded-lg border border-slate-200 bg-white shadow-sm">
              <div class="border-b border-slate-200 p-4 text-sm font-semibold text-slate-950">Top paths</div>
              <div class="space-y-2 p-4">
                {topPaths.slice(0, 5).map(([path, count]) => (
                  <div class="flex items-center justify-between gap-3 rounded-md bg-slate-50 p-3">
                    <span class="truncate font-mono text-xs text-slate-700">{path}</span>
                    <span class="font-semibold text-slate-950">{count}</span>
                  </div>
                ))}
              </div>
            </div>

            <div class="rounded-lg border border-slate-200 bg-white shadow-sm">
              <div class="border-b border-slate-200 p-4 text-sm font-semibold text-slate-950">Suspicious IPs</div>
              <div class="space-y-2 p-4">
                {suspiciousIps.length === 0 ? (
                  <div class="rounded-md bg-emerald-50 p-3 text-sm font-semibold text-emerald-700">No repeated warning patterns.</div>
                ) : (
                  suspiciousIps.map(([ip, item]) => (
                    <div class="rounded-md bg-red-50 p-3">
                      <p class="font-mono text-sm font-semibold text-red-800">{ip}</p>
                      <p class="mt-1 text-xs text-red-700">{item.errors} warning/error responses across {item.requests} requests</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </aside>
        </section>
      </section>
    </main>
  )
}

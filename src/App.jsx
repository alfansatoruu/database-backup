import { useState, useEffect, useMemo, useCallback } from 'react'

const DBS = [
  { name: 'shop_prod', engine: 'PostgreSQL' },
  { name: 'analytics_dw', engine: 'MySQL' },
  { name: 'auth_service', engine: 'PostgreSQL' },
  { name: 'crm_main', engine: 'MongoDB' },
]
const DAY = 86400000
const fmtSize = (mb) => (mb >= 1024 ? (mb / 1024).toFixed(1) + ' GB' : Math.round(mb) + ' MB')
const fmtDate = (d) =>
  new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(d)

function seed() {
  let s = 7
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280)
  const list = []
  let id = 1
  for (let day = 0; day < 14; day++) {
    DBS.forEach((db, i) => {
      if (rnd() < 0.55 && day > 0) return
      const base = [2400, 5200, 380, 1100][i]
      list.push({
        id: id++, db: db.name, engine: db.engine,
        type: day % 7 === 0 ? 'Full' : 'Incremental',
        size: base * (0.9 + rnd() * 0.3) * (day % 7 === 0 ? 1 : 0.35),
        status: rnd() < 0.08 ? 'failed' : 'success',
        progress: 100,
        createdAt: new Date(Date.now() - day * DAY - i * 3600000 - 1800000),
      })
    })
  }
  return list.sort((a, b) => b.createdAt - a.createdAt)
}

const SCHEDULES = [
  { id: 1, db: 'shop_prod', when: 'Setiap hari, 02:00', type: 'Incremental', keep: 14, on: true },
  { id: 2, db: 'shop_prod', when: 'Setiap Minggu, 01:00', type: 'Full', keep: 60, on: true },
  { id: 3, db: 'analytics_dw', when: 'Setiap hari, 03:30', type: 'Incremental', keep: 7, on: true },
  { id: 4, db: 'crm_main', when: 'Setiap Jumat, 23:00', type: 'Full', keep: 30, on: false },
]

const Icon = ({ d }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
)
const ICONS = {
  home: 'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  db: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zm0 0v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
  clock: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
  restore: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  down: 'M12 3v12m0 0l-4-4m4 4l4-4M4 20h16',
}

function Modal({ title, children, onClose, actions }) {
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])
  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        <div className="modal-body">{children}</div>
        <div className="modal-actions">{actions}</div>
      </div>
    </div>
  )
}

function StatusPill({ b }) {
  if (b.status === 'running') return <span className="pill run">Berjalan {Math.round(b.progress)}%</span>
  return <span className={'pill ' + (b.status === 'success' ? 'ok' : 'bad')}>{b.status === 'success' ? 'Berhasil' : 'Gagal'}</span>
}

function BackupList({ items, onRestore, onDelete, onDownload }) {
  if (!items.length)
    return <div className="empty">Belum ada backup yang cocok. Klik “Backup sekarang” untuk membuat yang pertama.</div>
  return (
    <div className="list">
      {items.map((b) => (
        <div className="row" key={b.id}>
          <div className="cell main">
            <strong>{b.db}</strong>
            <span className="muted">{b.engine} · {b.type}</span>
          </div>
          <div className="cell" data-label="Waktu">{fmtDate(b.createdAt)}</div>
          <div className="cell" data-label="Ukuran">{b.status === 'running' ? '—' : fmtSize(b.size)}</div>
          <div className="cell status">
            <StatusPill b={b} />
            {b.status === 'running' && <div className="bar"><i style={{ width: b.progress + '%' }} /></div>}
          </div>
          <div className="cell actions">
            <button className="icon-btn" title="Unduh" disabled={b.status !== 'success'} onClick={() => onDownload(b)}><Icon d={ICONS.down} /></button>
            <button className="icon-btn" title="Restore" disabled={b.status !== 'success'} onClick={() => onRestore(b)}><Icon d={ICONS.restore} /></button>
            <button className="icon-btn danger" title="Hapus" disabled={b.status === 'running'} onClick={() => onDelete(b)}><Icon d={ICONS.trash} /></button>
          </div>
        </div>
      ))}
    </div>
  )
}

function Timeline({ backups }) {
  const days = useMemo(() => {
    const out = []
    for (let i = 13; i >= 0; i--) {
      const d = new Date(Date.now() - i * DAY)
      const key = d.toDateString()
      const day = backups.filter((b) => b.createdAt.toDateString() === key)
      out.push({
        d,
        size: day.filter((b) => b.status === 'success').reduce((a, b) => a + b.size, 0),
        failed: day.filter((b) => b.status === 'failed').length,
        count: day.length,
      })
    }
    return out
  }, [backups])
  const max = Math.max(...days.map((x) => x.size), 1)
  return (
    <div className="timeline" role="img" aria-label="Ukuran backup 14 hari terakhir">
      {days.map((x, i) => (
        <div className="tl-col" key={i} title={`${x.d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long' })}: ${x.count} backup, ${fmtSize(x.size)}`}>
          <div className="tl-track">
            <div className="tl-bar" style={{ height: Math.max(x.size / max * 100, x.count ? 6 : 0) + '%', animationDelay: i * 40 + 'ms' }} />
          </div>
          <span className={'tl-dot' + (x.failed ? ' bad' : '')} />
          <span className="tl-label">{x.d.getDate()}</span>
        </div>
      ))}
    </div>
  )
}

export default function App() {
  const [view, setView] = useState('overview')
  const [backups, setBackups] = useState(seed)
  const [schedules, setSchedules] = useState(SCHEDULES)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [modal, setModal] = useState(null)
  const [newDb, setNewDb] = useState(DBS[0].name)
  const [newType, setNewType] = useState('Full')
  const [toast, setToast] = useState(null)

  const notify = useCallback((msg) => {
    setToast({ msg, k: Date.now() })
  }, [])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 3000)
    return () => clearTimeout(t)
  }, [toast])

  const hasRunning = backups.some((b) => b.status === 'running')
  useEffect(() => {
    if (!hasRunning) return
    const t = setInterval(() => {
      setBackups((list) =>
        list.map((b) => {
          if (b.status !== 'running') return b
          const p = b.progress + 4 + Math.random() * 9
          if (p < 100) return { ...b, progress: p }
          const fail = Math.random() < 0.1
          return { ...b, progress: 100, status: fail ? 'failed' : 'success' }
        })
      )
    }, 450)
    return () => clearInterval(t)
  }, [hasRunning])

  const startBackup = () => {
    const db = DBS.find((d) => d.name === newDb)
    const base = { shop_prod: 2400, analytics_dw: 5200, auth_service: 380, crm_main: 1100 }[db.name]
    const item = {
      id: Date.now(), db: db.name, engine: db.engine, type: newType,
      size: base * (newType === 'Full' ? 1 : 0.35), status: 'running', progress: 2, createdAt: new Date(),
    }
    setBackups((l) => [item, ...l])
    setModal(null)
    setView('backups')
    notify(`Backup ${db.name} dimulai`)
  }

  const confirmRestore = (b) => {
    setModal(null)
    notify(`Restore ${b.db} dimulai dari backup ${fmtDate(b.createdAt)}`)
  }
  const confirmDelete = (b) => {
    setBackups((l) => l.filter((x) => x.id !== b.id))
    setModal(null)
    notify(`Backup ${b.db} dihapus`)
  }

  const handlers = {
    onRestore: (b) => setModal({ kind: 'restore', b }),
    onDelete: (b) => setModal({ kind: 'delete', b }),
    onDownload: (b) => notify(`Mengunduh ${b.db}_${b.type.toLowerCase()}.sql.gz`),
  }

  const done = backups.filter((b) => b.status !== 'running')
  const okCount = done.filter((b) => b.status === 'success').length
  const rate = done.length ? Math.round((okCount / done.length) * 100) : 0
  const total = backups.filter((b) => b.status === 'success').reduce((a, b) => a + b.size, 0)
  const last = backups.find((b) => b.status === 'success')
  const failedRecent = backups.filter((b) => b.status === 'failed' && Date.now() - b.createdAt < 7 * DAY).length

  const filtered = backups.filter(
    (b) =>
      (filter === 'all' || b.status === filter) &&
      (b.db.toLowerCase().includes(query.toLowerCase()) || b.engine.toLowerCase().includes(query.toLowerCase()))
  )

  const nav = [
    ['overview', 'Ringkasan', ICONS.home],
    ['backups', 'Backup', ICONS.db],
    ['schedules', 'Jadwal', ICONS.clock],
  ]
  const titles = { overview: 'Ringkasan', backups: 'Semua backup', schedules: 'Jadwal otomatis' }

  return (
    <div className="app">
      <aside className="side">
        <div className="brand"><span className="logo" />Arsip</div>
        <nav>
          {nav.map(([k, label, ic]) => (
            <button key={k} className={'nav-item' + (view === k ? ' active' : '')} onClick={() => setView(k)}>
              <Icon d={ic} /><span>{label}</span>
            </button>
          ))}
        </nav>
      </aside>

      <main className="main">
        <header className="top">
          <div>
            <h1>{titles[view]}</h1>
            <p className="muted">{DBS.length} database terhubung</p>
          </div>
          <button className="btn primary" onClick={() => setModal({ kind: 'new' })}>Backup sekarang</button>
        </header>

        <div className="view" key={view}>
          {view === 'overview' && (
            <>
              <section className="stats">
                <div className="stat"><span className="muted">Backup terakhir</span><strong>{last ? fmtDate(last.createdAt) : '—'}</strong><small>{last?.db}</small></div>
                <div className="stat"><span className="muted">Tingkat keberhasilan</span><strong>{rate}%</strong><small>{okCount} dari {done.length} backup</small></div>
                <div className="stat"><span className="muted">Total penyimpanan</span><strong>{fmtSize(total)}</strong><small>dari kuota 100 GB</small></div>
                <div className={'stat' + (failedRecent ? ' warn' : '')}><span className="muted">Gagal 7 hari terakhir</span><strong>{failedRecent}</strong><small>{failedRecent ? 'Perlu dicek ulang' : 'Semua lancar'}</small></div>
              </section>
              <section className="panel">
                <div className="panel-head"><h2>14 hari terakhir</h2><span className="muted">Titik merah menandai hari dengan backup gagal</span></div>
                <Timeline backups={backups} />
              </section>
              <section className="panel">
                <div className="panel-head"><h2>Terbaru</h2><button className="link" onClick={() => setView('backups')}>Lihat semua</button></div>
                <BackupList items={backups.slice(0, 5)} {...handlers} />
              </section>
            </>
          )}

          {view === 'backups' && (
            <section className="panel">
              <div className="toolbar">
                <input className="input" type="search" placeholder="Cari database atau engine" value={query} onChange={(e) => setQuery(e.target.value)} />
                <div className="seg">
                  {[['all', 'Semua'], ['success', 'Berhasil'], ['failed', 'Gagal'], ['running', 'Berjalan']].map(([k, l]) => (
                    <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l}</button>
                  ))}
                </div>
              </div>
              <BackupList items={filtered} {...handlers} />
            </section>
          )}

          {view === 'schedules' && (
            <section className="panel">
              <div className="list">
                {schedules.map((s) => (
                  <div className="row sched" key={s.id}>
                    <div className="cell main"><strong>{s.db}</strong><span className="muted">{s.type} · simpan {s.keep} hari</span></div>
                    <div className="cell">{s.when}</div>
                    <div className="cell actions">
                      <button
                        className={'switch' + (s.on ? ' on' : '')}
                        role="switch" aria-checked={s.on}
                        aria-label={`Jadwal ${s.db}`}
                        onClick={() => {
                          setSchedules((l) => l.map((x) => (x.id === s.id ? { ...x, on: !x.on } : x)))
                          notify(`Jadwal ${s.db} ${s.on ? 'dinonaktifkan' : 'diaktifkan'}`)
                        }}
                      ><i /></button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>

      {modal?.kind === 'new' && (
        <Modal title="Backup sekarang" onClose={() => setModal(null)}
          actions={<><button className="btn" onClick={() => setModal(null)}>Batal</button><button className="btn primary" onClick={startBackup}>Mulai backup</button></>}>
          <label className="field">Database
            <select className="input" value={newDb} onChange={(e) => setNewDb(e.target.value)}>
              {DBS.map((d) => <option key={d.name} value={d.name}>{d.name} ({d.engine})</option>)}
            </select>
          </label>
          <label className="field">Jenis backup
            <select className="input" value={newType} onChange={(e) => setNewType(e.target.value)}>
              <option>Full</option><option>Incremental</option>
            </select>
          </label>
        </Modal>
      )}
      {modal?.kind === 'restore' && (
        <Modal title="Restore database?" onClose={() => setModal(null)}
          actions={<><button className="btn" onClick={() => setModal(null)}>Batal</button><button className="btn primary" onClick={() => confirmRestore(modal.b)}>Restore</button></>}>
          <p>Data <strong>{modal.b.db}</strong> saat ini akan diganti dengan backup dari {fmtDate(modal.b.createdAt)}.</p>
        </Modal>
      )}
      {modal?.kind === 'delete' && (
        <Modal title="Hapus backup?" onClose={() => setModal(null)}
          actions={<><button className="btn" onClick={() => setModal(null)}>Batal</button><button className="btn danger" onClick={() => confirmDelete(modal.b)}>Hapus backup</button></>}>
          <p>Backup <strong>{modal.b.db}</strong> ({fmtDate(modal.b.createdAt)}) akan dihapus permanen.</p>
        </Modal>
      )}

      {toast && <div className="toast" key={toast.k} role="status">{toast.msg}</div>}
    </div>
  )
}

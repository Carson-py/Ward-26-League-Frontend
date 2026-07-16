import React, { useCallback, useEffect, useState } from 'react'
import { BeatLoader } from 'react-spinners'
import Swal from 'sweetalert2'
import Sidebar from '../../layouts/Sidebar'
import Topbar from '../../layouts/Topbar'
import api, { BASE_URL } from '../../config/api'

const emptyStatsForm = {
    team: '',
    mp: '0',
    w: '0',
    d: '0',
    l: '0',
    gf: '0',
    ga: '0',
    gd: '0',
    pts: '0',
}

const resolveLogoUrl = (logo) => {
    if (!logo?.trim?.()) return null
    if (/^https?:\/\//i.test(logo)) return logo
    const mediaBase = BASE_URL.replace(/\/api\/?$/, '')
    return logo.startsWith('/') ? `${mediaBase}${logo}` : `${mediaBase}/${logo}`
}

const getInitials = (name) => {
    if (!name?.trim?.()) return '?'
    return name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('')
}

const displayValue = (value) => (value !== null && value !== undefined ? value : '—')

const getErrorMessage = (err, fallback) => {
    const data = err.response?.data
    if (!data) return fallback
    if (typeof data === 'string') return data
    if (data.detail) return data.detail
    if (data.message) return data.message
    return Object.entries(data)
        .map(([field, messages]) => `${field}: ${Array.isArray(messages) ? messages.join(', ') : messages}`)
        .join(' ')
}

const Modal = ({ show, onClose, title, children, footer, size = '', style }) => {
    if (!show) return null

    const backdropStyle = style?.zIndex ? { zIndex: Number(style.zIndex) - 1 } : undefined

    return (
        <>
            <div className="modal fade show d-block" tabIndex="-1" role="dialog" aria-modal="true" style={style}>
                <div className={`modal-dialog modal-dialog-centered ${size}`.trim()}>
                    <div className="modal-content">
                        <div className="modal-header">
                            <h5 className="modal-title fw-bold">{title}</h5>
                            <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
                        </div>
                        <div className="modal-body">{children}</div>
                        {footer && <div className="modal-footer">{footer}</div>}
                    </div>
                </div>
            </div>
            <div className="modal-backdrop fade show" onClick={onClose} style={backdropStyle} />
        </>
    )
}

const TeamBadge = ({ name, logo }) => {
    const [logoFailed, setLogoFailed] = useState(false)
    const logoUrl = resolveLogoUrl(logo)

    if (!logoUrl || logoFailed) {
        return (
            <span className="avatar avatar-xs rounded-circle flex-shrink-0 bg-teal text-white d-inline-flex align-items-center justify-content-center me-2">
                <span className="fs-10 fw-semibold">{getInitials(name)}</span>
            </span>
        )
    }

    return (
        <span className="avatar avatar-xs rounded-circle flex-shrink-0 border d-inline-flex align-items-center justify-content-center me-2">
            <img
                src={logoUrl}
                alt={`${name} logo`}
                className="rounded-circle object-fit-cover"
                style={{ width: '18px', height: '18px' }}
                onError={() => setLogoFailed(true)}
            />
        </span>
    )
}

const Standings = () => {
    const [standings, setStandings] = useState([])
    const [teams, setTeams] = useState([])
    const [leagues, setLeagues] = useState([])

    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)
    const [submitting, setSubmitting] = useState(false)
    const [formError, setFormError] = useState(null)

    // Filters
    const [selectedLeagueFilter, setSelectedLeagueFilter] = useState('')

    // Modals
    const [statsModal, setStatsModal] = useState({ show: false, mode: 'create' })
    const [deleteModal, setDeleteModal] = useState({ show: false, record: null })

    // Forms
    const [statsForm, setStatsForm] = useState(emptyStatsForm)
    const [editingRecordId, setEditingRecordId] = useState(null)

    const fetchStandings = useCallback(async () => {
        setLoading(true)
        setError(null)
        try {
            const response = await api.get('/stats/match-stats/')
            setStandings(response.data || [])
        } catch (err) {
            console.error('Failed to fetch standings', err)
            setError(getErrorMessage(err, 'Failed to load standings. Please try again.'))
        } finally {
            setLoading(false)
        }
    }, [])

    const fetchTeams = useCallback(async () => {
        try {
            const response = await api.get('/leagues/teams/')
            const data = response.data
            setTeams(Array.isArray(data) ? data : (data?.results ?? []))
        } catch (err) {
            console.error('Failed to fetch teams', err)
        }
    }, [])

    const fetchLeagues = useCallback(async () => {
        try {
            const response = await api.get('/leagues/')
            const data = response.data
            setLeagues(Array.isArray(data) ? data : (data?.results ?? []))
        } catch (err) {
            console.error('Failed to fetch leagues', err)
        }
    }, [])

    useEffect(() => {
        fetchStandings()
        fetchTeams()
        fetchLeagues()
    }, [fetchStandings, fetchTeams, fetchLeagues])

    // Modals
    const closeStatsModal = () => {
        setStatsModal({ show: false, mode: 'create' })
        setStatsForm(emptyStatsForm)
        setEditingRecordId(null)
        setFormError(null)
    }

    const openCreateStatsModal = () => {
        setStatsForm(emptyStatsForm)
        setEditingRecordId(null)
        setFormError(null)
        setStatsModal({ show: true, mode: 'create' })
    }

    const openEditStatsModal = (record) => {
        setStatsForm({
            team: record.team?.id ?? record.team ?? '',
            mp: String(record.mp ?? 0),
            w: String(record.w ?? 0),
            d: String(record.d ?? 0),
            l: String(record.l ?? 0),
            gf: String(record.gf ?? 0),
            ga: String(record.ga ?? 0),
            gd: String(record.gd ?? 0),
            pts: String(record.pts ?? 0),
        })
        setEditingRecordId(record.id)
        setFormError(null)
        setStatsModal({ show: true, mode: 'edit' })
    }

    const openDeleteModal = (record) => {
        setDeleteModal({ show: true, record })
        setFormError(null)
    }

    const closeDeleteModal = () => {
        setDeleteModal({ show: false, record: null })
        setFormError(null)
    }

    // Input handlers with auto-calculation
    const handleStatsChange = (e) => {
        const { name, value } = e.target
        setStatsForm((prev) => {
            const next = { ...prev, [name]: value }

            // Auto-calculate stats if relevant fields changed
            if (['w', 'd', 'l', 'gf', 'ga'].includes(name)) {
                const w = parseInt(name === 'w' ? value : next.w) || 0
                const d = parseInt(name === 'd' ? value : next.d) || 0
                const l = parseInt(name === 'l' ? value : next.l) || 0
                const gf = parseInt(name === 'gf' ? value : next.gf) || 0
                const ga = parseInt(name === 'ga' ? value : next.ga) || 0

                next.mp = String(w + d + l)
                next.pts = String(w * 3 + d)
                next.gd = String(gf - ga)
            }
            return next
        })
    }

    const handleStatsSubmit = async (e) => {
        e.preventDefault()
        if (!statsForm.team) {
            setFormError('Team selection is required.')
            return
        }

        setSubmitting(true)
        setFormError(null)

        const payload = {
            team: Number(statsForm.team),
            mp: Number(statsForm.mp),
            w: Number(statsForm.w),
            d: Number(statsForm.d),
            l: Number(statsForm.l),
            gf: Number(statsForm.gf),
            ga: Number(statsForm.ga),
            gd: Number(statsForm.gd),
            pts: Number(statsForm.pts),
        }

        try {
            if (statsModal.mode === 'edit' && editingRecordId) {
                await api.put(`/stats/match-stats/${editingRecordId}/`, payload)
                await Swal.fire({
                    icon: 'success',
                    title: 'Record updated',
                    text: 'The standings statistics have been updated successfully.',
                    timer: 2000,
                    showConfirmButton: false,
                })
            } else {
                await api.post('/stats/match-stats/', payload)
                await Swal.fire({
                    icon: 'success',
                    title: 'Record created',
                    text: 'Standings entry has been created successfully.',
                    timer: 2000,
                    showConfirmButton: false,
                })
            }
            closeStatsModal()
            fetchStandings()
        } catch (err) {
            console.error('Stats submit failed', err)
            setFormError(getErrorMessage(err, 'Failed to save standings record.'))
        } finally {
            setSubmitting(false)
        }
    }

    const handleDeleteRecord = async () => {
        const record = deleteModal.record
        if (!record?.id) return

        setSubmitting(true)
        setFormError(null)

        try {
            await api.delete(`/stats/match-stats/${record.id}/`)
            await Swal.fire({
                icon: 'success',
                title: 'Record deleted',
                text: 'The standings entry has been removed.',
                timer: 2000,
                showConfirmButton: false,
            })
            closeDeleteModal()
            fetchStandings()
        } catch (err) {
            console.error('Record delete failed', err)
            setFormError(getErrorMessage(err, 'Failed to delete record.'))
        } finally {
            setSubmitting(false)
        }
    }

    // Filters and Sorting
    const filteredStandings = standings.filter((row) => {
        if (!selectedLeagueFilter) return true
        const leagueId = row.team?.league?.id ?? row.team?.league
        return Number(leagueId) === Number(selectedLeagueFilter)
    })

    // Tie-breaker: 1. Points desc, 2. GD desc, 3. GF desc, 4. Name asc
    const sortedStandings = [...filteredStandings].sort((a, b) => {
        if ((b.pts ?? 0) !== (a.pts ?? 0)) {
            return (b.pts ?? 0) - (a.pts ?? 0)
        }
        if ((b.gd ?? 0) !== (a.gd ?? 0)) {
            return (b.gd ?? 0) - (a.gd ?? 0)
        }
        if ((b.gf ?? 0) !== (a.gf ?? 0)) {
            return (b.gf ?? 0) - (a.gf ?? 0)
        }
        return (a.team?.name ?? '').localeCompare(b.team?.name ?? '')
    })

    // Only show teams that don't have stats yet for Add modal
    const configuredTeamIds = standings.map((s) => s.team?.id ?? s.team)
    const unconfiguredTeams = teams.filter(
        (t) => !configuredTeamIds.includes(t.id) && (!selectedLeagueFilter || t.league === Number(selectedLeagueFilter) || t.league?.id === Number(selectedLeagueFilter))
    )

    return (
        <div data-sidebar-skin="dark" data-header-skin="light" data-navbar-brand-skin="dark" data-sidebar-state="expand">
            <Topbar />
            <Sidebar />

            <div className="page-wrapper">
                <div className="content pb-0">
                    {/* Header */}
                    <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-4">
                        <div>
                            <h4 className="fw-bold mb-1">Standings</h4>
                            <p className="text-muted mb-0 fs-13">
                                Manually configure and monitor team rankings in Machewe Ward 26 League
                            </p>
                        </div>
                        <div className="d-flex flex-wrap gap-2">
                            <button
                                type="button"
                                className="btn btn-sm btn-outline-white border"
                                onClick={fetchStandings}
                                disabled={loading}
                                title="Refresh standings"
                            >
                                <i className="ti ti-refresh me-1" />
                                Refresh
                            </button>
                            <button
                                type="button"
                                className="btn btn-sm btn-primary"
                                onClick={openCreateStatsModal}
                                title="Add standings row manually"
                            >
                                <i className="ti ti-plus me-1" />
                                Add Team Stats
                            </button>
                        </div>
                    </div>

                    {/* Filter Card */}
                    <div className="card mb-4 shadow-sm">
                        <div className="card-body py-3">
                            <div className="row align-items-center">
                                <div className="col-md-4">
                                    <label className="form-label mb-1 fs-12 text-muted uppercase fw-semibold">Filter by League</label>
                                    <select
                                        className="form-select form-select-sm"
                                        value={selectedLeagueFilter}
                                        onChange={(e) => setSelectedLeagueFilter(e.target.value)}
                                    >
                                        <option value="">All Leagues</option>
                                        {leagues.map((l) => (
                                            <option key={l.id} value={l.id}>
                                                {l.name} {l.year ? `(${l.year})` : ''}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        </div>
                    </div>

                    {error && (
                        <div className="alert alert-danger d-flex align-items-center" role="alert">
                            <i className="ti ti-alert-circle fs-20 me-2" />
                            <div>
                                {error}{' '}
                                <button type="button" className="btn btn-sm btn-outline-danger ms-2" onClick={fetchStandings}>
                                    Retry
                                </button>
                            </div>
                        </div>
                    )}

                    {loading ? (
                        <div className="card shadow-sm border-0">
                            <div className="card-body d-flex align-items-center justify-content-center py-5">
                                <BeatLoader color="#198754" size={12} />
                            </div>
                        </div>
                    ) : sortedStandings.length === 0 && !error ? (
                        <div className="card shadow-sm border-0">
                            <div className="card-body text-center py-5">
                                <div className="avatar avatar-xl bg-light text-muted mx-auto mb-3">
                                    <i className="ti ti-trophy fs-32" />
                                </div>
                                <h6 className="fw-semibold mb-1">No standings records found</h6>
                                <p className="text-muted mb-3">Add team statistics to start generating the standings table.</p>
                                <button type="button" className="btn btn-sm btn-primary" onClick={openCreateStatsModal}>
                                    <i className="ti ti-plus me-1" />
                                    Add Team Stats Row
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="card shadow-sm border-0">
                            <div className="card-body p-0">
                                <div className="table-responsive">
                                    <table className="table table-hover align-middle mb-0">
                                        <thead className="bg-light">
                                            <tr>
                                                <th className="py-3" style={{ width: '60px' }}>Pos</th>
                                                <th className="py-3">Team</th>
                                                <th className="py-3 text-center" style={{ width: '80px' }}>P</th>
                                                <th className="py-3 text-center" style={{ width: '80px' }}>W</th>
                                                <th className="py-3 text-center" style={{ width: '80px' }}>D</th>
                                                <th className="py-3 text-center" style={{ width: '80px' }}>L</th>
                                                <th className="py-3 text-center" style={{ width: '80px' }}>GF</th>
                                                <th className="py-3 text-center" style={{ width: '80px' }}>GA</th>
                                                <th className="py-3 text-center" style={{ width: '80px' }}>GD</th>
                                                <th className="py-3 text-center fw-bold text-dark" style={{ width: '90px' }}>Pts</th>
                                                <th className="py-3 text-end pe-4" style={{ width: '120px' }}>Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {sortedStandings.map((row, index) => {
                                                const isTop = index === 0
                                                const badgeClass = isTop ? 'bg-success text-white' : index < 3 ? 'bg-primary text-white' : 'bg-light text-muted'
                                                
                                                return (
                                                    <tr key={row.id}>
                                                        <td className="ps-3">
                                                            <span className={`badge rounded-circle p-2 d-inline-flex align-items-center justify-content-center`} style={{ width: '28px', height: '28px', ... (isTop ? { backgroundColor: '#198754' } : {}) }}>
                                                                <span className={isTop ? 'text-white fw-bold' : 'fw-semibold text-dark'}>{index + 1}</span>
                                                            </span>
                                                        </td>
                                                        <td className="fw-bold">
                                                            <div className="d-flex align-items-center">
                                                                <TeamBadge name={row.team?.name} logo={row.team?.logo} />
                                                                <span>{displayValue(row.team?.name)}</span>
                                                            </div>
                                                        </td>
                                                        <td className="text-center">{displayValue(row.mp)}</td>
                                                        <td className="text-center text-success">{displayValue(row.w)}</td>
                                                        <td className="text-center text-muted">{displayValue(row.d)}</td>
                                                        <td className="text-center text-danger">{displayValue(row.l)}</td>
                                                        <td className="text-center text-secondary">{displayValue(row.gf)}</td>
                                                        <td className="text-center text-secondary">{displayValue(row.ga)}</td>
                                                        <td className={`text-center fw-medium ${row.gd > 0 ? 'text-success' : row.gd < 0 ? 'text-danger' : ''}`}>
                                                            {row.gd > 0 ? `+${row.gd}` : row.gd}
                                                        </td>
                                                        <td className="text-center fw-bold text-dark fs-14">
                                                            <span className="badge badge-soft-success py-2 px-3 fw-bold">
                                                                {displayValue(row.pts)}
                                                            </span>
                                                        </td>
                                                        <td className="text-end pe-4">
                                                            <div className="d-inline-flex gap-1">
                                                                <button
                                                                    type="button"
                                                                    className="btn btn-sm btn-icon btn-outline-warning"
                                                                    title="Edit stats manually"
                                                                    onClick={() => openEditStatsModal(row)}
                                                                >
                                                                    <i className="ti ti-pencil" />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    className="btn btn-sm btn-icon btn-outline-danger"
                                                                    title="Delete stats entry"
                                                                    onClick={() => openDeleteModal(row)}
                                                                >
                                                                    <i className="ti ti-trash" />
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                )
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <div className="footer d-flex align-items-center justify-content-between flex-column flex-sm-row row-gap-2 border-top py-2 px-3 mt-4">
                    <p className="text-dark mb-0">
                        {new Date().getFullYear()} © <span className="link-primary">Machewe Ward 26 Football League</span>
                    </p>
                </div>
            </div>

            {/* Add / Edit stats Modal */}
            <Modal
                show={statsModal.show}
                onClose={closeStatsModal}
                title={statsModal.mode === 'edit' ? 'Edit Team Standings Record' : 'Add Team Standings Record'}
                footer={
                    <>
                        <button type="button" className="btn btn-light" onClick={closeStatsModal} disabled={submitting}>
                            Cancel
                        </button>
                        <button
                            type="submit"
                            form="stats-form"
                            className="btn btn-primary"
                            disabled={submitting}
                        >
                            {submitting ? 'Saving…' : statsModal.mode === 'edit' ? 'Update Standings' : 'Add Standings'}
                        </button>
                    </>
                }
            >
                <form id="stats-form" onSubmit={handleStatsSubmit}>
                    {formError && (
                        <div className="alert alert-danger py-2 fs-13">{formError}</div>
                    )}

                    <div className="mb-3">
                        <label className="form-label">Team <span className="text-danger">*</span></label>
                        <select
                            name="team"
                            className="form-select"
                            value={statsForm.team}
                            onChange={handleStatsChange}
                            required
                            disabled={statsModal.mode === 'edit'}
                        >
                            <option value="">Select Team</option>
                            {statsModal.mode === 'edit'
                                ? teams
                                      .filter((t) => Number(t.id) === Number(statsForm.team))
                                      .map((t) => (
                                          <option key={t.id} value={t.id}>
                                              {t.name}
                                          </option>
                                      ))
                                : unconfiguredTeams.map((t) => (
                                      <option key={t.id} value={t.id}>
                                          {t.name}
                                      </option>
                                  ))}
                        </select>
                        {statsModal.mode === 'create' && unconfiguredTeams.length === 0 && (
                            <small className="text-danger d-block mt-1">All teams in the selected league filter already have standings entries.</small>
                        )}
                    </div>

                    <div className="row">
                        <div className="col-md-4 mb-3">
                            <label className="form-label">Wins <span className="text-danger">*</span></label>
                            <input
                                type="number"
                                name="w"
                                className="form-control text-center"
                                min="0"
                                value={statsForm.w}
                                onChange={handleStatsChange}
                                required
                            />
                        </div>
                        <div className="col-md-4 mb-3">
                            <label className="form-label">Draws <span className="text-danger">*</span></label>
                            <input
                                type="number"
                                name="d"
                                className="form-control text-center"
                                min="0"
                                value={statsForm.d}
                                onChange={handleStatsChange}
                                required
                            />
                        </div>
                        <div className="col-md-4 mb-3">
                            <label className="form-label">Losses <span className="text-danger">*</span></label>
                            <input
                                type="number"
                                name="l"
                                className="form-control text-center"
                                min="0"
                                value={statsForm.l}
                                onChange={handleStatsChange}
                                required
                            />
                        </div>
                    </div>

                    <div className="row">
                        <div className="col-md-6 mb-3">
                            <label className="form-label">Goals For (GF) <span className="text-danger">*</span></label>
                            <input
                                type="number"
                                name="gf"
                                className="form-control text-center"
                                min="0"
                                value={statsForm.gf}
                                onChange={handleStatsChange}
                                required
                            />
                        </div>
                        <div className="col-md-6 mb-3">
                            <label className="form-label">Goals Against (GA) <span className="text-danger">*</span></label>
                            <input
                                type="number"
                                name="ga"
                                className="form-control text-center"
                                min="0"
                                value={statsForm.ga}
                                onChange={handleStatsChange}
                                required
                            />
                        </div>
                    </div>

                    <div className="row border-top pt-3 bg-light rounded px-2">
                        <div className="col-md-4 mb-3">
                            <label className="form-label text-muted fs-12">Played (MP)</label>
                            <input
                                type="number"
                                name="mp"
                                className="form-control text-center fw-semibold bg-white"
                                value={statsForm.mp}
                                onChange={handleStatsChange}
                                required
                            />
                        </div>
                        <div className="col-md-4 mb-3">
                            <label className="form-label text-muted fs-12">Goal Diff (GD)</label>
                            <input
                                type="number"
                                name="gd"
                                className="form-control text-center fw-semibold bg-white"
                                value={statsForm.gd}
                                onChange={handleStatsChange}
                                required
                            />
                        </div>
                        <div className="col-md-4 mb-3">
                            <label className="form-label text-muted fs-12">Points (Pts)</label>
                            <input
                                type="number"
                                name="pts"
                                className="form-control text-center fw-bold bg-white text-primary"
                                value={statsForm.pts}
                                onChange={handleStatsChange}
                                required
                            />
                        </div>
                    </div>
                </form>
            </Modal>

            {/* Delete Confirmation Modal */}
            <Modal
                show={deleteModal.show}
                onClose={closeDeleteModal}
                title="Delete Standings Entry"
                footer={
                    <>
                        <button type="button" className="btn btn-light" onClick={closeDeleteModal} disabled={submitting}>
                            Cancel
                        </button>
                        <button
                            type="button"
                            className="btn btn-danger"
                            onClick={handleDeleteRecord}
                            disabled={submitting}
                        >
                            {submitting ? 'Deleting…' : 'Delete Record'}
                        </button>
                    </>
                }
            >
                {formError && (
                    <div className="alert alert-danger py-2 fs-13">{formError}</div>
                )}
                <p className="mb-0">
                    Are you sure you want to delete the standings record for <strong>{deleteModal.record?.team?.name}</strong>? This will remove all their wins, draws, goals, and points statistics.
                </p>
            </Modal>
        </div>
    )
}

export default Standings
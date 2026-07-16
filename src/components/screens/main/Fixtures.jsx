import React, { useCallback, useEffect, useState } from 'react'
import { BeatLoader } from 'react-spinners'
import Swal from 'sweetalert2'
import Sidebar from '../../layouts/Sidebar'
import Topbar from '../../layouts/Topbar'
import api, { BASE_URL } from '../../config/api'

const emptyFixtureForm = {
    league: '',
    home_team: '',
    away_team: '',
    status: 'pending',
    referee: '',
    playoff_date: '',
    reschedule_date: '',
    reschedule_reason: '',
}

const emptyStatsForm = {
    home_team_score: '',
    away_team_score: '',
    home_team_penalties: '',
    away_team_penalties: '',
    home_team_yellow_cards: '',
    away_team_yellow_cards: '',
    home_team_red_cards: '',
    away_team_red_cards: '',
    winner: '',
    is_draw: false,
}

const MATCH_STATUSES = [
    { value: 'pending', label: 'Pending' },
    { value: 'played', label: 'Played' },
    { value: 'rescheduled', label: 'Rescheduled' },
]

const getStatusBadgeClass = (status) => {
    const map = {
        played: 'badge-soft-success',
        pending: 'badge-soft-primary',
        rescheduled: 'badge-soft-warning',
    }
    return map[status] ?? 'badge-soft-secondary'
}

const displayValue = (value) => (value?.trim?.() ? value : '—')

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

const formatForDatetimeLocal = (dateStr) => {
    if (!dateStr) return ''
    const date = new Date(dateStr)
    const pad = (n) => String(n).padStart(2, '0')
    const yyyy = date.getFullYear()
    const mm = pad(date.getMonth() + 1)
    const dd = pad(date.getDate())
    const hh = pad(date.getHours())
    const min = pad(date.getMinutes())
    return `${yyyy}-${mm}-${dd}T${hh}:${min}`
}

const toIsoString = (localDtStr) => {
    if (!localDtStr) return null
    try {
        return new Date(localDtStr).toISOString()
    } catch (e) {
        return null
    }
}

const formatDatePretty = (dateStr) => {
    if (!dateStr) return '—'
    const date = new Date(dateStr)
    return date.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    })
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

const TeamBadge = ({ name, logo, size = 'sm' }) => {
    const [logoFailed, setLogoFailed] = useState(false)
    const logoUrl = resolveLogoUrl(logo)
    const avatarClass = size === 'lg' ? 'avatar-lg fs-18' : 'avatar-sm fs-12'

    if (!logoUrl || logoFailed) {
        return (
            <span className={`avatar rounded-circle flex-shrink-0 bg-teal text-white d-inline-flex align-items-center justify-content-center ${avatarClass}`}>
                <span className="fw-semibold">{getInitials(name)}</span>
            </span>
        )
    }

    const imgSize = size === 'lg' ? '40px' : '28px'

    return (
        <span className={`avatar rounded-circle flex-shrink-0 border d-inline-flex align-items-center justify-content-center ${avatarClass}`}>
            <img
                src={logoUrl}
                alt={`${name} logo`}
                className="rounded-circle object-fit-cover"
                style={{ width: imgSize, height: imgSize }}
                onError={() => setLogoFailed(true)}
            />
        </span>
    )
}

const Fixtures = () => {
    const [fixtures, setFixtures] = useState([])
    const [teams, setTeams] = useState([])
    const [leagues, setLeagues] = useState([])
    const [referees, setReferees] = useState([])

    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)
    const [submitting, setSubmitting] = useState(false)
    const [formError, setFormError] = useState(null)

    // Filters
    const [selectedLeagueFilter, setSelectedLeagueFilter] = useState('')
    const [selectedStatusFilter, setSelectedStatusFilter] = useState('all')

    // Modals
    const [fixtureModal, setFixtureModal] = useState({ show: false, mode: 'create' })
    const [deleteModal, setDeleteModal] = useState({ show: false, fixture: null })
    const [statsModal, setStatsModal] = useState({ show: false, fixture: null })

    // Forms
    const [fixtureForm, setFixtureForm] = useState(emptyFixtureForm)
    const [statsForm, setStatsForm] = useState(emptyStatsForm)
    const [editingFixtureId, setEditingFixtureId] = useState(null)

    const fetchFixtures = useCallback(async () => {
        setLoading(true)
        setError(null)
        try {
            const response = await api.get('/fixtures/')
            setFixtures(response.data || [])
        } catch (err) {
            console.error('Failed to fetch fixtures', err)
            setError(getErrorMessage(err, 'Failed to load fixtures. Please try again.'))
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

    const fetchReferees = useCallback(async () => {
        try {
            const response = await api.get('/accounts/users/')
            setReferees(response.data || [])
        } catch (err) {
            console.error('Failed to fetch users', err)
        }
    }, [])

    useEffect(() => {
        fetchFixtures()
        fetchTeams()
        fetchLeagues()
        fetchReferees()
    }, [fetchFixtures, fetchTeams, fetchLeagues, fetchReferees])

    // Modal Operations
    const closeFixtureModal = () => {
        setFixtureModal({ show: false, mode: 'create' })
        setFixtureForm(emptyFixtureForm)
        setEditingFixtureId(null)
        setFormError(null)
    }

    const openCreateFixtureModal = () => {
        setFixtureForm(emptyFixtureForm)
        setEditingFixtureId(null)
        setFormError(null)
        setFixtureModal({ show: true, mode: 'create' })
    }

    const openEditFixtureModal = (fixture) => {
        setFixtureForm({
            league: fixture.league?.id ?? fixture.league ?? '',
            home_team: fixture.home_team?.id ?? fixture.home_team ?? '',
            away_team: fixture.away_team?.id ?? fixture.away_team ?? '',
            status: fixture.status ?? 'pending',
            referee: fixture.referee?.id ?? fixture.referee ?? '',
            playoff_date: formatForDatetimeLocal(fixture.playoff_date),
            reschedule_date: formatForDatetimeLocal(fixture.reschedule_date),
            reschedule_reason: fixture.reschedule_reason ?? '',
        })
        setEditingFixtureId(fixture.id)
        setFormError(null)
        setFixtureModal({ show: true, mode: 'edit' })
    }

    const openDeleteModal = (fixture) => {
        setDeleteModal({ show: true, fixture })
        setFormError(null)
    }

    const closeDeleteModal = () => {
        setDeleteModal({ show: false, fixture: null })
        setFormError(null)
    }

    const openStatsModal = (fixture) => {
        const stats = fixture.stats
        if (stats) {
            const hs = stats.home_team_score ?? ''
            const as_ = stats.away_team_score ?? ''
            const isDraw = hs !== '' && as_ !== '' && Number(hs) === Number(as_)
            let winner = ''
            if (!isDraw && hs !== '' && as_ !== '') {
                winner = Number(hs) > Number(as_)
                    ? (fixture.home_team?.id ?? fixture.home_team ?? '')
                    : (fixture.away_team?.id ?? fixture.away_team ?? '')
            }
            setStatsForm({
                home_team_score: hs,
                away_team_score: as_,
                home_team_penalties: stats.home_team_penalties ?? '',
                away_team_penalties: stats.away_team_penalties ?? '',
                home_team_yellow_cards: stats.home_team_yellow_cards ?? '',
                away_team_yellow_cards: stats.away_team_yellow_cards ?? '',
                home_team_red_cards: stats.home_team_red_cards ?? '',
                away_team_red_cards: stats.away_team_red_cards ?? '',
                winner,
                is_draw: isDraw,
            })
        } else {
            setStatsForm(emptyStatsForm)
        }
        setFormError(null)
        setStatsModal({ show: true, fixture })
    }

    const closeStatsModal = () => {
        setStatsModal({ show: false, fixture: null })
        setStatsForm(emptyStatsForm)
        setFormError(null)
    }

    // Handlers
    const handleFixtureChange = (e) => {
        const { name, value } = e.target
        setFixtureForm((prev) => ({ ...prev, [name]: value }))
    }

    const handleStatsChange = (e) => {
        const { name, value, type, checked } = e.target
        setStatsForm((prev) => {
            const next = { ...prev, [name]: type === 'checkbox' ? checked : value }

            // Auto-derive winner from scores when score inputs change
            if (name === 'home_team_score' || name === 'away_team_score') {
                const fixture = statsModal.fixture
                const hs = Number(name === 'home_team_score' ? value : next.home_team_score)
                const as_ = Number(name === 'away_team_score' ? value : next.away_team_score)
                const bothFilled = (name === 'home_team_score' ? value : next.home_team_score) !== '' &&
                                   (name === 'away_team_score' ? value : next.away_team_score) !== ''
                if (bothFilled) {
                    if (hs === as_) {
                        next.is_draw = true
                        next.winner = ''
                    } else {
                        next.is_draw = false
                        next.winner = hs > as_
                            ? String(fixture?.home_team?.id ?? fixture?.home_team ?? '')
                            : String(fixture?.away_team?.id ?? fixture?.away_team ?? '')
                    }
                }
            }

            // When user manually ticks draw override
            if (name === 'is_draw' && checked) {
                next.winner = ''
            }

            return next
        })
    }

    const handleFixtureSubmit = async (e) => {
        e.preventDefault()
        if (!fixtureForm.league) {
            setFormError('League is required.')
            return
        }
        if (!fixtureForm.home_team || !fixtureForm.away_team) {
            setFormError('Both home and away teams are required.')
            return
        }
        if (Number(fixtureForm.home_team) === Number(fixtureForm.away_team)) {
            setFormError('Home team and Away team cannot be the same.')
            return
        }
        if (!fixtureForm.playoff_date) {
            setFormError('Playoff date is required.')
            return
        }

        setSubmitting(true)
        setFormError(null)

        const postData = {
            league: Number(fixtureForm.league),
            home_team: Number(fixtureForm.home_team),
            away_team: Number(fixtureForm.away_team),
            status: fixtureForm.status,
            referee: fixtureForm.referee ? Number(fixtureForm.referee) : null,
            playoff_date: toIsoString(fixtureForm.playoff_date),
        }

        if (fixtureForm.status === 'rescheduled') {
            postData.reschedule_date = toIsoString(fixtureForm.reschedule_date)
            postData.reschedule_reason = fixtureForm.reschedule_reason.trim()
        }

        try {
            if (fixtureModal.mode === 'edit' && editingFixtureId) {
                await api.patch(`/fixtures/${editingFixtureId}/`, postData)
                await Swal.fire({
                    icon: 'success',
                    title: 'Fixture updated',
                    text: 'The match schedule has been updated successfully.',
                    timer: 2000,
                    showConfirmButton: false,
                })
            } else {
                await api.post('/fixtures/', postData)
                await Swal.fire({
                    icon: 'success',
                    title: 'Fixture created',
                    text: 'The match has been scheduled successfully.',
                    timer: 2000,
                    showConfirmButton: false,
                })
            }
            closeFixtureModal()
            fetchFixtures()
        } catch (err) {
            console.error('Fixture save failed', err)
            setFormError(getErrorMessage(err, 'Failed to save fixture. Please check your inputs.'))
        } finally {
            setSubmitting(false)
        }
    }

    const handleStatsSubmit = async (e) => {
        e.preventDefault()
        const fixture = statsModal.fixture
        if (!fixture) return

        if (statsForm.home_team_score === '' || statsForm.away_team_score === '') {
            setFormError('Scores are required to record match results.')
            return
        }
        if (!statsForm.is_draw && !statsForm.winner) {
            setFormError('Please select the winning team or tick Draw.')
            return
        }

        setSubmitting(true)
        setFormError(null)

        const homeId = fixture.home_team?.id ?? fixture.home_team
        const awayId = fixture.away_team?.id ?? fixture.away_team
        const homeScore = Number(statsForm.home_team_score)
        const awayScore = Number(statsForm.away_team_score)
        const isDraw = statsForm.is_draw || (homeScore === awayScore)
        const winnerId = isDraw ? null : Number(statsForm.winner)
        const loserId = isDraw ? null : (winnerId === homeId ? awayId : homeId)

        const fixtureStatsPayload = {
            home_team_score: homeScore,
            away_team_score: awayScore,
            home_team_penalties: statsForm.home_team_penalties !== '' ? Number(statsForm.home_team_penalties) : null,
            away_team_penalties: statsForm.away_team_penalties !== '' ? Number(statsForm.away_team_penalties) : null,
            home_team_yellow_cards: statsForm.home_team_yellow_cards !== '' ? Number(statsForm.home_team_yellow_cards) : null,
            away_team_yellow_cards: statsForm.away_team_yellow_cards !== '' ? Number(statsForm.away_team_yellow_cards) : null,
            home_team_red_cards: statsForm.home_team_red_cards !== '' ? Number(statsForm.home_team_red_cards) : null,
            away_team_red_cards: statsForm.away_team_red_cards !== '' ? Number(statsForm.away_team_red_cards) : null,
        }

        try {
            // 1. Save fixture match stats
            if (fixture.stats?.id) {
                await api.patch(`/fixtures/stats/${fixture.stats.id}/`, fixtureStatsPayload)
            } else {
                await api.post('/fixtures/stats/', { fixture: fixture.id, ...fixtureStatsPayload })
            }

            // 2. Set fixture status to played
            if (fixture.status !== 'played') {
                await api.patch(`/fixtures/${fixture.id}/`, { status: 'played' })
            }

            // 3. Update MatchStats for both teams automatically
            // Fetch existing MatchStats for both teams
            const matchStatsResp = await api.get('/stats/match-stats/')
            const allMatchStats = matchStatsResp.data || []

            const updateTeamMatchStats = async (teamId, gf, ga, isWin, isDraw_, yellowCards, redCards) => {
                const existing = allMatchStats.find((s) => {
                    const sid = s.team?.id ?? s.team
                    return Number(sid) === Number(teamId)
                })

                if (existing) {
                    // Increment stats on top of what already exists
                    const newMp = (existing.mp ?? 0) + 1
                    const newW  = (existing.w  ?? 0) + (isWin  ? 1 : 0)
                    const newD  = (existing.d  ?? 0) + (isDraw_ ? 1 : 0)
                    const newL  = (existing.l  ?? 0) + (!isWin && !isDraw_ ? 1 : 0)
                    const newGf = (existing.gf ?? 0) + gf
                    const newGa = (existing.ga ?? 0) + ga
                    const newGd = newGf - newGa
                    const newPts = (existing.pts ?? 0) + (isWin ? 3 : isDraw_ ? 1 : 0)
                    const newYellow = (existing.yellow_cards ?? 0) + (yellowCards || 0)
                    const newRed = (existing.red_cards ?? 0) + (redCards || 0)
                    await api.patch(`/stats/match-stats/${existing.id}/`, {
                        mp: newMp, w: newW, d: newD, l: newL,
                        gf: newGf, ga: newGa, gd: newGd, pts: newPts,
                        yellow_cards: newYellow, red_cards: newRed,
                    })
                } else {
                    // Create a new entry
                    const newW  = isWin  ? 1 : 0
                    const newD  = isDraw_ ? 1 : 0
                    const newL  = !isWin && !isDraw_ ? 1 : 0
                    const newGd = gf - ga
                    const newPts = isWin ? 3 : isDraw_ ? 1 : 0
                    await api.post('/stats/match-stats/', {
                        team: teamId,
                        mp: 1, w: newW, d: newD, l: newL,
                        gf, ga, gd: newGd, pts: newPts,
                        yellow_cards: yellowCards || 0,
                        red_cards: redCards || 0,
                    })
                }
            }

            // Home team
            await updateTeamMatchStats(
                homeId,
                homeScore,
                awayScore,
                !isDraw && winnerId === homeId,
                isDraw,
                statsForm.home_team_yellow_cards !== '' ? Number(statsForm.home_team_yellow_cards) : 0,
                statsForm.home_team_red_cards !== '' ? Number(statsForm.home_team_red_cards) : 0,
            )
            // Away team
            await updateTeamMatchStats(
                awayId,
                awayScore,
                homeScore,
                !isDraw && winnerId === awayId,
                isDraw,
                statsForm.away_team_yellow_cards !== '' ? Number(statsForm.away_team_yellow_cards) : 0,
                statsForm.away_team_red_cards !== '' ? Number(statsForm.away_team_red_cards) : 0,
            )

            await Swal.fire({
                icon: 'success',
                title: 'Match result recorded',
                text: 'The result and standings have been updated automatically.',
                timer: 2500,
                showConfirmButton: false,
            })
            closeStatsModal()
            fetchFixtures()
        } catch (err) {
            console.error('Match stats save failed', err)
            setFormError(getErrorMessage(err, 'Failed to save statistics.'))
        } finally {
            setSubmitting(false)
        }
    }

    const handleDeleteFixture = async () => {
        const fixture = deleteModal.fixture
        if (!fixture?.id) return

        setSubmitting(true)
        setFormError(null)

        try {
            await api.delete(`/fixtures/${fixture.id}/`)
            await Swal.fire({
                icon: 'success',
                title: 'Fixture deleted',
                text: 'The fixture has been removed successfully.',
                timer: 2000,
                showConfirmButton: false,
            })
            closeDeleteModal()
            fetchFixtures()
        } catch (err) {
            console.error('Fixture delete failed', err)
            setFormError(getErrorMessage(err, 'Failed to delete fixture.'))
        } finally {
            setSubmitting(false)
        }
    }

    // Filtering logic
    const filteredFixtures = fixtures.filter((f) => {
        const matchesLeague = !selectedLeagueFilter || f.league === Number(selectedLeagueFilter) || f.league?.id === Number(selectedLeagueFilter)
        const matchesStatus = selectedStatusFilter === 'all' || f.status === selectedStatusFilter
        return matchesLeague && matchesStatus
    })

    // Filter teams based on selected league in modal to prevent cross-league fixtures
    const modalLeagueTeams = teams.filter(
        (t) => !fixtureForm.league || t.league === Number(fixtureForm.league) || t.league?.id === Number(fixtureForm.league)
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
                            <h4 className="fw-bold mb-1">Fixtures</h4>
                            <p className="text-muted mb-0 fs-13">
                                Manage league matches, schedules, and scores in Machewe Ward 26
                            </p>
                        </div>
                        <div className="d-flex flex-wrap gap-2">
                            <button
                                type="button"
                                className="btn btn-sm btn-outline-white border"
                                onClick={fetchFixtures}
                                disabled={loading}
                                title="Refresh"
                            >
                                <i className="ti ti-refresh me-1" />
                                Refresh
                            </button>
                            <button
                                type="button"
                                className="btn btn-sm btn-primary"
                                onClick={openCreateFixtureModal}
                                title="Schedule new match"
                            >
                                <i className="ti ti-plus me-1" />
                                Add Fixture
                            </button>
                        </div>
                    </div>

                    {/* Metrics Row */}
                    <div className="row mb-4">
                        <div className="col-md-6 col-xl-3 d-flex">
                            <div className="card flex-fill shadow-sm border-0">
                                <div className="card-body">
                                    <div className="d-flex align-items-center justify-content-between">
                                        <div>
                                            <h6 className="text-muted mb-1 fs-13 fw-semibold">Total Fixtures</h6>
                                            <h3 className="fw-bold mb-0">{fixtures.length}</h3>
                                        </div>
                                        <div className="avatar avatar-md bg-soft-primary text-primary rounded-circle">
                                            <i className="ti ti-calendar-event fs-20" />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="col-md-6 col-xl-3 d-flex">
                            <div className="card flex-fill shadow-sm border-0">
                                <div className="card-body">
                                    <div className="d-flex align-items-center justify-content-between">
                                        <div>
                                            <h6 className="text-muted mb-1 fs-13 fw-semibold">Played Matches</h6>
                                            <h3 className="fw-bold mb-0">{fixtures.filter(f => f.status === 'played').length}</h3>
                                        </div>
                                        <div className="avatar avatar-md bg-soft-success text-success rounded-circle">
                                            <i className="ti ti-ball-football fs-20" />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="col-md-6 col-xl-3 d-flex">
                            <div className="card flex-fill shadow-sm border-0">
                                <div className="card-body">
                                    <div className="d-flex align-items-center justify-content-between">
                                        <div>
                                            <h6 className="text-muted mb-1 fs-13 fw-semibold">Pending Matches</h6>
                                            <h3 className="fw-bold mb-0">{fixtures.filter(f => f.status === 'pending').length}</h3>
                                        </div>
                                        <div className="avatar avatar-md bg-soft-info text-info rounded-circle">
                                            <i className="ti ti-clock fs-20" />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="col-md-6 col-xl-3 d-flex">
                            <div className="card flex-fill shadow-sm border-0">
                                <div className="card-body">
                                    <div className="d-flex align-items-center justify-content-between">
                                        <div>
                                            <h6 className="text-muted mb-1 fs-13 fw-semibold">Rescheduled</h6>
                                            <h3 className="fw-bold mb-0">{fixtures.filter(f => f.status === 'rescheduled').length}</h3>
                                        </div>
                                        <div className="avatar avatar-md bg-soft-warning text-warning rounded-circle">
                                            <i className="ti ti-refresh fs-20" />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Filter Card */}
                    <div className="card mb-4 shadow-sm">
                        <div className="card-body py-3">
                            <div className="row g-3 align-items-center">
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
                                <div className="col-md-4">
                                    <label className="form-label mb-1 fs-12 text-muted uppercase fw-semibold">Filter by Status</label>
                                    <select
                                        className="form-select form-select-sm"
                                        value={selectedStatusFilter}
                                        onChange={(e) => setSelectedStatusFilter(e.target.value)}
                                    >
                                        <option value="all">All Statuses</option>
                                        <option value="pending">Pending</option>
                                        <option value="played">Played</option>
                                        <option value="rescheduled">Rescheduled</option>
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
                                <button type="button" className="btn btn-sm btn-outline-danger ms-2" onClick={fetchFixtures}>
                                    Retry
                                </button>
                            </div>
                        </div>
                    )}

                    {loading ? (
                        <div className="card shadow-sm">
                            <div className="card-body d-flex align-items-center justify-content-center py-5">
                                <BeatLoader color="#198754" size={12} />
                            </div>
                        </div>
                    ) : filteredFixtures.length === 0 && !error ? (
                        <div className="card shadow-sm border-0">
                            <div className="card-body text-center py-5">
                                <div className="avatar avatar-xl bg-light text-muted mx-auto mb-3">
                                    <i className="ti ti-calendar-event fs-32" />
                                </div>
                                <h6 className="fw-semibold mb-1">No fixtures found</h6>
                                <p className="text-muted mb-3">Matches will appear here once they are scheduled in the system.</p>
                                <button type="button" className="btn btn-sm btn-primary" onClick={openCreateFixtureModal}>
                                    <i className="ti ti-plus me-1" />
                                    Schedule First Match
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="row">
                            {filteredFixtures.map((fixture) => (
                                <div key={fixture.id} className="col-lg-6 mb-4">
                                    <div className="card h-100 shadow-sm border-0 overflow-hidden">
                                        {/* Card Header info */}
                                        <div className="bg-light px-3 py-2 border-bottom d-flex align-items-center justify-content-between flex-wrap gap-2">
                                            <span className="text-muted fs-12 fw-medium">
                                                <i className="ti ti-trophy text-warning me-1" />
                                                {fixture.league?.name ?? 'League'}
                                            </span>
                                            <span className={`badge ${getStatusBadgeClass(fixture.status)} px-2 py-1`}>
                                                {fixture.status ? fixture.status.toUpperCase() : 'PENDING'}
                                            </span>
                                        </div>

                                        <div className="card-body py-4">
                                            {/* Teams Grid / Score */}
                                            <div className="d-flex align-items-center justify-content-around text-center mb-3">
                                                {/* Home Team */}
                                                <div className="d-flex flex-column align-items-center px-2" style={{ width: '40%' }}>
                                                    <TeamBadge name={fixture.home_team?.name} logo={fixture.home_team?.logo} size="lg" />
                                                    <h6 className="fw-bold mt-2 mb-0 text-truncate w-100" title={fixture.home_team?.name}>
                                                        {displayValue(fixture.home_team?.name)}
                                                    </h6>
                                                </div>

                                                {/* Score / VS Display */}
                                                <div className="d-flex flex-column align-items-center justify-content-center px-1" style={{ width: '20%' }}>
                                                    {fixture.status === 'played' && fixture.stats ? (
                                                        <div className="score-container">
                                                            <div className="fs-24 fw-bold text-dark lh-1">
                                                                {fixture.stats.home_team_score} – {fixture.stats.away_team_score}
                                                            </div>
                                                            {fixture.stats.home_team_penalties !== null && fixture.stats.away_team_penalties !== null && (
                                                                <small className="text-muted fs-11 mt-1 block">
                                                                    (Pen: {fixture.stats.home_team_penalties} - {fixture.stats.away_team_penalties})
                                                                </small>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <span className="badge bg-secondary-light text-secondary fs-13 px-2 py-1 fw-bold border">
                                                            VS
                                                        </span>
                                                    )}
                                                </div>

                                                {/* Away Team */}
                                                <div className="d-flex flex-column align-items-center px-2" style={{ width: '40%' }}>
                                                    <TeamBadge name={fixture.away_team?.name} logo={fixture.away_team?.logo} size="lg" />
                                                    <h6 className="fw-bold mt-2 mb-0 text-truncate w-100" title={fixture.away_team?.name}>
                                                        {displayValue(fixture.away_team?.name)}
                                                    </h6>
                                                </div>
                                            </div>

                                            {/* Details Section */}
                                            <div className="border-top pt-3 fs-13 text-muted">
                                                <div className="d-flex align-items-center mb-1">
                                                    <i className="ti ti-calendar me-2 fs-16 text-primary" />
                                                    <span>Playoff Date: <strong>{formatDatePretty(fixture.playoff_date)}</strong></span>
                                                </div>
                                                {fixture.referee && (
                                                    <div className="d-flex align-items-center mb-1">
                                                        <i className="ti ti-whistle me-2 fs-16 text-info" />
                                                        <span>Referee: {fixture.referee.name} {fixture.referee.surname}</span>
                                                    </div>
                                                )}
                                                {fixture.status === 'rescheduled' && (
                                                    <div className="bg-warning-light border-start border-warning border-3 p-2 rounded mt-2 text-dark fs-12">
                                                        <div className="fw-bold mb-1">Rescheduled Details:</div>
                                                        <div className="mb-1">New Date: <strong>{formatDatePretty(fixture.reschedule_date)}</strong></div>
                                                        <div>Reason: <em>{fixture.reschedule_reason || 'No reason provided'}</em></div>
                                                    </div>
                                                )}
                                                {fixture.status === 'played' && fixture.stats && (
                                                    <div className="bg-success-light border-start border-success border-3 p-2 rounded mt-2 text-dark fs-12">
                                                        <div className="fw-bold mb-1">Match Stats:</div>
                                                        <div className="row">
                                                            <div className="col-6">
                                                                🟨 Cards: {fixture.stats.home_team_yellow_cards ?? 0} (H) / {fixture.stats.away_team_yellow_cards ?? 0} (A)
                                                            </div>
                                                            <div className="col-6">
                                                                🟥 Cards: {fixture.stats.home_team_red_cards ?? 0} (H) / {fixture.stats.away_team_red_cards ?? 0} (A)
                                                            </div>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Action buttons */}
                                        <div className="card-footer bg-light border-top d-flex justify-content-between gap-1 py-2">
                                            <button
                                                type="button"
                                                className="btn btn-xs btn-outline-success d-inline-flex align-items-center gap-1 py-1"
                                                onClick={() => openStatsModal(fixture)}
                                                title={fixture.stats ? 'Update result & statistics' : 'Record score & statistics'}
                                            >
                                                <i className="ti ti-ball-football" />
                                                {fixture.stats ? 'Edit Stats' : 'Record Score'}
                                            </button>
                                            <div className="d-flex gap-1">
                                                <button
                                                    type="button"
                                                    className="btn btn-xs btn-outline-warning btn-icon"
                                                    onClick={() => openEditFixtureModal(fixture)}
                                                    title="Edit fixture settings"
                                                >
                                                    <i className="ti ti-pencil" />
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn btn-xs btn-outline-danger btn-icon"
                                                    onClick={() => openDeleteModal(fixture)}
                                                    title="Delete fixture"
                                                >
                                                    <i className="ti ti-trash" />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="footer d-flex align-items-center justify-content-between flex-column flex-sm-row row-gap-2 border-top py-2 px-3 mt-4">
                    <p className="text-dark mb-0">
                        {new Date().getFullYear()} © <span className="link-primary">Machewe Ward 26 Football League</span>
                    </p>
                </div>
            </div>

            {/* Create / Edit Fixture Modal */}
            <Modal
                show={fixtureModal.show}
                onClose={closeFixtureModal}
                title={fixtureModal.mode === 'edit' ? 'Edit Fixture' : 'Schedule New Match'}
                footer={
                    <>
                        <button type="button" className="btn btn-light" onClick={closeFixtureModal} disabled={submitting}>
                            Cancel
                        </button>
                        <button
                            type="submit"
                            form="fixture-form"
                            className="btn btn-primary"
                            disabled={submitting}
                        >
                            {submitting ? 'Saving…' : fixtureModal.mode === 'edit' ? 'Update Fixture' : 'Schedule Match'}
                        </button>
                    </>
                }
            >
                <form id="fixture-form" onSubmit={handleFixtureSubmit}>
                    {formError && (
                        <div className="alert alert-danger py-2 fs-13">{formError}</div>
                    )}
                    
                    <div className="mb-3">
                        <label className="form-label">League <span className="text-danger">*</span></label>
                        <select
                            name="league"
                            className="form-select"
                            value={fixtureForm.league}
                            onChange={handleFixtureChange}
                            required
                        >
                            <option value="">Select League</option>
                            {leagues.map((l) => (
                                <option key={l.id} value={l.id}>
                                    {l.name} {l.year ? `(${l.year})` : ''}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="row">
                        <div className="col-md-6 mb-3">
                            <label className="form-label">Home Team <span className="text-danger">*</span></label>
                            <select
                                name="home_team"
                                className="form-select"
                                value={fixtureForm.home_team}
                                onChange={handleFixtureChange}
                                required
                                disabled={!fixtureForm.league}
                            >
                                <option value="">Select Home Team</option>
                                {modalLeagueTeams.map((t) => (
                                    <option key={t.id} value={t.id}>
                                        {t.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="col-md-6 mb-3">
                            <label className="form-label">Away Team <span className="text-danger">*</span></label>
                            <select
                                name="away_team"
                                className="form-select"
                                value={fixtureForm.away_team}
                                onChange={handleFixtureChange}
                                required
                                disabled={!fixtureForm.league}
                            >
                                <option value="">Select Away Team</option>
                                {modalLeagueTeams
                                    .filter((t) => Number(t.id) !== Number(fixtureForm.home_team))
                                    .map((t) => (
                                        <option key={t.id} value={t.id}>
                                            {t.name}
                                        </option>
                                    ))}
                            </select>
                        </div>
                    </div>

                    <div className="row">
                        <div className="col-md-6 mb-3">
                            <label className="form-label">Playoff Date <span className="text-danger">*</span></label>
                            <input
                                type="datetime-local"
                                name="playoff_date"
                                className="form-control"
                                value={fixtureForm.playoff_date}
                                onChange={handleFixtureChange}
                                required
                            />
                        </div>
                        <div className="col-md-6 mb-3">
                            <label className="form-label">Referee</label>
                            <select
                                name="referee"
                                className="form-select"
                                value={fixtureForm.referee}
                                onChange={handleFixtureChange}
                            >
                                <option value="">Select Referee (Optional)</option>
                                {referees.map((r) => (
                                    <option key={r.id} value={r.id}>
                                        {r.name} {r.surname} ({r.role || 'user'})
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="mb-3">
                        <label className="form-label">Status <span className="text-danger">*</span></label>
                        <select
                            name="status"
                            className="form-select"
                            value={fixtureForm.status}
                            onChange={handleFixtureChange}
                            required
                        >
                            {MATCH_STATUSES.map((status) => (
                                <option key={status.value} value={status.value}>
                                    {status.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    {fixtureForm.status === 'rescheduled' && (
                        <div className="border p-3 rounded bg-warning-light mb-3">
                            <h6 className="fw-bold mb-2">Reschedule Information</h6>
                            <div className="mb-3">
                                <label className="form-label">New Playoff Date <span className="text-danger">*</span></label>
                                <input
                                    type="datetime-local"
                                    name="reschedule_date"
                                    className="form-control"
                                    value={fixtureForm.reschedule_date}
                                    onChange={handleFixtureChange}
                                    required={fixtureForm.status === 'rescheduled'}
                                />
                            </div>
                            <div className="mb-0">
                                <label className="form-label">Rescheduling Reason <span className="text-danger">*</span></label>
                                <textarea
                                    name="reschedule_reason"
                                    className="form-control"
                                    rows="2"
                                    placeholder="Enter reason for rescheduling match..."
                                    value={fixtureForm.reschedule_reason}
                                    onChange={handleFixtureChange}
                                    required={fixtureForm.status === 'rescheduled'}
                                />
                            </div>
                        </div>
                    )}
                </form>
            </Modal>

            {/* Record Score / Stats Modal */}
            <Modal
                show={statsModal.show}
                onClose={closeStatsModal}
                title={`Record Match Result: ${statsModal.fixture?.home_team?.name} vs ${statsModal.fixture?.away_team?.name}`}
                style={{ zIndex: 1060 }}
                footer={
                    <>
                        <button type="button" className="btn btn-light" onClick={closeStatsModal} disabled={submitting}>
                            Cancel
                        </button>
                        <button
                            type="submit"
                            form="stats-form"
                            className="btn btn-success"
                            disabled={submitting}
                        >
                            {submitting ? 'Saving Results…' : 'Record Result'}
                        </button>
                    </>
                }
            >
                <form id="stats-form" onSubmit={handleStatsSubmit}>
                    {formError && (
                        <div className="alert alert-danger py-2 fs-13">{formError}</div>
                    )}

                    {/* Score Inputs */}
                    <div className="row mb-3 bg-light py-2 rounded align-items-center">
                        <div className="col-5 text-center">
                            <span className="fs-11 text-muted fw-semibold d-block mb-1">
                                {statsModal.fixture?.home_team?.name ?? 'Home'}
                            </span>
                            <input
                                type="number"
                                name="home_team_score"
                                className="form-control text-center fs-22 fw-bold"
                                min="0"
                                value={statsForm.home_team_score}
                                onChange={handleStatsChange}
                                required
                            />
                        </div>
                        <div className="col-2 text-center fw-bold text-muted fs-18">–</div>
                        <div className="col-5 text-center">
                            <span className="fs-11 text-muted fw-semibold d-block mb-1">
                                {statsModal.fixture?.away_team?.name ?? 'Away'}
                            </span>
                            <input
                                type="number"
                                name="away_team_score"
                                className="form-control text-center fs-22 fw-bold"
                                min="0"
                                value={statsForm.away_team_score}
                                onChange={handleStatsChange}
                                required
                            />
                        </div>
                    </div>

                    {/* Result determination */}
                    {(statsForm.home_team_score !== '' && statsForm.away_team_score !== '') && (
                        <div className="card border-0 bg-soft-info p-3 mb-3 rounded">
                            <div className="d-flex align-items-center justify-content-between">
                                <div>
                                    <h6 className="mb-1 fw-semibold fs-13">Match Outcome</h6>
                                    {statsForm.is_draw ? (
                                        <span className="badge badge-soft-warning fs-12">Draw — 1 point each</span>
                                    ) : statsForm.winner ? (
                                        <span className="badge badge-soft-success fs-12">
                                            <i className="ti ti-trophy me-1" />
                                            {Number(statsForm.winner) === (statsModal.fixture?.home_team?.id ?? statsModal.fixture?.home_team)
                                                ? statsModal.fixture?.home_team?.name
                                                : statsModal.fixture?.away_team?.name} wins — 3 pts
                                        </span>
                                    ) : (
                                        <span className="badge badge-soft-secondary fs-12">Select outcome below</span>
                                    )}
                                </div>
                                <div className="form-check form-switch mb-0">
                                    <input
                                        type="checkbox"
                                        id="is_draw_toggle"
                                        name="is_draw"
                                        className="form-check-input"
                                        checked={statsForm.is_draw}
                                        onChange={handleStatsChange}
                                    />
                                    <label className="form-check-label fs-12 text-muted" htmlFor="is_draw_toggle">
                                        Draw
                                    </label>
                                </div>
                            </div>

                            {!statsForm.is_draw && (
                                <div className="mt-3">
                                    <label className="form-label fs-12 mb-1 text-muted">Winning Team <span className="text-danger">*</span></label>
                                    <div className="d-flex gap-2">
                                        {[statsModal.fixture?.home_team, statsModal.fixture?.away_team].map((team) => {
                                            if (!team) return null
                                            const tid = String(team.id ?? team)
                                            const isSelected = String(statsForm.winner) === tid
                                            return (
                                                <button
                                                    key={tid}
                                                    type="button"
                                                    className={`btn btn-sm flex-fill ${
                                                        isSelected ? 'btn-success' : 'btn-outline-secondary'
                                                    }`}
                                                    onClick={() =>
                                                        setStatsForm((prev) => ({
                                                            ...prev,
                                                            winner: tid,
                                                            is_draw: false,
                                                        }))
                                                    }
                                                >
                                                    {isSelected && <i className="ti ti-trophy me-1" />}
                                                    {team.name}
                                                </button>
                                            )
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Penalty shootout (only visible if scores are equal) */}
                    {statsForm.is_draw && (
                        <div className="row mb-3">
                            <div className="col-6 text-center">
                                <span className="fs-11 text-muted d-block mb-1">Home Penalties</span>
                                <input
                                    type="number"
                                    name="home_team_penalties"
                                    className="form-control text-center"
                                    min="0"
                                    value={statsForm.home_team_penalties}
                                    onChange={handleStatsChange}
                                />
                            </div>
                            <div className="col-6 text-center">
                                <span className="fs-11 text-muted d-block mb-1">Away Penalties</span>
                                <input
                                    type="number"
                                    name="away_team_penalties"
                                    className="form-control text-center"
                                    min="0"
                                    value={statsForm.away_team_penalties}
                                    onChange={handleStatsChange}
                                />
                            </div>
                        </div>
                    )}

                    <div className="card border p-2 mb-3">
                        <h6 className="fw-semibold mb-2 fs-12 text-muted">Yellow Cards</h6>
                        <div className="row">
                            <div className="col-6">
                                <label className="form-label fs-11 mb-1">Home Yellows</label>
                                <input
                                    type="number"
                                    name="home_team_yellow_cards"
                                    className="form-control form-control-sm"
                                    min="0"
                                    value={statsForm.home_team_yellow_cards}
                                    onChange={handleStatsChange}
                                />
                            </div>
                            <div className="col-6">
                                <label className="form-label fs-11 mb-1">Away Yellows</label>
                                <input
                                    type="number"
                                    name="away_team_yellow_cards"
                                    className="form-control form-control-sm"
                                    min="0"
                                    value={statsForm.away_team_yellow_cards}
                                    onChange={handleStatsChange}
                                />
                            </div>
                        </div>
                    </div>

                    <div className="card border p-2 mb-0">
                        <h6 className="fw-semibold mb-2 fs-12 text-muted">Red Cards</h6>
                        <div className="row">
                            <div className="col-6">
                                <label className="form-label fs-11 mb-1">Home Reds</label>
                                <input
                                    type="number"
                                    name="home_team_red_cards"
                                    className="form-control form-control-sm"
                                    min="0"
                                    value={statsForm.home_team_red_cards}
                                    onChange={handleStatsChange}
                                />
                            </div>
                            <div className="col-6">
                                <label className="form-label fs-11 mb-1">Away Reds</label>
                                <input
                                    type="number"
                                    name="away_team_red_cards"
                                    className="form-control form-control-sm"
                                    min="0"
                                    value={statsForm.away_team_red_cards}
                                    onChange={handleStatsChange}
                                />
                            </div>
                        </div>
                    </div>
                </form>
            </Modal>

            {/* Delete Fixture Modal */}
            <Modal
                show={deleteModal.show}
                onClose={closeDeleteModal}
                title="Delete Fixture"
                footer={
                    <>
                        <button type="button" className="btn btn-light" onClick={closeDeleteModal} disabled={submitting}>
                            Cancel
                        </button>
                        <button
                            type="button"
                            className="btn btn-danger"
                            onClick={handleDeleteFixture}
                            disabled={submitting}
                        >
                            {submitting ? 'Deleting…' : 'Delete Fixture'}
                        </button>
                    </>
                }
            >
                {formError && (
                    <div className="alert alert-danger py-2 fs-13">{formError}</div>
                )}
                <p className="mb-0">
                    Are you sure you want to delete the match between <strong>{deleteModal.fixture?.home_team?.name}</strong> and <strong>{deleteModal.fixture?.away_team?.name}</strong>? This action cannot be undone.
                </p>
            </Modal>
        </div>
    )
}

export default Fixtures
import React, { useState, useCallback } from 'react';
import { Link } from 'react-router-dom';

/* ------------------------------------------------------------------ */
/*  League data — Machewe Ward 26 Football League                      */
/* ------------------------------------------------------------------ */
const LEAGUE_NAME = 'Machewe Ward 26 Football League';
const CURRENT_SEASON = '2026 Season';

const leagueStats = {
    total_teams: 12,
    total_players: 168,
    total_matches: 45,
    total_goals: 127,
    completed_count: 42,
    upcoming_count: 8,
    scheduled_count: 3,
    cancelled_count: 1,
    season_matches: 66,
    week_matches: 6,
    goals_change: 12,
    month_goals: 18,
    monthly_data: [
        { month: 'Jan', goals: 14 },
        { month: 'Feb', goals: 22 },
        { month: 'Mar', goals: 19 },
        { month: 'Apr', goals: 26 },
        { month: 'May', goals: 21 },
        { month: 'Jun', goals: 18 },
    ],
    recent_matches: [
        {
            id: 1,
            home_team: 'Machewe United',
            away_team: 'Ward 26 Warriors',
            home_score: 2,
            away_score: 1,
            status: 'completed',
            matchday: 'Matchday 8',
            played_at: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
        },
        {
            id: 2,
            home_team: 'Greenfield FC',
            away_team: 'Sunrise Stars',
            home_score: 0,
            away_score: 0,
            status: 'completed',
            matchday: 'Matchday 8',
            played_at: new Date(Date.now() - 26 * 3600 * 1000).toISOString(),
        },
        {
            id: 3,
            home_team: 'Chibuku Rovers',
            away_team: 'Community FC',
            home_score: 3,
            away_score: 2,
            status: 'completed',
            matchday: 'Matchday 7',
            played_at: new Date(Date.now() - 3 * 86400 * 1000).toISOString(),
        },
        {
            id: 4,
            home_team: 'Eagles FC',
            away_team: 'Highlanders Ward',
            home_score: null,
            away_score: null,
            status: 'upcoming',
            matchday: 'Matchday 9',
            played_at: new Date(Date.now() + 2 * 86400 * 1000).toISOString(),
        },
        {
            id: 5,
            home_team: 'Machewe United',
            away_team: 'Greenfield FC',
            home_score: null,
            away_score: null,
            status: 'scheduled',
            matchday: 'Matchday 9',
            played_at: new Date(Date.now() + 5 * 86400 * 1000).toISOString(),
        },
    ],
    standings: [
        { id: 1, name: 'Machewe United', initials: 'MU', played: 8, won: 6, drawn: 1, lost: 1, gf: 18, ga: 7, points: 19 },
        { id: 2, name: 'Ward 26 Warriors', initials: 'WW', played: 8, won: 5, drawn: 2, lost: 1, gf: 15, ga: 9, points: 17 },
        { id: 3, name: 'Chibuku Rovers', initials: 'CR', played: 8, won: 5, drawn: 1, lost: 2, gf: 14, ga: 10, points: 16 },
        { id: 4, name: 'Sunrise Stars', initials: 'SS', played: 8, won: 4, drawn: 3, lost: 1, gf: 12, ga: 8, points: 15 },
        { id: 5, name: 'Greenfield FC', initials: 'GF', played: 8, won: 3, drawn: 2, lost: 3, gf: 11, ga: 12, points: 11 },
        { id: 6, name: 'Eagles FC', initials: 'EF', played: 8, won: 2, drawn: 3, lost: 3, gf: 9, ga: 11, points: 9 },
    ],
};

/* ------------------------------------------------------------------ */
/*  Tiny helpers                                                       */
/* ------------------------------------------------------------------ */
const statusColor = {
    completed: '#198754',
    upcoming: '#0d6efd',
    scheduled: '#6c757d',
    cancelled: '#dc3545',
};

const statusBadgeClass = {
    completed: 'badge-soft-success',
    upcoming: 'badge-soft-primary',
    scheduled: 'badge-soft-secondary',
    cancelled: 'badge-soft-danger',
};

const avatarColors = ['bg-teal', 'bg-warning', 'bg-orange', 'bg-success', 'bg-info', 'bg-indigo', 'bg-pink'];

const timeAgo = (isoStr) => {
    const diff = (Date.now() - new Date(isoStr).getTime()) / 1000;
    const absDiff = Math.abs(diff);
    const suffix = diff < 0 ? 'from now' : 'ago';
    if (absDiff < 60) return diff < 0 ? 'Soon' : 'Just now';
    if (absDiff < 3600) return `${Math.floor(absDiff / 60)}m ${suffix}`;
    if (absDiff < 86400) return `${Math.floor(absDiff / 3600)}h ${suffix}`;
    return `${Math.floor(absDiff / 86400)}d ${suffix}`;
};

const activityIcon = {
    completed: 'ti-ball-football',
    upcoming: 'ti-calendar-event',
    scheduled: 'ti-clock',
    cancelled: 'ti-x',
};

const activityBg = {
    completed: 'bg-success',
    upcoming: 'bg-primary',
    scheduled: 'bg-secondary',
    cancelled: 'bg-danger',
};

const formatScore = (match) => {
    if (match.status === 'completed') {
        return `${match.home_score} – ${match.away_score}`;
    }
    if (match.status === 'cancelled') return 'Cancelled';
    return 'vs';
};

/* ------------------------------------------------------------------ */
/*  Inline styles                                                      */
/* ------------------------------------------------------------------ */
const styles = {
    miniChart: {
        display: 'flex',
        alignItems: 'flex-end',
        gap: '3px',
        height: '48px',
    },
    bar: (h, color) => ({
        width: '8px',
        height: `${h}%`,
        backgroundColor: color,
        borderRadius: '3px 3px 0 0',
        transition: 'height 0.6s ease',
        minHeight: '4px',
    }),
    donutContainer: {
        position: 'relative',
        width: '200px',
        height: '200px',
        margin: '0 auto 16px',
    },
    donutCenter: {
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%,-50%)',
        textAlign: 'center',
    },
    goalsBar: (pct, color) => ({
        height: '100%',
        width: `${pct}%`,
        backgroundColor: color,
        borderRadius: '4px',
        transition: 'width 0.8s ease',
        minWidth: pct > 0 ? '6px' : '0',
    }),
    goalsBarBg: {
        width: '100%',
        height: '28px',
        backgroundColor: '#f0f0f5',
        borderRadius: '4px',
        overflow: 'hidden',
    },
};

/* ------------------------------------------------------------------ */
/*  CSS-only Donut via conic-gradient                                  */
/* ------------------------------------------------------------------ */
const DonutChart = ({ completed, upcoming, scheduled, cancelled, total }) => {
    if (total === 0) {
        return (
            <div style={styles.donutContainer}>
                <svg viewBox="0 0 200 200" width="200" height="200">
                    <circle cx="100" cy="100" r="80" fill="none" stroke="#e9ecef" strokeWidth="30" />
                </svg>
                <div style={styles.donutCenter}>
                    <h4 className="fw-bold mb-0">0</h4>
                    <small className="text-muted">Matches</small>
                </div>
            </div>
        );
    }
    const pCompleted = (completed / total) * 100;
    const pUpcoming = (upcoming / total) * 100;
    const pScheduled = (scheduled / total) * 100;
    const pCancelled = (cancelled / total) * 100;

    const gradient = `conic-gradient(
        ${statusColor.completed} 0% ${pCompleted}%,
        ${statusColor.upcoming} ${pCompleted}% ${pCompleted + pUpcoming}%,
        ${statusColor.scheduled} ${pCompleted + pUpcoming}% ${pCompleted + pUpcoming + pScheduled}%,
        ${statusColor.cancelled} ${pCompleted + pUpcoming + pScheduled}% 100%
    )`;

    return (
        <div style={styles.donutContainer}>
            <div
                style={{
                    width: '100%',
                    height: '100%',
                    borderRadius: '50%',
                    background: gradient,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                }}
            >
                <div
                    style={{
                        width: '130px',
                        height: '130px',
                        borderRadius: '50%',
                        background: '#fff',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                >
                    <h4 className="fw-bold mb-0">{total}</h4>
                    <small className="text-muted">Matches</small>
                </div>
            </div>
        </div>
    );
};

/* ------------------------------------------------------------------ */
/*  Mini Bar Chart (goals overview)                                    */
/* ------------------------------------------------------------------ */
const MiniBarChart = ({ data }) => {
    const max = Math.max(...data.map((d) => d.goals), 1);
    return (
        <div style={styles.miniChart}>
            {data.map((d, i) => (
                <div
                    key={i}
                    title={`${d.month}: ${d.goals} goals`}
                    style={styles.bar((d.goals / max) * 100, '#198754')}
                />
            ))}
        </div>
    );
};

/* ------------------------------------------------------------------ */
/*  Main Stats component                                               */
/* ------------------------------------------------------------------ */
const Stats = () => {
    const [loading, setLoading] = useState(false);
    const [stats] = useState(leagueStats);

    const fetchStats = useCallback(() => {
        setLoading(true);
        setTimeout(() => setLoading(false), 400);
    }, []);

    if (loading) {
        return (
            <div className="page-wrapper">
                <div className="content pb-0">
                    <div className="d-flex align-items-center justify-content-between mb-4">
                        <h4 className="fw-bold mb-0">{LEAGUE_NAME}</h4>
                    </div>
                    <div className="row">
                        {[1, 2, 3, 4].map((i) => (
                            <div key={i} className="col-md-6 col-xl-3 d-flex">
                                <div className="card flex-fill" style={{ minHeight: '140px' }}>
                                    <div className="card-body d-flex align-items-center justify-content-center">
                                        <div className="spinner-border text-primary" role="status">
                                            <span className="visually-hidden">Loading…</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    const {
        total_teams,
        total_players,
        total_matches,
        total_goals,
        completed_count,
        upcoming_count,
        scheduled_count,
        cancelled_count,
        season_matches,
        week_matches,
        goals_change,
        month_goals,
        monthly_data,
        recent_matches,
        standings,
    } = stats;

    const maxMonthGoals = Math.max(...monthly_data.map((d) => d.goals), 1);

    return (
        <>
            <div className="page-wrapper">
                <div className="content pb-0">
                    {/* Header */}
                    <div className="d-flex align-items-center justify-content-between mb-4">
                        <div>
                            <h4 className="fw-bold mb-1">{LEAGUE_NAME}</h4>
                            <p className="text-muted mb-0 fs-13">
                                {CURRENT_SEASON} — community football across Machewe Ward 26
                            </p>
                        </div>
                        <div className="d-flex gap-2">
                            <button
                                className="btn btn-sm btn-outline-white border"
                                onClick={fetchStats}
                                title="Refresh"
                            >
                                <i className="ti ti-refresh me-1" />
                                Refresh
                            </button>
                            <Link to="/reports" className="btn btn-sm btn-primary">
                                <i className="ti ti-trophy me-1" />
                                View Standings
                            </Link>
                        </div>
                    </div>

                    {/* ─── KPI Cards ─── */}
                    <div className="row">
                        <div className="col-md-6 col-xl-3 d-flex">
                            <div className="card flex-fill">
                                <div className="card-body">
                                    <div className="d-flex align-items-center justify-content-between">
                                        <div>
                                            <div className="avatar avtar-lg bg-teal mb-2">
                                                <i className="ti ti-users-group fs-24 text-white" />
                                            </div>
                                            <h6 className="fs-14 fw-semibold mb-1">Registered Teams</h6>
                                            <h3 className="fw-bold mb-0">{total_teams}</h3>
                                        </div>
                                        <MiniBarChart data={monthly_data} />
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="col-md-6 col-xl-3 d-flex">
                            <div className="card flex-fill">
                                <div className="card-body">
                                    <div className="d-flex align-items-center justify-content-between">
                                        <div>
                                            <div className="avatar avtar-lg bg-warning mb-2">
                                                <i className="ti ti-user fs-24 text-white" />
                                            </div>
                                            <h6 className="fs-14 fw-semibold mb-1">Players</h6>
                                            <h3 className="fw-bold mb-0">{total_players}</h3>
                                        </div>
                                        <span className="badge badge-soft-warning">
                                            ~{Math.round(total_players / total_teams)} per team
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="col-md-6 col-xl-3 d-flex">
                            <div className="card flex-fill">
                                <div className="card-body">
                                    <div className="d-flex align-items-center justify-content-between">
                                        <div>
                                            <div className="avatar avtar-lg bg-orange mb-2">
                                                <i className="ti ti-ball-football fs-24 text-white" />
                                            </div>
                                            <h6 className="fs-14 fw-semibold mb-1">Matches Played</h6>
                                            <h3 className="fw-bold mb-0">{total_matches}</h3>
                                        </div>
                                        <span className="badge badge-soft-primary">
                                            {upcoming_count} upcoming
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="col-md-6 col-xl-3 d-flex">
                            <div className="card flex-fill">
                                <div className="card-body">
                                    <div className="d-flex align-items-center justify-content-between">
                                        <div>
                                            <div className="avatar avtar-lg bg-success mb-2">
                                                <i className="ti ti-target fs-24 text-white" />
                                            </div>
                                            <h6 className="fs-14 fw-semibold mb-1">Goals Scored</h6>
                                            <h3 className="fw-bold mb-0">{total_goals}</h3>
                                        </div>
                                        <div className="text-end">
                                            <span
                                                className={`badge ${
                                                    goals_change >= 0
                                                        ? 'badge-soft-success'
                                                        : 'badge-soft-danger'
                                                }`}
                                            >
                                                <i
                                                    className={`ti ${
                                                        goals_change >= 0
                                                            ? 'ti-trending-up'
                                                            : 'ti-trending-down'
                                                    } me-1`}
                                                />
                                                {goals_change >= 0 ? '+' : ''}
                                                {goals_change}%
                                            </span>
                                            <p className="fs-12 text-muted mb-0 mt-1">vs last month</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* ─── Summary Cards Row ─── */}
                    <div className="row">
                        <div className="col-md-10 col-xl-4 d-flex">
                            <div className="card flex-fill">
                                <div className="card-body">
                                    <div className="d-flex align-items-center justify-content-between">
                                        <div>
                                            <p className="mb-1 text-dark">This Month</p>
                                            <h6 className="fs-16 fw-semibold mb-1">{month_goals} goals</h6>
                                        </div>
                                        <span
                                            className={`badge ${
                                                goals_change >= 0 ? 'badge-soft-success' : 'badge-soft-danger'
                                            }`}
                                        >
                                            <i
                                                className={`ti ${
                                                    goals_change >= 0
                                                        ? 'ti-trending-up'
                                                        : 'ti-trending-down'
                                                } me-1`}
                                            />
                                            {goals_change >= 0 ? '+' : ''}
                                            {goals_change}%
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="col-md-6 col-xl-4 d-flex">
                            <div className="card flex-fill">
                                <div className="card-body">
                                    <div className="d-flex align-items-center justify-content-between">
                                        <div>
                                            <p className="mb-1 text-dark">Completed Matches</p>
                                            <h6 className="fs-16 fw-semibold mb-1">{completed_count}</h6>
                                        </div>
                                        <span className="badge badge-soft-success">
                                            {total_matches > 0
                                                ? Math.round((completed_count / total_matches) * 100)
                                                : 0}
                                            %
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="col-md-6 col-xl-4 d-flex">
                            <div className="card flex-fill">
                                <div className="card-body">
                                    <div className="d-flex align-items-center justify-content-between">
                                        <div>
                                            <p className="mb-1 text-dark">Season Progress</p>
                                            <h6 className="fs-16 fw-semibold mb-1">
                                                {total_matches} / {season_matches} fixtures
                                            </h6>
                                        </div>
                                        <span className="badge badge-soft-primary">{week_matches} this week</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* ─── Charts Row ─── */}
                    <div className="row">
                        <div className="col-md-4 col-xl-4 d-flex">
                            <div className="card flex-fill">
                                <div className="card-header">
                                    <h5 className="fw-bold mb-0">Match Status</h5>
                                </div>
                                <div className="card-body">
                                    <DonutChart
                                        completed={completed_count}
                                        upcoming={upcoming_count}
                                        scheduled={scheduled_count}
                                        cancelled={cancelled_count}
                                        total={total_matches}
                                    />
                                    <div className="row mt-2">
                                        <div className="col-6">
                                            <h6 className="fs-14 mb-3">
                                                <i
                                                    className="ti ti-square-filled me-1"
                                                    style={{ color: statusColor.completed }}
                                                />
                                                Completed ({completed_count})
                                            </h6>
                                            <h6 className="fs-14 mb-0">
                                                <i
                                                    className="ti ti-square-filled me-1"
                                                    style={{ color: statusColor.upcoming }}
                                                />
                                                Upcoming ({upcoming_count})
                                            </h6>
                                        </div>
                                        <div className="col-6">
                                            <h6 className="fs-14 mb-3">
                                                <i
                                                    className="ti ti-square-filled me-1"
                                                    style={{ color: statusColor.scheduled }}
                                                />
                                                Scheduled ({scheduled_count})
                                            </h6>
                                            <h6 className="fs-14 mb-0">
                                                <i
                                                    className="ti ti-square-filled me-1"
                                                    style={{ color: statusColor.cancelled }}
                                                />
                                                Cancelled ({cancelled_count})
                                            </h6>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="col-md-8 col-xl-5 d-flex">
                            <div className="card flex-fill">
                                <div className="card-header">
                                    <h5 className="fw-bold mb-0">Goals Overview</h5>
                                </div>
                                <div className="card-body">
                                    {monthly_data.map((d, i) => (
                                        <div key={i} className="mb-3">
                                            <div className="d-flex justify-content-between mb-1">
                                                <span className="fs-13 text-dark">{d.month}</span>
                                                <span className="fs-13 fw-semibold">{d.goals} goals</span>
                                            </div>
                                            <div style={styles.goalsBarBg}>
                                                <div
                                                    style={styles.goalsBar(
                                                        (d.goals / maxMonthGoals) * 100,
                                                        '#198754'
                                                    )}
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="col-md-12 col-xl-3 d-flex">
                            <div className="card flex-fill">
                                <div className="card-header">
                                    <h6 className="fw-bold mb-0">Quick Stats</h6>
                                </div>
                                <div className="card-body">
                                    <div className="d-flex align-items-center justify-content-between mb-3 pb-3 border-bottom">
                                        <div className="d-flex align-items-center">
                                            <div className="avatar avatar-sm bg-teal text-white d-flex align-items-center justify-content-center rounded-circle me-2">
                                                <i className="ti ti-users-group" />
                                            </div>
                                            <span className="fs-14">Teams</span>
                                        </div>
                                        <span className="badge badge-md badge-soft-teal">{total_teams}</span>
                                    </div>
                                    <div className="d-flex align-items-center justify-content-between mb-3 pb-3 border-bottom">
                                        <div className="d-flex align-items-center">
                                            <div className="avatar avatar-sm bg-success text-white d-flex align-items-center justify-content-center rounded-circle me-2">
                                                <i className="ti ti-ball-football" />
                                            </div>
                                            <span className="fs-14">Completed</span>
                                        </div>
                                        <span className="badge badge-md badge-soft-success">{completed_count}</span>
                                    </div>
                                    <div className="d-flex align-items-center justify-content-between mb-3 pb-3 border-bottom">
                                        <div className="d-flex align-items-center">
                                            <div className="avatar avatar-sm bg-primary text-white d-flex align-items-center justify-content-center rounded-circle me-2">
                                                <i className="ti ti-calendar-event" />
                                            </div>
                                            <span className="fs-14">Upcoming</span>
                                        </div>
                                        <span className="badge badge-md badge-soft-primary">{upcoming_count}</span>
                                    </div>
                                    <div className="d-flex align-items-center justify-content-between mb-3 pb-3 border-bottom">
                                        <div className="d-flex align-items-center">
                                            <div className="avatar avatar-sm bg-secondary text-white d-flex align-items-center justify-content-center rounded-circle me-2">
                                                <i className="ti ti-clock" />
                                            </div>
                                            <span className="fs-14">Scheduled</span>
                                        </div>
                                        <span className="badge badge-md badge-soft-secondary">{scheduled_count}</span>
                                    </div>
                                    <div className="d-flex align-items-center justify-content-between">
                                        <div className="d-flex align-items-center">
                                            <div className="avatar avatar-sm bg-danger text-white d-flex align-items-center justify-content-center rounded-circle me-2">
                                                <i className="ti ti-x" />
                                            </div>
                                            <span className="fs-14">Cancelled</span>
                                        </div>
                                        <span className="badge badge-md badge-soft-danger">{cancelled_count}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* ─── Bottom Row: Recent Matches + Standings ─── */}
                    <div className="row">
                        <div className="col-lg-5 d-flex">
                            <div className="card shadow flex-fill">
                                <div className="card-header d-flex align-items-center justify-content-between">
                                    <h6 className="fw-bold mb-0">Recent Match Activity</h6>
                                    <button
                                        className="btn btn-sm btn-icon btn-outline-white border-0"
                                        onClick={fetchStats}
                                        title="Refresh"
                                    >
                                        <i className="ti ti-refresh" />
                                    </button>
                                </div>
                                <div className="card-body">
                                    {recent_matches.length === 0 ? (
                                        <p className="text-muted text-center py-4">No recent matches.</p>
                                    ) : (
                                        recent_matches.map((match, idx) => (
                                            <div
                                                key={match.id}
                                                className={`d-flex align-items-center justify-content-between ${
                                                    idx < recent_matches.length - 1 ? 'mb-3' : ''
                                                }`}
                                            >
                                                <div className="d-flex align-items-center">
                                                    <span
                                                        className={`avatar avatar-sm avatar-rounded flex-shrink-0 ${
                                                            activityBg[match.status] || 'bg-secondary'
                                                        } text-white d-flex align-items-center justify-content-center`}
                                                    >
                                                        <i className={`ti ${activityIcon[match.status] || 'ti-ball-football'}`} />
                                                    </span>
                                                    <div className="ms-2">
                                                        <h6 className="fs-14 mb-1">
                                                            {match.home_team} vs {match.away_team}
                                                        </h6>
                                                        <p className="fs-13 mb-0 text-truncate" style={{ maxWidth: '200px' }}>
                                                            {match.matchday} — {formatScore(match)}
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="text-end">
                                                    <span className={`badge ${statusBadgeClass[match.status] || 'badge-soft-secondary'} mb-1`}>
                                                        {match.status}
                                                    </span>
                                                    <p className="fs-12 text-muted mb-0">{timeAgo(match.played_at)}</p>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="col-lg-7 d-flex">
                            <div className="card shadow flex-fill">
                                <div className="card-header d-flex align-items-center justify-content-between">
                                    <h6 className="fw-bold mb-0">League Standings</h6>
                                    <Link to="/reports" className="btn btn-sm btn-outline-white">
                                        Full Table
                                    </Link>
                                </div>
                                <div className="card-body">
                                    {standings.length === 0 ? (
                                        <p className="text-muted text-center py-4">No standings data yet.</p>
                                    ) : (
                                        <div className="table-responsive">
                                            <table className="table table-nowrap border">
                                                <thead>
                                                    <tr>
                                                        <th>#</th>
                                                        <th>Team</th>
                                                        <th>P</th>
                                                        <th>W</th>
                                                        <th>D</th>
                                                        <th>L</th>
                                                        <th>GD</th>
                                                        <th>Pts</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {standings.map((team, i) => (
                                                        <tr key={team.id}>
                                                            <td>
                                                                <span
                                                                    className={`badge badge-md badge-soft-${
                                                                        i === 0 ? 'success' : i < 3 ? 'primary' : 'secondary'
                                                                    }`}
                                                                >
                                                                    {i + 1}
                                                                </span>
                                                            </td>
                                                            <td>
                                                                <div className="d-flex align-items-center">
                                                                    <span
                                                                        className={`avatar avatar-sm avatar-rounded ${
                                                                            avatarColors[i % avatarColors.length]
                                                                        } text-white d-flex align-items-center justify-content-center`}
                                                                    >
                                                                        <span className="fs-12 fw-semibold">
                                                                            {team.initials}
                                                                        </span>
                                                                    </span>
                                                                    <div className="ms-2">
                                                                        <h6 className="fs-14 mb-0">{team.name}</h6>
                                                                    </div>
                                                                </div>
                                                            </td>
                                                            <td>{team.played}</td>
                                                            <td>{team.won}</td>
                                                            <td>{team.drawn}</td>
                                                            <td>{team.lost}</td>
                                                            <td>{team.gf - team.ga > 0 ? '+' : ''}{team.gf - team.ga}</td>
                                                            <td>
                                                                <span className="badge badge-md badge-soft-teal fw-semibold">
                                                                    {team.points}
                                                                </span>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="footer d-flex align-items-center justify-content-between flex-column flex-sm-row row-gap-2 border-top py-2 px-3">
                    <p className="text-dark mb-0">
                        {new Date().getFullYear()} © <span className="link-primary">{LEAGUE_NAME}</span>, All Rights Reserved
                    </p>
                </div>
            </div>
        </>
    );
};

export default Stats;

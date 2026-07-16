import React, { useCallback, useEffect, useState } from 'react'
import { BeatLoader } from 'react-spinners'
import Swal from 'sweetalert2'
import Sidebar from '../../layouts/Sidebar'
import Topbar from '../../layouts/Topbar'
import api, { BASE_URL } from '../../config/api'

const emptyTeamForm = { name: '', location: '', league: '', logo: null }
const emptyMemberForm = { name: '', middle_name: '', surname: '', phone: '', team: '', role: 'player', image: null }

const MEMBER_ROLES = [
    { value: 'player', label: 'Player' },
    { value: 'captain', label: 'Captain' },
    { value: 'vice_captain', label: 'Vice Captain' },
    { value: 'coach', label: 'Coach' },
    { value: 'assistant_coach', label: 'Assistant Coach' },
    { value: 'manager', label: 'Manager' },
    { value: 'goalkeeper', label: 'Goalkeeper' },
]

const getRoleLabel = (role) => MEMBER_ROLES.find((r) => r.value === role)?.label ?? displayValue(role)

const getRoleBadgeClass = (role) => {
    const map = {
        captain: 'badge-soft-success',
        vice_captain: 'badge-soft-teal',
        coach: 'badge-soft-warning',
        assistant_coach: 'badge-soft-orange',
        manager: 'badge-soft-info',
        goalkeeper: 'badge-soft-primary',
        player: 'badge-soft-secondary',
    }
    return map[role] ?? 'badge-soft-secondary'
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

const buildTeamFormData = (form, { includeLogo = true } = {}) => {
    const formData = new FormData()
    formData.append('name', form.name.trim())
    formData.append('location', form.location.trim())
    if (form.league) formData.append('league', form.league)
    if (includeLogo && form.logo instanceof File) formData.append('logo', form.logo)
    return formData
}

const buildMemberFormData = (form, { includePhone = true } = {}) => {
    const formData = new FormData()
    formData.append('name', form.name.trim())
    formData.append('middle_name', form.middle_name.trim())
    formData.append('surname', form.surname.trim())
    formData.append('role', form.role || 'player')
    if (includePhone) formData.append('phone', form.phone.trim())
    if (form.team) formData.append('team', form.team)
    if (form.image instanceof File) formData.append('image', form.image)
    return formData
}

const getMemberFullName = (member) =>
    [member.name, member.middle_name, member.surname].filter(Boolean).join(' ') || '—'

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

const TeamLogo = ({ name, logo }) => {
    const [logoFailed, setLogoFailed] = useState(false)
    const logoUrl = resolveLogoUrl(logo)

    if (!logoUrl || logoFailed) {
        return (
            <span className="avatar avatar-lg rounded-circle flex-shrink-0 bg-teal text-white d-flex align-items-center justify-content-center">
                <span className="fs-16 fw-semibold">{getInitials(name)}</span>
            </span>
        )
    }

    return (
        <span className="avatar avatar-lg rounded-circle flex-shrink-0 border">
            <img
                src={logoUrl}
                alt={`${displayValue(name)} logo`}
                className="rounded-circle object-fit-cover"
                style={{ width: '100%', height: '100%' }}
                onError={() => setLogoFailed(true)}
            />
        </span>
    )
}

const MemberAvatar = ({ member }) => {
    const [imageFailed, setImageFailed] = useState(false)
    const fullName = getMemberFullName(member)
    const imageUrl = resolveLogoUrl(member.image)

    if (!imageUrl || imageFailed) {
        return (
            <span className="avatar avatar-sm rounded-circle bg-info text-white d-flex align-items-center justify-content-center">
                <span className="fs-12 fw-semibold">{getInitials(fullName)}</span>
            </span>
        )
    }

    return (
        <span className="avatar avatar-sm rounded-circle border">
            <img
                src={imageUrl}
                alt={fullName}
                className="rounded-circle object-fit-cover"
                style={{ width: '100%', height: '100%' }}
                onError={() => setImageFailed(true)}
            />
        </span>
    )
}

const Teams = () => {
    const [teams, setTeams] = useState([])
    const [leagues, setLeagues] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)
    const [submitting, setSubmitting] = useState(false)
    const [formError, setFormError] = useState(null)

    const [teamModal, setTeamModal] = useState({ show: false, mode: 'create', quick: false })
    const [memberModal, setMemberModal] = useState({ show: false, mode: 'create' })
    const [deleteModal, setDeleteModal] = useState({ show: false, team: null })
    const [deleteMemberModal, setDeleteMemberModal] = useState({ show: false, member: null })
    const [membersModal, setMembersModal] = useState({ show: false, team: null })
    const [teamMembers, setTeamMembers] = useState([])
    const [membersLoading, setMembersLoading] = useState(false)
    const [membersError, setMembersError] = useState(null)

    const [teamForm, setTeamForm] = useState(emptyTeamForm)
    const [memberForm, setMemberForm] = useState(emptyMemberForm)
    const [editingTeamId, setEditingTeamId] = useState(null)
    const [editingMemberId, setEditingMemberId] = useState(null)

    const fetchTeams = useCallback(async () => {
        setLoading(true)
        setError(null)
        try {
            const response = await api.get('/leagues/teams/')
            const data = response.data
            setTeams(Array.isArray(data) ? data : (data?.results ?? []))
        } catch (err) {
            console.error('Failed to fetch teams', err)
            setError(getErrorMessage(err, 'Failed to load teams. Please try again.'))
        } finally {
            setLoading(false)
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

    const fetchTeamMembers = useCallback(async (teamId) => {
        setMembersLoading(true)
        setMembersError(null)
        try {
            const response = await api.get('/leagues/team-members/')
            const data = response.data
            const allMembers = Array.isArray(data) ? data : (data?.results ?? [])
            setTeamMembers(
                allMembers.filter(
                    (member) => member.team === teamId || member.team?.id === teamId
                )
            )
        } catch (err) {
            console.error('Failed to fetch team members', err)
            setMembersError(getErrorMessage(err, 'Failed to load team members. Please try again.'))
            setTeamMembers([])
        } finally {
            setMembersLoading(false)
        }
    }, [])

    useEffect(() => {
        fetchTeams()
        fetchLeagues()
    }, [fetchTeams, fetchLeagues])

    const closeTeamModal = () => {
        setTeamModal({ show: false, mode: 'create', quick: false })
        setTeamForm(emptyTeamForm)
        setEditingTeamId(null)
        setFormError(null)
    }

    const closeMemberModal = () => {
        setMemberModal({ show: false, mode: 'create' })
        setMemberForm(emptyMemberForm)
        setEditingMemberId(null)
        setFormError(null)
    }

    const openCreateTeamModal = (quick = false) => {
        setTeamForm(emptyTeamForm)
        setEditingTeamId(null)
        setFormError(null)
        setTeamModal({ show: true, mode: 'create', quick })
    }

    const openEditTeamModal = (team) => {
        setTeamForm({
            name: team.name ?? '',
            location: team.location ?? '',
            league: team.league ?? '',
            logo: null,
        })
        setEditingTeamId(team.id)
        setFormError(null)
        setTeamModal({ show: true, mode: 'edit', quick: false })
    }

    const openAddMemberModal = (teamId = '') => {
        setMemberForm({ ...emptyMemberForm, team: teamId ? String(teamId) : '' })
        setEditingMemberId(null)
        setFormError(null)
        setMemberModal({ show: true, mode: 'create' })
    }

    const openEditMemberModal = (member) => {
        setMemberForm({
            name: member.name ?? '',
            middle_name: member.middle_name ?? '',
            surname: member.surname ?? '',
            phone: '',
            team: String(member.team?.id ?? member.team ?? ''),
            role: member.role ?? 'player',
            image: null,
        })
        setEditingMemberId(member.id)
        setFormError(null)
        setMemberModal({ show: true, mode: 'edit' })
    }

    const openDeleteMemberModal = (member) => {
        setDeleteMemberModal({ show: true, member })
        setFormError(null)
    }

    const closeDeleteMemberModal = () => {
        setDeleteMemberModal({ show: false, member: null })
        setFormError(null)
    }

    const openViewMembersModal = (team) => {
        setMembersModal({ show: true, team })
        fetchTeamMembers(team.id)
    }

    const closeMembersModal = () => {
        setMembersModal({ show: false, team: null })
        setTeamMembers([])
        setMembersError(null)
    }

    const openDeleteModal = (team) => {
        setDeleteModal({ show: true, team })
        setFormError(null)
    }

    const closeDeleteModal = () => {
        setDeleteModal({ show: false, team: null })
        setFormError(null)
    }

    const handleTeamChange = (e) => {
        const { name, value, files } = e.target
        if (name === 'logo') {
            setTeamForm((prev) => ({ ...prev, logo: files?.[0] ?? null }))
            return
        }
        setTeamForm((prev) => ({ ...prev, [name]: value }))
    }

    const handleMemberChange = (e) => {
        const { name, value, files } = e.target
        if (name === 'image') {
            setMemberForm((prev) => ({ ...prev, image: files?.[0] ?? null }))
            return
        }
        setMemberForm((prev) => ({ ...prev, [name]: value }))
    }

    const handleTeamSubmit = async (e) => {
        e.preventDefault()
        if (!teamForm.name.trim()) {
            setFormError('Team name is required.')
            return
        }
        if (!teamForm.location.trim()) {
            setFormError('Location is required.')
            return
        }

        setSubmitting(true)
        setFormError(null)
        try {
            const formData = buildTeamFormData(teamForm, { includeLogo: !teamModal.quick })

            if (teamModal.mode === 'edit' && editingTeamId) {
                await api.patch(`/leagues/teams/${editingTeamId}/`, formData)
                await Swal.fire({
                    icon: 'success',
                    title: 'Team updated',
                    text: `${teamForm.name} has been updated successfully.`,
                    timer: 2000,
                    showConfirmButton: false,
                })
            } else {
                await api.post('/leagues/teams/', formData)
                await Swal.fire({
                    icon: 'success',
                    title: 'Team created',
                    text: `${teamForm.name} has been registered successfully.`,
                    timer: 2000,
                    showConfirmButton: false,
                })
            }

            closeTeamModal()
            fetchTeams()
        } catch (err) {
            console.error('Team save failed', err)
            setFormError(getErrorMessage(err, 'Failed to save team. Please try again.'))
        } finally {
            setSubmitting(false)
        }
    }

    const handleMemberSubmit = async (e) => {
        e.preventDefault()
        if (!memberForm.name.trim() || !memberForm.surname.trim()) {
            setFormError('First name and surname are required.')
            return
        }
        if (!memberForm.team) {
            setFormError('Please select a team.')
            return
        }

        setSubmitting(true)
        setFormError(null)
        const isEdit = memberModal.mode === 'edit' && editingMemberId
        const memberName = `${memberForm.name} ${memberForm.surname}`.trim()

        try {
            if (isEdit) {
                await api.patch(
                    `/leagues/team-members/${editingMemberId}/`,
                    buildMemberFormData(memberForm, { includePhone: false })
                )
                await Swal.fire({
                    icon: 'success',
                    title: 'Member updated',
                    text: `${memberName} has been updated successfully.`,
                    timer: 2000,
                    showConfirmButton: false,
                })
            } else {
                await api.post('/leagues/team-members/', buildMemberFormData(memberForm))
                await Swal.fire({
                    icon: 'success',
                    title: 'Member added',
                    text: `${memberName} has been added to the team.`,
                    timer: 2000,
                    showConfirmButton: false,
                })
            }

            closeMemberModal()
            if (membersModal.show && membersModal.team?.id) {
                fetchTeamMembers(membersModal.team.id)
            }
        } catch (err) {
            console.error('Member save failed', err)
            setFormError(
                getErrorMessage(err, `Failed to ${isEdit ? 'update' : 'add'} team member. Please try again.`)
            )
        } finally {
            setSubmitting(false)
        }
    }

    const handleDeleteMember = async () => {
        if (!deleteMemberModal.member?.id) return

        setSubmitting(true)
        setFormError(null)
        const memberName = getMemberFullName(deleteMemberModal.member)

        try {
            await api.delete(`/leagues/team-members/${deleteMemberModal.member.id}/`)
            await Swal.fire({
                icon: 'success',
                title: 'Member deleted',
                text: `${memberName} has been removed from the team.`,
                timer: 2000,
                showConfirmButton: false,
            })
            closeDeleteMemberModal()
            if (membersModal.show && membersModal.team?.id) {
                fetchTeamMembers(membersModal.team.id)
            }
        } catch (err) {
            console.error('Member delete failed', err)
            setFormError(getErrorMessage(err, 'Failed to delete team member. Please try again.'))
        } finally {
            setSubmitting(false)
        }
    }

    const handleDeleteTeam = async () => {
        if (!deleteModal.team?.id) return

        setSubmitting(true)
        setFormError(null)
        try {
            await api.delete(`/leagues/teams/${deleteModal.team.id}/`)
            await Swal.fire({
                icon: 'success',
                title: 'Team deleted',
                text: `${deleteModal.team.name} has been removed.`,
                timer: 2000,
                showConfirmButton: false,
            })
            closeDeleteModal()
            fetchTeams()
        } catch (err) {
            console.error('Team delete failed', err)
            setFormError(getErrorMessage(err, 'Failed to delete team. Please try again.'))
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <div data-sidebar-skin="dark" data-header-skin="light" data-navbar-brand-skin="dark" data-sidebar-state="expand">
            <Topbar />
            <Sidebar />

            <div className="page-wrapper">
                <div className="content pb-0">
                    <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-4">
                        <div>
                            <h4 className="fw-bold mb-1">Teams</h4>
                            <p className="text-muted mb-0 fs-13">
                                Registered teams in Machewe Ward 26 Football League
                            </p>
                        </div>
                        <div className="d-flex flex-wrap gap-2">
                            <button
                                type="button"
                                className="btn btn-sm btn-outline-white border"
                                onClick={fetchTeams}
                                disabled={loading}
                                title="Refresh"
                            >
                                <i className="ti ti-refresh me-1" />
                                Refresh
                            </button>
                            <button
                                type="button"
                                className="btn btn-sm btn-outline-primary"
                                onClick={() => openCreateTeamModal(true)}
                                title="Quick add team"
                            >
                                <i className="ti ti-bolt me-1" />
                                Quick Add Team
                            </button>
                            <button
                                type="button"
                                className="btn btn-sm btn-primary"
                                onClick={() => openCreateTeamModal(false)}
                                title="Add new team"
                            >
                                <i className="ti ti-plus me-1" />
                                Add Team
                            </button>
                        </div>
                    </div>

                    {error && (
                        <div className="alert alert-danger d-flex align-items-center" role="alert">
                            <i className="ti ti-alert-circle fs-20 me-2" />
                            <div>
                                {error}{' '}
                                <button type="button" className="btn btn-sm btn-outline-danger ms-2" onClick={fetchTeams}>
                                    Retry
                                </button>
                            </div>
                        </div>
                    )}

                    {loading ? (
                        <div className="card">
                            <div className="card-body d-flex align-items-center justify-content-center py-5">
                                <BeatLoader color="#198754" size={12} />
                            </div>
                        </div>
                    ) : teams.length === 0 && !error ? (
                        <div className="card">
                            <div className="card-body text-center py-5">
                                <div className="avatar avatar-xl bg-light text-muted mx-auto mb-3">
                                    <i className="ti ti-users-group fs-24" />
                                </div>
                                <h6 className="fw-semibold mb-1">No teams found</h6>
                                <p className="text-muted mb-3">Teams will appear here once they are registered in the league.</p>
                                <button type="button" className="btn btn-sm btn-primary" onClick={() => openCreateTeamModal(false)}>
                                    <i className="ti ti-plus me-1" />
                                    Add First Team
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="row">
                            {teams.map((team) => (
                                <div key={team.id ?? team.name} className="col-md-6 col-xl-4 d-flex">
                                    <div className="card flex-fill">
                                        <div className="card-body">
                                            <div className="d-flex align-items-start gap-3">
                                                <TeamLogo name={team.name} logo={team.logo} />
                                                <div className="flex-grow-1 overflow-hidden">
                                                    <div className="d-flex align-items-start justify-content-between gap-2">
                                                        <div className="overflow-hidden">
                                                            <h6 className="fw-bold mb-1 text-truncate">{displayValue(team.name)}</h6>
                                                            <p className="text-muted mb-0 fs-13">
                                                                <i className="ti ti-map-pin me-1" />
                                                                {displayValue(team.location)}
                                                            </p>
                                                        </div>
                                                        <div className="d-flex gap-1 flex-shrink-0">
                                                            <button
                                                                type="button"
                                                                className="btn btn-sm btn-icon btn-outline-primary"
                                                                title="Add team member"
                                                                onClick={() => openAddMemberModal(team.id)}
                                                            >
                                                                <i className="ti ti-user-plus" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="btn btn-sm btn-icon btn-outline-warning"
                                                                title="Edit team"
                                                                onClick={() => openEditTeamModal(team)}
                                                            >
                                                                <i className="ti ti-pencil" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="btn btn-sm btn-icon btn-outline-danger"
                                                                title="Delete team"
                                                                onClick={() => openDeleteModal(team)}
                                                            >
                                                                <i className="ti ti-trash" />
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                className="btn btn-primary w-100 mt-3 py-2 fw-semibold"
                                                onClick={() => openViewMembersModal(team)}
                                            >
                                                <i className="ti ti-users me-2 fs-18" />
                                                View Team Members
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="footer d-flex align-items-center justify-content-between flex-column flex-sm-row row-gap-2 border-top py-2 px-3">
                    <p className="text-dark mb-0">
                        {new Date().getFullYear()} © <span className="link-primary">Machewe Ward 26 Football League</span>
                    </p>
                </div>
            </div>

            {/* Create / Edit Team Modal */}
            <Modal
                show={teamModal.show}
                onClose={closeTeamModal}
                title={
                    teamModal.mode === 'edit'
                        ? 'Edit Team'
                        : teamModal.quick
                          ? 'Quick Add Team'
                          : 'Add New Team'
                }
                footer={
                    <>
                        <button type="button" className="btn btn-light" onClick={closeTeamModal} disabled={submitting}>
                            Cancel
                        </button>
                        <button
                            type="submit"
                            form="team-form"
                            className="btn btn-primary"
                            disabled={submitting}
                        >
                            {submitting ? 'Saving…' : teamModal.mode === 'edit' ? 'Update Team' : 'Create Team'}
                        </button>
                    </>
                }
            >
                <form id="team-form" onSubmit={handleTeamSubmit}>
                    {formError && (
                        <div className="alert alert-danger py-2 fs-13">{formError}</div>
                    )}
                    <div className="mb-3">
                        <label className="form-label">Team Name <span className="text-danger">*</span></label>
                        <input
                            type="text"
                            name="name"
                            className="form-control"
                            value={teamForm.name}
                            onChange={handleTeamChange}
                            placeholder="e.g. Machewe United"
                            required
                        />
                    </div>
                    <div className="mb-3">
                        <label className="form-label">Location <span className="text-danger">*</span></label>
                        <input
                            type="text"
                            name="location"
                            className="form-control"
                            value={teamForm.location}
                            onChange={handleTeamChange}
                            placeholder="e.g. Machewe Ward 26"
                            required
                        />
                    </div>
                    {!teamModal.quick && (
                        <>
                            <div className="mb-3">
                                <label className="form-label">League</label>
                                <select
                                    name="league"
                                    className="form-select"
                                    value={teamForm.league}
                                    onChange={handleTeamChange}
                                >
                                    <option value="">Select league (optional)</option>
                                    {leagues.map((league) => (
                                        <option key={league.id} value={league.id}>
                                            {league.name} {league.year ? `(${league.year})` : ''}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="mb-0">
                                <label className="form-label">Team Logo</label>
                                <input
                                    type="file"
                                    name="logo"
                                    className="form-control"
                                    accept="image/*"
                                    onChange={handleTeamChange}
                                />
                                {teamModal.mode === 'edit' && (
                                    <small className="text-muted">Leave empty to keep the current logo.</small>
                                )}
                            </div>
                        </>
                    )}
                </form>
            </Modal>

            {/* View Team Members Modal */}
            <Modal
                show={membersModal.show}
                onClose={closeMembersModal}
                size="modal-lg"
                title={`${membersModal.team?.name ?? 'Team'} — Members`}
                footer={
                    <>
                        <button type="button" className="btn btn-light" onClick={closeMembersModal}>
                            Close
                        </button>
                        <button
                            type="button"
                            className="btn btn-outline-primary"
                            onClick={() => membersModal.team && fetchTeamMembers(membersModal.team.id)}
                            disabled={membersLoading}
                        >
                            <i className="ti ti-refresh me-1" />
                            Refresh
                        </button>
                        <button
                            type="button"
                            className="btn btn-primary"
                            onClick={() => openAddMemberModal(membersModal.team?.id)}
                        >
                            <i className="ti ti-user-plus me-1" />
                            Add Member
                        </button>
                    </>
                }
            >
                {membersError && (
                    <div className="alert alert-danger py-2 fs-13">{membersError}</div>
                )}

                {membersLoading ? (
                    <div className="d-flex align-items-center justify-content-center py-5">
                        <BeatLoader color="#198754" size={12} />
                    </div>
                ) : teamMembers.length === 0 && !membersError ? (
                    <div className="text-center py-4">
                        <div className="avatar avatar-lg bg-light text-muted mx-auto mb-3">
                            <i className="ti ti-users fs-20" />
                        </div>
                        <h6 className="fw-semibold mb-1">No members yet</h6>
                        <p className="text-muted mb-0 fs-13">
                            This team has no registered players. Use Add Member to register one.
                        </p>
                    </div>
                ) : (
                    <div className="table-responsive">
                        <table className="table table-hover align-middle mb-0">
                            <thead>
                                <tr>
                                    <th>Player</th>
                                    <th>Full Name</th>
                                    <th>Role</th>
                                    <th className="text-end">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {teamMembers.map((member) => (
                                    <tr key={member.id ?? getMemberFullName(member)}>
                                        <td>
                                            <MemberAvatar member={member} />
                                        </td>
                                        <td className="fw-medium">{getMemberFullName(member)}</td>
                                        <td>
                                            <span className={`badge ${getRoleBadgeClass(member.role)}`}>
                                                {getRoleLabel(member.role)}
                                            </span>
                                        </td>
                                        <td className="text-end">
                                            <div className="d-inline-flex gap-1">
                                                <button
                                                    type="button"
                                                    className="btn btn-sm btn-icon btn-outline-warning"
                                                    title="Edit member"
                                                    onClick={() => openEditMemberModal(member)}
                                                >
                                                    <i className="ti ti-pencil" />
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn btn-sm btn-icon btn-outline-danger"
                                                    title="Delete member"
                                                    onClick={() => openDeleteMemberModal(member)}
                                                >
                                                    <i className="ti ti-trash" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Modal>

            {/* Add / Edit Team Member Modal */}
            <Modal
                show={memberModal.show}
                onClose={closeMemberModal}
                title={memberModal.mode === 'edit' ? 'Edit Team Member' : 'Add Team Member'}
                style={{ zIndex: 1060 }}
                footer={
                    <>
                        <button type="button" className="btn btn-light" onClick={closeMemberModal} disabled={submitting}>
                            Cancel
                        </button>
                        <button
                            type="submit"
                            form="member-form"
                            className="btn btn-primary"
                            disabled={submitting}
                        >
                            {submitting
                                ? 'Saving…'
                                : memberModal.mode === 'edit'
                                  ? 'Update Member'
                                  : 'Add Member'}
                        </button>
                    </>
                }
            >
                <form id="member-form" onSubmit={handleMemberSubmit}>
                    {formError && (
                        <div className="alert alert-danger py-2 fs-13">{formError}</div>
                    )}
                    <div className="mb-3">
                        <label className="form-label">Team <span className="text-danger">*</span></label>
                        <select
                            name="team"
                            className="form-select"
                            value={memberForm.team}
                            onChange={handleMemberChange}
                            required
                        >
                            <option value="">Select team</option>
                            {teams.map((team) => (
                                <option key={team.id} value={team.id}>
                                    {team.name}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="row">
                        <div className="col-md-6 mb-3">
                            <label className="form-label">First Name <span className="text-danger">*</span></label>
                            <input
                                type="text"
                                name="name"
                                className="form-control"
                                value={memberForm.name}
                                onChange={handleMemberChange}
                                required
                            />
                        </div>
                        <div className="col-md-6 mb-3">
                            <label className="form-label">Middle Name</label>
                            <input
                                type="text"
                                name="middle_name"
                                className="form-control"
                                value={memberForm.middle_name}
                                onChange={handleMemberChange}
                            />
                        </div>
                    </div>
                    <div className="mb-3">
                        <label className="form-label">Surname <span className="text-danger">*</span></label>
                        <input
                            type="text"
                            name="surname"
                            className="form-control"
                            value={memberForm.surname}
                            onChange={handleMemberChange}
                            required
                        />
                    </div>
                    <div className="mb-3">
                        <label className="form-label">Role <span className="text-danger">*</span></label>
                        <select
                            name="role"
                            className="form-select"
                            value={memberForm.role}
                            onChange={handleMemberChange}
                            required
                        >
                            {MEMBER_ROLES.map((role) => (
                                <option key={role.value} value={role.value}>
                                    {role.label}
                                </option>
                            ))}
                        </select>
                    </div>
                    {memberModal.mode === 'create' && (
                        <div className="mb-3">
                            <label className="form-label">Phone (WhatsApp)</label>
                            <input
                                type="tel"
                                name="phone"
                                className="form-control"
                                value={memberForm.phone}
                                onChange={handleMemberChange}
                                placeholder="+263..."
                            />
                            <small className="text-muted">Login credentials will be sent via WhatsApp.</small>
                        </div>
                    )}
                    <div className="mb-0">
                        <label className="form-label">Player Photo</label>
                        <input
                            type="file"
                            name="image"
                            className="form-control"
                            accept="image/*"
                            onChange={handleMemberChange}
                        />
                        {memberModal.mode === 'edit' && (
                            <small className="text-muted">Leave empty to keep the current photo.</small>
                        )}
                    </div>
                </form>
            </Modal>

            {/* Delete Team Member Modal */}
            <Modal
                show={deleteMemberModal.show}
                onClose={closeDeleteMemberModal}
                title="Delete Team Member"
                style={{ zIndex: 1060 }}
                footer={
                    <>
                        <button type="button" className="btn btn-light" onClick={closeDeleteMemberModal} disabled={submitting}>
                            Cancel
                        </button>
                        <button
                            type="button"
                            className="btn btn-danger"
                            onClick={handleDeleteMember}
                            disabled={submitting}
                        >
                            {submitting ? 'Deleting…' : 'Delete Member'}
                        </button>
                    </>
                }
            >
                {formError && (
                    <div className="alert alert-danger py-2 fs-13">{formError}</div>
                )}
                <p className="mb-0">
                    Are you sure you want to remove <strong>{getMemberFullName(deleteMemberModal.member ?? {})}</strong> from the team? This action cannot be undone.
                </p>
            </Modal>

            {/* Delete Team Modal */}
            <Modal
                show={deleteModal.show}
                onClose={closeDeleteModal}
                title="Delete Team"
                footer={
                    <>
                        <button type="button" className="btn btn-light" onClick={closeDeleteModal} disabled={submitting}>
                            Cancel
                        </button>
                        <button
                            type="button"
                            className="btn btn-danger"
                            onClick={handleDeleteTeam}
                            disabled={submitting}
                        >
                            {submitting ? 'Deleting…' : 'Delete Team'}
                        </button>
                    </>
                }
            >
                {formError && (
                    <div className="alert alert-danger py-2 fs-13">{formError}</div>
                )}
                <p className="mb-0">
                    Are you sure you want to delete <strong>{deleteModal.team?.name}</strong>? This action cannot be undone and will remove all associated team members.
                </p>
            </Modal>
        </div>
    )
}

export default Teams

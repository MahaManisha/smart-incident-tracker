import React, { useState, useEffect, useMemo } from 'react';
import Layout from '../components/common/Layout';
import Button from '../components/common/Button';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { getOnCallSchedules, createOnCallSchedule, deleteOnCallSchedule, getCurrentOnCall } from '../api/onCallApi';
import { getAllUsers } from '../api/userApi';
import { toast } from 'react-toastify';
import {
    FaUserClock,
    FaCalendarAlt,
    FaCalendarPlus,
    FaTrashAlt,
    FaExchangeAlt,
    FaShieldAlt,
    FaPhoneAlt,
    FaChevronLeft,
    FaChevronRight,
    FaUserPlus,
    FaHistory,
    FaTimes,
    FaClock
} from 'react-icons/fa';
import { formatDateTime, formatTime, calculateTimeRemaining } from '../utils/formatters';
import { useAuth } from '../contexts/AuthContext';
import { Calendar, momentLocalizer } from 'react-big-calendar';
import moment from 'moment';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import './OnCallPage.css';

const localizer = momentLocalizer(moment);

const TIER_META = {
    PRIMARY: {
        code: 'L1',
        title: 'Primary L1',
        subtitle: 'First-line responders',
        variant: 'primary'
    },
    SECONDARY: {
        code: 'L2',
        title: 'Secondary L2',
        subtitle: 'Backup responders',
        variant: 'secondary'
    },
    TERTIARY: {
        code: 'L3',
        title: 'Tertiary L3',
        subtitle: 'Senior escalation contacts',
        variant: 'tertiary'
    }
};

const toLocalDateTimeInput = (dateValue) => {
    const date = new Date(dateValue);
    if (Number.isNaN(date.getTime())) return '';
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

const formatShiftDuration = (start, end) => {
    const mins = Math.max(0, Math.round((new Date(end) - new Date(start)) / 60000));
    if (mins < 60) return `${mins}m`;
    const hours = Math.floor(mins / 60);
    const rem = mins % 60;
    return rem > 0 ? `${hours}h ${rem}m` : `${hours}h`;
};

const formatShiftWindow = (start, end) => {
    const startDate = new Date(start);
    const endDate = new Date(end);
    const sameDay = startDate.toDateString() === endDate.toDateString();
    if (sameDay) {
        return `${formatDateTime(startDate)} – ${formatTime(endDate)}`;
    }
    return `${formatDateTime(startDate)} – ${formatDateTime(endDate)}`;
};

const CalendarToolbar = ({ label, view, onNavigate, onView }) => (
    <div className="calendar-toolbar">
        <div className="toolbar-nav-group">
            <button type="button" className="cal-btn cal-btn-today" onClick={() => onNavigate('TODAY')}>
                Today
            </button>
            <div className="cal-nav-arrows">
                <button
                    type="button"
                    className="cal-btn cal-btn-icon"
                    onClick={() => onNavigate('PREV')}
                    aria-label="Previous period"
                    title="Previous"
                >
                    <FaChevronLeft />
                </button>
                <button
                    type="button"
                    className="cal-btn cal-btn-icon"
                    onClick={() => onNavigate('NEXT')}
                    aria-label="Next period"
                    title="Next"
                >
                    <FaChevronRight />
                </button>
            </div>
            <span className="toolbar-date-label">{label}</span>
        </div>

        <div className="toolbar-right-group">
            <div className="tier-legend" aria-label="Shift tier legend">
                <span className="legend-item">
                    <span className="legend-dot legend-dot-primary" />
                    L1 Primary
                </span>
                <span className="legend-item">
                    <span className="legend-dot legend-dot-secondary" />
                    L2 Secondary
                </span>
                <span className="legend-item">
                    <span className="legend-dot legend-dot-tertiary" />
                    L3 Tertiary
                </span>
            </div>
            <div className="view-switcher" role="tablist" aria-label="Calendar views">
                {['month', 'week', 'day'].map((v) => (
                    <button
                        key={v}
                        type="button"
                        role="tab"
                        aria-selected={view === v}
                        className={`view-tab-btn ${view === v ? 'is-active' : ''}`}
                        onClick={() => onView(v)}
                    >
                        {v.charAt(0).toUpperCase() + v.slice(1)}
                    </button>
                ))}
            </div>
        </div>
    </div>
);

const CalendarEvent = ({ event }) => {
    const tier = TIER_META[event.resource?.shiftType] || TIER_META.PRIMARY;
    const duration = formatShiftDuration(event.start, event.end);
    const responderName = event.resource?.user?.name || 'Unknown';

    return (
        <div className="cal-event-inner" title={`${responderName} · ${tier.code} · ${duration}`}>
            <span className={`cal-event-tier tier-tag-${tier.variant}`}>{tier.code}</span>
            <span className="cal-event-name">{responderName}</span>
            <span className="cal-event-duration">{duration}</span>
        </div>
    );
};

const OnCallPage = () => {
    const { user } = useAuth();
    const currentUserId = user?.id || user?._id || '';
    const canManageShifts = user?.role === 'ADMIN' || user?.role === 'RESPONDER';

    const [schedules, setSchedules] = useState([]);
    const [currentOnCall, setCurrentOnCall] = useState({ PRIMARY: [], SECONDARY: [], TERTIARY: [] });
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [formMode, setFormMode] = useState('OVERRIDE');
    const [showHistory, setShowHistory] = useState(false);
    const [selectedEvent, setSelectedEvent] = useState(null);
    const [calendarView, setCalendarView] = useState('week');
    const [calendarDate, setCalendarDate] = useState(new Date());
    const [newShift, setNewShift] = useState({
        userId: '',
        startTime: '',
        endTime: '',
        shiftType: 'PRIMARY'
    });

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            setLoading(true);
            const [schedData, currentData, userData] = await Promise.all([
                getOnCallSchedules(),
                getCurrentOnCall().catch(() => ({ data: { PRIMARY: [], SECONDARY: [], TERTIARY: [] } })),
                getAllUsers({ limit: 100 })
            ]);

            setSchedules(schedData.data || schedData || []);

            const curData = currentData.data || currentData || {};
            setCurrentOnCall({
                PRIMARY: curData.PRIMARY || [],
                SECONDARY: curData.SECONDARY || [],
                TERTIARY: curData.TERTIARY || []
            });

            setUsers(userData.users || userData.data?.users || userData || []);
        } catch (error) {
            console.error(error);
            toast.error('Failed to load on-call data');
        } finally {
            setLoading(false);
        }
    };

    const getDefaultShiftWindow = () => {
        const start = new Date();
        start.setMinutes(0, 0, 0);
        start.setHours(start.getHours() + 1);
        const end = new Date(start.getTime() + 8 * 60 * 60 * 1000);
        return {
            startTime: toLocalDateTimeInput(start),
            endTime: toLocalDateTimeInput(end)
        };
    };

    const openShiftForm = (mode = 'OVERRIDE', preset = null) => {
        const defaultWindow = getDefaultShiftWindow();
        setFormMode(mode);
        setSelectedEvent(null);
        setNewShift({
            userId: preset?.userId ?? (mode === 'OVERRIDE' ? currentUserId : (user?.role === 'ADMIN' ? '' : currentUserId)),
            startTime: preset?.startTime || defaultWindow.startTime,
            endTime: preset?.endTime || defaultWindow.endTime,
            shiftType: preset?.shiftType || 'PRIMARY'
        });
        setShowForm(true);
    };

    const handleQuickOverride = () => {
        const activeTarget =
            selectedEvent?.resource ||
            currentOnCall.PRIMARY?.[0] ||
            currentOnCall.SECONDARY?.[0] ||
            currentOnCall.TERTIARY?.[0] ||
            null;

        if (activeTarget) {
            openShiftForm('OVERRIDE', {
                userId: currentUserId,
                startTime: toLocalDateTimeInput(activeTarget.startTime),
                endTime: toLocalDateTimeInput(activeTarget.endTime),
                shiftType: activeTarget.shiftType
            });
            return;
        }
        openShiftForm('OVERRIDE');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            await createOnCallSchedule(newShift);
            toast.success('Schedule created successfully');
            setShowForm(false);
            fetchData();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to create schedule');
        }
    };

    const handleDelete = async (id, title = 'Deactivate this shift?') => {
        if (!window.confirm(title)) return;
        try {
            await deleteOnCallSchedule(id);
            toast.success('Shift deactivated');
            setSelectedEvent(null);
            fetchData();
        } catch (error) {
            toast.error('Failed to delete shift');
        }
    };

    const handleSelectSlot = ({ start, end }) => {
        if (canManageShifts) {
            openShiftForm('ASSIGN', {
                userId: currentUserId,
                startTime: toLocalDateTimeInput(start),
                endTime: toLocalDateTimeInput(end),
                shiftType: 'PRIMARY'
            });
        }
    };

    const handleSelectEvent = (event) => {
        setSelectedEvent(event);
        setShowForm(false);
    };

    const calendarEvents = useMemo(() => (
        Array.isArray(schedules)
            ? schedules.map((sched) => ({
                id: sched._id,
                title: `${sched.user?.name || 'Unknown'} (${sched.shiftType})`,
                start: new Date(sched.startTime),
                end: new Date(sched.endTime),
                resource: sched
            }))
            : []
    ), [schedules]);

    const sortedHistory = useMemo(() => (
        Array.isArray(schedules)
            ? [...schedules].sort((a, b) => new Date(b.startTime) - new Date(a.startTime))
            : []
    ), [schedules]);

    const scrollToTime = useMemo(() => new Date(1970, 0, 1, 8, 0, 0), []);

    const eventStyleGetter = (event) => {
        const shiftType = event.resource?.shiftType;
        const isActive = event.resource?.isActive;

        let backgroundColor = 'rgba(196, 18, 48, 0.22)';
        let borderLeftColor = '#C41230';
        let borderColor = 'rgba(196, 18, 48, 0.45)';

        if (shiftType === 'SECONDARY') {
            backgroundColor = 'rgba(160, 160, 163, 0.16)';
            borderLeftColor = '#A0A0A3';
            borderColor = 'rgba(160, 160, 163, 0.38)';
        } else if (shiftType === 'TERTIARY') {
            backgroundColor = 'rgba(217, 119, 6, 0.18)';
            borderLeftColor = '#D97706';
            borderColor = 'rgba(217, 119, 6, 0.42)';
        }

        if (!isActive) {
            backgroundColor = 'rgba(29, 31, 34, 0.75)';
            borderLeftColor = '#525458';
            borderColor = 'rgba(160, 160, 163, 0.2)';
        }

        return {
            style: {
                backgroundColor,
                borderRadius: '6px',
                opacity: isActive ? 1 : 0.6,
                color: '#FFFFFF',
                border: `1px solid ${borderColor}`,
                borderLeft: `3px solid ${borderLeftColor}`,
                display: 'block'
            }
        };
    };

    const getTierState = (type, activeShifts) => {
        const active = Array.isArray(activeShifts) ? activeShifts : [];
        if (active.length > 0) {
            const leadShift = active[0];
            const remaining = calculateTimeRemaining(leadShift.endTime);
            return {
                status: 'ACTIVE',
                statusClass: 'status-active',
                shifts: active,
                timing: formatShiftWindow(leadShift.startTime, leadShift.endTime),
                availability: remaining ? (remaining.isOverdue ? 'Ending now' : `On duty · ${remaining.text}`) : 'On duty now'
            };
        }

        const now = new Date();
        const upcoming = (Array.isArray(schedules) ? schedules : [])
            .filter((s) => s.isActive && s.shiftType === type && new Date(s.startTime) > now)
            .sort((a, b) => new Date(a.startTime) - new Date(b.startTime));

        if (upcoming.length > 0) {
            const nextShift = upcoming[0];
            return {
                status: 'UPCOMING',
                statusClass: 'status-upcoming',
                shifts: [nextShift],
                timing: formatShiftWindow(nextShift.startTime, nextShift.endTime),
                availability: `${upcoming.length} upcoming ${upcoming.length === 1 ? 'shift' : 'shifts'} scheduled`
            };
        }

        return {
            status: 'NO COVERAGE',
            statusClass: 'status-none',
            shifts: [],
            timing: 'No active or upcoming shifts',
            availability: '0 responders assigned'
        };
    };

    const renderTierCard = (type, icon, activeShifts) => {
        const meta = TIER_META[type];
        const tierState = getTierState(type, activeShifts);
        const primaryShift = tierState.shifts[0];
        const extraCount = tierState.shifts.length > 1 ? tierState.shifts.length - 1 : 0;

        return (
            <div key={type} className={`tier-card tier-variant-${meta.variant}`}>
                <div className="tier-card-top">
                    <div className="tier-heading-group">
                        <span className={`tier-icon-box icon-box-${meta.variant}`}>{icon}</span>
                        <div>
                            <h3 className="tier-title">{meta.title}</h3>
                            <p className="tier-subtitle">{meta.subtitle}</p>
                        </div>
                    </div>
                    <span className={`coverage-status-pill ${tierState.statusClass}`}>
                        {tierState.status}
                    </span>
                </div>

                <div className="tier-card-body">
                    {primaryShift ? (
                        <div className="responder-summary">
                            <div className={`responder-avatar avatar-${meta.variant}`}>
                                {primaryShift.user?.name?.charAt(0)?.toUpperCase() || '?'}
                            </div>
                            <div className="responder-details">
                                <div className="responder-name-row">
                                    <span className="responder-name">{primaryShift.user?.name || 'Unassigned'}</span>
                                    {extraCount > 0 && (
                                        <span className="extra-count-badge">+{extraCount} more</span>
                                    )}
                                </div>
                                <div className="shift-timing-row">
                                    <FaClock className="timing-icon" />
                                    <span>{tierState.timing}</span>
                                </div>
                                <div className="shift-availability">{tierState.availability}</div>
                            </div>
                        </div>
                    ) : (
                        <div className="no-coverage-box">
                            <div className="no-coverage-title">{tierState.timing}</div>
                            <div className="no-coverage-sub">{tierState.availability}</div>
                        </div>
                    )}
                </div>
            </div>
        );
    };

    return (
        <Layout>
            <div className="on-call-page">
                {/* 1. Compact Enterprise Header */}
                <div className="page-header">
                    <div className="page-header-text">
                        <h1 className="page-title">
                            <FaCalendarAlt className="page-title-icon" />
                            On-Call Command Center
                        </h1>
                        <p className="page-description">Visual calendar, escalation tiers, and shift overrides</p>
                    </div>
                    {canManageShifts && (
                        <div className="page-header-actions">
                            <Button
                                variant={showForm ? 'secondary' : 'primary'}
                                onClick={() => (showForm ? setShowForm(false) : openShiftForm('OVERRIDE'))}
                                className={showForm ? 'header-cancel-btn' : 'header-shift-btn'}
                            >
                                {showForm ? (
                                    <>
                                        <FaTimes className="header-btn-icon" />
                                        Cancel Form
                                    </>
                                ) : (
                                    <>
                                        <FaCalendarPlus className="header-btn-icon" />
                                        Request/Override Shift
                                    </>
                                )}
                            </Button>
                        </div>
                    )}
                </div>

                {/* 2. On-Call Coverage Overview (3 Equal Cards) */}
                <section className="escalation-tiers-grid" aria-label="On-call coverage overview">
                    {renderTierCard('PRIMARY', <FaUserClock />, currentOnCall.PRIMARY)}
                    {renderTierCard('SECONDARY', <FaShieldAlt />, currentOnCall.SECONDARY)}
                    {renderTierCard('TERTIARY', <FaPhoneAlt />, currentOnCall.TERTIARY)}
                </section>

                {/* 3. Compact Quick Actions Bar */}
                <section className="quick-actions-bar" aria-label="On-call quick actions">
                    <span className="quick-actions-label">Quick Actions</span>
                    <div className="quick-actions-buttons">
                        {canManageShifts && (
                            <>
                                <button
                                    type="button"
                                    className="quick-action-btn"
                                    onClick={() => openShiftForm('ASSIGN')}
                                >
                                    <FaUserPlus className="qa-icon qa-icon-accent" />
                                    <span>Assign On-Call Responder</span>
                                </button>
                                <button
                                    type="button"
                                    className="quick-action-btn"
                                    onClick={handleQuickOverride}
                                >
                                    <FaExchangeAlt className="qa-icon qa-icon-accent" />
                                    <span>Override Existing Shift</span>
                                </button>
                            </>
                        )}
                        <button
                            type="button"
                            className={`quick-action-btn ${showHistory ? 'is-active' : ''}`}
                            onClick={() => setShowHistory((prev) => !prev)}
                        >
                            <FaHistory className="qa-icon" />
                            <span>{showHistory ? 'Hide Shift History' : 'View Shift History'}</span>
                            <span className="qa-count-pill">{sortedHistory.length}</span>
                        </button>
                    </div>
                </section>

                {/* Shift Assignment / Override Form */}
                {showForm && (
                    <div className="override-form-card">
                        <div className="override-form-header">
                            <h3 className="override-form-title">
                                <FaExchangeAlt className="override-form-icon" />
                                {formMode === 'ASSIGN' ? 'Assign On-Call Responder' : 'Override / Create Shift'}
                            </h3>
                            <button
                                type="button"
                                className="panel-close-btn"
                                onClick={() => setShowForm(false)}
                                aria-label="Close shift form"
                            >
                                <FaTimes />
                            </button>
                        </div>
                        <form onSubmit={handleSubmit} className="override-form-grid">
                            <div className="form-group">
                                <label className="form-label">Engineer</label>
                                <select
                                    className="form-select"
                                    value={newShift.userId}
                                    onChange={(e) => setNewShift({ ...newShift, userId: e.target.value })}
                                    required
                                    disabled={user?.role !== 'ADMIN' && Boolean(newShift.userId) && newShift.userId !== currentUserId}
                                >
                                    <option value="">Select User</option>
                                    {users.filter((u) => u.role !== 'REPORTER').map((u) => (
                                        <option key={u._id} value={u._id}>{u.name} ({u.role})</option>
                                    ))}
                                </select>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Fallback Tier (Shift Type)</label>
                                <select
                                    className="form-select"
                                    value={newShift.shiftType}
                                    onChange={(e) => setNewShift({ ...newShift, shiftType: e.target.value })}
                                >
                                    <option value="PRIMARY">L1 - Primary Intake</option>
                                    <option value="SECONDARY">L2 - Secondary Escalation</option>
                                    <option value="TERTIARY">L3 - Tertiary Fallback</option>
                                </select>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Start Time</label>
                                <input
                                    type="datetime-local"
                                    className="form-input"
                                    value={newShift.startTime}
                                    onChange={(e) => setNewShift({ ...newShift, startTime: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label className="form-label">End Time</label>
                                <input
                                    type="datetime-local"
                                    className="form-input"
                                    value={newShift.endTime}
                                    onChange={(e) => setNewShift({ ...newShift, endTime: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="override-form-actions">
                                <Button type="submit" variant="primary" className="publish-shift-btn">
                                    Publish Override Schedule
                                </Button>
                            </div>
                        </form>
                    </div>
                )}

                {/* Shift Details Panel when event clicked */}
                {selectedEvent && (
                    <div className="active-event-card">
                        <div className="event-detail-header">
                            <h3 className="event-detail-title">Shift Details</h3>
                            <button
                                type="button"
                                className="panel-close-btn"
                                onClick={() => setSelectedEvent(null)}
                                aria-label="Close shift details"
                            >
                                <FaTimes />
                            </button>
                        </div>
                        <div className="event-detail-grid">
                            <div className="event-detail-item">
                                <span className="detail-label">Engineer</span>
                                <span className="detail-value">{selectedEvent.resource.user?.name || 'Unknown'}</span>
                            </div>
                            <div className="event-detail-item">
                                <span className="detail-label">Tier</span>
                                <span className="detail-value">
                                    {TIER_META[selectedEvent.resource.shiftType]?.title || selectedEvent.resource.shiftType}
                                </span>
                            </div>
                            <div className="event-detail-item">
                                <span className="detail-label">Start</span>
                                <span className="detail-value">{formatDateTime(selectedEvent.start)}</span>
                            </div>
                            <div className="event-detail-item">
                                <span className="detail-label">End</span>
                                <span className="detail-value">{formatDateTime(selectedEvent.end)}</span>
                            </div>
                            <div className="event-detail-item">
                                <span className="detail-label">Duration</span>
                                <span className="detail-value">{formatShiftDuration(selectedEvent.start, selectedEvent.end)}</span>
                            </div>
                            <div className="event-detail-item">
                                <span className="detail-label">Status</span>
                                <span className="detail-value">{selectedEvent.resource.isActive ? 'Active Schedule' : 'Deactivated'}</span>
                            </div>
                        </div>

                        {selectedEvent.resource.isActive && (user?.role === 'ADMIN' || selectedEvent.resource.user?._id === currentUserId) && (
                            <div className="event-detail-actions">
                                <Button
                                    variant="primary"
                                    className="detail-action-btn"
                                    onClick={() => {
                                        const res = selectedEvent.resource;
                                        openShiftForm('OVERRIDE', {
                                            userId: currentUserId,
                                            startTime: toLocalDateTimeInput(res.startTime),
                                            endTime: toLocalDateTimeInput(res.endTime),
                                            shiftType: res.shiftType
                                        });
                                    }}
                                >
                                    <FaExchangeAlt /> Take over / Swap
                                </Button>
                                <Button
                                    variant="secondary"
                                    className="detail-action-btn detail-deactivate-btn"
                                    onClick={() => handleDelete(selectedEvent.resource._id, 'Remove this shift entirely?')}
                                >
                                    <FaTrashAlt /> Deactivate
                                </Button>
                            </div>
                        )}
                    </div>
                )}

                {/* Collapsible Real Shift History Panel */}
                {showHistory && (
                    <section className="shift-history-panel" aria-label="Shift schedule history">
                        <div className="history-panel-header">
                            <h3 className="history-panel-title">
                                <FaHistory className="history-icon" />
                                Scheduled &amp; Past Shifts
                            </h3>
                            <button
                                type="button"
                                className="panel-close-btn"
                                onClick={() => setShowHistory(false)}
                                aria-label="Close shift history"
                            >
                                <FaTimes />
                            </button>
                        </div>
                        {sortedHistory.length === 0 ? (
                            <p className="history-empty-text">No shift records found.</p>
                        ) : (
                            <div className="history-table-wrap">
                                <table className="history-table">
                                    <thead>
                                        <tr>
                                            <th>Responder</th>
                                            <th>Tier</th>
                                            <th>Window</th>
                                            <th>Duration</th>
                                            <th>Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {sortedHistory.map((sched) => {
                                            const now = new Date();
                                            const start = new Date(sched.startTime);
                                            const end = new Date(sched.endTime);
                                            const meta = TIER_META[sched.shiftType] || TIER_META.PRIMARY;
                                            let stateLabel = 'COMPLETED';
                                            let stateClass = 'state-completed';
                                            if (start <= now && end >= now) {
                                                stateLabel = 'ACTIVE';
                                                stateClass = 'state-active';
                                            } else if (start > now) {
                                                stateLabel = 'UPCOMING';
                                                stateClass = 'state-upcoming';
                                            }

                                            return (
                                                <tr
                                                    key={sched._id}
                                                    onClick={() => handleSelectEvent({
                                                        id: sched._id,
                                                        title: `${sched.user?.name || 'Unknown'} (${sched.shiftType})`,
                                                        start,
                                                        end,
                                                        resource: sched
                                                    })}
                                                    className="history-row"
                                                >
                                                    <td className="history-responder">{sched.user?.name || 'Unknown'}</td>
                                                    <td>
                                                        <span className={`history-tier-badge tier-tag-${meta.variant}`}>
                                                            {meta.code} · {meta.title.split(' ')[0]}
                                                        </span>
                                                    </td>
                                                    <td className="history-window">{formatShiftWindow(start, end)}</td>
                                                    <td className="history-duration">{formatShiftDuration(start, end)}</td>
                                                    <td>
                                                        <span className={`history-state-pill ${stateClass}`}>{stateLabel}</span>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                )}

                {/* 4. Enterprise Interactive Calendar */}
                <section className="calendar-container" aria-label="On-call schedule calendar">
                    {!loading && calendarEvents.length === 0 && (
                        <div className="calendar-empty-banner">
                            <div className="empty-banner-info">
                                <FaCalendarAlt className="empty-banner-icon" />
                                <div>
                                    <div className="empty-banner-title">No On-Call Shifts Scheduled</div>
                                    <div className="empty-banner-desc">
                                        {canManageShifts
                                            ? 'Select any slot directly on the calendar below or assign a responder to build coverage.'
                                            : 'No shifts are currently published on the on-call roster.'}
                                    </div>
                                </div>
                            </div>
                            {canManageShifts && (
                                <button
                                    type="button"
                                    className="empty-banner-cta"
                                    onClick={() => openShiftForm('ASSIGN')}
                                >
                                    <FaCalendarPlus />
                                    Schedule First Shift
                                </button>
                            )}
                        </div>
                    )}

                    {loading ? (
                        <LoadingSpinner />
                    ) : (
                        <div className={`calendar-scroll-frame view-${calendarView}`}>
                            <Calendar
                                localizer={localizer}
                                events={calendarEvents}
                                startAccessor="start"
                                endAccessor="end"
                                date={calendarDate}
                                view={calendarView}
                                onNavigate={setCalendarDate}
                                onView={setCalendarView}
                                scrollToTime={scrollToTime}
                                style={{ height: 540 }}
                                onSelectSlot={handleSelectSlot}
                                onSelectEvent={handleSelectEvent}
                                selectable={canManageShifts}
                                popup
                                eventPropGetter={eventStyleGetter}
                                views={['month', 'week', 'day']}
                                components={{
                                    toolbar: CalendarToolbar,
                                    event: CalendarEvent
                                }}
                                className="oncall-calendar"
                            />
                        </div>
                    )}
                </section>
            </div>
        </Layout>
    );
};

export default OnCallPage;

import React, { useMemo, useState } from 'react';
import { Menu, Bell, Shield, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useComplaints } from '../../context/ComplaintsContext';

export const DashboardHeader = ({ onOpenSidebar, title = 'Citizen Dashboard' }) => {
  const { user, isAdmin } = useAuth();
  const { complaints, setSelectedComplaint } = useComplaints();
  const [showNotifications, setShowNotifications] = useState(false);
  const [dismissedCount, setDismissedCount] = useState(0);

  const notifications = useMemo(() => {
    const source = isAdmin
      ? complaints
      : complaints.filter((c) => c.reporter?.email === user?.email);

    const items = [];
    for (const complaint of source) {
      const latest = Array.isArray(complaint.timeline) && complaint.timeline.length > 0
        ? complaint.timeline[complaint.timeline.length - 1]
        : null;
      if (!latest) continue;
      items.push({
        id: `${complaint.id}-${complaint.timeline.length}`,
        complaint,
        text: `${complaint.id}: ${latest.note}`,
        time: latest.date,
        reportedMs: new Date(complaint.reportedDate || 0).getTime() || 0
      });
    }
    return items.sort((a, b) => b.reportedMs - a.reportedMs).slice(0, 6);
  }, [complaints, isAdmin, user?.email]);

  const hasUnread = notifications.length > dismissedCount;

  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200 h-20 px-4 sm:px-8 flex items-center justify-between">
      <div className="flex items-center gap-4">
        <button
          onClick={onOpenSidebar}
          className={`${isAdmin ? '' : 'lg:hidden'} p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl`}
          aria-label={isAdmin ? 'Toggle sidebar menu' : 'Open sidebar menu'}
        >
          <Menu className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">{title}</h1>
          <p className="text-xs text-slate-500 hidden sm:block">Real-time civic infrastructure response grid</p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {/* Role / Ward Badge */}
        <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700">
          <Shield className="w-3.5 h-3.5 text-brand-600" />
          <span>{isAdmin ? 'Administrator' : (user?.ward || 'Citizen')}</span>
        </div>

        {/* Notifications Popover */}
        <div className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors relative"
            aria-label="View notifications"
          >
            <Bell className="w-4 h-4" />
            {hasUnread && (
              <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-teal-500" />
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-dropdown border border-slate-200 p-4 z-50 animate-fade-in">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">Recent Updates</span>
                {notifications.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setDismissedCount(notifications.length)}
                    className="text-[11px] text-teal-600 font-semibold hover:underline"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              <div className="divide-y divide-slate-100 mt-2 max-h-60 overflow-y-auto">
                {notifications.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">No updates yet.</p>
                ) : (
                  notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        setSelectedComplaint(n.complaint);
                        setShowNotifications(false);
                      }}
                      className="w-full text-left py-2.5 hover:bg-slate-50 px-2 rounded-lg transition-colors"
                    >
                      <p className="text-xs text-slate-800 font-medium leading-snug">{n.text}</p>
                      <span className="text-[10px] text-slate-400 mt-1 block">{n.time}</span>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {!isAdmin && (
          <Link
            to="/profile"
            className="flex items-center gap-2 p-1.5 rounded-xl border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition-all"
          >
            {user?.avatar ? (
              <img
                src={user.avatar}
                alt={user?.name || 'User'}
                className="w-8 h-8 rounded-lg object-cover"
              />
            ) : (
              <div className="w-8 h-8 rounded-lg bg-navy-100 text-navy-700 flex items-center justify-center">
                <User className="w-4 h-4" />
              </div>
            )}
          </Link>
        )}
      </div>
    </header>
  );
};

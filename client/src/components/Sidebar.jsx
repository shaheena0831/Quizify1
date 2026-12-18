import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  User,
  BookOpen,
  History,
  PlusCircle,
  Radio,
  ShieldCheck,
  FolderKanban,
  Zap
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Badge from './Badge';

const Sidebar = ({ isOpen }) => {
  const { user } = useAuth();

  const role = user?.role || 'student';

  const roleLinks = {
    student: [
      { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
      { name: 'Browse Quizzes', path: '/quizzes', icon: BookOpen },
      { name: 'My Attempts', path: '/attempts', icon: History },
      { name: 'Join Live Quiz', path: '/live/join', icon: Radio },
      { name: 'Profile', path: '/profile', icon: User }
    ],
    host: [
      { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
      { name: 'My Quizzes', path: '/host/quizzes', icon: FolderKanban },
      { name: 'Create Quiz', path: '/host/quizzes/new', icon: PlusCircle },
      { name: 'Live Sessions', path: '/host/live', icon: Radio },
      { name: 'Quiz Catalog', path: '/quizzes', icon: BookOpen },
      { name: 'Profile', path: '/profile', icon: User }
    ],
    admin: [
      { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
      { name: 'Admin Panel', path: '/admin', icon: ShieldCheck },
      { name: 'Manage Quizzes', path: '/host/quizzes', icon: FolderKanban },
      { name: 'All Quizzes', path: '/quizzes', icon: BookOpen },
      { name: 'Live Sessions', path: '/host/live', icon: Radio },
      { name: 'Profile', path: '/profile', icon: User }
    ]
  };

  const links = roleLinks[role] || roleLinks.student;

  return (
    <aside
      className={`fixed md:sticky top-[73px] left-0 h-[calc(100vh-73px)] w-64 glass border-r border-slate-800 transition-transform duration-300 z-30 md:translate-x-0 ${
        isOpen ? 'translate-x-0' : '-translate-x-full'
      }`}
    >
      <div className="p-6 flex flex-col h-full justify-between">
        <div className="space-y-6">
          <div>
            <span className="text-xs font-bold text-slate-500 uppercase tracking-widest px-3 block mb-4">
              Navigation
            </span>
            <nav className="space-y-1">
              {links.map((link) => {
                const Icon = link.icon;
                return (
                  <NavLink
                    key={link.path}
                    to={link.path}
                    className={({ isActive }) =>
                      `flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                        isActive
                          ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/20'
                          : 'text-slate-400 hover:bg-slate-800/40 hover:text-slate-200'
                      }`
                    }
                  >
                    <Icon size={18} />
                    <span>{link.name}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>

          {user && (
            <div>
              <span className="text-xs font-bold text-slate-500 uppercase tracking-widest px-3 block mb-3">
                Account
              </span>
              <div className="px-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-200 truncate">
                    {user.name}
                  </span>
                  <Badge variant="primary" className="capitalize">
                    {user.role}
                  </Badge>
                </div>
                <p className="text-xs text-slate-400 truncate">{user.email}</p>
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-slate-800/80 pt-4 flex items-center space-x-2 text-xs text-slate-500 px-3">
          <Zap size={14} className="text-indigo-400" />
          <span>Quizify Real-Time Platform</span>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;

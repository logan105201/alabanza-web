import React from 'react';
import { NavLink } from 'react-router-dom';
import { BookOpen, LogIn, LogOut, MapPin, Users } from 'lucide-react';
import { useAuth } from '../auth/useAuth';

const navItems = [
  { to: '/', label: 'Sede Norte', icon: MapPin },
  { to: '/suba', label: 'Sede Suba', icon: MapPin },
  { to: '/devocionales', label: 'Devocionales', icon: BookOpen },
  { to: '/generaciones', label: 'Generaciones', icon: Users }
];

const navClass = ({ isActive }) =>
  `inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium whitespace-nowrap ${
    isActive
      ? 'border-indigo-500 text-slate-900'
      : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700'
  }`;

const mobileNavClass = ({ isActive }) =>
  `flex-1 min-w-[7.5rem] py-3 text-center text-xs font-medium border-b-2 ${
    isActive
      ? 'border-indigo-500 text-indigo-600 bg-indigo-50'
      : 'border-transparent text-slate-500 hover:bg-slate-50'
  }`;

const Navbar = ({ onLoginClick }) => {
  const { isAdmin, logout } = useAuth();

  return (
    <nav className="bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 gap-4">
          <div className="flex min-w-0">
            <div className="flex-shrink-0 flex items-center">
              <img
                src="/manantial-norte-logo.jpg"
                alt="Manantial Sede Norte"
                className="h-10 w-10 rounded-full object-cover border border-slate-200 shadow-sm"
              />
              <span className="ml-2 font-bold text-xl text-slate-900 tracking-tight">Software Alabanza</span>
            </div>
            <div className="hidden sm:ml-8 sm:flex sm:space-x-8 overflow-x-auto">
              {navItems.map(({ to, label, icon }) => (
                <NavLink key={to} to={to} className={navClass}>
                  {React.createElement(icon, { className: 'h-4 w-4 mr-2' })}
                  {label}
                </NavLink>
              ))}
            </div>
          </div>

          <div className="hidden sm:flex items-center">
            {isAdmin ? (
              <button
                onClick={logout}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <LogOut className="h-4 w-4" />
                Salir
              </button>
            ) : (
              <button
                onClick={onLoginClick}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <LogIn className="h-4 w-4" />
                Login
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="sm:hidden border-t border-slate-200">
        <div className="flex overflow-x-auto">
          {navItems.map(({ to, label }) => (
            <NavLink key={to} to={to} className={mobileNavClass}>
              {label}
            </NavLink>
          ))}
          <button
            onClick={isAdmin ? logout : onLoginClick}
            className="min-w-[6rem] py-3 text-center text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
          >
            {isAdmin ? 'Salir' : 'Login'}
          </button>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;

import React from 'react';
import { NavLink } from 'react-router-dom';
import { CalendarDays, MapPin } from 'lucide-react';

const Navbar = () => {
  return (
    <nav className="bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex">
            <div className="flex-shrink-0 flex items-center">
              <CalendarDays className="h-8 w-8 text-indigo-600" />
              <span className="ml-2 font-bold text-xl text-slate-900 tracking-tight">Software Alabanza</span>
            </div>
            <div className="hidden sm:ml-8 sm:flex sm:space-x-8">
              <NavLink
                to="/"
                className={({ isActive }) =>
                  `inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium ${
                    isActive
                      ? 'border-indigo-500 text-slate-900'
                      : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700'
                  }`
                }
              >
                <MapPin className="h-4 w-4 mr-2" />
                Sede Norte
              </NavLink>
              <NavLink
                to="/suba"
                className={({ isActive }) =>
                  `inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium ${
                    isActive
                      ? 'border-indigo-500 text-slate-900'
                      : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700'
                  }`
                }
              >
                <MapPin className="h-4 w-4 mr-2" />
                Sede Suba
              </NavLink>
            </div>
          </div>
        </div>
      </div>
      
      {/* Mobile nav */}
      <div className="sm:hidden border-t border-slate-200 flex">
        <NavLink
            to="/"
            className={({ isActive }) =>
              `flex-1 py-3 text-center text-sm font-medium border-b-2 ${
                isActive
                  ? 'border-indigo-500 text-indigo-600 bg-indigo-50'
                  : 'border-transparent text-slate-500 hover:bg-slate-50'
              }`
            }
          >
            Sede Norte
        </NavLink>
        <NavLink
            to="/suba"
            className={({ isActive }) =>
              `flex-1 py-3 text-center text-sm font-medium border-b-2 ${
                isActive
                  ? 'border-indigo-500 text-indigo-600 bg-indigo-50'
                  : 'border-transparent text-slate-500 hover:bg-slate-50'
              }`
            }
          >
            Sede Suba
        </NavLink>
      </div>
    </nav>
  );
};

export default Navbar;

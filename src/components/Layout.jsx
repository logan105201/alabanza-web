import React from 'react';
import Navbar from './Navbar';
import { Outlet } from 'react-router-dom';
import LoginModal from './LoginModal';

const Layout = () => {
  const [isLoginOpen, setIsLoginOpen] = React.useState(false);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar onLoginClick={() => setIsLoginOpen(true)} />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-white shadow-sm rounded-xl overflow-hidden border border-slate-200">
          <Outlet />
        </div>
      </main>
      <LoginModal isOpen={isLoginOpen} onClose={() => setIsLoginOpen(false)} />
    </div>
  );
};

export default Layout;

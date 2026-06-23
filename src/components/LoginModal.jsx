import React, { useState } from 'react';
import { Lock, X } from 'lucide-react';
import { useAuth } from '../auth/useAuth';
import { missingFirebaseConfig } from '../firebase';

const getLoginErrorMessage = (error) => {
  if (missingFirebaseConfig.length) {
    return 'Falta configurar Firebase en el despliegue. Revisa las variables VITE_FIREBASE_* en Vercel.';
  }

  switch (error?.code) {
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'Correo o contrasena incorrectos, o el usuario fue creado en otro proyecto de Firebase.';
    case 'auth/operation-not-allowed':
      return 'El inicio con correo y contrasena no esta habilitado en Firebase Authentication.';
    case 'auth/unauthorized-domain':
      return 'Este dominio no esta autorizado en Firebase Authentication. Agrega el dominio de Vercel en Authorized domains.';
    case 'auth/invalid-api-key':
    case 'auth/api-key-not-valid':
      return 'La API key de Firebase configurada en Vercel no es valida para este proyecto.';
    case 'auth/network-request-failed':
      return 'No se pudo conectar con Firebase. Revisa la conexion o bloqueos de red.';
    default:
      return `No se pudo iniciar sesion${error?.code ? ` (${error.code})` : ''}.`;
  }
};

const LoginModal = ({ isOpen, onClose }) => {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      await login({ email: email.trim(), password });
      setEmail('');
      setPassword('');
      onClose();
    } catch (loginError) {
      console.error('Login error:', loginError);
      setError(getLoginErrorMessage(loginError));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
      <form onSubmit={handleSubmit} className="w-full max-w-sm rounded-lg bg-white shadow-xl border border-slate-200">
        <div className="flex items-center justify-between border-b border-slate-200 p-4">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <Lock className="h-5 w-5 text-indigo-600" />
            Acceso administrador
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-1 text-slate-500 hover:bg-slate-100" title="Cerrar">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-4">
          <label className="block text-sm font-medium text-slate-700">
            Correo
            <input
              type="email"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="username"
              required
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Contrasena
            <input
              type="password"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </label>
          {error && <p className="text-sm font-medium text-red-600">{error}</p>}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 p-4">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">
            Cancelar
          </button>
          <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60" disabled={isSubmitting}>
            {isSubmitting ? 'Entrando...' : 'Entrar'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default LoginModal;
